import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.ERP_URL || 'http://localhost:4000';

async function apiJson(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('1. Health check responds OK with operational telemetry', async () => {
  const { status, data } = await apiJson('/api/health');
  assert.equal(status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.branchesCount, 3);
  assert.ok(data.tablesCount >= 18, `Expected >=18 tables, got ${data.tablesCount}`);
  assert.ok(typeof data.uptimeSeconds === 'number' && data.uptimeSeconds >= 0);
  assert.ok(typeof data.dbMode === 'string' && data.dbMode.length > 0);
});

test('2. Exactly 3 Querétaro branches and ONLY Juriquilla has workshop', async () => {
  const { status, data } = await apiJson('/api/branches');
  assert.equal(status, 200);
  assert.equal(data.length, 3);
  const workshops = data.filter((b) => b.has_workshop);
  assert.equal(workshops.length, 1);
  assert.equal(workshops[0].id, 'juriquilla');
});

test('3. Ticket #0047 demonstrates multi-item partial pickup keeping ticket open', async () => {
  const { status, data } = await apiJson('/api/public/track/0047');
  assert.equal(status, 200);
  assert.equal(data.status, 'entrega_parcial');
  assert.equal(data.metrics.total_items, 3);
  assert.equal(data.metrics.delivered_items, 1);
  assert.equal(data.metrics.pending_items, 2);

  const full = await apiJson('/api/orders/folio/0047');
  const tl = await apiJson(`/api/orders/${full.data.id}/timeline`);
  assert.equal(tl.status, 200);
  assert.ok(Array.isArray(tl.data) && tl.data.length >= 2);
});

test('4. Smart alerts, OpenWA health test, shipments, Ledernov POS, reports, CRM, appointments & audit endpoints respond 200', async () => {
  const checks = [
    '/api/alerts',
    '/api/system/worker-status',
    '/api/shipments',
    '/api/products',
    '/api/product-sales',
    '/api/reports/summary',
    '/api/customers',
    '/api/audit',
    '/api/appointments',
    '/api/cash-register/summary',
    '/api/preloved',
    '/api/transfers',
    '/api/templates'
  ];
  for (const ep of checks) {
    const { status } = await apiJson(ep);
    assert.equal(status, 200, `Expected 200 on ${ep}`);
  }
  const owa = await apiJson('/api/openwa/test', { method: 'POST', body: '{}' });
  assert.equal(owa.status, 200);
  assert.equal(typeof owa.data.reachable, 'boolean');
});

test('5. Backend RBAC enforces 401 without token, 403 for non-admin, and 200 for administrador', async () => {
  const unauth = await apiJson('/api/users');
  assert.equal(unauth.status, 401);

  const tallerLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'taller@gildux.mx', password: 'taller2026' })
  });
  assert.equal(tallerLogin.status, 200);
  const tallerUsers = await apiJson('/api/users', {
    headers: { Authorization: `Bearer ${tallerLogin.data.token}` }
  });
  assert.equal(tallerUsers.status, 403);

  const adminLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@gildux.mx', password: 'gildux2026' })
  });
  assert.equal(adminLogin.status, 200);
  const adminUsers = await apiJson('/api/users', {
    headers: { Authorization: `Bearer ${adminLogin.data.token}` }
  });
  assert.equal(adminUsers.status, 200);
  assert.ok(adminUsers.data.length >= 4);

  const backupJson = await apiJson(`/api/system/backup/json?token=${encodeURIComponent(adminLogin.data.token)}`);
  assert.equal(backupJson.status, 200);
  assert.ok(backupJson.data.tables);

  const tallerSmtp = await apiJson('/api/smtp/test', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tallerLogin.data.token}` },
    body: '{}'
  });
  assert.equal(tallerSmtp.status, 403);

  const adminSmtp = await apiJson('/api/smtp/test', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminLogin.data.token}` },
    body: '{}'
  });
  assert.equal(adminSmtp.status, 200);
  assert.equal(typeof adminSmtp.data.reachable, 'boolean');
});

