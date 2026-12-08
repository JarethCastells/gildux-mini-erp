export const ITEM_STATUSES = [
  { key: 'recibido_sucursal', label: 'Recibido en Sucursal', short: 'Recepción', color: 'bg-[#211C17] text-[#DFD3C3] border-[#C8A267]/25' },
  { key: 'en_transito_taller', label: 'En Tránsito a Taller', short: 'Tránsito → Taller', color: 'bg-sky-950/75 text-sky-200 border-sky-700/50' },
  { key: 'en_taller', label: 'En Taller Central (Juriquilla)', short: 'En Taller', color: 'bg-[#C8A267]/20 text-[#EAD2A8] border-[#C8A267]/55' },
  { key: 'listo_taller', label: 'Terminado en Taller', short: 'Listo Taller', color: 'bg-indigo-950/75 text-indigo-200 border-indigo-700/50' },
  { key: 'listo_entrega', label: 'Listo para Entrega en Sucursal', short: 'Listo Entrega', color: 'bg-emerald-950/75 text-emerald-200 border-emerald-700/55' },
  { key: 'entregado', label: 'Entregado al Cliente', short: 'Entregado', color: 'bg-[#171411] text-[#8E8375] border-[#C8A267]/15' }
];

export const ORDER_STATUS_META = {
  abierto: { label: 'Abierto', badge: 'bg-[#C8A267]/18 text-[#EAD2A8] border-[#C8A267]/45' },
  entrega_parcial: { label: 'Entrega Parcial', badge: 'bg-amber-950/75 text-amber-200 border-amber-600/55' },
  cerrado: { label: 'Cerrado · Completo', badge: 'bg-emerald-950/75 text-emerald-200 border-emerald-700/55' },
  cancelado: { label: 'Cancelado', badge: 'bg-rose-950/75 text-rose-200 border-rose-700/55' }
};

export const CATEGORIES = [
  { key: 'calzado', label: 'Calzado / Sneakers' },
  { key: 'bolso', label: 'Bolso de Piel' },
  { key: 'chamarra', label: 'Chamarra / Chaquetas' },
  { key: 'prenda', label: 'Prenda / Camisa / Sastrería' },
  { key: 'piel', label: 'Artículo de Piel (Cinturón / Cartera)' },
  { key: 'tapiceria', label: 'Tapicería / Especial' }
];

export const SERVICE_SUGGESTIONS = [
  'Limpieza profunda y detallado artesanal',
  'Restauración de color y pintura localizada',
  'Limpieza, hidratación y nutrición de piel',
  'Restauración de asas, ribetes y esquinas',
  'Texturizado de gamuza, ante o nobuk',
  'Reparación de suela, tapas o costuras',
  'Desmanchado fino y planchado artesanal'
];

export function getItemStatusMeta(status) {
  return ITEM_STATUSES.find((s) => s.key === status) || ITEM_STATUSES[0];
}

export function getNextItemStatus(current) {
  const idx = ITEM_STATUSES.findIndex((s) => s.key === current);
  if (idx === -1 || idx >= ITEM_STATUSES.length - 1) return null;
  return ITEM_STATUSES[idx + 1];
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

export function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Ahora mismo';
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `Hace ${days} d`;
}

export function playChime(kind = 'order') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = kind === 'chat' ? 660 : 523.25;
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // ignore if autoplay blocked
  }
}

let actorContext = { role: 'administrador', branchId: 'juriquilla', name: '', token: '' };

export function setActorContext(role, branchId, name = '', token = '') {
  actorContext = {
    role: role || 'administrador',
    branchId: branchId || 'juriquilla',
    name: name || actorContext.name || '',
    token: token !== undefined ? token : actorContext.token
  };
}

export function getAuthToken() {
  return actorContext.token || localStorage.getItem('gildux_token') || '';
}

