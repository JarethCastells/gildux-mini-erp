import React, { useState } from 'react';
import { Gem, Plus, MapPin, ShieldCheck, CheckCircle2, X, Printer, Search, Download } from 'lucide-react';
import { api, CATEGORIES, formatCurrency } from '../lib/api.js';
import { SalesReceiptModal } from './SalesReceiptModal.jsx';

export function PreLovedView({ items, branches, activeBranchId, onItemUpdated, onItemAdded, onNotifyToast }) {
  const [showAdd, setShowAdd] = useState(false);
  const [sellingItem, setSellingItem] = useState(null);
  const [receiptItem, setReceiptItem] = useState(null);
  const [buyerName, setBuyerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('tarjeta');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [branchFilter, setBranchFilter] = useState('todas');
  const [form, setForm] = useState({
    title: '',
    brand: '',
    category: 'bolso',
    condition_grade: 'Excelente (9.5/10)',
    price: 9500,
    branch_id: activeBranchId || 'juriquilla',
    authenticity_cert: 'Certificado GILDUX',
    notes: ''
  });

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.brand.trim()) return;
    try {
      const created = await api.createPreLoved(form);
      onItemAdded(created);
      setShowAdd(false);
      setForm({
        title: '',
        brand: '',
        category: 'bolso',
        condition_grade: 'Excelente (9.5/10)',
        price: 9500,
        branch_id: activeBranchId || 'juriquilla',
        authenticity_cert: 'Certificado GILDUX',
        notes: ''
      });
      onNotifyToast(`Pieza PreLoved ${created.brand} agregada a vitrina.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleSell(e) {
    e.preventDefault();
    if (!sellingItem) return;
    try {
      const updated = await api.sellPreLoved(sellingItem.id, {
        buyer_name: buyerName || 'Cliente Boutique',
        payment_method: paymentMethod
      });
      onItemUpdated(updated);
      setReceiptItem(updated);
      setSellingItem(null);
      setBuyerName('');
      onNotifyToast(`Venta PreLoved registrada: ${updated.brand} ${updated.title} (${formatCurrency(updated.price)}).`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  const availableCount = items.filter((i) => i.status === 'disponible').length;
  const availableValue = items.filter((i) => i.status === 'disponible').reduce((sum, i) => sum + (Number(i.price) || 0), 0);
  const soldValue = items.filter((i) => i.status === 'vendido').reduce((sum, i) => sum + (Number(i.price) || 0), 0);

  const filteredItems = items.filter((item) => {
    if (statusFilter !== 'todos' && item.status !== statusFilter) return false;
    if (branchFilter !== 'todas' && item.branch_id !== branchFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        (item.brand || '').toLowerCase().includes(q) ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.code || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  function exportPreLovedCsv() {
    const rows = [
      ['Codigo', 'Marca', 'Modelo', 'Categoria', 'Condicion', 'Precio MXN', 'Sucursal', 'Estatus', 'Certificado', 'Comprador'],
      ...filteredItems.map((i) => [
        i.code || '',
        i.brand || '',
        i.title || '',
        i.category || '',
        i.condition_grade || '',
        i.price || 0,
        i.branch_name || i.branch_id || '',
        i.status || '',
        i.authenticity_cert || '',
        i.buyer_name || ''
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gildux-preloved-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotifyToast(`Exportadas ${filteredItems.length} pieza(s) PreLoved a CSV.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C8A267]/18">
        <div>
          <div className="atelier-eyebrow mb-1.5">Maison GILDUX · Colección Curada</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] leading-tight">
            Boutique PreLoved <em className="italic text-[#E8CFA3] font-normal">— Piezas de Lujo</em>
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Inventario curado, autenticado y restaurado en Taller Central Juriquilla ({availableCount} disponible(s)).
          </p>
        </div>

        <button
          onClick={() => setShowAdd((v) => !v)}
          className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-md text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
        >
          {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAdd ? 'Cerrar' : 'Agregar Pieza PreLoved'}
        </button>
      </div>

      <div className="gildux-card atelier-corners rounded-lg grid grid-cols-3 divide-x divide-[#C8A267]/14">
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375]">En Vitrina</div>
          <div className="font-serif-gildux text-2xl text-[#F7F2E8] mt-1">{availableCount} piezas</div>
        </div>
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375]">Valor en Exhibición</div>
          <div className="font-mono-folio text-xl text-[#EAD2A8] mt-1">{formatCurrency(availableValue)}</div>
        </div>
        <div className="p-4">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375]">Ventas Cerradas</div>
          <div className="font-mono-folio text-xl text-emerald-400 mt-1">{formatCurrency(soldValue)}</div>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="gildux-card rounded-lg p-5 space-y-4">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium">
            Alta de Artículo PreLoved Verificado
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Marca (ej. Louis Vuitton, Chanel) *"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <input
              required
              placeholder="Modelo / Título *"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            <input
              placeholder="Condición (ej. Como Nuevo 9.8/10)"
              value={form.condition_grade}
              onChange={(e) => setForm({ ...form, condition_grade: e.target.value })}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min="1"
              required
              placeholder="Precio MXN *"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <select
              value={form.branch_id}
              onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>Exhibida en: {b.short_name}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3">
            <input
              placeholder="Notas de restauración / certificado de autenticidad..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="flex-1 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="gildux-gradient gildux-gradient-hover px-5 py-2 rounded-lg text-xs font-medium text-white cursor-pointer">
              Publicar en Vitrina
            </button>
          </div>
        </form>
      )}

      {sellingItem && (
        <form onSubmit={handleSell} className="gildux-card rounded-lg p-5 border-[#C8A267]/60 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-[#EAD2A8]">
              Vender {sellingItem.brand} — {sellingItem.title} ({formatCurrency(sellingItem.price)})
            </div>
            <button type="button" onClick={() => setSellingItem(null)} className="text-xs text-[#9B9080] hover:text-white cursor-pointer">
              Cancelar
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Nombre del comprador *"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia SPEI</option>
              <option value="efectivo">Efectivo</option>
            </select>
            <button type="submit" className="gildux-gradient gildux-gradient-hover rounded-lg text-xs font-medium text-white py-2 flex items-center justify-center gap-1.5 cursor-pointer">
              <CheckCircle2 className="w-4 h-4" /> Confirmar Venta
            </button>
          </div>
        </form>
      )}

      {/* Quick Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#8E8375] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por marca, modelo o código PreLoved..."
            className="atelier-input w-full rounded-lg pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="atelier-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="todos">Estatus: Todos ({items.length})</option>
          <option value="disponible">Disponible ({availableCount})</option>
          <option value="vendido">Vendido</option>
        </select>
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="atelier-input rounded-lg px-3 py-2 text-xs"
        >
          <option value="todas">Sucursal: Todas</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.short_name}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={exportPreLovedCsv}
          className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#C8A267]" /> CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredItems.map((item) => {
          const isSold = item.status === 'vendido';
          return (
            <div
              key={item.id}
              className={`gildux-card rounded-lg p-5 flex flex-col justify-between space-y-4 ${isSold ? 'opacity-65' : 'gildux-card-hover'}`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-[#8E8375]">{item.code}</span>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#C8A267]">{item.brand}</span>
                    </div>
                    <h3 className="text-base font-semibold text-white mt-0.5">{item.title}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-semibold text-[#EAD2A8]">{formatCurrency(item.price)}</div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${
                        isSold
                          ? 'bg-[#1D1813] border-[#C8A267]/24 text-[#9B9080]'
                          : 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                      }`}
                    >
                      {isSold ? 'Vendido' : 'Disponible'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] text-[#DFD3C3]">
                  <span className="px-2 py-0.5 rounded bg-[#110E0B] border border-[#C8A267]/18">{item.condition_grade}</span>
                  <span className="px-2 py-0.5 rounded bg-[#C8A267]/15 border border-[#C8A267]/35 text-[#EAD2A8] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {item.authenticity_cert}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#110E0B] border border-[#C8A267]/18 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#C8A267]" /> {item.branch_name}
                  </span>
                </div>

                {item.notes && <p className="text-xs text-[#9B9080] leading-relaxed">{item.notes}</p>}
              </div>

              <div className="pt-3 border-t border-[#C8A267]/14 flex items-center justify-between text-xs">
                {isSold ? (
                  <div className="w-full flex items-center justify-between gap-2">
                    <span className="text-[#9B9080]">
                      Vendido a <strong className="text-white">{item.buyer_name}</strong> ({item.payment_method})
                    </span>
                    <button
                      type="button"
                      onClick={() => setReceiptItem(item)}
                      className="px-2.5 py-1 rounded-md border border-[#C8A267]/30 text-[#EAD2A8] hover:bg-[#C8A267]/15 flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Recibo
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="text-[#8E8375] flex items-center gap-1">
                      <Gem className="w-3.5 h-3.5 text-[#C8A267]" /> Pieza única curada
                    </span>
                    <button
                      onClick={() => setSellingItem(item)}
                      className="gildux-gradient gildux-gradient-hover px-3.5 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                    >
                      Registrar Venta
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {receiptItem && (
        <SalesReceiptModal
          receipt={{
            kind: 'Boutique PreLoved',
            code: receiptItem.code || `PLV-${receiptItem.id}`,
            branchName: receiptItem.branch_name,
            dateLabel: new Date(receiptItem.sold_at || Date.now()).toLocaleString('es-MX'),
            customerName: receiptItem.buyer_name || 'Cliente Boutique',
            title: `${receiptItem.brand} — ${receiptItem.title}`,
            subtitle: `Condición: ${receiptItem.condition_grade}`,
            paymentMethod: receiptItem.payment_method || 'tarjeta',
            totalAmount: receiptItem.price,
            cert: receiptItem.authenticity_cert
          }}
          onClose={() => setReceiptItem(null)}
        />
      )}
    </div>
  );
}
