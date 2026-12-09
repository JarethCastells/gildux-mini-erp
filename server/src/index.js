import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { db, dbPath, initDatabase, recalcOrderStatus, getNextFolio, hashPassword, verifyPassword } from './db.js';
import { dispatchNotification, getSettingsMap, checkOpenWaHealth, testSmtpHealth, MESSAGE_TEMPLATES, DEFAULT_TEMPLATE_STRINGS } from './notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

initDatabase();

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(cors());
app.use(express.json({ limit: '12mb' }));

// Static disk storage for Before/After workshop photos
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const connectedClients = new Map();

function broadcast(type, payload) {
  const data = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(data);
    }
  }
}

function recordAudit({ req, action, entityType, entityRef = '', summary, branchId }) {
  const role = req?.headers?.['x-actor-role'] || 'administrador';
  const bId = branchId || req?.headers?.['x-actor-branch'] || 'juriquilla';
  const branch = db.prepare('SELECT short_name, manager_name FROM branches WHERE id = ?').get(bId);
  const roleLabels = {
    administrador: 'Administrador GILDUX',
    taller: branch?.manager_name || 'Maestro de Taller',
    recepcion: branch?.manager_name || 'Recepción Sucursal'
  };
  const actorName = req?.headers?.['x-actor-name'] || roleLabels[role] || 'Equipo GILDUX';
  const now = new Date().toISOString();

  const info = db.prepare(`
    INSERT INTO audit_logs (actor_role, actor_name, branch_id, action, entity_type, entity_ref, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(role, actorName, bId, action, entityType, entityRef, summary, now);

  const entry = {
    id: Number(info.lastInsertRowid),
    actor_role: role,
    actor_name: actorName,
    branch_id: bId,
    branch_name: branch?.short_name || bId,
    action,
    entity_type: entityType,
    entity_ref: entityRef,
    summary,
    created_at: now
  };
  broadcast('audit:new', entry);
  return entry;
}

function getPresenceSummary() {
  const counts = {};
  for (const meta of connectedClients.values()) {
    const b = meta.branchId || 'juriquilla';
    counts[b] = (counts[b] || 0) + 1;
  }
  return counts;
}

wss.on('connection', (ws) => {
  const clientId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  connectedClients.set(clientId, { branchId: 'juriquilla' });

  ws.send(JSON.stringify({
    type: 'connected',
    payload: { clientId, presence: getPresenceSummary() },
    timestamp: new Date().toISOString()
  }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'presence:branch' && msg.branchId) {
        connectedClients.set(clientId, { branchId: msg.branchId });
        broadcast('presence:update', getPresenceSummary());
      }
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    connectedClients.delete(clientId);
    broadcast('presence:update', getPresenceSummary());
  });
});

// Helper: hydrate orders with items and branch names
function hydrateOrders(whereClause = '', params = []) {
  const branches = db.prepare('SELECT * FROM branches').all();
  const branchMap = Object.fromEntries(branches.map((b) => [b.id, b]));

  const orders = db
    .prepare(`SELECT * FROM orders ${whereClause} ORDER BY created_at DESC`)
    .all(...params);

  const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  const photosStmt = db.prepare('SELECT * FROM item_photos WHERE item_id = ? ORDER BY created_at ASC');
  const paymentsStmt = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC');

  return orders.map((order) => {
    const items = itemsStmt.all(order.id).map((it) => {
      let qcChecks = {};
      try {
        qcChecks = JSON.parse(it.qc_checks_json || '{}');
      } catch {
        qcChecks = {};
      }
      return {
        ...it,
        qc_checks: qcChecks,
        current_branch_name: branchMap[it.current_branch_id]?.short_name || it.current_branch_id,
        photos: photosStmt.all(it.id)
      };
    });
    const payments = paymentsStmt.all(order.id).map((p) => ({
      ...p,
      branch_name: branchMap[p.received_branch_id]?.short_name || p.received_branch_id
    }));
    const deliveredCount = items.filter((i) => i.status === 'entregado').length;
    const readyCount = items.filter((i) => i.status === 'listo_entrega').length;
    const inWorkshopCount = items.filter((i) => i.status === 'en_taller').length;

    return {
      ...order,
      origin_branch_name: branchMap[order.origin_branch_id]?.short_name || order.origin_branch_id,
      pickup_branch_name: branchMap[order.pickup_branch_id]?.short_name || order.pickup_branch_id,
      items,
      payments,
      metrics: {
        total_items: items.length,
        delivered_items: deliveredCount,
        pending_items: items.length - deliveredCount,
        ready_items: readyCount,
        in_workshop_items: inWorkshopCount
      }
    };
  });
}

function computeAlerts() {
  const settings = getSettingsMap();
  const staleHours = parseInt(settings.stale_hours_threshold || '24', 10);
  const now = Date.now();
  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrowStr = new Date(now + 24 * 3600 * 1000).toISOString().slice(0, 10);

  const openOrders = hydrateOrders("WHERE status IN ('abierto', 'entrega_parcial')");
  const alerts = [];

  for (const order of openOrders) {
    const hoursSinceActivity = (now - new Date(order.last_activity_at).getTime()) / (3600 * 1000);
    const isOverdue = order.due_date < todayStr;
    const isDueSoon = order.due_date >= todayStr && order.due_date <= tomorrowStr;
    const stuckAtReception = order.items.some((i) => i.status === 'recibido_sucursal');
    const allRemainingReady =
      order.metrics.pending_items > 0 && order.metrics.ready_items === order.metrics.pending_items;

    if (isOverdue) {
      alerts.push({
        id: `overdue-${order.id}`,
        severity: 'critica',
        type: 'vencido',
        orderId: order.id,
        folio: order.folio,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        customerEmail: order.customer_email,
        originBranch: order.origin_branch_name,
        dueDate: order.due_date,
        title: `Pedido #${order.folio} vencido (${order.due_date})`,
        message: `Te falta realizar/entregar este pedido de ${order.customer_name}. ¿Qué procede? Puedes mandar mensaje al cliente para pedir más tiempo o priorizarlo en Taller Juriquilla.`
      });
    } else if (hoursSinceActivity >= staleHours) {
      alerts.push({
        id: `stale-${order.id}`,
        severity: 'alta',
        type: 'sin_atender',
        orderId: order.id,
        folio: order.folio,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        customerEmail: order.customer_email,
        originBranch: order.origin_branch_name,
        dueDate: order.due_date,
        title: `Pedido #${order.folio} sin actualización (${Math.floor(hoursSinceActivity)}h)`,
        message: stuckAtReception
          ? `Las piezas siguen en recepción (${order.origin_branch_name}) sin enviarse al Taller Central Juriquilla. ¿Se programa traslado hoy o se avisa al cliente?`
          : `Han pasado más de ${staleHours}h sin actualización en el pedido de ${order.customer_name}. ¿Qué procede?`
      });
    } else if (isDueSoon && !allRemainingReady) {
      alerts.push({
        id: `duesoon-${order.id}`,
        severity: 'media',
        type: 'por_vencer',
        orderId: order.id,
        folio: order.folio,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        customerEmail: order.customer_email,
        originBranch: order.origin_branch_name,
        dueDate: order.due_date,
        title: `Entrega próxima para #${order.folio} (${order.due_date})`,
        message: `Faltan ${order.metrics.pending_items - order.metrics.ready_items} pieza(s) por llegar a ${order.pickup_branch_name}. Confirma estatus con Taller Juriquilla o solicita extensión al cliente.`
      });
    }

    if (allRemainingReady) {
      alerts.push({
        id: `ready-${order.id}`,
        severity: 'info',
        type: 'listo_notificar',
        orderId: order.id,
        folio: order.folio,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        customerEmail: order.customer_email,
        originBranch: order.pickup_branch_name,
        dueDate: order.due_date,
        title: `Pedido #${order.folio} listo para recoger`,
        message: `Todas las piezas pendientes de ${order.customer_name} ya están en ${order.pickup_branch_name}. Envía notificación de "Tu pedido ya está listo".`
      });
    }
  }

  return alerts;
}

// ---------- REST API ROUTES ----------

app.get('/api/health', (_req, res) => {
  let dbMode = 'unknown';
  let tablesCount = 0;
  let ordersCount = 0;
  let branchesCount = 0;
  try {
    const jm = db.prepare('PRAGMA journal_mode').get();
    dbMode = String(jm?.journal_mode || 'unknown').toLowerCase();
    tablesCount = db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get()?.c || 0;
    ordersCount = db.prepare('SELECT COUNT(*) AS c FROM orders').get()?.c || 0;
    branchesCount = db.prepare('SELECT COUNT(*) AS c FROM branches').get()?.c || 0;
  } catch {
    // ignore
  }
  res.json({
    ok: true,
    service: 'gildux-mini-erp',
    version: '1.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    dbMode,
    tablesCount,
    ordersCount,
    branchesCount,
    time: new Date().toISOString()
  });
});

