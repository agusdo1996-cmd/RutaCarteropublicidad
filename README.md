# RutaCartero: publicación diaria

GitHub Actions ejecuta el flujo todos los días a las 09:00 de Buenos Aires. Genera un Reel vertical original con animación, voz argentina Elena y música, y lo publica en Instagram **@rutacartero** usando la integración oficial de Meta configurada en Cloudflare. La computadora no necesita estar encendida.

La publicación usa el secreto de Actions `ACTION_API_KEY`; la clave no se guarda en este repositorio. El Worker de Cloudflare conserva de forma segura el acceso de Instagram. Si el informe semanal de tendencias no está disponible o no se puede verificar, el generador hace una pieza original y lo registra en `build/brief.json`.

## Ejecución manual

En GitHub, abrí **Actions → Publicar Reel diario de RutaCartero → Run workflow**. La opción de publicar está desactivada inicialmente; activala solo cuando quieras que esa ejecución manual publique el Reel.

Cada ejecución guarda el video, la descripción y el enlace de publicación como artefacto durante 14 días. Revisá ese resultado desde la ejecución de Actions.

## Desarrollo local

Se requiere Node.js 22 o posterior. Ejecutá `npm ci` y `npm run generate`. El resultado queda en `build/`; no se publica localmente salvo que `PUBLISH_ENABLED=true` y exista `ACTION_API_KEY` en el entorno.