test('6. E2E mutation lifecycle: multi-item order -> disk photo upload -> partial delivery -> auto-close -> cleanup', async () => {
  const adminLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@gildux.mx', password: 'gildux2026' })
  });
  const authHeader = { Authorization: `Bearer ${adminLogin.data.token}` };

  // Create 2-item order at Plaza El Puente
  const created = await apiJson('/api/orders', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      customer_name: 'Cliente E2E Test',
      customer_phone: '524421112233',
      origin_branch_id: 'plaza-el-puente',
      pickup_branch_id: 'plaza-el-puente',
      paid_amount: 300,
      items: [
        { category: 'calzado', item_name: 'Tenis E2E', brand: 'Nike', service_type: 'Lavado', price: 500 },
        { category: 'chamarra', item_name: 'Chamarra E2E', brand: 'Zara', service_type: 'Hidratación', price: 800 }
      ]
    })
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.status, 'abierto');
  const orderId = created.data.id;
  const [item1, item2] = created.data.items;

  // Upload photo and verify disk storage URL (/uploads/...)
  const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const withPhoto = await apiJson(`/api/items/${item1.id}/photos`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({ stage: 'antes', data_url: tinyPng, caption: 'E2E' })
  });
  assert.equal(withPhoto.status, 201);
  const savedUrl = withPhoto.data.items[0].photos[0].data_url;
  assert.ok(savedUrl.startsWith('/uploads/'), `Expected /uploads/ path, got ${savedUrl}`);
  const imgRes = await fetch(`${BASE}${savedUrl}`);
  assert.equal(imgRes.status, 200);

  // Deliver item 1 -> ticket MUST remain open as 'entrega_parcial'
  const afterPartial = await apiJson(`/api/items/${item1.id}`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({ status: 'entregado' })
  });
  assert.equal(afterPartial.status, 200);
  assert.equal(afterPartial.data.status, 'entrega_parcial');

  // Deliver item 2 -> ticket MUST auto-close as 'cerrado'
  const afterFull = await apiJson(`/api/items/${item2.id}`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({ status: 'entregado' })
  });
  assert.equal(afterFull.status, 200);
  assert.equal(afterFull.data.status, 'cerrado');

  // Cleanup temporary test order + uploaded file
  const del = await apiJson(`/api/orders/${orderId}`, { method: 'DELETE', headers: authHeader });
  assert.equal(del.status, 200);
  assert.equal(del.data.ok, true);
});

test('7. HTTP security headers and login brute-force rate limiting (429)', async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

  const dummyEmail = `bruteforce-${Date.now()}@gildux.mx`;
  for (let i = 0; i < 8; i++) {
    const attempt = await apiJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: dummyEmail, password: 'wrong-password' })
    });
    assert.equal(attempt.status, 401);
  }
  const blocked = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: dummyEmail, password: 'wrong-password' })
  });
  assert.equal(blocked.status, 429);
});

test('8. Date-range filtering works on Reports Summary and Cash Register Summary', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  const rep = await apiJson(`/api/reports/summary?from=${weekAgo}&to=${today}`);
  assert.equal(rep.status, 200);
  assert.ok(rep.data.totals && typeof rep.data.totals.grandRevenue === 'number');
  assert.ok(rep.data.quality && typeof rep.data.quality.qcPassRate === 'number');
  assert.ok(Array.isArray(rep.data.byBranch) && rep.data.byBranch.length === 3);

  const cash = await apiJson(`/api/cash-register/summary?from=${weekAgo}&to=${today}&branch=todas`);
  assert.equal(cash.status, 200);
  assert.ok(cash.data.totals && typeof cash.data.grandTotal === 'number');
});

test('9. Warranty rework cycle + QC 4/4 checklist + SLA turnaround metrics', async () => {
  const adminLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@gildux.mx', password: 'gildux2026' })
  });
  const authHeader = { Authorization: `Bearer ${adminLogin.data.token}` };

  const created = await apiJson('/api/orders', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      customer_name: 'Cliente QC Garantía',
      customer_phone: '524429998877',
      origin_branch_id: 'antea',
      pickup_branch_id: 'antea',
      items: [
        { category: 'bolso', item_name: 'Bolso QC Test', brand: 'Prada', service_type: 'Restauración color', price: 1200 }
      ]
    })
  });
  assert.equal(created.status, 201);
  const orderId = created.data.id;
  const itemId = created.data.items[0].id;

  // Complete 4/4 QC checklist and deliver
  const qcDone = await apiJson(`/api/items/${itemId}`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({
      status: 'entregado',
      qc_checks: { limpieza: true, hidratacion: true, color_acabado: true, empaque_cubrepolvo: true }
    })
  });
  assert.equal(qcDone.status, 200);
  assert.equal(qcDone.data.status, 'cerrado');

  // Open warranty rework -> item returns to Juriquilla workshop and order reopens
  const rework = await apiJson(`/api/items/${itemId}/warranty`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({ reason: 'Retoque puntual de esquina' })
  });
  assert.equal(rework.status, 200);
  assert.equal(rework.data.status, 'abierto');
  assert.equal(rework.data.items[0].current_branch_id, 'juriquilla');
  assert.equal(rework.data.items[0].warranty_count, 1);

  // Reports should expose avgTurnaroundDays & activeReworks >= 1
  const rep = await apiJson('/api/reports/summary');
  assert.equal(rep.status, 200);
  assert.equal(typeof rep.data.quality.avgTurnaroundDays, 'number');
  assert.ok(rep.data.quality.activeReworks >= 1);

  // Cleanup
  const del = await apiJson(`/api/orders/${orderId}`, { method: 'DELETE', headers: authHeader });
  assert.equal(del.status, 200);
});

