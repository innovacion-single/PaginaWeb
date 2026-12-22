# singlebroker.mx — sitio nuevo

Sitio estático (index.html + assets) con una función para avisos (`api/lead.js`).

## Publicar en Vercel
1. Sube esta carpeta a un repositorio de GitHub.
2. En vercel.com → Add New → Project → importa el repositorio → Deploy (no requiere configuración).
3. Para conectar el dominio: Project → Settings → Domains → agrega `singlebroker.mx` y sigue las instrucciones de DNS.

## Avisos del asistente (opcional)
Mientras no configures estas variables, el chat funciona y solo se omite el envío.
En Project → Settings → Environment Variables:

- `NOTIFY_WHATSAPP` — número que recibe todos los avisos de WhatsApp, en formato internacional sin `+` (México: 52 + 10 dígitos).
- `NOTIFY_EMAIL` — (opcional) correo que recibe todos los avisos.
- `ROUTING` — (opcional) contactos por área, si después quieres repartir los avisos, ej.:
  `{"Gastos Médicos":{"email":"gmm@singlebroker.mx","whatsapp":"5213300000000"},"Autos":{...},"default":{...}}`
- `RESEND_API_KEY` y `MAIL_FROM` — para el correo (resend.com, con el dominio verificado).
- `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE` — WhatsApp Business (Meta Cloud API).
  La plantilla debe estar aprobada en español (es_MX) con 2 variables: {{1}} área, {{2}} resumen.

Pendiente antes de publicar: cifras entre corchetes ([XX] años, clave CNSF, reseñas), fotos de artículos y aviso de privacidad.

## Sofi con IA (dudas libres)

Los datos de la cotización se piden con botones. Cuando el cliente escribe una duda, `api/sofi.js` la contesta con IA (Claude) y el chat retoma la pregunta donde iba. Las dudas también llegan en el correo del aviso.

- `ANTHROPIC_API_KEY`: clave de https://console.anthropic.com. Sin ella, Sofi responde que la duda se la pasa al asesor.
- `SOFI_MODEL` (opcional): por defecto `claude-haiku-5-5`.

Reglas de la IA: no da precios ni promete coberturas, no pide datos de salud ni bancarios, dice que es asistente virtual si se lo preguntan. Recomendado: poner un límite de gasto mensual en la consola de Anthropic.