// Authentication & Staff Accounts
function getSessionUser(req) {
  const auth = req.headers.authorization || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const token = bearer || String(req.query?.token || '').trim();
  if (!token) return null;
  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  if (session.expires_at < new Date().toISOString()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  const user = db.prepare('SELECT id, email, name, role, branch_id, is_active FROM users WHERE id = ?').get(session.user_id);
  if (!user || !user.is_active) return null;
  const branch = db.prepare('SELECT short_name, has_workshop FROM branches WHERE id = ?').get(user.branch_id);
  return {
    ...user,
    branch_name: branch?.short_name || user.branch_id,
    has_workshop: Boolean(branch?.has_workshop)
  };
}

function requireAuth(req, res, next) {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Autenticación requerida. Inicia sesión para continuar.' });
  req.user = user;
  next();
}

function requireRole(allowedRoles) {
  return (req, res, next) => {
    const user = getSessionUser(req);
    if (!user) return res.status(401).json({ error: 'Autenticación requerida.' });
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: `Acceso denegado: tu rol (${user.role}) no tiene permiso para esta acción.` });
    }
    req.user = user;
    next();
  };
}

const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_FAILS = 8;
const loginAttempts = new Map();

app.post('/api/auth/login', (req, res) => {
  const { email = '', password = '' } = req.body || {};
  const normEmail = String(email).trim().toLowerCase();
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const rateKey = `${clientIp}::${normEmail}`;
  const nowMs = Date.now();
  const bucket = loginAttempts.get(rateKey);
  if (bucket && nowMs - bucket.firstAt < LOGIN_WINDOW_MS && bucket.count >= LOGIN_MAX_FAILS) {
    return res.status(429).json({
      error: 'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentar.'
    });
  }

  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?) AND is_active = 1').get(normEmail);
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    if (!bucket || nowMs - bucket.firstAt >= LOGIN_WINDOW_MS) {
      loginAttempts.set(rateKey, { count: 1, firstAt: nowMs });
    } else {
      bucket.count += 1;
    }
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  loginAttempts.delete(rateKey);

  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    token,
    user.id,
    now.toISOString(),
    expiresAt
  );

  const branch = db.prepare('SELECT short_name, has_workshop FROM branches WHERE id = ?').get(user.branch_id);
  const safeUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    branch_id: user.branch_id,
    branch_name: branch?.short_name || user.branch_id,
    has_workshop: Boolean(branch?.has_workshop)
  };

  recordAudit({
    req: { headers: { 'x-actor-role': user.role, 'x-actor-branch': user.branch_id, 'x-actor-name': user.name } },
    action: 'inicio_sesion',
    entityType: 'sesion',
    entityRef: user.email,
    summary: `Inició sesión como ${user.role} en ${safeUser.branch_name}.`,
    branchId: user.branch_id
  });

  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sesión no válida o expirada.' });
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { current_password = '', new_password = '' } = req.body || {};
  if (String(new_password).length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row || !verifyPassword(String(current_password), row.password_hash)) {
    return res.status(400).json({ error: 'Tu contraseña actual es incorrecta.' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(new_password)), req.user.id);
  recordAudit({
    req,
    action: 'cambio_contrasena',
    entityType: 'usuario',
    entityRef: req.user.email,
    summary: `Actualizó su contraseña de acceso.`,
    branchId: req.user.branch_id
  });
  res.json({ ok: true });
});

app.get('/api/users', requireRole(['administrador']), (_req, res) => {
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));
  const rows = db.prepare('SELECT id, email, name, role, branch_id, is_active, created_at FROM users ORDER BY id ASC').all();
  res.json(rows.map((u) => ({ ...u, is_active: Boolean(u.is_active), branch_name: branches[u.branch_id] || u.branch_id })));
});

app.post('/api/users', requireRole(['administrador']), (req, res) => {
  const { email, name, password, role = 'recepcion', branch_id = 'plaza-el-puente' } = req.body || {};
  if (!email || !name || !password || String(password).length < 6) {
    return res.status(400).json({ error: 'Correo, nombre y contraseña (mín. 6 caracteres) son requeridos.' });
  }
  try {
    const now = new Date().toISOString();
    const effectiveBranch = role === 'taller' ? 'juriquilla' : branch_id;
    const info = db.prepare(`
      INSERT INTO users (email, name, role, branch_id, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(email.trim().toLowerCase(), name.trim(), role, effectiveBranch, hashPassword(String(password)), now);
    const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(effectiveBranch);
    res.status(201).json({
      id: Number(info.lastInsertRowid),
      email: email.trim().toLowerCase(),
      name: name.trim(),
      role,
      branch_id: effectiveBranch,
      branch_name: branch?.short_name || effectiveBranch,
      is_active: true,
      created_at: now
    });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo.' });
    }
    return res.status(500).json({ error: err.message });
  }
});

app.patch('/api/users/:id', requireRole(['administrador']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Usuario no encontrado.' });
  if (id === req.user.id && req.body?.is_active === false) {
    return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta de administrador.' });
  }

  const nextRole = req.body?.role ?? existing.role;
  const nextBranch = nextRole === 'taller' ? 'juriquilla' : (req.body?.branch_id ?? existing.branch_id);
  const nextActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;
  const nextHash =
    req.body?.new_password && String(req.body.new_password).length >= 6
      ? hashPassword(String(req.body.new_password))
      : existing.password_hash;

  db.prepare('UPDATE users SET role = ?, branch_id = ?, is_active = ?, password_hash = ? WHERE id = ?').run(
    nextRole,
    nextBranch,
    nextActive,
    nextHash,
    id
  );
  if (!nextActive) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }
  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(nextBranch);
  recordAudit({
    req,
    action: 'usuario_actualizado',
    entityType: 'usuario',
    entityRef: existing.email,
    summary: `Actualizó cuenta ${existing.email} (rol=${nextRole}, activo=${Boolean(nextActive)}).`,
    branchId: req.user.branch_id
  });
  res.json({
    id,
    email: existing.email,
    name: existing.name,
    role: nextRole,
    branch_id: nextBranch,
    branch_name: branch?.short_name || nextBranch,
    is_active: Boolean(nextActive),
    created_at: existing.created_at
  });
});

// Branches
app.get('/api/branches', (_req, res) => {
  const branches = db.prepare('SELECT * FROM branches ORDER BY has_workshop DESC, name ASC').all();
  const items = db.prepare("SELECT current_branch_id, status FROM order_items WHERE status != 'entregado'").all();
  const presence = getPresenceSummary();

  const enriched = branches.map((b) => ({
    ...b,
    has_workshop: Boolean(b.has_workshop),
    receives_shipments: Boolean(b.receives_shipments),
    active_items_count: items.filter((i) => i.current_branch_id === b.id).length,
    online_sessions: presence[b.id] || 0
  }));
  res.json(enriched);
});

app.patch('/api/branches/:id', requireRole(['administrador']), (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM branches WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Sucursal no encontrada' });

  const { name, short_name, address, phone, whatsapp, hours, manager_name } = req.body;
  db.prepare(`
    UPDATE branches
    SET name = ?, short_name = ?, address = ?, phone = ?, whatsapp = ?, hours = ?, manager_name = ?
    WHERE id = ?
  `).run(
    name ?? existing.name,
    short_name ?? existing.short_name,
    address ?? existing.address,
    phone ?? existing.phone,
    whatsapp ?? existing.whatsapp,
    hours ?? existing.hours,
    manager_name ?? existing.manager_name,
    id
  );

  const updated = db.prepare('SELECT * FROM branches WHERE id = ?').get(id);
  broadcast('branch:updated', updated);
  res.json(updated);
});

// Orders
app.get('/api/orders', (req, res) => {
  const { status, branch, q } = req.query;
  let orders = hydrateOrders();

  if (status && status !== 'todos') {
    orders = orders.filter((o) => o.status === status);
  }
  if (branch && branch !== 'todas') {
    orders = orders.filter(
      (o) =>
        o.origin_branch_id === branch ||
        o.pickup_branch_id === branch ||
        o.items.some((i) => i.current_branch_id === branch && i.status !== 'entregado')
    );
  }
  if (q) {
    const term = String(q).toLowerCase();
    orders = orders.filter(
      (o) =>
        o.folio.toLowerCase().includes(term) ||
        o.customer_name.toLowerCase().includes(term) ||
        o.customer_phone.toLowerCase().includes(term) ||
        o.items.some(
          (i) =>
            i.item_name.toLowerCase().includes(term) ||
            i.brand.toLowerCase().includes(term)
        )
    );
  }

  res.json(orders);
});

app.get('/api/orders/folio/:folio', (req, res) => {
  const folio = req.params.folio.replace(/^#/, '').trim();
  const list = hydrateOrders('WHERE folio = ?', [folio]);
  if (list.length === 0) return res.status(404).json({ error: 'Pedido no encontrado' });
  res.json(list[0]);
});

app.get('/api/orders/:id/timeline', (req, res) => {
  const id = Number(req.params.id);
  const order = hydrateOrders('WHERE id = ?', [id])[0];
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

  const events = [
    {
      id: `created-${order.id}`,
      type: 'creacion',
      title: `Ticket #${order.folio} creado (${order.source === 'web' ? 'Portal Web' : 'Mostrador'})`,
      detail: `Recibido en ${order.origin_branch_name} con ${order.items.length} artículo(s) · Entrega promesa: ${order.due_date}.`,
      timestamp: order.created_at
    }
  ];

  for (const p of order.payments || []) {
    events.push({
      id: `pay-${p.id}`,
      type: 'pago',
      title: `Pago registrado ($${p.amount} · ${p.method})`,
      detail: `${p.branch_name}${p.note ? ` — ${p.note}` : ''}`,
      timestamp: p.created_at
    });
  }

  const notifs = db
    .prepare('SELECT * FROM notifications WHERE order_id = ? OR order_folio = ? ORDER BY created_at DESC')
    .all(order.id, order.folio);
  for (const n of notifs) {
    events.push({
      id: `notif-${n.id}`,
      type: 'notificacion',
      title: `Notificación ${String(n.channel).toUpperCase()} (${n.template_key})`,
      detail: n.message,
      timestamp: n.created_at
    });
  }

  const audits = db
    .prepare('SELECT * FROM audit_logs WHERE entity_ref = ? ORDER BY created_at DESC')
    .all(`#${order.folio}`);
  for (const a of audits) {
    events.push({
      id: `audit-${a.id}`,
      type: 'auditoria',
      title: `${a.actor_name} (${a.actor_role})`,
      detail: a.summary,
      timestamp: a.created_at
    });
  }

  if (order.closed_at) {
    events.push({
      id: `closed-${order.id}`,
      type: 'cierre',
      title: `Ticket #${order.folio} cerrado al 100%`,
      detail: 'Todas las prendas fueron entregadas al cliente.',
      timestamp: order.closed_at
    });
  }

  events.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  res.json(events);
});

