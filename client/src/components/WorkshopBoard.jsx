import React, { useState } from 'react';
import { ArrowRight, MapPin, Wrench, Truck, CheckCircle2, Briefcase, Plus, X } from 'lucide-react';
import { api, CATEGORIES, getNextItemStatus, formatRelativeTime } from '../lib/api.js';

const COLUMNS = [
  { key: 'recibido_sucursal', title: 'En Recepción', subtitle: 'Esperando traslado a Taller', icon: MapPin },
  { key: 'en_transito_taller', title: 'Tránsito → Taller', subtitle: 'En ruta a Juriquilla', icon: Truck },
  { key: 'en_taller', title: 'En Taller Central', subtitle: 'Juriquilla (Único Taller)', icon: Wrench, highlight: true },
  { key: 'listo_taller', title: 'Listo en Taller', subtitle: 'Listo para regresar a sucursal', icon: CheckCircle2 },
  { key: 'listo_entrega', title: 'Listo en Sucursal', subtitle: 'Esperando al cliente', icon: CheckCircle2 }
];

export function WorkshopBoard({
  orders,
  branches = [],
  transfers = [],
  activeBranchId,
  onSelectOrder,
  onOrderUpdated,
  onTransfersUpdated,
  onNotifyToast
}) {
  const [movingId, setMovingId] = useState(null);
  const [showBagForm, setShowBagForm] = useState(false);
  const [fromBranch, setFromBranch] = useState(activeBranchId === 'juriquilla' ? 'plaza-el-puente' : activeBranchId || 'plaza-el-puente');
  const [toBranch, setToBranch] = useState('juriquilla');
  const [courierName, setCourierName] = useState('Mensajero Interno GILDUX');
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [bagNotes, setBagNotes] = useState('');
  const [busyBagId, setBusyBagId] = useState(null);
  const [originFilter, setOriginFilter] = useState('todas');
  const [catFilter, setCatFilter] = useState('todas');

  const activeItems = orders
    .filter((o) => o.status !== 'cerrado' && o.status !== 'cancelado')
    .filter((o) => (originFilter === 'todas' ? true : o.origin_branch_id === originFilter))
    .flatMap((order) =>
      order.items
        .filter((item) => item.status !== 'entregado')
        .filter((item) => (catFilter === 'todas' ? true : item.category === catFilter))
        .map((item) => ({ ...item, order }))
    );

  const eligibleItems = activeItems.filter(
    (i) => i.status === 'recibido_sucursal' || i.status === 'listo_taller' || i.status === 'en_transito_taller'
  );

  function toggleItemSelection(id) {
    setSelectedItemIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function advanceItem(item, e) {
    e.stopPropagation();
    const next = getNextItemStatus(item.status);
    if (!next) return;
    setMovingId(item.id);
    try {
      const updated = await api.updateItem(item.id, { status: next.key });
      onOrderUpdated(updated);
      onNotifyToast(`#${item.order.folio} · ${item.item_name} → ${next.short}`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setMovingId(null);
    }
  }

  async function handleCreateBag(e) {
    e.preventDefault();
    if (selectedItemIds.length === 0) {
      onNotifyToast('Selecciona al menos una pieza para despachar la valija.', 'error');
      return;
    }
    try {
      const created = await api.createTransfer({
        from_branch_id: fromBranch,
        to_branch_id: toBranch,
        courier_name: courierName,
        item_ids: selectedItemIds,
        notes: bagNotes
      });
      if (onTransfersUpdated) {
        onTransfersUpdated([created, ...transfers.filter((t) => t.id !== created.id)]);
      }
      setShowBagForm(false);
      setSelectedItemIds([]);
      setBagNotes('');
      onNotifyToast(`Valija ${created.code} despachada con ${created.items_count} pieza(s).`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleReceiveBag(bag) {
    setBusyBagId(bag.id);
    try {
      const updated = await api.receiveTransfer(bag.id);
      if (onTransfersUpdated) {
        onTransfersUpdated(transfers.map((t) => (t.id === updated.id ? updated : t)));
      }
      onNotifyToast(`Valija ${bag.code} recibida en ${bag.to_branch_name}. Estatus de piezas actualizado.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setBusyBagId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-gildux text-2xl text-white tracking-wide">
            Logística & Taller Central Juriquilla
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Control de traslados desde Plaza El Puente y Antea hacia el único taller en Querétaro.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="bg-[#141414] border border-zinc-700 rounded-xl px-2.5 py-2 text-xs text-zinc-200"
          >
            <option value="todas">Origen: Todas</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.short_name}</option>
            ))}
          </select>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="bg-[#141414] border border-zinc-700 rounded-xl px-2.5 py-2 text-xs text-zinc-200"
          >
            <option value="todas">Categoría: Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
          <span className="text-xs px-3 py-1.5 rounded-full bg-[#A8844F]/15 border border-[#A8844F]/40 text-[#E3C492]">
            {activeItems.length} piezas
          </span>
          <button
            onClick={() => setShowBagForm((v) => !v)}
            className="gildux-gradient gildux-gradient-hover px-3.5 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
          >
            {showBagForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showBagForm ? 'Cerrar' : 'Armar Valija'}
          </button>
        </div>
      </div>

      {/* Transfer Bag Creation Form */}
      {showBagForm && (
        <form onSubmit={handleCreateBag} className="gildux-card rounded-2xl p-5 space-y-4 border-[#A8844F]/50">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium flex items-center gap-2">
            <Briefcase className="w-4 h-4" /> Nuevo Manifiesto de Valija de Traslado
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Sucursal Origen</label>
              <select
                value={fromBranch}
                onChange={(e) => setFromBranch(e.target.value)}
                className="w-full bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.short_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Sucursal Destino</label>
              <select
                value={toBranch}
                onChange={(e) => setToBranch(e.target.value)}
                className="w-full bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.short_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Mensajero / Chofer</label>
              <input
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                className="w-full bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] text-zinc-400">
              Selecciona las piezas a incluir en la valija ({selectedItemIds.length} seleccionada(s)):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
              {eligibleItems.map((it) => {
                const checked = selectedItemIds.includes(it.id);
                return (
                  <label
                    key={it.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 cursor-pointer ${
                      checked ? 'bg-[#A8844F]/20 border-[#A8844F]' : 'bg-[#141414] border-zinc-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItemSelection(it.id)}
                      className="accent-[#A8844F] mt-0.5"
                    />
                    <div>
                      <div className="font-medium text-white">#{it.order.folio} · {it.item_name}</div>
                      <div className="text-[11px] text-zinc-400">{it.current_branch_name}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex gap-3">
            <input
              value={bagNotes}
              onChange={(e) => setBagNotes(e.target.value)}
              placeholder="Notas del traslado (hora de salida, sellos de seguridad...)"
              className="flex-1 bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="gildux-gradient gildux-gradient-hover px-5 py-2 rounded-lg text-xs font-medium text-white cursor-pointer">
              Despachar Valija
            </button>
          </div>
        </form>
      )}

      {/* Adaptive Kanban Pipeline: horizontal snap-scroll on mobile/tablet, 5-col grid on desktop */}
      <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
        {COLUMNS.map((col) => {
          const Icon = col.icon;
          const colItems = activeItems.filter((i) => i.status === col.key);
          return (
            <div
              key={col.key}
              className={`min-w-[270px] sm:min-w-[290px] lg:min-w-0 snap-start rounded-2xl p-3.5 border flex flex-col min-h-[380px] ${
                col.highlight
                  ? 'bg-[#171410] border-[#A8844F]/50'
                  : 'bg-[#141414] border-zinc-800/90'
              }`}
            >
              <div className="pb-3 mb-3 border-b border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-white">
                    <Icon className={`w-4 h-4 ${col.highlight ? 'text-[#C6A36C]' : 'text-zinc-400'}`} />
                    {col.title}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">{col.subtitle}</div>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-200">
                  {colItems.length}
                </span>
              </div>

              <div className="space-y-2.5 flex-1">
                {colItems.length === 0 ? (
                  <div className="text-xs text-zinc-600 text-center py-8 border border-dashed border-zinc-800 rounded-xl">
                    Sin piezas en esta etapa
                  </div>
                ) : (
                  colItems.map((item) => {
                    const next = getNextItemStatus(item.status);
                    return (
                      <div
                        key={item.id}
                        onClick={() => onSelectOrder(item.order)}
                        className="p-3 rounded-xl bg-[#1D1D1D] border border-zinc-800 hover:border-[#A8844F]/50 transition cursor-pointer space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#E3C492]">#{item.order.folio}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            {item.current_branch_name}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-white leading-snug">
                          {item.item_name}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {item.order.customer_name} · Entrega: {item.order.due_date}
                        </div>
                        {next && (
                          <button
                            disabled={movingId === item.id}
                            onClick={(e) => advanceItem(item, e)}
                            className="w-full mt-1 text-[11px] py-1.5 px-2 rounded-lg bg-[#262626] hover:bg-[#A8844F]/25 border border-zinc-700 hover:border-[#A8844F]/60 text-zinc-200 flex items-center justify-center gap-1 transition cursor-pointer"
                          >
                            Mover a {next.short} <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Transfer Bags Manifest List */}
      <div className="gildux-card rounded-2xl p-5 space-y-3">
        <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium flex items-center gap-2">
          <Briefcase className="w-4 h-4" /> Manifiesto de Valijas de Traslado ({transfers.length})
        </div>
        {transfers.length === 0 ? (
          <div className="text-xs text-zinc-500 py-3">
            Aún no hay valijas despachadas. Usa "Armar Valija" para agrupar piezas entre sucursales y el Taller Central Juriquilla.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {transfers.map((bag) => {
              const isReceived = bag.status === 'recibida';
              return (
                <div key={bag.id} className="p-4 rounded-xl bg-[#151515] border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#E3C492]">{bag.code}</span>
                      <span className="text-xs text-white font-medium">
                        {bag.from_branch_name} → {bag.to_branch_name}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${
                        isReceived
                          ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                          : 'bg-sky-950/80 border-sky-700/60 text-sky-300'
                      }`}
                    >
                      {isReceived ? 'Recibida' : 'En Tránsito'}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Mensajero: {bag.courier_name} · {bag.items_count} pieza(s) · {formatRelativeTime(bag.created_at)}
                  </div>
                  {bag.items?.length > 0 && (
                    <div className="text-[11px] text-zinc-300 space-y-0.5">
                      {bag.items.map((it) => (
                        <div key={it.id}>• #{it.folio} — {it.item_name} ({it.customer_name})</div>
                      ))}
                    </div>
                  )}
                  {!isReceived && (
                    <button
                      disabled={busyBagId === bag.id}
                      onClick={() => handleReceiveBag(bag)}
                      className="w-full mt-1 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar Recepción en {bag.to_branch_name}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
