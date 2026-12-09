import React, { useState } from 'react';
import { ArrowRight, MapPin, Wrench, Truck, CheckCircle2, Briefcase, Plus, X, Printer } from 'lucide-react';
import { api, CATEGORIES, getNextItemStatus, formatRelativeTime } from '../lib/api.js';
import { TransferManifestModal } from './TransferManifestModal.jsx';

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
  const [printBag, setPrintBag] = useState(null);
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

  const activeWorkshopItems = activeItems.filter((it) => it.status === 'en_taller' || it.status === 'en_transito_taller');
  const avgActiveDays =
    activeWorkshopItems.length > 0
      ? (
          activeWorkshopItems.reduce((sum, it) => {
            const start = new Date(it.order?.created_at || Date.now()).getTime();
            return sum + Math.max(0.2, (Date.now() - start) / (24 * 3600 * 1000));
          }, 0) / activeWorkshopItems.length
        ).toFixed(1)
      : '0.0';
  const DAILY_CAPACITY = 25;
  const capacityPct = Math.min(100, Math.round((activeWorkshopItems.length / DAILY_CAPACITY) * 100));

  return (
    <div className="space-y-6 animate-atelier-in">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="atelier-eyebrow">Taller Central Único · Juriquilla</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
            Logística & Taller Central
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1 flex items-center gap-2 flex-wrap">
            <span>Control de traslados desde Plaza El Puente y Antea hacia el banco de restauración en Querétaro.</span>
            <span className="font-mono-folio text-[11px] px-2 py-0.5 rounded bg-[#C8A267]/15 border border-[#C8A267]/35 text-[#EAD2A8]">
              SLA Activo Promedio: {avgActiveDays} d
            </span>
            <span
              className={`font-mono-folio text-[11px] px-2 py-0.5 rounded border ${
                capacityPct >= 85
                  ? 'bg-amber-950/70 border-amber-600/55 text-amber-200'
                  : 'bg-emerald-950/60 border-emerald-700/50 text-emerald-200'
              }`}
            >
              Capacidad Taller: {activeWorkshopItems.length}/{DAILY_CAPACITY} ({capacityPct}%)
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="atelier-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="todas">Origen: Todas</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.short_name}</option>
            ))}
          </select>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="atelier-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="todas">Categoría: Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
          <span className="font-mono-gildux text-xs px-3 py-1.5 rounded-md bg-[#C8A267]/15 border border-[#C8A267]/40 text-[#EAD2A8]">
            {activeItems.length} piezas
          </span>
          <button
            onClick={() => setShowBagForm((v) => !v)}
            className="gildux-gradient gildux-gradient-hover px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {showBagForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showBagForm ? 'Cerrar' : 'Armar Valija'}
          </button>
        </div>
      </div>

      <div className="brass-divider" />

      {/* Transfer Bag Creation Form */}
      {showBagForm && (
        <form onSubmit={handleCreateBag} className="atelier-panel-elevated atelier-corners rounded-lg p-5 space-y-4">
          <div className="atelier-eyebrow">
            <Briefcase className="w-3.5 h-3.5" /> Nuevo Manifiesto de Valija de Traslado
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1">Boutique Origen</label>
              <select
                value={fromBranch}
                onChange={(e) => setFromBranch(e.target.value)}
                className="atelier-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.short_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1">Boutique Destino</label>
              <select
                value={toBranch}
                onChange={(e) => setToBranch(e.target.value)}
                className="atelier-input w-full rounded-lg px-3 py-2 text-xs"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.short_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1">Mensajero / Chofer</label>
              <input
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                className="atelier-input w-full rounded-lg px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] text-[#9B9080]">
              Selecciona las piezas a incluir en la valija ({selectedItemIds.length} seleccionada(s)):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
              {eligibleItems.map((it) => {
                const checked = selectedItemIds.includes(it.id);
                return (
                  <label
                    key={it.id}
                    className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 cursor-pointer transition ${
                      checked ? 'bg-[#C8A267]/18 border-[#C8A267]/60' : 'bg-[#120F0D] border-[#C8A267]/16'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItemSelection(it.id)}
                      className="accent-[#C8A267] mt-0.5"
                    />
                    <div>
                      <div className="font-medium text-[#F5EFE4]">
                        <span className="font-mono-gildux text-[#EAD2A8]">#{it.order.folio}</span> · {it.item_name}
                      </div>
                      <div className="text-[11px] text-[#8E8375]">{it.current_branch_name}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={bagNotes}
              onChange={(e) => setBagNotes(e.target.value)}
              placeholder="Notas del traslado (hora de salida, sellos de seguridad...)"
              className="atelier-input flex-1 rounded-lg px-3 py-2 text-xs"
            />
            <button type="submit" className="gildux-gradient gildux-gradient-hover px-5 py-2 rounded-lg text-xs cursor-pointer">
              Despachar Valija
            </button>
          </div>
        </form>
      )}

      {/* Adaptive Kanban Pipeline */}
      <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
        {COLUMNS.map((col) => {
          const Icon = col.icon;
          const colItems = activeItems.filter((i) => i.status === col.key);
          return (
            <div
              key={col.key}
              className={`min-w-[270px] sm:min-w-[290px] lg:min-w-0 snap-start rounded-lg p-3.5 border flex flex-col min-h-[400px] ${
                col.highlight
                  ? 'bg-gradient-to-b from-[#1D1710] to-[#120F0C] border-[#C8A267]/45 shadow-[inset_0_1px_0_rgba(234,210,168,0.14)]'
                  : 'bg-[#110E0C] border-[#C8A267]/16'
              }`}
            >
              <div className="pb-3 mb-3 border-b border-[#C8A267]/16 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#F5EFE4]">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${col.highlight ? 'text-[#C8A267]' : 'text-[#8E8375]'}`} />
                    <span className="truncate">{col.title}</span>
                  </div>
                  <div className="text-[10.5px] text-[#8E8375] mt-0.5 truncate">{col.subtitle}</div>
                </div>
                <span className="font-mono-gildux text-xs font-semibold px-2 py-0.5 rounded-md bg-[#1C1712] border border-[#C8A267]/25 text-[#EAD2A8] shrink-0">
                  {colItems.length}
                </span>
              </div>

              <div className="space-y-2.5 flex-1">
                {colItems.length === 0 ? (
                  <div className="text-xs text-[#6D6458] text-center py-10 border border-dashed border-[#C8A267]/18 rounded-lg">
                    Sin piezas en esta etapa
                  </div>
                ) : (
                  colItems.map((item) => {
                    const next = getNextItemStatus(item.status);
                    return (
                      <div
                        key={item.id}
                        onClick={() => onSelectOrder(item.order)}
                        className="ticket-stub rounded-lg p-3 hover:border-[#C8A267]/60 transition cursor-pointer space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-gildux text-xs font-semibold text-[#EAD2A8]">#{item.order.folio}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1B1712] border border-[#C8A267]/20 text-[#DFD3C3] truncate max-w-[125px]">
                            {item.current_branch_name}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-[#F5EFE4] leading-snug">
                          {item.item_name}
                        </div>
                        <div className="text-[11px] text-[#9B9080]">
                          {item.order.customer_name} · <span className="font-mono-gildux">{item.order.due_date}</span>
                        </div>
                        {next && (
                          <button
                            disabled={movingId === item.id}
                            onClick={(e) => advanceItem(item, e)}
                            className="w-full mt-1 text-[11px] py-1.5 px-2 rounded-md bg-[#1C1712] hover:bg-[#C8A267]/22 border border-[#C8A267]/25 hover:border-[#C8A267]/60 text-[#EAD2A8] flex items-center justify-center gap-1 transition cursor-pointer"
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
      <div className="atelier-panel rounded-lg p-5 space-y-4">
        <div className="atelier-eyebrow">
          <Briefcase className="w-3.5 h-3.5" /> Manifiesto de Valijas de Traslado ({transfers.length})
        </div>
        {transfers.length === 0 ? (
          <div className="text-xs text-[#8E8375] py-3">
            Aún no hay valijas despachadas. Usa "Armar Valija" para agrupar piezas entre sucursales y el Taller Central Juriquilla.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {transfers.map((bag) => {
              const isReceived = bag.status === 'recibida';
              return (
                <div key={bag.id} className="p-4 rounded-lg bg-[#120F0D] border border-[#C8A267]/18 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-gildux text-xs font-semibold text-[#EAD2A8]">{bag.code}</span>
                      <span className="text-xs text-[#F5EFE4] font-medium truncate">
                        {bag.from_branch_name} → {bag.to_branch_name}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${
                        isReceived
                          ? 'bg-emerald-950/75 border-emerald-700/55 text-emerald-200'
                          : 'bg-sky-950/75 border-sky-700/55 text-sky-200'
                      }`}
                    >
                      {isReceived ? 'Recibida' : 'En Tránsito'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9B9080]">
                    Mensajero: {bag.courier_name} · {bag.items_count} pieza(s) · {formatRelativeTime(bag.created_at)}
                  </div>
                  {bag.items?.length > 0 && (
                    <div className="text-[11px] text-[#DFD3C3] space-y-0.5 pt-1 border-t border-[#C8A267]/12">
                      {bag.items.map((it) => (
                        <div key={it.id}>
                          • <span className="font-mono-gildux text-[#C8A267]">#{it.folio}</span> — {it.item_name} ({it.customer_name})
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    {!isReceived && (
                      <button
                        disabled={busyBagId === bag.id}
                        onClick={() => handleReceiveBag(bag)}
                        className="flex-1 py-2 rounded-lg bg-emerald-900/80 hover:bg-emerald-800 border border-emerald-600/50 text-xs font-medium text-emerald-100 flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar Recepción en {bag.to_branch_name}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPrintBag(bag)}
                      aria-label={`Imprimir manifiesto de valija ${bag.code}`}
                      className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs text-[#EAD2A8] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Manifiesto
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {printBag && <TransferManifestModal bag={printBag} onClose={() => setPrintBag(null)} />}
    </div>
  );
}
