import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.ERP_URL || 'http://localhost:4000';

async function apiJson(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('1. Health check responds OK', async () => {
  const { status, data } = await apiJson('/api/health');
  assert.equal(status, 200);
  assert.equal(data.ok, true);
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
});
