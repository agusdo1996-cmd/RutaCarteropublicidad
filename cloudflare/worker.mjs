const TOKEN_KEY = "instagram:rutacartero:token";
const STATE_COOKIE = "rc_oauth_state";
const SCOPES = "instagram_business_basic,instagram_business_content_publishing";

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

async function exchangeCode(code, env) {
  const form = new URLSearchParams({
    client_id: env.META_APP_ID,
    client_secret: env.META_APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(env),
    code
  });
  const result = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form
  });
  const data = await result.json();
  if (!result.ok || !data.access_token) throw new Error(data.error_message || "Instagram no devolvió un token.");
  const longUrl = new URL("https://graph.instagram.com/access_token");
  longUrl.search = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: env.META_APP_SECRET,
    access_token: data.access_token
  }).toString();
  const longResult = await fetch(longUrl);
  const longData = await longResult.json();
  if (!longResult.ok || !longData.access_token) throw new Error(longData.error?.message || "No se pudo extender el token.");
  return { access_token: longData.access_token, token_type: longData.token_type || "bearer", expires_in: Number(longData.expires_in || 0), created_at: Date.now() };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true, service: "rutacartero-meta-oauth" });

    if (request.method === "GET" && url.pathname === "/auth/instagram/start") {
      if (!env.META_APP_ID || !env.PUBLIC_BASE_URL) return json({ error: "Falta configurar META_APP_ID o PUBLIC_BASE_URL." }, 503);
      const state = crypto.randomUUID() + crypto.randomUUID();
      const auth = new URL("https://www.instagram.com/oauth/authorize");
      auth.search = new URLSearchParams({ client_id: env.META_APP_ID, redirect_uri: redirectUri(env), response_type: "code", scope: SCOPES, state }).toString();
      return response(null, 302, { location: auth.toString(), "set-cookie": `${STATE_COOKIE}=${encodeURIComponent(state)}; Path=/auth/instagram; HttpOnly; Secure; SameSite=Lax; Max-Age=600` });
    }

    if (request.method === "GET" && url.pathname === "/auth/instagram/callback") {
      const state = url.searchParams.get("state") || "";
      const expected = cookieValue(request, STATE_COOKIE);
      const code = url.searchParams.get("code") || "";
      if (!state || !constantTimeEqual(state, expected)) return response("La autorización no coincide con la sesión iniciada. Volvé a empezar desde /auth/instagram/start.", 400);
      if (url.searchParams.has("error")) return response("Instagram no autorizó la conexión. Volvé a iniciar el proceso desde RutaCartero Studio.", 400);
      if (!code || !env.META_APP_SECRET || !env.TOKEN_STORE) return response("Falta el código o la configuración segura del Worker.", 503);
      try {
        const token = await exchangeCode(code, env);
        await env.TOKEN_STORE.put(TOKEN_KEY, JSON.stringify(token), { expirationTtl: Math.max(token.expires_in || 5184000, 3600) });
        return response("Instagram quedó conectado con RutaCartero Studio. Podés cerrar esta pestaña.", 200, { "content-type": "text/plain; charset=utf-8", "set-cookie": `${STATE_COOKIE}=; Path=/auth/instagram; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
      } catch (error) {
        return response(`No se pudo terminar la conexión con Instagram: ${String(error.message || "error de autorización").slice(0, 300)}`, 502);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/instagram/token") {
      const supplied = request.headers.get("authorization") || "";
      if (!env.ACTION_API_KEY || !constantTimeEqual(supplied, `Bearer ${env.ACTION_API_KEY}`)) return json({ error: "No autorizado." }, 401);
      if (!env.TOKEN_STORE) return json({ error: "Falta el almacenamiento seguro." }, 503);
      const token = await env.TOKEN_STORE.get(TOKEN_KEY);
      return token ? response(token, 200, { "content-type": "application/json; charset=utf-8" }) : json({ error: "Instagram todavía no está conectado." }, 404);
    }

    return response("No encontrado", 404);
  }
};