test('10. Transfer bag manifest lifecycle: Plaza El Puente -> Taller Juriquilla -> receive', async () => {
  const adminLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@gildux.mx', password: 'gildux2026' })
  });
  const authHeader = { Authorization: `Bearer ${adminLogin.data.token}` };

  const created = await apiJson('/api/orders', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      customer_name: 'Cliente Valija E2E',
      customer_phone: '524421234567',
      origin_branch_id: 'plaza-el-puente',
      pickup_branch_id: 'plaza-el-puente',
      items: [
        { category: 'calzado', item_name: 'Mocasines Valija', brand: 'Gucci', service_type: 'Limpieza', price: 750 }
      ]
    })
  });
  assert.equal(created.status, 201);
  const orderId = created.data.id;
  const itemId = created.data.items[0].id;

  const bag = await apiJson('/api/transfers', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      from_branch_id: 'plaza-el-puente',
      to_branch_id: 'juriquilla',
      courier_name: 'Mensajero Test',
      item_ids: [itemId],
      notes: 'Prueba E2E valija'
    })
  });
  assert.equal(bag.status, 201);
  assert.equal(bag.data.status, 'en_transito');

  const received = await apiJson(`/api/transfers/${bag.data.id}/receive`, {
    method: 'POST',
    headers: authHeader
  });
  assert.equal(received.status, 200);
  assert.equal(received.data.status, 'recibida');

  // Cleanup test order
  const del = await apiJson(`/api/orders/${orderId}`, { method: 'DELETE', headers: authHeader });
  assert.equal(del.status, 200);
});

test('11. Balance reminder template (recordatorio_saldo) renders balance and creates WhatsApp notification', async () => {
  const tpl = await apiJson('/api/templates');
  assert.equal(tpl.status, 200);
  assert.ok(tpl.data.recordatorio_saldo?.defaultText, 'Expected recordatorio_saldo default template');

  const notif = await apiJson('/api/notifications/send', {
    method: 'POST',
    body: JSON.stringify({
      orderFolio: '0047',
      recipientType: 'cliente',
      recipientName: 'Cliente Saldo Test',
      channel: 'whatsapp',
      destination: '524421112233',
      templateKey: 'recordatorio_saldo',
      balance: 1450
    })
  });
  assert.equal(notif.status, 201);
  assert.ok(String(notif.data.message || '').includes('$1,450'), 'Expected formatted balance in message');
  assert.ok(notif.data.whatsappUrl?.startsWith('https://wa.me/'));
});

test('12. Appointments lifecycle: create appointment -> mark completada', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const created = await apiJson('/api/appointments', {
    method: 'POST',
    body: JSON.stringify({
      customer_name: 'Cliente Cita E2E',
      customer_phone: '524425551122',
      branch_id: 'plaza-el-puente',
      date: today,
      time_slot: '12:30',
      service_interest: 'Valoración bolso piel',
      notes: 'Prueba automatizada #12'
    })
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.status, 'confirmada');

  const updated = await apiJson(`/api/appointments/${created.data.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'completada' })
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.status, 'completada');
});

test('13. Closed ticket reopen flow (cerrado -> abierto) works and cleans up', async () => {
  const adminLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@gildux.mx', password: 'gildux2026' })
  });
  const authHeader = { Authorization: `Bearer ${adminLogin.data.token}` };

  const created = await apiJson('/api/orders', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      customer_name: 'Cliente Reapertura E2E',
      customer_phone: '524426667788',
      origin_branch_id: 'juriquilla',
      pickup_branch_id: 'juriquilla',
      items: [
        { category: 'prenda', item_name: 'Saco Lino Test', brand: 'Zegna', service_type: 'Planchado artesanal', price: 650 }
      ]
    })
  });
  assert.equal(created.status, 201);
  const orderId = created.data.id;
  const itemId = created.data.items[0].id;

  const closed = await apiJson(`/api/items/${itemId}`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({ status: 'entregado' })
  });
  assert.equal(closed.status, 200);
  assert.equal(closed.data.status, 'cerrado');

  const reopened = await apiJson(`/api/orders/${orderId}`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({ status: 'abierto' })
  });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.data.status, 'abierto');

  const del = await apiJson(`/api/orders/${orderId}`, { method: 'DELETE', headers: authHeader });
  assert.equal(del.status, 200);
});
