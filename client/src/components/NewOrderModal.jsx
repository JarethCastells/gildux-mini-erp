import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { api, CATEGORIES, SERVICE_SUGGESTIONS, formatCurrency } from '../lib/api.js';
import { LIMITS, validatePhone } from '../lib/permissions.js';

export function NewOrderModal({ branches, activeBranchId, onClose, onCreated, onNotifyToast }) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const defaultDue = new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    customer_instagram: '',
    origin_branch_id: activeBranchId || 'plaza-el-puente',
    pickup_branch_id: activeBranchId || 'plaza-el-puente',
    due_date: defaultDue,
    priority: 'normal',
    paid_amount: 0,
    notes: ''
  });

  const [items, setItems] = useState([
    { category: 'calzado', item_name: '', brand: '', service_type: SERVICE_SUGGESTIONS[0], price: 650 }
  ]);
  const [submitting, setSubmitting] = useState(false);

  const total = items.reduce((sum, it) => sum + (Number(it.price) || 0), 0);

  function addItemRow() {
    if (items.length >= LIMITS.MAX_ITEMS_PER_ORDER) {
      onNotifyToast(`Límite máximo de ${LIMITS.MAX_ITEMS_PER_ORDER} artículos por ticket.`, 'error');
      return;
    }
    setItems([
      ...items,
      { category: 'chamarra', item_name: '', brand: '', service_type: SERVICE_SUGGESTIONS[2], price: 850 }
    ]);
  }

  function removeItemRow(idx) {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== idx));
  }

  function updateItemRow(idx, patch) {
    setItems(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.customer_name.trim() || !validatePhone(form.customer_phone)) {
      onNotifyToast(`Ingresa un teléfono/WhatsApp válido de al menos ${LIMITS.MIN_PHONE_DIGITS} dígitos.`, 'error');
      return;
    }
    if (form.due_date < todayStr) {
      onNotifyToast('La fecha promesa de entrega no puede ser anterior a hoy.', 'error');
      return;
    }
    if (Number(form.paid_amount) > total) {
      onNotifyToast(`El anticipo (${formatCurrency(form.paid_amount)}) no puede superar el total (${formatCurrency(total)}).`, 'error');
      return;
    }
    if (items.some((i) => !i.item_name.trim())) {
      onNotifyToast('Completa el nombre de cada artículo en el pedido.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createOrder({ ...form, items });
      onCreated(created);
      onNotifyToast(`Pedido #${created.folio} creado y sincronizado en las 3 sucursales.`);
      onClose();
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4">
      <div className="gildux-card w-full sm:max-w-3xl h-[100dvh] sm:h-auto sm:max-h-[92vh] rounded-none sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#C8A267]/25 flex items-center justify-between bg-[#100D0B]">
          <div>
            <h2 className="font-serif-gildux text-xl text-[#EAD2A8] tracking-wider">
              Nuevo Ticket Multi-Prenda
            </h2>
            <p className="text-xs text-[#9B9080]">
              Registra uno o varios artículos bajo un mismo folio con sincronización inmediata
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-[#9B9080] hover:text-white hover:bg-[#1D1813] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">Nombre del Cliente *</label>
              <input
                required
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                placeholder="Ej. Ana Lucía Herrera"
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white focus:border-[#C8A267] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">WhatsApp / Teléfono *</label>
              <input
                required
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                placeholder="Ej. 524421234567"
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white focus:border-[#C8A267] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">Correo Electrónico</label>
              <input
                type="email"
                value={form.customer_email}
                onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                placeholder="cliente@correo.com"
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white focus:border-[#C8A267] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">Instagram (Opcional)</label>
              <input
                value={form.customer_instagram}
                onChange={(e) => setForm({ ...form, customer_instagram: e.target.value })}
                placeholder="@usuario"
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white focus:border-[#C8A267] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">Sucursal donde deja el pedido</label>
              <select
                value={form.origin_branch_id}
                onChange={(e) => setForm({ ...form, origin_branch_id: e.target.value, pickup_branch_id: e.target.value })}
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.short_name} {b.has_workshop ? '★ Taller' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">Sucursal donde recogerá</label>
              <select
                value={form.pickup_branch_id}
                onChange={(e) => setForm({ ...form, pickup_branch_id: e.target.value })}
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.short_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-[#9B9080] block mb-1">Fecha Promesa de Entrega</label>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#9B9080] block mb-1">Prioridad</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="normal">Normal</option>
                  <option value="urgente">Urgente</option>
                  <option value="vip">VIP</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[#9B9080] block mb-1">Anticipo ($)</label>
                <input
                  type="number"
                  min="0"
                  value={form.paid_amount}
                  onChange={(e) => setForm({ ...form, paid_amount: Number(e.target.value) })}
                  className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          </div>

          {/* Items section */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium">
                Artículos del Pedido ({items.length})
              </h3>
              <button
                type="button"
                onClick={addItemRow}
                className="text-xs px-3 py-1.5 rounded-lg border border-[#C8A267]/40 text-[#EAD2A8] hover:bg-[#C8A267]/15 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir otro artículo
              </button>
            </div>

            <div className="space-y-3">
              {items.map((it, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#14110E] border border-[#C8A267]/18 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <select
                      value={it.category}
                      onChange={(e) => updateItemRow(idx, { category: e.target.value })}
                      className="sm:col-span-3 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>{c.label}</option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="Descripción (ej. Chamarra de piel)"
                      value={it.item_name}
                      onChange={(e) => updateItemRow(idx, { item_name: e.target.value })}
                      className="sm:col-span-4 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                    />
                    <input
                      placeholder="Marca (ej. Louis Vuitton)"
                      value={it.brand}
                      onChange={(e) => updateItemRow(idx, { brand: e.target.value })}
                      className="sm:col-span-3 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        value={it.price}
                        onChange={(e) => updateItemRow(idx, { price: Number(e.target.value) })}
                        className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                      />
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="p-1.5 text-[#8E8375] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    list="service-suggestions"
                    placeholder="Servicio a realizar..."
                    value={it.service_type}
                    onChange={(e) => updateItemRow(idx, { service_type: e.target.value })}
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-xs text-[#F5EFE4]"
                  />
                </div>
              ))}
              <datalist id="service-suggestions">
                {SERVICE_SUGGESTIONS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="text-xs text-[#9B9080] block mb-1">Observaciones Generales</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Detalles de manchas, rasgaduras o preferencias de entrega..."
              className="w-full bg-[#100D0B] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-sm text-white focus:border-[#C8A267] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#C8A267]/18">
            <div>
              <div className="text-xs text-[#9B9080]">Total estimado</div>
              <div className="text-xl font-semibold text-[#EAD2A8]">{formatCurrency(total)}</div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm text-[#9B9080] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="gildux-gradient gildux-gradient-hover px-5 py-2.5 rounded-lg text-sm font-medium text-white shadow-lg cursor-pointer"
              >
                {submitting ? 'Guardando...' : 'Crear Pedido'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