app.post('/api/orders', (req, res) => {
  const {
    customer_name,
    customer_phone,
    customer_email = '',
    customer_instagram = '',
    origin_branch_id = 'plaza-el-puente',
    pickup_branch_id,
    due_date,
    priority = 'normal',
    source = 'mostrador',
    notes = '',
    paid_amount = 0,
    items = []
  } = req.body;

  if (!customer_name || !customer_phone || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Nombre del cliente, teléfono y al menos un artículo son requeridos.' });
  }

  const folio = getNextFolio();
  const now = new Date().toISOString();
  const defaultDue = new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const totalAmount = items.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
  const targetPickup = pickup_branch_id || origin_branch_id;

  const orderInfo = db.prepare(`
    INSERT INTO orders (
      folio, customer_name, customer_phone, customer_email, customer_instagram,
      origin_branch_id, pickup_branch_id, due_date, status, priority, source,
      notes, total_amount, paid_amount, last_activity_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'abierto', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    folio,
    customer_name.trim(),
    customer_phone.trim(),
    customer_email.trim(),
    customer_instagram.trim(),
    origin_branch_id,
    targetPickup,
    due_date || defaultDue,
    priority,
    source,
    notes,
    totalAmount,
    Number(paid_amount) || 0,
    now,
    now
  );

  const orderId = Number(orderInfo.lastInsertRowid);
  const isWorkshopOrigin = origin_branch_id === 'juriquilla';
  const initialItemStatus = isWorkshopOrigin ? 'en_taller' : 'recibido_sucursal';

  const insertItem = db.prepare(`
    INSERT INTO order_items (
      order_id, category, item_name, brand, service_type, status,
      current_branch_id, price, notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const it of items) {
    insertItem.run(
      orderId,
      it.category || 'calzado',
      it.item_name || 'Artículo sin especificar',
      it.brand || '',
      it.service_type || 'Restauración general',
      initialItemStatus,
      origin_branch_id,
      Number(it.price) || 0,
      it.notes || '',
      now
    );
  }

  if (Number(paid_amount) > 0) {
    db.prepare(`
      INSERT INTO payments (order_id, amount, method, reference, received_branch_id, note, created_at)
      VALUES (?, ?, 'tarjeta', 'ANTICIPO', ?, 'Anticipo al registrar pedido', ?)
    `).run(orderId, Number(paid_amount), origin_branch_id, now);
  }

  const created = hydrateOrders('WHERE id = ?', [orderId])[0];
  recordAudit({
    req,
    action: 'nuevo_pedido',
    entityType: 'pedido',
    entityRef: `#${created.folio}`,
    summary: `Creó pedido #${created.folio} de ${created.customer_name} con ${created.items.length} artículo(s) (${created.origin_branch_name}).`,
    branchId: origin_branch_id
  });
  broadcast('order:created', created);
  broadcast('alerts:refresh', computeAlerts());
  res.status(201).json(created);
});

app.patch('/api/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Pedido no encontrado' });

  const { due_date, priority, pickup_branch_id, notes, paid_amount, status } = req.body;
  const allowedStatuses = ['abierto', 'entrega_parcial', 'cerrado', 'cancelado'];
  const nextStatus = status && allowedStatuses.includes(status) ? status : existing.status;

  db.prepare(`
    UPDATE orders
    SET due_date = ?, priority = ?, pickup_branch_id = ?, notes = ?, paid_amount = ?, status = ?, last_activity_at = ?
    WHERE id = ?
  `).run(
    due_date ?? existing.due_date,
    priority ?? existing.priority,
    pickup_branch_id ?? existing.pickup_branch_id,
    notes ?? existing.notes,
    paid_amount !== undefined ? Number(paid_amount) : existing.paid_amount,
    nextStatus,
    new Date().toISOString(),
    id
  );

  const updated = hydrateOrders('WHERE id = ?', [id])[0];
  if (status && nextStatus !== existing.status) {
    recordAudit({
      req,
      action: nextStatus === 'abierto' ? 'pedido_reabierto' : 'estatus_pedido',
      entityType: 'pedido',
      entityRef: `#${updated.folio}`,
      summary: `Cambió estatus de pedido #${updated.folio} (${updated.customer_name}) de "${existing.status}" a "${nextStatus}".`,
      branchId: updated.pickup_branch_id
    });
  }
  broadcast('order:updated', updated);
  broadcast('alerts:refresh', computeAlerts());
  res.json(updated);
});

// Add an additional item to an existing open order
app.post('/api/orders/:id/items', (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

  const { category = 'calzado', item_name, brand = '', service_type = 'Restauración general', price = 0, notes = '' } = req.body;
  if (!item_name) return res.status(400).json({ error: 'El nombre del artículo es requerido' });

  const now = new Date().toISOString();
  const initialStatus = order.origin_branch_id === 'juriquilla' ? 'en_taller' : 'recibido_sucursal';

  db.prepare(`
    INSERT INTO order_items (
      order_id, category, item_name, brand, service_type, status,
      current_branch_id, price, notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(orderId, category, item_name, brand, service_type, initialStatus, order.origin_branch_id, Number(price) || 0, notes, now);

  const total = db.prepare('SELECT COALESCE(SUM(price), 0) as total FROM order_items WHERE order_id = ?').get(orderId).total;
  db.prepare('UPDATE orders SET total_amount = ?, last_activity_at = ? WHERE id = ?').run(total, now, orderId);
  recalcOrderStatus(orderId);

  const updated = hydrateOrders('WHERE id = ?', [orderId])[0];
  broadcast('order:updated', updated);
  broadcast('alerts:refresh', computeAlerts());
  res.status(201).json(updated);
});

// Update individual item status / location (supports partial pickups!)
app.patch('/api/items/:id', (req, res) => {
  const itemId = Number(req.params.id);
  const item = db.prepare('SELECT * FROM order_items WHERE id = ?').get(itemId);
  if (!item) return res.status(404).json({ error: 'Artículo no encontrado' });

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(item.order_id);
  const { status, current_branch_id, notes, qc_checks } = req.body;
  const nextStatus = status || item.status;

  // Automatic location tracking between branches & central workshop (Juriquilla)
  let nextBranch = current_branch_id || item.current_branch_id;
  if (!current_branch_id) {
    if (nextStatus === 'en_taller' || nextStatus === 'listo_taller') {
      nextBranch = 'juriquilla';
    } else if (nextStatus === 'listo_entrega' || nextStatus === 'entregado') {
      nextBranch = order.pickup_branch_id;
    }
  }

  const now = new Date().toISOString();
  const deliveredAt = nextStatus === 'entregado' ? (item.delivered_at || now) : null;
  const nextQcJson = qc_checks !== undefined ? JSON.stringify(qc_checks) : (item.qc_checks_json || '{}');

  db.prepare(`
    UPDATE order_items
    SET status = ?, current_branch_id = ?, notes = ?, qc_checks_json = ?, updated_at = ?, delivered_at = ?
    WHERE id = ?
  `).run(nextStatus, nextBranch, notes ?? item.notes, nextQcJson, now, deliveredAt, itemId);

  recalcOrderStatus(item.order_id);
  const updatedOrder = hydrateOrders('WHERE id = ?', [item.order_id])[0];

  recordAudit({
    req,
    action: nextStatus === 'entregado' ? 'entrega_articulo' : 'cambio_estatus',
    entityType: 'pedido',
    entityRef: `#${updatedOrder.folio}`,
    summary: `"${item.item_name}" actualizado a "${nextStatus}" (${updatedOrder.metrics.delivered_items}/${updatedOrder.metrics.total_items} entregados · ticket ${updatedOrder.status}).`,
    branchId: nextBranch
  });

  broadcast('order:updated', updatedOrder);
  broadcast('alerts:refresh', computeAlerts());
  res.json(updatedOrder);
});

