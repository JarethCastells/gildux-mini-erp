import React, { useState } from 'react';
import {
  Truck,
  Plus,
  PackageCheck,
  MapPin,
  ArrowRight,
  MessageCircle,
  ExternalLink,
  X,
  Search,
  Download
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api.js';

const SHIPMENT_STATUSES = [
  { key: 'guia_registrada', label: 'Guía Registrada', badge: 'bg-[#1D1813] text-[#F5EFE4] border-zinc-600' },
  { key: 'en_camino_taller', label: 'En Camino a Taller Juriquilla', badge: 'bg-sky-950/80 text-sky-300 border-sky-700/60' },
  { key: 'recibido_juriquilla', label: 'Recibido en Taller Juriquilla', badge: 'bg-[#C8A267]/25 text-[#EAD2A8] border-[#C8A267]/60' },
  { key: 'enviado_retorno', label: 'Enviado de Retorno al Cliente', badge: 'bg-indigo-950/80 text-indigo-300 border-indigo-700/60' },
  { key: 'entregado_cliente', label: 'Entregado al Cliente', badge: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60' }
];

const CARRIERS = ['DHL', 'Estafeta', 'FedEx', 'UPS', '99minutos'];

function getNextShipmentStatus(current) {
  const idx = SHIPMENT_STATUSES.findIndex((s) => s.key === current);
  if (idx === -1 || idx >= SHIPMENT_STATUSES.length - 1) return null;
  return SHIPMENT_STATUSES[idx + 1];
}

export function ShipmentsView({ shipments, orders, onShipmentAdded, onShipmentUpdated, onNotifyToast }) {
  const [showForm, setShowForm] = useState(false);
  const [filterDir, setFilterDir] = useState('todos');
  const [filterStatus, setFilterStatus] = useState('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [waLinks, setWaLinks] = useState({});
  const [form, setForm] = useState({
    order_folio: '',
    customer_name: '',
    customer_phone: '',
    customer_instagram: '',
    direction: 'entrante',
    carrier: 'DHL',
    tracking_number: '',
    origin_city: '',
    destination_city: 'Querétaro — Sucursal Juriquilla (Taller Central)',
    notes: ''
  });

  const filtered = shipments.filter((s) => {
    if (filterDir !== 'todos' && s.direction !== filterDir) return false;
    if (filterStatus !== 'todos' && s.status !== filterStatus) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        (s.tracking_number || '').toLowerCase().includes(q) ||
        (s.customer_name || '').toLowerCase().includes(q) ||
        (s.carrier || '').toLowerCase().includes(q) ||
        (s.order_folio || '').toLowerCase().includes(q) ||
        (s.origin_city || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handleDirectionChange(direction) {
    setForm((prev) => ({
      ...prev,
      direction,
      origin_city: direction === 'retorno' ? 'Querétaro — Sucursal Juriquilla (Taller Central)' : '',
      destination_city: direction === 'entrante' ? 'Querétaro — Sucursal Juriquilla (Taller Central)' : ''
    }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.tracking_number.trim()) return;
    try {
      const linked = form.order_folio ? orders.find((o) => o.folio === form.order_folio) : null;
      const created = await api.createShipment({
        ...form,
        order_id: linked?.id || null
      });
      onShipmentAdded(created);
      setShowForm(false);
      setForm({
        order_folio: '',
        customer_name: '',
        customer_phone: '',
        customer_instagram: '',
        direction: 'entrante',
        carrier: 'DHL',
        tracking_number: '',
        origin_city: '',
        destination_city: 'Querétaro — Sucursal Juriquilla (Taller Central)',
        notes: ''
      });
      onNotifyToast(`Guía ${created.carrier} (${created.tracking_number}) registrada.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleStatusUpdate(ship, nextStatus) {
    setBusyId(ship.id);
    try {
      const updated = await api.updateShipment(ship.id, { status: nextStatus });
      onShipmentUpdated(updated);
      onNotifyToast(`Envío ${ship.tracking_number} actualizado.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleNotifyTracking(ship) {
    if (!ship.customer_phone) {
      onNotifyToast('Este envío no tiene teléfono WhatsApp registrado.', 'error');
      return;
    }
    try {
      const res = await api.sendNotification({
        orderId: ship.order_id,
        orderFolio: ship.order_folio,
        recipientType: 'cliente',
        recipientName: ship.customer_name,
        channel: 'whatsapp',
        destination: ship.customer_phone,
        templateKey: 'guia_envio',
        carrier: ship.carrier,
        trackingNumber: ship.tracking_number
      });
      if (res.whatsappUrl) {
        setWaLinks((prev) => ({ ...prev, [ship.id]: res.whatsappUrl }));
      }
      onNotifyToast(`Guía ${ship.tracking_number} enviada/registrada por WhatsApp a ${ship.customer_name}.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  function exportShipmentsCsv() {
    const rows = [
      ['Paqueteria', 'Guia', 'Direccion', 'Folio', 'Cliente', 'Telefono', 'Origen', 'Destino', 'Estatus', 'Notas', 'Fecha'],
      ...filtered.map((s) => [
        s.carrier,
        s.tracking_number,
        s.direction,
        s.order_folio || '',
        s.customer_name,
        s.customer_phone || '',
        s.origin_city || '',
        s.destination_city || '',
        s.status,
        s.notes || '',
        s.created_at
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gildux-envios-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotifyToast(`Exportados ${filtered.length} envío(s) a CSV.`);
  }

  return (
    <div className="space-y-6 animate-atelier-in">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="atelier-eyebrow">Logística Foránea · Recepción Juriquilla</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
            Envíos <span className="italic text-[#EAD2A8] font-normal">Nacionales</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Servicio a toda la República Mexicana con recepción centralizada en{' '}
            <strong className="text-[#EAD2A8]">Sucursal Juriquilla (Taller Central)</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8E8375] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Guía, cliente o paquetería..."
              className="atelier-input rounded-lg pl-8 pr-3 py-2 text-xs w-48 sm:w-56"
            />
          </div>
          <select
            value={filterDir}
            onChange={(e) => setFilterDir(e.target.value)}
            className="atelier-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="todos">Dirección: Todas ({shipments.length})</option>
            <option value="entrante">Entrantes a Juriquilla</option>
            <option value="retorno">Retornos al Cliente</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="atelier-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="todos">Estatus: Todos</option>
            {SHIPMENT_STATUSES.map((st) => (
              <option key={st.key} value={st.key}>{st.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportShipmentsCsv}
            className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C8A267]" /> CSV
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Cerrar' : 'Registrar Guía'}
          </button>
        </div>
      </div>

      <div className="brass-divider" />

      {/* New Shipment Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="gildux-card rounded-lg p-5 space-y-4">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium">
            Nueva Guía de Paquetería Nacional
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Tipo de Envío</label>
              <select
                value={form.direction}
                onChange={(e) => handleDirectionChange(e.target.value)}
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="entrante">Entrante (Cliente → Taller Juriquilla)</option>
                <option value="retorno">Retorno (Taller Juriquilla → Cliente)</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Paquetería</label>
              <select
                value={form.carrier}
                onChange={(e) => setForm({ ...form, carrier: e.target.value })}
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              >
                {CARRIERS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Número de Guía *</label>
              <input
                required
                value={form.tracking_number}
                onChange={(e) => setForm({ ...form, tracking_number: e.target.value })}
                placeholder="Ej. DHL-99887766MX"
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Cliente *</label>
              <input
                required
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                placeholder="Nombre completo"
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">WhatsApp</label>
              <input
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                placeholder="5255..."
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Instagram / Folio Vinculado</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={form.customer_instagram}
                  onChange={(e) => setForm({ ...form, customer_instagram: e.target.value })}
                  placeholder="@usuario"
                  className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                />
                <select
                  value={form.order_folio}
                  onChange={(e) => setForm({ ...form, order_folio: e.target.value })}
                  className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2 py-2 text-xs text-white"
                >
                  <option value="">Sin folio</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.folio}>#{o.folio}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Ciudad de Origen</label>
              <input
                value={form.origin_city}
                onChange={(e) => setForm({ ...form, origin_city: e.target.value })}
                placeholder="Ej. CDMX, Guadalajara, Monterrey"
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] text-[#9B9080] block mb-1">Destino</label>
              <input
                value={form.destination_city}
                onChange={(e) => setForm({ ...form, destination_city: e.target.value })}
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Notas del paquete (piezas incluidas, nota interior verificada, etc.)"
              className="flex-1 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="gildux-gradient gildux-gradient-hover px-5 py-2 rounded-lg text-xs font-medium text-white cursor-pointer"
            >
              Guardar Guía
            </button>
          </div>
        </form>
      )}

      {/* Shipments List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((ship) => {
          const stMeta = SHIPMENT_STATUSES.find((s) => s.key === ship.status) || SHIPMENT_STATUSES[0];
          const next = getNextShipmentStatus(ship.status);
          const stepIdx = SHIPMENT_STATUSES.findIndex((s) => s.key === ship.status);
          return (
            <div key={ship.id} className="gildux-card rounded-lg p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs px-2 py-0.5 rounded bg-[#C8A267]/20 text-[#EAD2A8] font-semibold">
                      {ship.carrier}
                    </span>
                    <span className="font-mono text-sm font-semibold text-white">{ship.tracking_number}</span>
                    {ship.order_folio && (
                      <span className="text-xs text-[#C8A267]">#{ship.order_folio}</span>
                    )}
                  </div>
                  <div className="text-xs text-[#9B9080] mt-1">
                    {ship.customer_name} {ship.customer_instagram ? `· ${ship.customer_instagram}` : ''}{' '}
                    {ship.customer_phone ? `· ${ship.customer_phone}` : ''}
                  </div>
                </div>
                <span className={`text-[11px] px-2.5 py-1 rounded-full border shrink-0 ${stMeta.badge}`}>
                  {stMeta.label}
                </span>
              </div>

              <div className="text-xs text-[#DFD3C3] bg-[#14110E] border border-[#C8A267]/18 rounded-xl p-3 space-y-1">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C8A267] shrink-0" />
                  <span className="text-[#9B9080]">Origen:</span> {ship.origin_city || 'Por confirmar'}
                </div>
                <div className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#C8A267] shrink-0" />
                  <span className="text-[#9B9080]">Destino:</span> {ship.destination_city}
                </div>
              </div>

              {ship.notes && <p className="text-xs text-[#9B9080] leading-relaxed">{ship.notes}</p>}

              {/* 5-step progress */}
              <div className="grid grid-cols-5 gap-1">
                {SHIPMENT_STATUSES.map((s, idx) => (
                  <div
                    key={s.key}
                    title={s.label}
                    className={`h-1.5 rounded-full ${idx <= stepIdx ? 'bg-[#C8A267]' : 'bg-[#1D1813]'}`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#8E8375]">
                  Actualizado {formatRelativeTime(ship.updated_at)}
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => handleNotifyTracking(ship)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/60 text-emerald-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Enviar Guía WA
                  </button>
                  {waLinks[ship.id] && (
                    <a
                      href={waLinks[ship.id]}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-400 underline flex items-center gap-1"
                    >
                      Abrir <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {next && (
                    <button
                      disabled={busyId === ship.id}
                      onClick={() => handleStatusUpdate(ship, next.key)}
                      className="gildux-gradient gildux-gradient-hover text-xs px-3 py-1.5 rounded-lg text-white font-medium flex items-center gap-1 cursor-pointer"
                    >
                      {next.key === 'entregado_cliente' ? (
                        <>
                          <PackageCheck className="w-3.5 h-3.5" /> Marcar Entregado
                        </>
                      ) : (
                        <>
                          Avanzar <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
