import React, { useState } from 'react';
import { ShoppingBag, Plus, Minus, AlertTriangle, CheckCircle2, Receipt, Printer, Download } from 'lucide-react';
import { api, formatCurrency, formatRelativeTime } from '../lib/api.js';
import { SalesReceiptModal } from './SalesReceiptModal.jsx';

export function LedernovPosView({
  products,
  sales,
  orders,
  activeBranchId,
  branches,
  permissions = {},
  onProductUpdated,
  onSaleCreated,
  onNotifyToast
}) {
  const canAdjustStock = permissions.canAdjustStock !== false;
  const [catFilter, setCatFilter] = useState('todas');
  const [selectedProd, setSelectedProd] = useState(null);
  const [receiptSale, setReceiptSale] = useState(null);
  const [saleForm, setSaleForm] = useState({
    quantity: 1,
    payment_method: 'tarjeta',
    order_folio: '',
    customer_name: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const activeBranch = branches.find((b) => b.id === activeBranchId);
  const categories = ['todas', ...Array.from(new Set(products.map((p) => p.category)))];
  const filtered = products.filter((p) => (catFilter === 'todas' ? true : p.category === catFilter));

  async function adjustStock(prod, delta) {
    try {
      const updated = await api.updateProduct(prod.id, { stock: Math.max(0, prod.stock + delta) });
      onProductUpdated(updated);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleSell(e) {
    e.preventDefault();
    if (!selectedProd) return;
    setSubmitting(true);
    try {
      const linkedOrder = saleForm.order_folio ? orders.find((o) => o.folio === saleForm.order_folio) : null;
      const res = await api.createProductSale({
        product_id: selectedProd.id,
        quantity: Number(saleForm.quantity) || 1,
        branch_id: activeBranchId,
        order_folio: saleForm.order_folio,
        customer_name: saleForm.customer_name || linkedOrder?.customer_name || 'Venta en Mostrador',
        payment_method: saleForm.payment_method
      });
      onProductUpdated(res.product);
      onSaleCreated(res.sale);
      setReceiptSale(res.sale);
      setSelectedProd(null);
      setSaleForm({ quantity: 1, payment_method: 'tarjeta', order_folio: '', customer_name: '' });
      onNotifyToast(`Venta registrada: ${res.sale.quantity}x ${res.sale.product_name} (${formatCurrency(res.sale.total_amount)}).`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const lowStockCount = products.filter((p) => p.stock <= p.min_stock).length;
  const totalSalesAmt = sales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0);

  function exportInventoryCsv() {
    const rows = [
      ['SKU', 'Producto', 'Categoria', 'Precio MXN', 'Stock Actual', 'Stock Minimo', 'Estado'],
      ...filtered.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.price,
        p.stock,
        p.min_stock,
        p.stock <= p.min_stock ? 'STOCK BAJO' : 'OK'
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gildux-inventario-ledernov-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotifyToast(`Inventario Ledernov exportado (${filtered.length} productos).`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C8A267]/18">
        <div>
          <div className="atelier-eyebrow mb-1.5">Maison GILDUX · Tienda de Cuidado</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] leading-tight">
            Catálogo &amp; POS <em className="italic text-[#E8CFA3] font-normal">Línea Ledernov</em>
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Productos de cuidado artesanal de <strong className="text-[#EAD2A8]">gildux.mx/tienda</strong> con control de stock en vivo ({products.length} SKUs · {lowStockCount} stock bajo · {formatCurrency(totalSalesAmt)} vendidos).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 items-center">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              className={`text-xs px-3 py-1.5 rounded-md border transition cursor-pointer ${
                catFilter === cat
                  ? 'gildux-gradient border-[#C8A267] text-white font-medium'
                  : 'bg-[#120F0D] border-[#C8A267]/18 text-[#9B9080] hover:text-white'
              }`}
            >
              {cat === 'todas' ? 'Todos' : cat}
            </button>
          ))}
          <button
            type="button"
            onClick={exportInventoryCsv}
            className="atelier-btn-ghost text-xs px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C8A267]" /> CSV
          </button>
        </div>
      </div>

      {/* Sale drawer if a product is selected */}
      {selectedProd && (
        <form onSubmit={handleSell} className="gildux-card rounded-lg p-5 border-[#C8A267]/60 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-widest text-[#C8A267]">Venta en Mostrador · {activeBranch?.short_name}</div>
              <div className="text-base font-semibold text-white mt-0.5">
                {selectedProd.name} — {formatCurrency(selectedProd.price)} c/u
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProd(null)}
              className="text-xs text-[#9B9080] hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Cantidad (Stock: {selectedProd.stock})</label>
              <input
                type="number"
                min="1"
                max={selectedProd.stock}
                value={saleForm.quantity}
                onChange={(e) => setSaleForm({ ...saleForm, quantity: Number(e.target.value) })}
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Método de Pago</label>
              <select
                value={saleForm.payment_method}
                onChange={(e) => setSaleForm({ ...saleForm, payment_method: e.target.value })}
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="tarjeta">Tarjeta</option>
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Vincular a Pedido (Opcional)</label>
              <select
                value={saleForm.order_folio}
                onChange={(e) => setSaleForm({ ...saleForm, order_folio: e.target.value })}
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="">Venta directa mostrador</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.folio}>
                    #{o.folio} ({o.customer_name.split(' ')[0]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">Cliente (Opcional)</label>
              <input
                value={saleForm.customer_name}
                onChange={(e) => setSaleForm({ ...saleForm, customer_name: e.target.value })}
                placeholder="Venta en Mostrador"
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#C8A267]/18">
            <div className="text-sm text-[#DFD3C3]">
              Total a cobrar:{' '}
              <span className="text-lg font-semibold text-[#EAD2A8]">
                {formatCurrency(selectedProd.price * (Number(saleForm.quantity) || 1))}
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting || selectedProd.stock < 1}
              className="gildux-gradient gildux-gradient-hover px-5 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> {submitting ? 'Registrando...' : 'Confirmar Venta'}
            </button>
          </div>
        </form>
      )}

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((prod) => {
          const lowStock = prod.stock <= prod.min_stock;
          return (
            <div key={prod.id} className="gildux-card gildux-card-hover rounded-2xl p-4 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono tracking-wider text-[#8E8375]">{prod.sku} · {prod.category}</span>
                    <h3 className="text-sm font-semibold text-white mt-0.5">{prod.name}</h3>
                  </div>
                  <span className="text-base font-semibold text-[#EAD2A8] whitespace-nowrap">
                    {formatCurrency(prod.price)}
                  </span>
                </div>
                <p className="text-xs text-[#9B9080] mt-1.5 leading-relaxed">{prod.description}</p>
              </div>

              <div className="pt-3 border-t border-[#C8A267]/14 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {canAdjustStock && (
                    <button
                      onClick={() => adjustStock(prod, -1)}
                      className="p-1 rounded bg-[#1D1813] hover:bg-zinc-700 text-[#DFD3C3] cursor-pointer"
                      title="Restar 1 al inventario"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                  )}
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 ${
                      lowStock
                        ? 'bg-amber-950/70 border-amber-600/60 text-amber-300'
                        : 'bg-[#110E0B] border-[#C8A267]/24 text-[#F5EFE4]'
                    }`}
                  >
                    {lowStock && <AlertTriangle className="w-3 h-3" />}
                    Stock: {prod.stock}
                  </span>
                  {canAdjustStock && (
                    <button
                      onClick={() => adjustStock(prod, 1)}
                      className="p-1 rounded bg-[#1D1813] hover:bg-zinc-700 text-[#DFD3C3] cursor-pointer"
                      title="Sumar 1 al inventario"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <button
                  disabled={prod.stock < 1}
                  onClick={() => setSelectedProd(prod)}
                  className="gildux-gradient gildux-gradient-hover disabled:opacity-40 text-xs px-3 py-1.5 rounded-lg text-white font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Vender
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Retail Sales */}
      <div className="gildux-card rounded-lg p-5 space-y-3">
        <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
          <Receipt className="w-4 h-4" /> Ventas Recientes de Mostrador ({sales.length})
        </div>
        <div className="space-y-2">
          {sales.slice(0, 8).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-xs px-3.5 py-2.5 rounded-xl bg-[#14110E] border border-[#C8A267]/18">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-white">{s.quantity}x {s.product_name}</span>
                <span className="text-[#9B9080]">· {s.customer_name}</span>
                {s.order_folio && <span className="text-[#C8A267]">#{s.order_folio}</span>}
                <span className="text-[11px] px-2 py-0.5 rounded bg-[#1D1813] text-[#DFD3C3]">{s.branch_name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="capitalize text-[#9B9080]">{s.payment_method}</span>
                <span className="font-semibold text-emerald-400">{formatCurrency(s.total_amount)}</span>
                <span className="text-[#8E8375]">{formatRelativeTime(s.created_at)}</span>
                <button
                  type="button"
                  onClick={() => setReceiptSale(s)}
                  title="Imprimir comprobante"
                  className="p-1.5 rounded-md border border-[#C8A267]/24 text-[#EAD2A8] hover:bg-[#C8A267]/15 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {receiptSale && (
        <SalesReceiptModal
          receipt={{
            kind: 'Tienda Ledernov',
            code: `LED-${String(receiptSale.id || 1).padStart(4, '0')}`,
            branchName: receiptSale.branch_name || activeBranch?.short_name,
            dateLabel: new Date(receiptSale.created_at || Date.now()).toLocaleString('es-MX'),
            customerName: receiptSale.customer_name,
            title: `${receiptSale.quantity}x ${receiptSale.product_name}`,
            subtitle: `Precio unitario: ${formatCurrency((Number(receiptSale.total_amount) || 0) / Math.max(1, Number(receiptSale.quantity) || 1))}`,
            orderFolio: receiptSale.order_folio,
            paymentMethod: receiptSale.payment_method,
            totalAmount: receiptSale.total_amount
          }}
          onClose={() => setReceiptSale(null)}
        />
      )}
    </div>
  );
}