// Warranty / Rework in Central Workshop Juriquilla (sin costo adicional)
app.post('/api/items/:id/warranty', (req, res) => {
  const itemId = Number(req.params.id);
  const item = db.prepare('SELECT * FROM order_items WHERE id = ?').get(itemId);
  if (!item) return res.status(404).json({ error: 'Artículo no encontrado.' });

  const reason = String(req.body?.reason || 'Revisión de garantía en Taller Central').trim();
  const now = new Date().toISOString();
  const nextCount = (Number(item.warranty_count) || 0) + 1;
  const noteAppend = `[GARANTÍA #${nextCount}] ${reason}`;
  const mergedNotes = item.notes ? `${item.notes} | ${noteAppend}` : noteAppend;

  db.prepare(`
    UPDATE order_items
    SET status = 'en_taller',
        current_branch_id = 'juriquilla',
        delivered_at = NULL,
        warranty_count = ?,
        warranty_reason = ?,
        notes = ?,
        updated_at = ?
    WHERE id = ?
  `).run(nextCount, reason, mergedNotes, now, itemId);

  recalcOrderStatus(item.order_id);
  const updatedOrder = hydrateOrders('WHERE id = ?', [item.order_id])[0];

  recordAudit({
    req,
    action: 'garantia_taller',
    entityType: 'pedido',
    entityRef: `#${updatedOrder.folio}`,
    summary: `Reingresó "${item.item_name}" por Garantía #${nextCount} (sin costo) a Taller Juriquilla: ${reason}.`,
    branchId: 'juriquilla'
  });

  broadcast('order:updated', updatedOrder);
  broadcast('alerts:refresh', computeAlerts());
  res.json(updatedOrder);
});

// Default message templates metadata
app.get('/api/templates', (_req, res) => {
  const settings = getSettingsMap();
  const resolved = {};
  for (const [k, defVal] of Object.entries(DEFAULT_TEMPLATE_STRINGS)) {
    resolved[k] = {
      key: k,
      defaultText: defVal,
      currentText: settings[`tpl_${k}`] || defVal
    };
  }
  res.json(resolved);
});

// Before & After photos per item (stored on disk in server/uploads/)
app.post('/api/items/:id/photos', (req, res) => {
  const itemId = Number(req.params.id);
  const item = db.prepare('SELECT * FROM order_items WHERE id = ?').get(itemId);
  if (!item) return res.status(404).json({ error: 'Artículo no encontrado' });

  const { stage = 'antes', data_url, caption = '', uploaded_by_branch = 'juriquilla' } = req.body;
  const match = String(data_url || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Se requiere una imagen válida (PNG, JPG o WebP).' });
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const normalizedStage = stage === 'despues' ? 'despues' : 'antes';
  const fileName = `item_${itemId}_${normalizedStage}_${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, fileName), Buffer.from(match[2], 'base64'));
  const storedUrl = `/uploads/${fileName}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO item_photos (item_id, order_id, stage, data_url, caption, uploaded_by_branch, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(itemId, item.order_id, normalizedStage, storedUrl, caption.trim(), uploaded_by_branch, now);

  db.prepare('UPDATE orders SET last_activity_at = ? WHERE id = ?').run(now, item.order_id);
  const updatedOrder = hydrateOrders('WHERE id = ?', [item.order_id])[0];
  broadcast('order:updated', updatedOrder);
  res.status(201).json(updatedOrder);
});

app.delete('/api/photos/:id', (req, res) => {
  const photoId = Number(req.params.id);
  const photo = db.prepare('SELECT * FROM item_photos WHERE id = ?').get(photoId);
  if (!photo) return res.status(404).json({ error: 'Foto no encontrada' });

  if (String(photo.data_url || '').startsWith('/uploads/')) {
    const filePath = path.join(uploadsDir, path.basename(photo.data_url));
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // ignore fs cleanup errors
      }
    }
  }

  db.prepare('DELETE FROM item_photos WHERE id = ?').run(photoId);
  const updatedOrder = hydrateOrders('WHERE id = ?', [photo.order_id])[0];
  broadcast('order:updated', updatedOrder);
  res.json(updatedOrder);
});

// Admin-only order deletion (useful for cleanup & E2E tests)
app.delete('/api/orders/:id', requireRole(['administrador']), (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

  const photos = db.prepare('SELECT data_url FROM item_photos WHERE order_id = ?').all(orderId);
  for (const ph of photos) {
    if (String(ph.data_url || '').startsWith('/uploads/')) {
      const fp = path.join(uploadsDir, path.basename(ph.data_url));
      if (fs.existsSync(fp)) {
        try { fs.unlinkSync(fp); } catch {}
      }
    }
  }

  db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
  broadcast('alerts:refresh', computeAlerts());
  res.json({ ok: true, deletedFolio: order.folio });
});

// Partial payments & balance settlement
app.post('/api/orders/:id/payments', (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

  const amount = Number(req.body.amount);
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'El monto del abono debe ser mayor a $0.' });
  }

  const { method = 'tarjeta', reference = '', received_branch_id = order.pickup_branch_id, note = '' } = req.body;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO payments (order_id, amount, method, reference, received_branch_id, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(orderId, amount, method, reference.trim(), received_branch_id, note.trim(), now);

  const totalPaid = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE order_id = ?').get(orderId).total;
  db.prepare('UPDATE orders SET paid_amount = ?, last_activity_at = ? WHERE id = ?').run(totalPaid, now, orderId);

  const updatedOrder = hydrateOrders('WHERE id = ?', [orderId])[0];
  recordAudit({
    req,
    action: 'pago_registrado',
    entityType: 'pago',
    entityRef: `#${updatedOrder.folio}`,
    summary: `Registró pago de $${amount} (${method}) para ${updatedOrder.customer_name}.`,
    branchId: received_branch_id
  });
  broadcast('order:updated', updatedOrder);
  res.status(201).json(updatedOrder);
});

// Alerts & Background Monitor Worker
const alertWorkerState = {
  intervalMinutes: 5,
  totalScans: 0,
  lastRunAt: null,
  lastAlertCount: 0,
  lastUrgentCount: 0
};

function runAlertMonitorScan(source = 'auto') {
  const alerts = computeAlerts();
  alertWorkerState.totalScans += 1;
  alertWorkerState.lastRunAt = new Date().toISOString();
  alertWorkerState.lastAlertCount = alerts.length;
  alertWorkerState.lastUrgentCount = alerts.filter((a) => a.severity === 'critica' || a.severity === 'alta').length;
  alertWorkerState.lastTrigger = source;
  broadcast('alerts:refresh', alerts);
  broadcast('worker:status', alertWorkerState);
  return { alerts, worker: alertWorkerState };
}

// Run initial scan on startup and schedule every 5 minutes
setTimeout(() => runAlertMonitorScan('startup'), 1500);
setInterval(() => runAlertMonitorScan('scheduled'), 5 * 60 * 1000);

app.get('/api/alerts', (_req, res) => {
  res.json(computeAlerts());
});

app.get('/api/system/worker-status', (_req, res) => {
  res.json(alertWorkerState);
});

app.post('/api/alerts/scan', (_req, res) => {
  const result = runAlertMonitorScan('manual');
  res.json(result);
});

app.post('/api/openwa/test', async (req, res) => {
  const { openwa_url, openwa_api_key } = req.body || {};
  const health = await checkOpenWaHealth(openwa_url, openwa_api_key);
  res.json(health);
});

app.post('/api/smtp/test', requireRole(['administrador']), async (req, res) => {
  const health = await testSmtpHealth(req.body || {});
  res.json(health);
});

// Nationwide Shipments (Paquetería Nacional -> Taller Juriquilla)
app.get('/api/shipments', (_req, res) => {
  const rows = db.prepare('SELECT * FROM shipments ORDER BY updated_at DESC').all();
  res.json(rows);
});

app.post('/api/shipments', (req, res) => {
  const {
    order_id = null,
    order_folio = '',
    customer_name,
    customer_phone = '',
    customer_instagram = '',
    direction = 'entrante',
    carrier = 'DHL',
    tracking_number,
    origin_city = '',
    destination_city = 'Querétaro — Sucursal Juriquilla (Taller Central)',
    status,
    notes = ''
  } = req.body || {};

  if (!customer_name || !tracking_number) {
    return res.status(400).json({ error: 'El nombre del cliente y el número de guía son requeridos.' });
  }

  const now = new Date().toISOString();
  const initialStatus = status || (direction === 'retorno' ? 'enviado_retorno' : 'guia_registrada');
  const info = db.prepare(`
    INSERT INTO shipments (
      order_id, order_folio, customer_name, customer_phone, customer_instagram,
      direction, carrier, tracking_number, origin_city, destination_city, status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    order_id,
    String(order_folio || '').replace(/^#/, ''),
    customer_name.trim(),
    customer_phone.trim(),
    customer_instagram.trim(),
    direction === 'retorno' ? 'retorno' : 'entrante',
    carrier,
    tracking_number.trim(),
    origin_city.trim(),
    destination_city.trim(),
    initialStatus,
    notes.trim(),
    now,
    now
  );

  const created = db.prepare('SELECT * FROM shipments WHERE id = ?').get(Number(info.lastInsertRowid));
  broadcast('shipment:created', created);
  res.status(201).json(created);
});

app.patch('/api/shipments/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM shipments WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Envío no encontrado' });

  const { status, tracking_number, carrier, notes, destination_city } = req.body || {};
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE shipments
    SET status = ?, tracking_number = ?, carrier = ?, notes = ?, destination_city = ?, updated_at = ?
    WHERE id = ?
  `).run(
    status ?? existing.status,
    tracking_number ?? existing.tracking_number,
    carrier ?? existing.carrier,
    notes ?? existing.notes,
    destination_city ?? existing.destination_city,
    now,
    id
  );

  const updated = db.prepare('SELECT * FROM shipments WHERE id = ?').get(id);
  broadcast('shipment:updated', updated);
  res.json(updated);
});

