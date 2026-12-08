import nodemailer from 'nodemailer';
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
    'Hola {{cliente}}, tu envío de GILDUX Restoration Gallery (Pedido #{{folio}}) ya cuenta con número de guía {{paqueteria}}: {{guia}}. Puedes rastrearlo directamente con la paquetería. ¡Gracias por tu preferencia!',
  recordatorio_saldo:
    'Hola {{cliente}}, te recordamos que tu pedido #{{folio}} en GILDUX Restoration Gallery cuenta con un saldo pendiente de {{saldo}} MXN al recoger en {{sucursal}}. Puedes liquidar con tarjeta, efectivo o transferencia SPEI. ¡Te esperamos!'
};

export function renderMessageTemplate(templateKey, vars = {}) {
  const settings = getSettingsMap();
  const raw = settings[`tpl_${templateKey}`] || DEFAULT_TEMPLATE_STRINGS[templateKey];
  if (!raw) return null;
  const piecesPart = vars.readyItems ? ` (${vars.readyItems})` : '';
  const formattedBalance =
    vars.balance !== undefined && vars.balance !== null
      ? `$${Number(vars.balance).toLocaleString('es-MX', { maximumFractionDigits: 0 })}`
      : '$0';
  return raw
    .replaceAll('{{cliente}}', vars.customerName || 'Cliente')
    .replaceAll('{{folio}}', vars.folio || '')
    .replaceAll('{{sucursal}}', vars.pickupBranchName || 'tu sucursal GILDUX')
    .replaceAll('{{piezas}}', piecesPart)
    .replaceAll('{{dias}}', String(vars.extraDays || 2))
    .replaceAll('{{paqueteria}}', vars.carrier || 'Paquetería')
    .replaceAll('{{guia}}', vars.trackingNumber || '')
    .replaceAll('{{saldo}}', formattedBalance);
}

export const MESSAGE_TEMPLATES = {
  pedido_listo: (vars) => renderMessageTemplate('pedido_listo', vars),
  entrega_parcial: (vars) => renderMessageTemplate('entrega_parcial', vars),
  solicitar_tiempo: (vars) => renderMessageTemplate('solicitar_tiempo', vars),
  gracias_preferencia: (vars) => renderMessageTemplate('gracias_preferencia', vars),
  guia_envio: (vars) => renderMessageTemplate('guia_envio', vars),
  recordatorio_saldo: (vars) => renderMessageTemplate('recordatorio_saldo', vars),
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

export function getSmtpConfig(overrides = {}) {
  const settings = getSettingsMap();
  const host = (overrides.smtp_host ?? settings.smtp_host ?? process.env.SMTP_HOST ?? '').trim();
  const port = Number(overrides.smtp_port ?? settings.smtp_port ?? process.env.SMTP_PORT ?? 587) || 587;
  const user = (overrides.smtp_user ?? settings.smtp_user ?? process.env.SMTP_USER ?? '').trim();
  const pass = overrides.smtp_pass ?? settings.smtp_pass ?? process.env.SMTP_PASS ?? '';
  const from = (overrides.email_from ?? settings.email_from ?? process.env.SMTP_FROM ?? 'notificaciones@gildux.mx').trim();
  const enabledRaw = overrides.smtp_enabled ?? settings.smtp_enabled ?? process.env.SMTP_ENABLED ?? 'false';
  const enabled = String(enabledRaw) === 'true';
  const secure = port === 465 || String(overrides.smtp_secure ?? settings.smtp_secure ?? 'false') === 'true';
  return { enabled, host, port, user, pass, from, secure };
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildGilduxEmailHtml({ recipientName, orderFolio, message }) {
  const folioTag = orderFolio ? `<div style="font-size:12px;letter-spacing:2px;color:#C9A46A;text-transform:uppercase;margin-bottom:8px;">Pedido #${escapeHtml(orderFolio)}</div>` : '';
  return `
  <div style="background:#0B0A09;padding:28px 16px;font-family:'Helvetica Neue',Arial,sans-serif;color:#F5F0E6;">
    <div style="max-width:560px;margin:0 auto;background:#13110F;border:1px solid #2A241E;border-radius:14px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #2A241E;background:linear-gradient(135deg,#191512,#110F0D);">
        <div style="font-size:18px;letter-spacing:4px;color:#E3C492;font-weight:600;">GILDUX</div>
        <div style="font-size:10px;letter-spacing:2px;color:#9A8F82;text-transform:uppercase;margin-top:2px;">Restoration Gallery · Querétaro</div>
      </div>
      <div style="padding:24px;">
        ${folioTag}
        <p style="margin:0 0 12px 0;font-size:14px;color:#C9C0B5;">Estimado(a) <strong style="color:#F5F0E6;">${escapeHtml(recipientName || 'Cliente')}</strong>,</p>
        <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:#EAE3D7;white-space:pre-line;">${escapeHtml(message)}</p>
        <div style="border-top:1px solid #2A241E;padding-top:14px;font-size:11px;color:#8E8377;">
          Sucursales Querétaro: Juriquilla (Taller Central) · Plaza El Puente · Antea<br/>
          Este mensaje fue generado por el Mini ERP de GILDUX Restoration Gallery.
        </div>
      </div>
    </div>
  </div>`;
}

export async function testSmtpHealth(overrides = {}) {
  const cfg = getSmtpConfig(overrides);
  if (!cfg.host || !cfg.user || !cfg.pass) {
    return {
      reachable: false,
      enabled: cfg.enabled,
      host: cfg.host,
      port: cfg.port,
      from: cfg.from,
      latencyMs: 0,
      detail: 'Faltan credenciales SMTP (host, usuario o contraseña). Los correos se registrarán en bitácora local hasta configurar SMTP.'
    };
  }

  const start = Date.now();
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 5000
    });
    await transporter.verify();
    const latencyMs = Date.now() - start;
    return {
      reachable: true,
      enabled: cfg.enabled,
      host: cfg.host,
      port: cfg.port,
      from: cfg.from,
      latencyMs,
      detail: `Conexión SMTP verificada con ${cfg.host}:${cfg.port} (${latencyMs} ms). Listo para envío real.`
    };
  } catch (err) {
    return {
      reachable: false,
      enabled: cfg.enabled,
      host: cfg.host,
      port: cfg.port,
      from: cfg.from,
      latencyMs: Date.now() - start,
      detail: `No se pudo autenticar con ${cfg.host}:${cfg.port}: ${err.message}`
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

  // Attempt real SMTP email dispatch if enabled and configured
  if (channel === 'email') {
    const smtp = getSmtpConfig();
    if (smtp.enabled && smtp.host && smtp.user && smtp.pass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          auth: { user: smtp.user, pass: smtp.pass },
          connectionTimeout: 4500,
          greetingTimeout: 4500,
          socketTimeout: 6000
        });
        const subject = orderFolio
          ? `GILDUX Restoration Gallery · Actualización de Pedido #${orderFolio}`
          : 'GILDUX Restoration Gallery · Notificación de Servicio';
        const info = await transporter.sendMail({
          from: `"GILDUX Restoration Gallery" <${smtp.from}>`,
          to: destination,
          subject,
          text: message,
          html: buildGilduxEmailHtml({ recipientName, orderFolio, message })
        });
        provider = 'smtp';
        status = 'enviado_smtp';
        externalResponse = info.messageId || 'accepted';
      } catch (err) {
        provider = 'smtp_offline_fallback';
        status = 'error_smtp_registrado';
        externalResponse = err.message;
      }
    }
  }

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
