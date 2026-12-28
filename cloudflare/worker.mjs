const TOKEN_KEY = "instagram:rutacartero:token";
const STATE_COOKIE = "rc_oauth_state";
const GRAPH_API_VERSION = "v27.0";

function response(body, status = 200, headers = {}) {
  return new Response(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

function json(data, status = 200) {
  return response(JSON.stringify(data), status, { "content-type": "application/json; charset=utf-8" });
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function cookieValue(request, name) {
  const item = (request.headers.get("cookie") || "").split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
}

function redirectUri(env) {
  return new URL("/auth/instagram/callback", env.PUBLIC_BASE_URL).toString();
}

function actionAuthorized(request, env) {
  const supplied = request.headers.get("authorization") || "";
  return Boolean(env.ACTION_API_KEY && constantTimeEqual(supplied, `Bearer ${env.ACTION_API_KEY}`));
}

async function getConnectedToken(env) {
  const stored = await env.TOKEN_STORE.get(TOKEN_KEY);
  return stored ? JSON.parse(stored) : null;
}

async function graphRequest(path, token, { method = "GET", fields, body } = {}) {
  const endpoint = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/${path}`);
  if (fields) endpoint.searchParams.set("fields", fields);
  const result = await fetch(endpoint, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error?.error_user_msg || data.error?.message || "Meta rechazó la solicitud.");
  return data;
}

async function publishReel(request, env) {
  if (!actionAuthorized(request, env)) return json({ error: "No autorizado." }, 401);
  if (!env.TOKEN_STORE) return json({ error: "Falta el almacenamiento seguro." }, 503);

  let form;
  try { form = await request.formData(); } catch { return json({ error: "El video no llegó en un formato válido." }, 400); }
  const video = form.get("video");
  const caption = String(form.get("caption") || "").trim();
  if (!video || typeof video.arrayBuffer !== "function" || video.size < 1) return json({ error: "Elegí un archivo de video MP4." }, 400);
  if (video.size > 50 * 1024 * 1024) return json({ error: "El video supera el límite de 50 MB de esta primera versión." }, 413);
  if ([...caption].length > 2200) return json({ error: "La descripción supera los 2200 caracteres permitidos." }, 400);

  try {
    const connected = await getConnectedToken(env);
    const account = connected?.instagram_accounts?.find(item => item.username?.toLowerCase() === "rutacartero");
    if (!connected?.access_token || !account?.id) return json({ error: "No está conectada la cuenta de Instagram @rutacartero." }, 409);

    const container = await graphRequest(`${account.id}/media`, connected.access_token, {
      method: "POST",
      body: new URLSearchParams({ media_type: "REELS", upload_type: "resumable", share_to_feed: "true", caption })
    });
    if (!container.id) throw new Error("Meta no devolvió el identificador de carga del Reel.");

    const bytes = await video.arrayBuffer();
    const upload = await fetch(`https://rupload.facebook.com/ig-api-upload/${GRAPH_API_VERSION}/${container.id}`, {
      method: "POST",
      headers: {
        Authorization: `OAuth ${connected.access_token}`,
        "Content-Type": "video/mp4",
        offset: "0",
        file_size: String(video.size)
      },
      body: bytes
    });
    const uploadResult = await upload.json();
    if (!upload.ok || uploadResult.success === false) throw new Error(uploadResult.debug_info?.message || uploadResult.error?.message || "Meta no pudo recibir el video.");

    let ready = false;
    let lastStatus = "IN_PROGRESS";
    for (let attempt = 0; attempt < 20; attempt++) {
      const status = await graphRequest(container.id, connected.access_token, { fields: "status_code,status" });
      lastStatus = status.status_code || status.status || lastStatus;
      if (lastStatus === "FINISHED") { ready = true; break; }
      if (lastStatus === "ERROR" || lastStatus === "EXPIRED") throw new Error(status.status || "Meta no pudo procesar el Reel.");
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
    if (!ready) return json({ error: `Meta todavía está procesando el Reel (${lastStatus}). Esperá un minuto y volvé a intentar; no se publicó.` }, 202);

    const published = await graphRequest(`${account.id}/media_publish`, connected.access_token, {
      method: "POST",
      body: new URLSearchParams({ creation_id: container.id })
    });
    if (!published.id) throw new Error("Meta no confirmó la publicación del Reel.");

    let permalink = "";
    try {
      const media = await graphRequest(published.id, connected.access_token, { fields: "permalink" });
      permalink = media.permalink || "";
    } catch {}
    return json({ ok: true, account: account.username, media_id: published.id, permalink });
  } catch (error) {
    return json({ error: String(error.message || "No se pudo publicar el Reel.").slice(0, 300) }, 502);
  }
}

async function exchangeCode(code, env) {
  const exchangeUrl = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/oauth/access_token`);
  exchangeUrl.search = new URLSearchParams({
    client_id: env.META_APP_ID,
    client_secret: env.META_APP_SECRET,
    redirect_uri: redirectUri(env),
    code
  });
  const result = await fetch(exchangeUrl);
  const data = await result.json();
  if (!result.ok || !data.access_token) throw new Error(data.error?.message || data.error_message || "Meta no devolvió un token.");
  const token = {
    access_token: data.access_token,
    token_type: data.token_type || "bearer",
    expires_in: Number(data.expires_in || 0),
    created_at: Date.now(),
    config_id: env.META_CONFIG_ID
  };
  const graphUrl = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/me`);
  graphUrl.search = new URLSearchParams({ fields: "client_business_id", access_token: token.access_token });
  const businessResult = await fetch(graphUrl);
  const businessData = await businessResult.json();
  if (!businessResult.ok) throw new Error(businessData.error?.message || "No se pudo leer el portfolio de Meta.");

  const accountsUrl = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/me/assigned_instagram_accounts`);
  accountsUrl.search = new URLSearchParams({ fields: "id,username", access_token: token.access_token });
  const accountsResult = await fetch(accountsUrl);
  const accountsData = await accountsResult.json();
  if (!accountsResult.ok) throw new Error(accountsData.error?.message || "No se pudieron leer las cuentas de Instagram compartidas.");
  if (!Array.isArray(accountsData.data) || accountsData.data.length === 0) throw new Error("Meta no compartió ninguna cuenta profesional de Instagram con la aplicación.");

  return { ...token, client_business_id: businessData.client_business_id || "", instagram_accounts: accountsData.data };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true, service: "rutacartero-meta-oauth" });

    if (request.method === "GET" && url.pathname === "/auth/instagram/start") {
      if (!env.META_APP_ID || !env.META_CONFIG_ID || !env.PUBLIC_BASE_URL) return json({ error: "Falta configurar META_APP_ID, META_CONFIG_ID o PUBLIC_BASE_URL." }, 503);
      const state = crypto.randomUUID() + crypto.randomUUID();
      const auth = new URL("https://www.facebook.com/dialog/oauth");
      auth.search = new URLSearchParams({ client_id: env.META_APP_ID, config_id: env.META_CONFIG_ID, redirect_uri: redirectUri(env), response_type: "code", override_default_response_type: "true", display: "popup", prompt: "login", state }).toString();
      return response(null, 302, { location: auth.toString(), "set-cookie": `${STATE_COOKIE}=${encodeURIComponent(state)}; Path=/auth/instagram; HttpOnly; Secure; SameSite=Lax; Max-Age=600` });
    }

    if (request.method === "GET" && url.pathname === "/auth/instagram/callback") {
      const state = url.searchParams.get("state") || "";
      const expected = cookieValue(request, STATE_COOKIE);
      const code = url.searchParams.get("code") || "";
      if (!state || !constantTimeEqual(state, expected)) return response("La autorización no coincide con la sesión iniciada. Volvé a empezar desde /auth/instagram/start.", 400);
      if (url.searchParams.has("error")) return response("Instagram no autorizó la conexión. Volvé a iniciar el proceso desde RutaCartero Studio.", 400);
      if (!code || !env.META_APP_ID || !env.META_APP_SECRET || !env.META_CONFIG_ID || !env.TOKEN_STORE) return response("Falta el código o la configuración segura del Worker.", 503);
      try {
        const token = await exchangeCode(code, env);
        const options = token.expires_in > 0 ? { expirationTtl: Math.max(token.expires_in, 3600) } : {};
        await env.TOKEN_STORE.put(TOKEN_KEY, JSON.stringify(token), options);
        return response("Instagram quedó conectado con RutaCartero Studio. Podés cerrar esta pestaña.", 200, { "content-type": "text/plain; charset=utf-8", "set-cookie": `${STATE_COOKIE}=; Path=/auth/instagram; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
      } catch (error) {
        return response(`No se pudo terminar la conexión con Instagram: ${String(error.message || "error de autorización").slice(0, 300)}`, 502);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/instagram/token") {
      if (!actionAuthorized(request, env)) return json({ error: "No autorizado." }, 401);
      if (!env.TOKEN_STORE) return json({ error: "Falta el almacenamiento seguro." }, 503);
      const token = await env.TOKEN_STORE.get(TOKEN_KEY);
      return token ? response(token, 200, { "content-type": "application/json; charset=utf-8" }) : json({ error: "Instagram todavía no está conectado." }, 404);
    }

    if (request.method === "GET" && url.pathname === "/api/instagram/status") {
      if (!actionAuthorized(request, env)) return json({ error: "No autorizado." }, 401);
      if (!env.TOKEN_STORE) return json({ error: "Falta el almacenamiento seguro." }, 503);
      const token = await getConnectedToken(env);
      return json({ connected: Boolean(token?.access_token), accounts: (token?.instagram_accounts || []).map(({ id, username }) => ({ id, username })) });
    }

    if (request.method === "POST" && url.pathname === "/api/instagram/publish") return publishReel(request, env);

    return response("No encontrado", 404);
  }
};
