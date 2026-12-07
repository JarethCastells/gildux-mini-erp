import { db } from './db.js';

export const DEFAULT_TEMPLATE_STRINGS = {
  pedido_listo:
    'Hola {{cliente}}, ¡excelentes noticias! Tu pedido #{{folio}} en GILDUX Restoration Gallery ya tiene piezas listas para recoger en {{sucursal}}{{piezas}}. Te esperamos en horario de atención. ¡Gracias por tu preferencia!',
  entrega_parcial:
    'Hola {{cliente}}, confirmamos la entrega parcial de tu pedido #{{folio}}. Tu ticket sigue abierto mientras finalizamos tus piezas pendientes en Taller Central. — GILDUX Restoration Gallery',
  solicitar_tiempo:
    'Hola {{cliente}}, te escribimos de GILDUX Restoration Gallery respecto a tu pedido #{{folio}}. Para garantizar un acabado artesanal impecable en tus piezas, necesitamos {{dias}} días hábiles adicionales de trabajo en nuestro Taller Central. ¿Nos confirmas si estás de acuerdo? Agradecemos mucho tu comprensión.',
  gracias_preferencia:
    'Hola {{cliente}}, tu pedido #{{folio}} ha sido entregado por completo y cerrado. ¡Muchas gracias por confiar tus piezas a GILDUX Restoration Gallery! Esperamos verte pronto.',
  guia_envio:
    'Hola {{cliente}}, tu envío de GILDUX Restoration Gallery (Pedido #{{folio}}) ya cuenta con número de guía {{paqueteria}}: {{guia}}. Puedes rastrearlo directamente con la paquetería. ¡Gracias por tu preferencia!'
};

export function renderMessageTemplate(templateKey, vars = {}) {
  const settings = getSettingsMap();
  const raw = settings[`tpl_${templateKey}`] || DEFAULT_TEMPLATE_STRINGS[templateKey];
  if (!raw) return null;
  const piecesPart = vars.readyItems ? ` (${vars.readyItems})` : '';
  return raw
    .replaceAll('{{cliente}}', vars.customerName || 'Cliente')
    .replaceAll('{{folio}}', vars.folio || '')
    .replaceAll('{{sucursal}}', vars.pickupBranchName || 'tu sucursal GILDUX')
    .replaceAll('{{piezas}}', piecesPart)
    .replaceAll('{{dias}}', String(vars.extraDays || 2))
    .replaceAll('{{paqueteria}}', vars.carrier || 'Paquetería')
    .replaceAll('{{guia}}', vars.trackingNumber || '');
}

export const MESSAGE_TEMPLATES = {
  pedido_listo: (vars) => renderMessageTemplate('pedido_listo', vars),
  entrega_parcial: (vars) => renderMessageTemplate('entrega_parcial', vars),
  solicitar_tiempo: (vars) => renderMessageTemplate('solicitar_tiempo', vars),
  gracias_preferencia: (vars) => renderMessageTemplate('gracias_preferencia', vars),
  guia_envio: (vars) => renderMessageTemplate('guia_envio', vars),
  alerta_interna: ({ folio, customerName, reason }) =>
    `[ALERTA GILDUX] Pedido #${folio} (${customerName}): ${reason}. ¿Qué procede? Puedes solicitar más tiempo al cliente o priorizar su terminación en Taller Juriquilla.`
};

export function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

export async function checkOpenWaHealth(customUrl, customApiKey) {
  const settings = getSettingsMap();
  const baseUrl = (customUrl ?? settings.openwa_url ?? '').trim().replace(/\/$/, '');
  const apiKey = customApiKey ?? settings.openwa_api_key ?? '';
  const sessionName = settings.openwa_session || 'gildux-qro-main';

  if (!baseUrl) {
    return {
      reachable: false,
      enabled: settings.openwa_enabled === 'true',
      sessionName,
      latencyMs: 0,
      detail: 'No hay URL de servidor OpenWA configurada.'
    };
  }

  const start = Date.now();
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['api_key'] = apiKey;
    const res = await fetch(`${baseUrl}/getConnectionState`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ args: {} }),
      signal: AbortSignal.timeout(3500)
    });
    const latencyMs = Date.now() - start;
    let bodyText = '';
    try {
      bodyText = await res.text();
    } catch {
      bodyText = '';
    }
    return {
      reachable: res.ok,
      enabled: settings.openwa_enabled === 'true',
      sessionName,
      statusCode: res.status,
      latencyMs,
      detail: res.ok
        ? `Conexión activa con OpenWA (${latencyMs} ms). ${bodyText.slice(0, 120)}`
        : `Servidor respondió HTTP ${res.status} (${latencyMs} ms). Verifica API Key o sesión.`
    };
  } catch (err) {
    return {
      reachable: false,
      enabled: settings.openwa_enabled === 'true',
      sessionName,
      latencyMs: Date.now() - start,
      detail: `No se pudo conectar a ${baseUrl} (${err.name === 'TimeoutError' ? 'tiempo agotado' : 'servidor fuera de línea'}). El respaldo por enlace WhatsApp Web sigue activo.`
    };
  }
}

export async function dispatchNotification({
  orderId = null,
  orderFolio = '',
  recipientType = 'cliente',
  recipientName,
  channel, // 'whatsapp' | 'email'
  destination,
  templateKey = 'custom',
  message
}) {
  const settings = getSettingsMap();
  let status = 'enviado';
  let provider = channel === 'whatsapp' ? 'whatsapp_web_link' : 'email_gateway_log';
  let externalResponse = null;

  // Attempt OpenWA dispatch if enabled and channel is whatsapp
  if (channel === 'whatsapp' && settings.openwa_enabled === 'true' && settings.openwa_url) {
    try {
      const cleanPhone = destination.replace(/\D/g, '');
      const chatId = cleanPhone.endsWith('@c.us') ? cleanPhone : `${cleanPhone}@c.us`;
      const headers = { 'Content-Type': 'application/json' };
      if (settings.openwa_api_key) {
        headers['api_key'] = settings.openwa_api_key;
      }
      const res = await fetch(`${settings.openwa_url.replace(/\/$/, '')}/sendText`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          args: {
            to: chatId,
            content: message
          }
        }),
        signal: AbortSignal.timeout(4000)
      });
      if (res.ok) {
        provider = 'openwa';
        status = 'enviado_openwa';
        externalResponse = await res.text();
      } else {
        provider = 'openwa_fallback';
        status = 'pendiente_openwa';
      }
    } catch {
      provider = 'openwa_offline_fallback';
      status = 'registrado_con_enlace_wa';
    }
  }

  const createdAt = new Date().toISOString();
  const info = db.prepare(`
    INSERT INTO notifications (
      order_id, order_folio, recipient_type, recipient_name,
      channel, destination, template_key, message, status, provider, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    orderFolio,
    recipientType,
    recipientName,
    channel,
    destination,
    templateKey,
    message,
    status,
    provider,
    createdAt
  );

  const cleanPhone = (destination || '').replace(/\D/g, '');
  const whatsappUrl =
    channel === 'whatsapp' && cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
      : null;

  return {
    id: Number(info.lastInsertRowid),
    order_id: orderId,
    order_folio: orderFolio,
    recipient_type: recipientType,
    recipient_name: recipientName,
    channel,
    destination,
    template_key: templateKey,
    message,
    status,
    provider,
    created_at: createdAt,
    whatsappUrl,
    externalResponse
  };
}