// Ledernov Products Catalog & Counter POS
app.get('/api/products', (_req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY category ASC, name ASC').all();
  res.json(rows);
});

app.patch('/api/products/:id', requireRole(['administrador']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Producto no encontrado' });

  const { stock, price } = req.body || {};
  db.prepare('UPDATE products SET stock = ?, price = ? WHERE id = ?').run(
    stock !== undefined ? Math.max(0, Number(stock)) : existing.stock,
    price !== undefined ? Math.max(0, Number(price)) : existing.price,
    id
  );
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  broadcast('products:updated', updated);
  res.json(updated);
});

app.get('/api/product-sales', (_req, res) => {
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));
  const rows = db.prepare('SELECT * FROM product_sales ORDER BY created_at DESC LIMIT 100').all();
  res.json(rows.map((s) => ({ ...s, branch_name: branches[s.branch_id] || s.branch_id })));
});

app.post('/api/product-sales', (req, res) => {
  const {
    product_id,
    quantity = 1,
    branch_id = 'juriquilla',
    order_folio = '',
    customer_name = 'Venta en Mostrador',
    payment_method = 'tarjeta'
  } = req.body || {};

  const qty = Math.max(1, Number(quantity) || 1);
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(product_id));
  if (!product) return res.status(404).json({ error: 'Producto Ledernov no encontrado.' });
  if (product.stock < qty) {
    return res.status(400).json({ error: `Stock insuficiente para ${product.name} (disponible: ${product.stock}).` });
  }

  const now = new Date().toISOString();
  const totalAmount = product.price * qty;

  db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(qty, product.id);
  const info = db.prepare(`
    INSERT INTO product_sales (
      product_id, product_name, quantity, unit_price, total_amount,
      branch_id, order_folio, customer_name, payment_method, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    product.id,
    product.name,
    qty,
    product.price,
    totalAmount,
    branch_id,
    String(order_folio || '').replace(/^#/, ''),
    customer_name.trim() || 'Venta en Mostrador',
    payment_method,
    now
  );

  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(branch_id);
  const createdSale = {
    ...db.prepare('SELECT * FROM product_sales WHERE id = ?').get(Number(info.lastInsertRowid)),
    branch_name: branch?.short_name || branch_id
  };
  const updatedProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(product.id);

  broadcast('products:updated', updatedProduct);
  broadcast('sale:created', createdSale);
  res.status(201).json({ sale: createdSale, product: updatedProduct });
});

// Executive Reports & Analytics
app.get('/api/reports/summary', (req, res) => {
  const fromStr = req.query.from ? String(req.query.from).slice(0, 10) : '';
  const toStr = req.query.to ? String(req.query.to).slice(0, 10) : '';
  const inRange = (iso) => {
    const d = String(iso || '').slice(0, 10);
    if (!d) return !fromStr && !toStr;
    if (fromStr && d < fromStr) return false;
    if (toStr && d > toStr) return false;
    return true;
  };

  const branches = db.prepare('SELECT * FROM branches ORDER BY has_workshop DESC, name ASC').all();
  const allOrders = db.prepare('SELECT * FROM orders').all();
  const orders = fromStr || toStr ? allOrders.filter((o) => inRange(o.created_at)) : allOrders;
  const orderIds = new Set(orders.map((o) => o.id));
  const allItems = db.prepare('SELECT * FROM order_items').all();
  const items = fromStr || toStr ? allItems.filter((i) => orderIds.has(i.order_id)) : allItems;
  const allPayments = db.prepare('SELECT * FROM payments').all();
  const payments = fromStr || toStr ? allPayments.filter((p) => inRange(p.created_at)) : allPayments;
  const allSales = db.prepare('SELECT * FROM product_sales').all();
  const sales = fromStr || toStr ? allSales.filter((s) => inRange(s.created_at)) : allSales;
  const products = db.prepare('SELECT * FROM products').all();

  const todayStr = new Date().toISOString().slice(0, 10);
  const serviceBilled = orders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
  const serviceCollected = orders.reduce((s, o) => s + (Number(o.paid_amount) || 0), 0);
  const servicePending = Math.max(0, serviceBilled - serviceCollected);
  const retailRevenue = sales.reduce((s, x) => s + (Number(x.total_amount) || 0), 0);

  const closedOrders = orders.filter((o) => o.status === 'cerrado');
  const partialOrders = orders.filter((o) => o.status === 'entrega_parcial');
  const openOrders = orders.filter((o) => o.status === 'abierto' || o.status === 'entrega_parcial');
  const overdueOrders = openOrders.filter((o) => o.due_date < todayStr);
  const onTimeOrders = orders.filter((o) => o.status === 'cerrado' || o.due_date >= todayStr).length;
  const onTimeRate = orders.length > 0 ? Math.round((onTimeOrders / orders.length) * 100) : 100;

  const byBranch = branches.map((b) => {
    const branchOrders = orders.filter((o) => o.origin_branch_id === b.id);
    const branchActiveItems = items.filter((i) => i.current_branch_id === b.id && i.status !== 'entregado').length;
    const branchServicePaid = payments
      .filter((p) => p.received_branch_id === b.id)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const branchRetail = sales
      .filter((x) => x.branch_id === b.id)
      .reduce((s, x) => s + (Number(x.total_amount) || 0), 0);

    return {
      id: b.id,
      name: b.short_name,
      has_workshop: Boolean(b.has_workshop),
      ordersReceived: branchOrders.length,
      activeItems: branchActiveItems,
      serviceCollected: branchServicePaid,
      retailRevenue: branchRetail,
      totalCollected: branchServicePaid + branchRetail
    };
  });

  const catMap = {};
  for (const it of items) {
    if (!catMap[it.category]) {
      catMap[it.category] = { category: it.category, count: 0, revenue: 0 };
    }
    catMap[it.category].count += 1;
    catMap[it.category].revenue += Number(it.price) || 0;
  }
  const byCategory = Object.values(catMap).sort((a, b) => b.count - a.count);

  const methodMap = { tarjeta: 0, efectivo: 0, transferencia: 0 };
  for (const p of payments) {
    methodMap[p.method] = (methodMap[p.method] || 0) + (Number(p.amount) || 0);
  }
  for (const s of sales) {
    methodMap[s.payment_method] = (methodMap[s.payment_method] || 0) + (Number(s.total_amount) || 0);
  }

  const lowStockProducts = products.filter((p) => p.stock <= p.min_stock);

  // Quality Control (QC 4/4) & Warranty / Rework metrics for Taller Central Juriquilla
  const orderById = Object.fromEntries(orders.map((o) => [o.id, o]));
  const QC_KEYS = ['limpieza', 'hidratacion', 'color_acabado', 'empaque_cubrepolvo'];
  let qcApprovedCount = 0;
  let qcEligibleCount = 0;
  let totalWarranties = 0;
  let activeReworks = 0;
  const warrantyItems = [];

  for (const it of items) {
    let qc = {};
    try {
      qc = JSON.parse(it.qc_checks_json || '{}');
    } catch {
      qc = {};
    }
    const passed = QC_KEYS.filter((k) => Boolean(qc[k])).length;
    if (['listo_taller', 'listo_entrega', 'entregado'].includes(it.status) || passed > 0) {
      qcEligibleCount += 1;
      if (passed === QC_KEYS.length) qcApprovedCount += 1;
    }
    const wCount = Number(it.warranty_count) || 0;
    if (wCount > 0) {
      totalWarranties += wCount;
      if (it.status !== 'entregado') activeReworks += 1;
      const ord = orderById[it.order_id];
      warrantyItems.push({
        id: it.id,
        folio: ord?.folio || '',
        customer_name: ord?.customer_name || '',
        item_name: it.item_name,
        status: it.status,
        warranty_count: wCount,
        warranty_reason: it.warranty_reason || ''
      });
    }
  }
  const qcPassRate = qcEligibleCount > 0 ? Math.round((qcApprovedCount / qcEligibleCount) * 100) : 100;
  const warrantyRate = items.length > 0 ? Number(((warrantyItems.length / items.length) * 100).toFixed(1)) : 0;

  // Average restoration SLA turnaround (days from order creation to delivery/latest update)
  const turnaroundSamples = [];
  for (const it of items) {
    const ord = orderById[it.order_id];
    const startIso = ord?.created_at;
    const endIso = it.delivered_at || (['listo_taller', 'listo_entrega'].includes(it.status) ? it.updated_at : null);
    if (startIso && endIso) {
      const days = Math.max(0.2, (new Date(endIso).getTime() - new Date(startIso).getTime()) / (24 * 3600 * 1000));
      if (Number.isFinite(days)) turnaroundSamples.push(days);
    }
  }
  const avgTurnaroundDays =
    turnaroundSamples.length > 0
      ? Number((turnaroundSamples.reduce((a, b) => a + b, 0) / turnaroundSamples.length).toFixed(1))
      : 2.5;

  res.json({
    range: { from: fromStr || null, to: toStr || null },
    totals: {
      serviceBilled,
      serviceCollected,
      servicePending,
      retailRevenue,
      grandRevenue: serviceCollected + retailRevenue,
      totalOrders: orders.length,
      closedOrders: closedOrders.length,
      partialOrders: partialOrders.length,
      openOrders: openOrders.length,
      overdueOrders: overdueOrders.length,
      onTimeRate,
      totalItems: items.length,
      deliveredItems: items.filter((i) => i.status === 'entregado').length,
      inWorkshopItems: items.filter((i) => i.status === 'en_taller').length
    },
    quality: {
      qcApprovedCount,
      qcEligibleCount,
      qcPassRate,
      warrantyItemsCount: warrantyItems.length,
      totalWarranties,
      activeReworks,
      warrantyRate,
      avgTurnaroundDays,
      recentWarranties: warrantyItems.slice(0, 6)
    },
    byBranch,
    byCategory,
    byPaymentMethod: methodMap,
    lowStockProducts
  });
});

// CRM Customers Directory (aggregated from orders & Ledernov retail sales)
app.get('/api/customers', (_req, res) => {
  const orders = hydrateOrders();
  const sales = db.prepare('SELECT * FROM product_sales ORDER BY created_at DESC').all();
  const map = new Map();

  for (const o of orders) {
    const key = (o.customer_phone || o.customer_name).replace(/\D/g, '') || o.customer_name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        name: o.customer_name,
        phone: o.customer_phone,
        email: o.customer_email,
        instagram: o.customer_instagram,
        ordersCount: 0,
        itemsCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        retailSpent: 0,
        hasVipOrder: false,
        lastVisit: o.created_at,
        favoriteBranch: o.origin_branch_name,
        orders: []
      });
    }
    const c = map.get(key);
    c.ordersCount += 1;
    c.itemsCount += o.items.length;
    c.totalBilled += Number(o.total_amount) || 0;
    c.totalPaid += Number(o.paid_amount) || 0;
    if (o.priority === 'vip') c.hasVipOrder = true;
    if (!c.email && o.customer_email) c.email = o.customer_email;
    if (!c.instagram && o.customer_instagram) c.instagram = o.customer_instagram;
    if (o.created_at > c.lastVisit) c.lastVisit = o.created_at;
    c.orders.push({
      id: o.id,
      folio: o.folio,
      status: o.status,
      due_date: o.due_date,
      total_amount: o.total_amount,
      items_count: o.items.length,
      origin_branch_name: o.origin_branch_name
    });
  }

  for (const s of sales) {
    const match = Array.from(map.values()).find(
      (c) => c.name.toLowerCase() === String(s.customer_name || '').toLowerCase()
    );
    if (match) {
      match.retailSpent += Number(s.total_amount) || 0;
    }
  }

  const list = Array.from(map.values())
    .map((c) => {
      const lifetimeValue = c.totalBilled + c.retailSpent;
      const balance = Math.max(0, c.totalBilled - c.totalPaid);
      const tier = c.hasVipOrder || lifetimeValue >= 2000 ? 'VIP' : c.ordersCount >= 2 ? 'Frecuente' : 'Estándar';
      return { ...c, lifetimeValue, balance, tier };
    })
    .sort((a, b) => b.lifetimeValue - a.lifetimeValue);

  res.json(list);
});

// Audit Log (real-time activity trail across roles & branches)
app.get('/api/audit', (req, res) => {
  const { role, branch } = req.query;
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));
  let rows = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 120').all();
  if (role && role !== 'todos') {
    rows = rows.filter((r) => r.actor_role === role);
  }
  if (branch && branch !== 'todas') {
    rows = rows.filter((r) => r.branch_id === branch);
  }
  res.json(rows.map((r) => ({ ...r, branch_name: branches[r.branch_id] || r.branch_id })));
});

// Branch Appointments (Calendario de Citas)
app.get('/api/appointments', (_req, res) => {
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));
  const rows = db.prepare('SELECT * FROM appointments ORDER BY date ASC, time_slot ASC').all();
  res.json(rows.map((a) => ({ ...a, branch_name: branches[a.branch_id] || a.branch_id })));
});

app.post('/api/appointments', (req, res) => {
  const {
    customer_name,
    customer_phone,
    branch_id = 'plaza-el-puente',
    date,
    time_slot = '11:00',
    service_interest = 'Valoración y recepción de piezas',
    notes = ''
  } = req.body || {};

  if (!customer_name || !customer_phone || !date) {
    return res.status(400).json({ error: 'Nombre, teléfono y fecha de la cita son requeridos.' });
  }

  const now = new Date().toISOString();
  const info = db.prepare(`
    INSERT INTO appointments (customer_name, customer_phone, branch_id, date, time_slot, service_interest, status, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'confirmada', ?, ?)
  `).run(customer_name.trim(), customer_phone.trim(), branch_id, date, time_slot, service_interest.trim(), notes.trim(), now);

  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(branch_id);
  const created = {
    ...db.prepare('SELECT * FROM appointments WHERE id = ?').get(Number(info.lastInsertRowid)),
    branch_name: branch?.short_name || branch_id
  };
  recordAudit({
    req,
    action: 'nueva_cita',
    entityType: 'cita',
    entityRef: `${date} ${time_slot}`,
    summary: `Agendó cita para ${created.customer_name} en ${created.branch_name} (${created.service_interest}).`,
    branchId: branch_id
  });
  broadcast('appointment:created', created);
  res.status(201).json(created);
});

app.patch('/api/appointments/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Cita no encontrada' });

  const { status, date, time_slot, notes } = req.body || {};
  db.prepare(`
    UPDATE appointments SET status = ?, date = ?, time_slot = ?, notes = ? WHERE id = ?
  `).run(
    status ?? existing.status,
    date ?? existing.date,
    time_slot ?? existing.time_slot,
    notes ?? existing.notes,
    id
  );
  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(existing.branch_id);
  const updated = {
    ...db.prepare('SELECT * FROM appointments WHERE id = ?').get(id),
    branch_name: branch?.short_name || existing.branch_id
  };
  broadcast('appointment:updated', updated);
  res.json(updated);
});

// Daily Cash Register & Turn Closings (Corte de Caja por Sucursal)
app.get('/api/cash-register/summary', (req, res) => {
  const todayDefault = new Date().toISOString().slice(0, 10);
  const fromStr = (req.query.from || req.query.date || todayDefault).slice(0, 10);
  const toStr = (req.query.to || req.query.date || fromStr).slice(0, 10);
  const branchFilter = req.query.branch && req.query.branch !== 'todas' ? req.query.branch : null;
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));

  const allPayments = db.prepare('SELECT * FROM payments ORDER BY created_at DESC').all();
  const allSales = db.prepare('SELECT * FROM product_sales ORDER BY created_at DESC').all();
  const allPrelovedSold = db.prepare("SELECT * FROM preloved_items WHERE status = 'vendido'").all();

  const matchDate = (iso) => {
    const d = String(iso || '').slice(0, 10);
    return d >= fromStr && d <= toStr;
  };
  const matchBranch = (bId) => (!branchFilter ? true : bId === branchFilter);

  const dayPayments = allPayments.filter((p) => matchDate(p.created_at) && matchBranch(p.received_branch_id));
  const daySales = allSales.filter((s) => matchDate(s.created_at) && matchBranch(s.branch_id));
  const dayPreloved = allPrelovedSold.filter((p) => matchDate(p.sold_at) && matchBranch(p.branch_id));

  const totals = { efectivo: 0, tarjeta: 0, transferencia: 0 };
  const movements = [];

  for (const p of dayPayments) {
    totals[p.method] = (totals[p.method] || 0) + (Number(p.amount) || 0);
    movements.push({
      id: `pay-${p.id}`,
      type: 'Servicio / Ticket',
      description: p.note || `Pago pedido #${p.order_id}`,
      method: p.method,
      amount: Number(p.amount) || 0,
      branch_name: branches[p.received_branch_id] || p.received_branch_id,
      created_at: p.created_at
    });
  }
  for (const s of daySales) {
    totals[s.payment_method] = (totals[s.payment_method] || 0) + (Number(s.total_amount) || 0);
    movements.push({
      id: `sale-${s.id}`,
      type: 'Tienda Ledernov',
      description: `${s.quantity}x ${s.product_name} (${s.customer_name})`,
      method: s.payment_method,
      amount: Number(s.total_amount) || 0,
      branch_name: branches[s.branch_id] || s.branch_id,
      created_at: s.created_at
    });
  }
  for (const pl of dayPreloved) {
    const m = pl.payment_method || 'tarjeta';
    totals[m] = (totals[m] || 0) + (Number(pl.price) || 0);
    movements.push({
      id: `plv-${pl.id}`,
      type: 'Boutique PreLoved',
      description: `${pl.brand} ${pl.title} (${pl.buyer_name || 'Cliente'})`,
      method: m,
      amount: Number(pl.price) || 0,
      branch_name: branches[pl.branch_id] || pl.branch_id,
      created_at: pl.sold_at
    });
  }

  movements.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const grandTotal = totals.efectivo + totals.tarjeta + totals.transferencia;
  const closings = db
    .prepare('SELECT * FROM cash_closings ORDER BY created_at DESC LIMIT 30')
    .all()
    .map((c) => ({ ...c, branch_name: branches[c.branch_id] || c.branch_id }));

  res.json({ date: fromStr, from: fromStr, to: toStr, branch: branchFilter || 'todas', totals, grandTotal, movements, closings });
});

