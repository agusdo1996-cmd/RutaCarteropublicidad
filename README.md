# RutaCartero en la nube

Genera un Reel vertical original con animación, voz argentina Elena y música sintetizada. Prepara el mismo video para Instagram, TikTok y X mediante Upload-Post a las 09:00 de Buenos Aires, todos los días. Facebook queda fuera hasta confirmar una página publicable.

GitHub Actions inicia el trabajo a las 07:17 de Buenos Aires. Los horarios de GitHub pueden demorarse. Si ya son las 08:55, el envío se detiene para evitar publicaciones tardías. La generación y la revisión de tendencias dependen de servicios externos. Si el informe semanal no está disponible o no se verifica, se usa comedia original.

## Configuración

1. En Upload-Post, generá una clave API desde el panel y guardala en un lugar seguro.
2. En GitHub, abrí Settings → Secrets and variables → Actions → New repository secret. Creá el secreto `UPLOAD_POST_API_KEY` con esa clave. Nunca la guardes en el repositorio.
3. En Actions, ejecutá «RutaCartero diario» con la opción de publicar desactivada. Revisá el video del archivo adjunto a la ejecución.
4. Para publicar, la cuenta de Upload-Post debe tener cuota suficiente y acceso a las redes elegidas. La cuenta actual tenía 10 cargas por mes al preparar esta configuración. La documentación indica que TikTok requiere un plan pago. No se activan compras automáticamente.

El trabajo programado intentará publicar cuando exista el secreto. El envío verifica los usuarios esperados antes de continuar y usa una clave de idempotencia por fecha. La aceptación de la programación no garantiza que cada red publique. Revisá el estado en Upload-Post después de las 09:00.

## Prueba local

Instalá Node.js 22 y ffmpeg. Ejecutá `npm ci` y `npm run generate`. El resultado queda en `build/` y no se publica salvo que se habilite explícitamente `PUBLISH_ENABLED=true` y se proporcione la clave. La voz utiliza el servicio de lectura de Microsoft Edge a través de msedge-tts y puede dejar de estar disponible.

Documentación de referencia

- https://docs.upload-post.com/api/upload-video
- https://docs.upload-post.com/api/overview/
