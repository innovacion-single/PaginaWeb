// Recibe los datos que reúne Sofi y avisa al encargado del área por correo y WhatsApp.
// Todo se configura con variables de entorno en Vercel (Settings → Environment Variables).
// Si falta alguna variable, ese aviso simplemente se omite y la página sigue funcionando.
//
// ROUTING          JSON con el contacto de cada área, por ejemplo:
//                  {"Autos":{"email":"autos@singlebroker.mx","whatsapp":"5213312345678"}, ...}
//                  Áreas posibles: Gastos Médicos, Vida y Ahorro, Autos, Hogar, Viajes, Empresas
// NOTIFY_WHATSAPP número único que recibe todos los avisos (formato internacional sin +, ej. 52 + 10 dígitos)
// NOTIFY_EMAIL     correo único que recibe todos los avisos (opcional)
// RESEND_API_KEY   clave de https://resend.com para enviar correos
// MAIL_FROM        remitente verificado, ej. "Asistente Single <asistente@singlebroker.mx>"
// WHATSAPP_TOKEN   token de la API de WhatsApp Business (Meta Cloud API)
// WHATSAPP_PHONE_ID  id del número de WhatsApp Business que envía
// WHATSAPP_TEMPLATE  nombre de la plantilla aprobada (WhatsApp exige plantilla para escribir primero)
//                    con 2 variables: {{1}} = área, {{2}} = resumen del prospecto

const FIELDS = [
  ['Nombre', 'nombre'], ['Seguro', 'tipo'], ['Para', 'paraQuien'], ['Edad / unidades', 'edad'],
  ['C.P.', 'cp'], ['Póliza actual', 'polizaDet'], ['Vence', 'vence'], ['Quiere contratar', 'urgencia'],
  ['Le importa más', 'prioridad'], ['WhatsApp', 'whats'], ['Correo', 'correo'], ['Horario', 'horario'],
  ['Dudas que preguntó', 'dudas'], ['Mensaje', 'mensaje'], ['Origen', 'origen']
];
const PRIORITY_COLORS = { Alta: '#C62828', Media: '#E8A317', Baja: '#5B6B85' };

const clean = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').slice(0, n || 200);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const area = clean(body.area) || 'Seguros';
  const lines = FIELDS.map(([label, key]) => [label, clean(body[key], key === 'dudas' || key === 'mensaje' ? 700 : 200) || '—']);
  if (!body.polizaDet && body.poliza) lines[5][1] = body.poliza.startsWith('No') ? 'No tiene' : 'Sí';
  if (!body.polizaDet) lines[6][1] = 'No aplica';
  const prioridad = ['Alta', 'Media', 'Baja'].includes(body.prioridadLead) ? body.prioridadLead : 'Media';
  const venceTxt = body.vence && body.vence !== 'No lo sé' ? ' · su póliza vence ' + clean(body.vence).toLowerCase() : '';
  const shown = lines.filter(([, v]) => v !== '—' && v !== 'No aplica');
  const subject = 'Prioridad ' + prioridad.toLowerCase() + ' · ' + area + ' · ' + lines[0][1] + venceTxt;

  let routing = {};
  try { routing = JSON.parse(process.env.ROUTING || '{}'); } catch (e) { routing = {}; }
  const to = Object.assign({}, routing[area] || routing.default || {});
  // NOTIFY_WHATSAPP: si está definido, TODOS los avisos de WhatsApp van a ese número
  if (process.env.NOTIFY_WHATSAPP) to.whatsapp = process.env.NOTIFY_WHATSAPP;
  if (process.env.NOTIFY_EMAIL) to.email = process.env.NOTIFY_EMAIL;
  const results = {};

  // Botones para contactar al cliente directo desde el correo
  const digits = String(body.whats || '').replace(/\D/g, '');
  const waNumber = digits.length === 10 ? '52' + digits : digits;
  const firstName = clean(body.nombre).split(' ')[0] || '';
  const waText = encodeURIComponent('Hola ' + firstName + ', te escribo de Single Broker. Recibimos tu solicitud de cotización de ' + (clean(body.tipo) || 'seguro').toLowerCase() + '.');
  const waLink = waNumber ? 'https://wa.me/' + waNumber + '?text=' + waText : '';
  const mail = clean(body.correo);
  const mailLink = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)
    ? 'mailto:' + mail + '?subject=' + encodeURIComponent('Tu cotización de ' + (clean(body.tipo) || 'seguro') + ' · Single Broker') + '&body=' + encodeURIComponent('Hola ' + firstName + ',\n\n')
    : '';
  const btn = (href, label, bg, color) => href
    ? '<a href="' + href + '" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:999px;background:' + bg + ';color:' + color + ';font-family:sans-serif;font-size:14px;font-weight:700;text-decoration:none">' + label + '</a>'
    : '';
  const buttons = btn(waLink, 'Escribirle por WhatsApp', '#25D366', '#FFFFFF') + btn(mailLink, 'Responderle por correo', '#0C1E42', '#FFFFFF');

  // Correo
  if (process.env.RESEND_API_KEY && process.env.MAIL_FROM && to.email) {
    const html = '<p style="margin:0 0 8px"><span style="display:inline-block;padding:5px 12px;border-radius:999px;background:' + PRIORITY_COLORS[prioridad] + ';color:#FFFFFF;font-family:sans-serif;font-size:13px;font-weight:700">Prioridad ' + prioridad.toLowerCase() + '</span></p>' +
      '<h2 style="font-family:sans-serif;color:#0C1E42;margin-top:0">Nuevo prospecto de ' + area + '</h2>' +
      '<table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">' +
      shown.map(([k, v]) => '<tr><td style="padding:6px 16px 6px 0;color:#5B6B85">' + k + '</td><td style="padding:6px 0">' + v + '</td></tr>').join('') +
      '</table>' + (buttons ? '<div style="margin:20px 0 4px">' + buttons + '</div>' : '') + '<p style="font-family:sans-serif;font-size:13px;color:#5B6B85">Generado por el asistente de singlebroker.mx</p>';
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to.email], subject, html })
    });
    results.email = r.ok;
  }

  // WhatsApp
  if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TEMPLATE && to.whatsapp) {
    const resumen = 'Prioridad ' + prioridad.toLowerCase() + ' · ' + shown.map(([k, v]) => k + ': ' + v).join(' · ');
    const r = await fetch('https://graph.facebook.com/v21.0/' + process.env.WHATSAPP_PHONE_ID + '/messages', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.WHATSAPP_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to.whatsapp,
        type: 'template',
        template: {
          name: process.env.WHATSAPP_TEMPLATE,
          language: { code: 'es_MX' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: area }, { type: 'text', text: resumen }] }]
        }
      })
    });
    results.whatsapp = r.ok;
  }

  // Si no se pudo avisar a nadie, se responde error para que la página ofrezca llamar
  const sent = Object.values(results).some(Boolean);
  return res.status(sent ? 200 : 503).json({ ok: sent, results });
}