app.post('/api/cash-register/close', (req, res) => {
  const {
    branch_id = 'juriquilla',
    closing_date = new Date().toISOString().slice(0, 10),
    expected_cash = 0,
    counted_cash = 0,
    card_total = 0,
    transfer_total = 0,
    notes = ''
  } = req.body || {};

  const expCash = Number(expected_cash) || 0;
  const cntCash = Number(counted_cash) || 0;
  const diff = cntCash - expCash;
  const grand = cntCash + (Number(card_total) || 0) + (Number(transfer_total) || 0);
  const closedBy = req.headers['x-actor-name'] || req.headers['x-actor-role'] || 'Administrador GILDUX';
  const now = new Date().toISOString();

  const info = db.prepare(`
    INSERT INTO cash_closings (
      branch_id, closing_date, expected_cash, counted_cash, difference,
      card_total, transfer_total, grand_total, closed_by, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(branch_id, closing_date, expCash, cntCash, diff, Number(card_total) || 0, Number(transfer_total) || 0, grand, closedBy, notes.trim(), now);

  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(branch_id);
  const created = {
    ...db.prepare('SELECT * FROM cash_closings WHERE id = ?').get(Number(info.lastInsertRowid)),
    branch_name: branch?.short_name || branch_id
  };

  recordAudit({
    req,
    action: 'corte_caja',
    entityType: 'caja',
    entityRef: closing_date,
    summary: `Cerró corte de caja en ${created.branch_name}: Total $${grand} (Efectivo contado $${cntCash}, dif. $${diff}).`,
    branchId: branch_id
  });
  broadcast('cash:closed', created);
  res.status(201).json(created);
});

// PreLoved Luxury Boutique Catalog (gildux.mx)
app.get('/api/preloved', (_req, res) => {
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));
  const rows = db.prepare('SELECT * FROM preloved_items ORDER BY status ASC, created_at DESC').all();
  res.json(rows.map((p) => ({ ...p, branch_name: branches[p.branch_id] || p.branch_id })));
});

app.post('/api/preloved', (req, res) => {
  const { title, brand, category = 'bolso', condition_grade = 'Excelente', price, branch_id = 'juriquilla', authenticity_cert = 'Verificado GILDUX', notes = '' } = req.body || {};
  if (!title || !brand || !price) {
    return res.status(400).json({ error: 'Título, marca y precio son requeridos.' });
  }
  const code = `PLV-${String(Date.now()).slice(-4)}`;
  const now = new Date().toISOString();
  const info = db.prepare(`
    INSERT INTO preloved_items (code, title, brand, category, condition_grade, price, branch_id, status, authenticity_cert, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'disponible', ?, ?, ?)
  `).run(code, title.trim(), brand.trim(), category, condition_grade, Number(price), branch_id, authenticity_cert.trim(), notes.trim(), now);

  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(branch_id);
  const created = {
    ...db.prepare('SELECT * FROM preloved_items WHERE id = ?').get(Number(info.lastInsertRowid)),
    branch_name: branch?.short_name || branch_id
  };
  broadcast('preloved:updated', created);
  res.status(201).json(created);
});

app.post('/api/preloved/:id/sell', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM preloved_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Artículo PreLoved no encontrado.' });
  if (existing.status === 'vendido') return res.status(400).json({ error: 'Esta pieza ya fue vendida.' });

  const { buyer_name = 'Cliente Boutique', payment_method = 'tarjeta' } = req.body || {};
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE preloved_items SET status = 'vendido', buyer_name = ?, payment_method = ?, sold_at = ? WHERE id = ?
  `).run(buyer_name.trim(), payment_method, now, id);

  const branch = db.prepare('SELECT short_name FROM branches WHERE id = ?').get(existing.branch_id);
  const updated = {
    ...db.prepare('SELECT * FROM preloved_items WHERE id = ?').get(id),
    branch_name: branch?.short_name || existing.branch_id
  };
  recordAudit({
    req,
    action: 'venta_preloved',
    entityType: 'preloved',
    entityRef: updated.code,
    summary: `Vendió pieza PreLoved ${updated.brand} ${updated.title} ($${updated.price}) a ${buyer_name} (${payment_method}).`,
    branchId: existing.branch_id
  });
  broadcast('preloved:updated', updated);
  res.json(updated);
});