async function request(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'x-actor-role': actorContext.role,
    'x-actor-branch': actorContext.branchId,
    ...(actorContext.name ? { 'x-actor-name': actorContext.name } : {}),
    ...(actorContext.token ? { Authorization: `Bearer ${actorContext.token}` } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(url, {
    ...options,
    headers
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/api/health'),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getMe: (token) =>
    request('/api/auth/me', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  changePassword: (body) => request('/api/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),
  getUsers: () => request('/api/users'),
  createUser: (body) => request('/api/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id, body) => request(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  getBranches: () => request('/api/branches'),
  updateBranch: (id, body) => request(`/api/branches/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/orders${qs ? `?${qs}` : ''}`);
  },
  getOrderByFolio: (folio) => request(`/api/orders/folio/${encodeURIComponent(folio)}`),
  getOrderTimeline: (orderId) => request(`/api/orders/${orderId}/timeline`),
  createOrder: (body) => request('/api/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrder: (id, body) => request(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  addOrderItem: (orderId, body) => request(`/api/orders/${orderId}/items`, { method: 'POST', body: JSON.stringify(body) }),
  updateItem: (itemId, body) => request(`/api/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  triggerWarranty: (itemId, reason) =>
    request(`/api/items/${itemId}/warranty`, { method: 'POST', body: JSON.stringify({ reason }) }),
  getTemplates: () => request('/api/templates'),
  uploadItemPhoto: (itemId, body) => request(`/api/items/${itemId}/photos`, { method: 'POST', body: JSON.stringify(body) }),
  deletePhoto: (photoId) => request(`/api/photos/${photoId}`, { method: 'DELETE' }),
  addPayment: (orderId, body) => request(`/api/orders/${orderId}/payments`, { method: 'POST', body: JSON.stringify(body) }),
  getAlerts: () => request('/api/alerts'),
  getWorkerStatus: () => request('/api/system/worker-status'),
  scanAlerts: () => request('/api/alerts/scan', { method: 'POST' }),
  testOpenWa: (body) => request('/api/openwa/test', { method: 'POST', body: JSON.stringify(body || {}) }),
  testSmtp: (body) => request('/api/smtp/test', { method: 'POST', body: JSON.stringify(body || {}) }),
  getShipments: () => request('/api/shipments'),
  createShipment: (body) => request('/api/shipments', { method: 'POST', body: JSON.stringify(body) }),
  updateShipment: (id, body) => request(`/api/shipments/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  getProducts: () => request('/api/products'),
  updateProduct: (id, body) => request(`/api/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  getProductSales: () => request('/api/product-sales'),
  createProductSale: (body) => request('/api/product-sales', { method: 'POST', body: JSON.stringify(body) }),
  getReportSummary: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v));
    const qs = new URLSearchParams(clean).toString();
    return request(`/api/reports/summary${qs ? `?${qs}` : ''}`);
  },
  getCustomers: () => request('/api/customers'),
  getAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/audit${qs ? `?${qs}` : ''}`);
  },
  getAppointments: () => request('/api/appointments'),
  createAppointment: (body) => request('/api/appointments', { method: 'POST', body: JSON.stringify(body) }),
  updateAppointment: (id, body) => request(`/api/appointments/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  getCashSummary: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/cash-register/summary${qs ? `?${qs}` : ''}`);
  },
  closeCashRegister: (body) => request('/api/cash-register/close', { method: 'POST', body: JSON.stringify(body) }),
  getPreLoved: () => request('/api/preloved'),
  createPreLoved: (body) => request('/api/preloved', { method: 'POST', body: JSON.stringify(body) }),
  sellPreLoved: (id, body) => request(`/api/preloved/${id}/sell`, { method: 'POST', body: JSON.stringify(body) }),
  getTransfers: () => request('/api/transfers'),
  createTransfer: (body) => request('/api/transfers', { method: 'POST', body: JSON.stringify(body) }),
  receiveTransfer: (id) => request(`/api/transfers/${id}/receive`, { method: 'POST' }),
  getNotifications: () => request('/api/notifications'),
  sendNotification: (body) => request('/api/notifications/send', { method: 'POST', body: JSON.stringify(body) }),
  getChat: (channel) => request(`/api/chat${channel ? `?channel=${encodeURIComponent(channel)}` : ''}`),
  sendChat: (body) => request('/api/chat', { method: 'POST', body: JSON.stringify(body) }),
  getSettings: () => request('/api/settings'),
  updateSettings: (body) => request('/api/settings', { method: 'PATCH', body: JSON.stringify(body) }),
  publicTrack: (folio) => request(`/api/public/track/${encodeURIComponent(folio)}`)
};