// Inter-Branch Transfer Bags (Valijas de Traslado Sucursales <-> Taller Juriquilla)
function hydrateTransfers() {
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name FROM branches').all().map((b) => [b.id, b.short_name]));
  const rows = db.prepare('SELECT * FROM transfer_bags ORDER BY created_at DESC LIMIT 50').all();
  const itemStmt = db.prepare(`
    SELECT oi.id, oi.item_name, oi.brand, oi.status, o.folio, o.customer_name
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE oi.id = ?
  `);

  return rows.map((bag) => {
    let ids = [];
    try {
      ids = JSON.parse(bag.item_ids_json || '[]');
    } catch {
      ids = [];
    }
    const items = ids.map((id) => itemStmt.get(id)).filter(Boolean);
    return {
      ...bag,
      from_branch_name: branches[bag.from_branch_id] || bag.from_branch_id,
      to_branch_name: branches[bag.to_branch_id] || bag.to_branch_id,
      items
    };
  });
}

app.get('/api/transfers', (_req, res) => {
  res.json(hydrateTransfers());
});

app.post('/api/transfers', (req, res) => {
  const {
    from_branch_id = 'plaza-el-puente',
    to_branch_id = 'juriquilla',
    courier_name = 'Mensajero Interno GILDUX',
    item_ids = [],
    notes = ''
  } = req.body || {};

  if (!Array.isArray(item_ids) || item_ids.length === 0) {
    return res.status(400).json({ error: 'Selecciona al menos una pieza para armar la valija de traslado.' });
  }

  const code = `VAL-${String(Date.now()).slice(-4)}`;
  const now = new Date().toISOString();
  const goingToWorkshop = to_branch_id === 'juriquilla';

  db.prepare(`
    INSERT INTO transfer_bags (code, from_branch_id, to_branch_id, courier_name, status, item_ids_json, items_count, notes, created_at)
    VALUES (?, ?, ?, ?, 'en_transito', ?, ?, ?, ?)
  `).run(code, from_branch_id, to_branch_id, courier_name.trim(), JSON.stringify(item_ids), item_ids.length, notes.trim(), now);

  // Move selected items into transit status if going to workshop
  const touchedOrders = new Set();
  for (const itemId of item_ids) {
    const it = db.prepare('SELECT id, order_id FROM order_items WHERE id = ?').get(Number(itemId));
    if (it) {
      touchedOrders.add(it.order_id);
      if (goingToWorkshop) {
        db.prepare('UPDATE order_items SET status = ?, updated_at = ? WHERE id = ?').run('en_transito_taller', now, it.id);
      }
    }
  }

  for (const oid of touchedOrders) {
    db.prepare('UPDATE orders SET last_activity_at = ? WHERE id = ?').run(now, oid);
    const updatedOrder = hydrateOrders('WHERE id = ?', [oid])[0];
    if (updatedOrder) broadcast('order:updated', updatedOrder);
  }

  const list = hydrateTransfers();
  const created = list[0];
  recordAudit({
    req,
    action: 'valija_enviada',
    entityType: 'valija',
    entityRef: code,
    summary: `Despachó valija ${code} (${item_ids.length} pieza(s)) de ${created.from_branch_name} → ${created.to_branch_name}.`,
    branchId: from_branch_id
  });
  broadcast('transfers:refresh', list);
  broadcast('alerts:refresh', computeAlerts());
  res.status(201).json(created);
});

app.post('/api/transfers/:id/receive', (req, res) => {
  const id = Number(req.params.id);
  const bag = db.prepare('SELECT * FROM transfer_bags WHERE id = ?').get(id);
  if (!bag) return res.status(404).json({ error: 'Valija no encontrada.' });
  if (bag.status === 'recibida') return res.status(400).json({ error: 'Esta valija ya fue recibida.' });

  const now = new Date().toISOString();
  db.prepare("UPDATE transfer_bags SET status = 'recibida', received_at = ? WHERE id = ?").run(now, id);

  let ids = [];
  try {
    ids = JSON.parse(bag.item_ids_json || '[]');
  } catch {
    ids = [];
  }

  const nextItemStatus = bag.to_branch_id === 'juriquilla' ? 'en_taller' : 'listo_entrega';
  const touchedOrders = new Set();
  for (const itemId of ids) {
    const it = db.prepare('SELECT id, order_id FROM order_items WHERE id = ?').get(Number(itemId));
    if (it) {
      touchedOrders.add(it.order_id);
      db.prepare('UPDATE order_items SET status = ?, current_branch_id = ?, updated_at = ? WHERE id = ?').run(
        nextItemStatus,
        bag.to_branch_id,
        now,
        it.id
      );
    }
  }

  for (const oid of touchedOrders) {
    recalcOrderStatus(oid);
    const updatedOrder = hydrateOrders('WHERE id = ?', [oid])[0];
    if (updatedOrder) broadcast('order:updated', updatedOrder);
  }

  const list = hydrateTransfers();
  const received = list.find((b) => b.id === id);
  recordAudit({
    req,
    action: 'valija_recibida',
    entityType: 'valija',
    entityRef: bag.code,
    summary: `Confirmó recepción de valija ${bag.code} en ${received?.to_branch_name || bag.to_branch_id} (${ids.length} pieza(s) → ${nextItemStatus}).`,
    branchId: bag.to_branch_id
  });
  broadcast('transfers:refresh', list);
  broadcast('alerts:refresh', computeAlerts());
  res.json(received);
});

// Database Backup & Snapshot Exports (Admin only; supports Bearer header or ?token=)
app.get('/api/system/backup/json', requireRole(['administrador']), (_req, res) => {
  const snapshot = {
    exported_at: new Date().toISOString(),
    system: 'GILDUX Restoration Gallery Mini ERP',
    tables: {
      branches: db.prepare('SELECT * FROM branches').all(),
      orders: db.prepare('SELECT * FROM orders').all(),
      order_items: db.prepare('SELECT * FROM order_items').all(),
      payments: db.prepare('SELECT * FROM payments').all(),
      shipments: db.prepare('SELECT * FROM shipments').all(),
      products: db.prepare('SELECT * FROM products').all(),
      product_sales: db.prepare('SELECT * FROM product_sales').all(),
      preloved_items: db.prepare('SELECT * FROM preloved_items').all(),
      appointments: db.prepare('SELECT * FROM appointments').all(),
      cash_closings: db.prepare('SELECT * FROM cash_closings').all(),
      transfer_bags: db.prepare('SELECT * FROM transfer_bags').all(),
      notifications: db.prepare('SELECT * FROM notifications').all(),
      audit_logs: db.prepare('SELECT * FROM audit_logs').all()
    }
  };
  res.setHeader('Content-Disposition', `attachment; filename="gildux-erp-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(snapshot);
});

app.get('/api/system/backup/sqlite', requireRole(['administrador']), (_req, res) => {
  res.download(dbPath, `gildux_erp_${new Date().toISOString().slice(0, 10)}.sqlite`);
});

// Notifications & OpenWA
app.get('/api/notifications', (_req, res) => {
  const rows = db.prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 100').all();
  res.json(rows);
});

app.post('/api/notifications/send', async (req, res) => {
  const {
    orderId = null,
    orderFolio = '',
    recipientType = 'cliente',
    recipientName,
    channel = 'whatsapp',
    destination,
    templateKey = 'custom',
    message,
    extraDays
  } = req.body;

  if (!recipientName || !destination) {
    return res.status(400).json({ error: 'Destinatario y contacto (teléfono/correo) son requeridos.' });
  }

  let finalMessage = message;
  if (!finalMessage && MESSAGE_TEMPLATES[templateKey]) {
    let pickupBranchName = 'tu sucursal GILDUX';
    let readyItems = '';
    let orderBalance = req.body.balance ?? 0;
    if (orderId) {
      const order = hydrateOrders('WHERE id = ?', [orderId])[0];
      if (order) {
        pickupBranchName = order.pickup_branch_name;
        orderBalance = Math.max(0, (Number(order.total_amount) || 0) - (Number(order.paid_amount) || 0));
        readyItems = order.items
          .filter((i) => i.status === 'listo_entrega')
          .map((i) => i.item_name)
          .join(', ');
      }
    }
    finalMessage = MESSAGE_TEMPLATES[templateKey]({
      customerName: recipientName,
      folio: orderFolio,
      pickupBranchName,
      readyItems,
      balance: orderBalance,
      extraDays: extraDays || 2,
      carrier: req.body.carrier,
      trackingNumber: req.body.trackingNumber
    });
  }

  // If requesting extra time on an order, optionally bump due date and refresh activity
  if (orderId && templateKey === 'solicitar_tiempo') {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    if (order) {
      const days = Number(extraDays) || 2;
      const baseDate = new Date(Math.max(Date.now(), new Date(order.due_date).getTime()));
      baseDate.setDate(baseDate.getDate() + days);
      db.prepare('UPDATE orders SET due_date = ?, last_activity_at = ? WHERE id = ?').run(
        baseDate.toISOString().slice(0, 10),
        new Date().toISOString(),
        orderId
      );
      const updatedOrder = hydrateOrders('WHERE id = ?', [orderId])[0];
      broadcast('order:updated', updatedOrder);
    }
  } else if (orderId) {
    db.prepare('UPDATE orders SET last_activity_at = ? WHERE id = ?').run(new Date().toISOString(), orderId);
  }

  const result = await dispatchNotification({
    orderId,
    orderFolio,
    recipientType,
    recipientName,
    channel,
    destination,
    templateKey,
    message: finalMessage || 'Actualización de tu pedido en GILDUX Restoration Gallery.'
  });

  broadcast('notification:sent', result);
  broadcast('alerts:refresh', computeAlerts());
  res.status(201).json(result);
});

// Inter-branch real-time chat
app.get('/api/chat', (req, res) => {
  const { channel } = req.query;
  const branches = Object.fromEntries(db.prepare('SELECT id, short_name, has_workshop FROM branches').all().map((b) => [b.id, b]));
  const rows = channel
    ? db.prepare('SELECT * FROM chat_messages WHERE channel = ? ORDER BY created_at ASC LIMIT 150').all(channel)
    : db.prepare('SELECT * FROM chat_messages ORDER BY created_at ASC LIMIT 150').all();

  res.json(
    rows.map((m) => ({
      ...m,
      branch_name: branches[m.from_branch_id]?.short_name || m.from_branch_id,
      from_workshop: Boolean(branches[m.from_branch_id]?.has_workshop)
    }))
  );
});

app.post('/api/chat', (req, res) => {
  const { channel = 'general', from_branch_id = 'juriquilla', sender_name, order_folio = '', message } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
  }
  const branch = db.prepare('SELECT * FROM branches WHERE id = ?').get(from_branch_id);
  const now = new Date().toISOString();
  const info = db.prepare(`
    INSERT INTO chat_messages (channel, from_branch_id, sender_name, order_folio, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    channel,
    from_branch_id,
    sender_name || branch?.manager_name || 'Equipo GILDUX',
    order_folio.replace(/^#/, ''),
    message.trim(),
    now
  );

  const created = {
    id: Number(info.lastInsertRowid),
    channel,
    from_branch_id,
    sender_name: sender_name || branch?.manager_name || 'Equipo GILDUX',
    order_folio: order_folio.replace(/^#/, ''),
    message: message.trim(),
    created_at: now,
    branch_name: branch?.short_name || from_branch_id,
    from_workshop: Boolean(branch?.has_workshop)
  };

  broadcast('chat:message', created);
  res.status(201).json(created);
});

// Settings (OpenWA, email, alert thresholds)
app.get('/api/settings', (_req, res) => {
  res.json(getSettingsMap());
});

app.patch('/api/settings', requireRole(['administrador']), (req, res) => {
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  for (const [k, v] of Object.entries(req.body || {})) {
    upsert.run(k, String(v));
  }
  const updated = getSettingsMap();
  broadcast('settings:updated', updated);
  broadcast('alerts:refresh', computeAlerts());
  res.json(updated);
});

// Public Customer Portal endpoints
app.get('/api/public/track/:folio', (req, res) => {
  const folio = req.params.folio.replace(/^#/, '').trim();
  const list = hydrateOrders('WHERE folio = ?', [folio]);
  if (list.length === 0) {
    return res.status(404).json({ error: `No encontramos el pedido #${folio}. Verifica tu número de ticket.` });
  }
  const o = list[0];
  res.json({
    folio: o.folio,
    customer_name: o.customer_name,
    status: o.status,
    due_date: o.due_date,
    origin_branch_name: o.origin_branch_name,
    pickup_branch_name: o.pickup_branch_name,
    total_amount: o.total_amount,
    paid_amount: o.paid_amount,
    metrics: o.metrics,
    items: o.items.map((i) => ({
      id: i.id,
      category: i.category,
      item_name: i.item_name,
      brand: i.brand,
      service_type: i.service_type,
      status: i.status,
      current_branch_name: i.current_branch_name,
      delivered_at: i.delivered_at,
      photos: (i.photos || []).map((p) => ({
        id: p.id,
        stage: p.stage,
        data_url: p.data_url,
        caption: p.caption,
        created_at: p.created_at
      }))
    }))
  });
});

// Serve static frontend in production if built
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 4000;
server.listen(PORT, () => {
  console.log(`GILDUX Mini ERP API & WebSocket escuchando en http://localhost:${PORT}`);
});
