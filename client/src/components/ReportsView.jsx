import React, { useEffect, useState } from 'react';
import { BarChart3, Download, TrendingUp, CheckCircle2, AlertTriangle, Wrench, RefreshCw, MessageCircle, Copy } from 'lucide-react';
import { api, CATEGORIES, formatCurrency } from '../lib/api.js';

export function ReportsView({ onNotifyToast }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadReport() {
    setLoading(true);
    try {
      const data = await api.getReportSummary();
      setReport(data);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function exportCsv() {
    if (!report) return;
    const rows = [
      ['Sucursal', 'Taller', 'Pedidos Recibidos', 'Piezas Activas', 'Cobrado Servicios', 'Ventas Ledernov', 'Total Cobrado'],
      ...report.byBranch.map((b) => [
        b.name,
        b.has_workshop ? 'Si' : 'No',
        b.ordersReceived,
        b.activeItems,
        b.serviceCollected,
        b.retailRevenue,
        b.totalCollected
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gildux-reporte-sucursales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotifyToast('Reporte ejecutivo exportado a CSV.');
  }

  function buildExecutiveDigestText() {
    if (!report) return '';
    const dateLabel = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
    const branchLines = report.byBranch
      .map((b) => `• ${b.name}: ${formatCurrency(b.totalCollected)} (${b.ordersReceived} tickets · ${b.activeItems} pzas activas)`)
      .join('\n');
    const stockNote =
      report.lowStockProducts.length > 0
        ? `\nStock bajo Ledernov: ${report.lowStockProducts.map((p) => `${p.name} (${p.stock})`).join(', ')}`
        : '\nInventario Ledernov: niveles óptimos.';
    return [
      `*RESUMEN EJECUTIVO GILDUX QUERÉTARO* (${dateLabel})`,
      `• Ingresos cobrados totales: ${formatCurrency(report.totals.grandRevenue)}`,
      `  - Servicios: ${formatCurrency(report.totals.serviceCollected)} | Ledernov: ${formatCurrency(report.totals.retailRevenue)}`,
      `• Saldo por cobrar en tickets: ${formatCurrency(report.totals.servicePending)}`,
      `• Cumplimiento entregas: ${report.totals.onTimeRate}% (${report.totals.deliveredItems}/${report.totals.totalItems} prendas · ${report.totals.inWorkshopItems} en Taller Juriquilla)`,
      '',
      '*Desglose por Sucursal:*',
      branchLines,
      stockNote
    ].join('\n');
  }

  function copyExecutiveDigest() {
    const text = buildExecutiveDigestText();
    navigator.clipboard?.writeText(text);
    onNotifyToast('Resumen ejecutivo diario copiado al portapapeles.');
  }

  if (loading || !report) {
    return <div className="text-sm text-zinc-400 py-12 text-center">Calculando métricas ejecutivas...</div>;
  }

  const { totals, byBranch, byCategory, byPaymentMethod, lowStockProducts } = report;
  const maxBranchTotal = Math.max(1, ...byBranch.map((b) => b.totalCollected));
  const maxCatCount = Math.max(1, ...byCategory.map((c) => c.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-gildux text-2xl text-white tracking-wide">
            Reportes Ejecutivos — GILDUX Querétaro
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Rendimiento financiero, carga del Taller Central Juriquilla, categorías y ventas Ledernov.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={loadReport}
            className="px-3 py-2 rounded-xl border border-zinc-700 text-xs text-zinc-200 hover:border-[#A8844F] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar
          </button>
          <button
            onClick={copyExecutiveDigest}
            className="px-3 py-2 rounded-xl border border-[#A8844F]/45 text-xs text-[#E3C492] hover:bg-[#A8844F]/15 flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Copiar Resumen
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(buildExecutiveDigestText())}`}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/60 text-xs text-emerald-200 flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" /> Enviar WhatsApp
          </a>
          <button
            onClick={exportCsv}
            className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="gildux-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Ingresos Totales Cobrados</span>
            <TrendingUp className="w-4 h-4 text-[#A8844F]" />
          </div>
          <div className="text-3xl font-semibold text-[#E3C492] mt-2">{formatCurrency(totals.grandRevenue)}</div>
          <div className="text-xs text-zinc-400 mt-1">
            Servicios: {formatCurrency(totals.serviceCollected)} · Ledernov: {formatCurrency(totals.retailRevenue)}
          </div>
        </div>

        <div className="gildux-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Por Cobrar en Tickets</span>
            <BarChart3 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-semibold text-white mt-2">{formatCurrency(totals.servicePending)}</div>
          <div className="text-xs text-zinc-400 mt-1">
            Facturado total servicios: {formatCurrency(totals.serviceBilled)}
          </div>
        </div>

        <div className="gildux-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Cumplimiento de Entregas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-semibold text-emerald-400 mt-2">{totals.onTimeRate}%</div>
          <div className="text-xs text-zinc-400 mt-1">
            {totals.deliveredItems}/{totals.totalItems} prendas entregadas · {totals.overdueOrders} vencido(s)
          </div>
        </div>

        <div className="gildux-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Carga Taller Juriquilla</span>
            <Wrench className="w-4 h-4 text-[#A8844F]" />
          </div>
          <div className="text-3xl font-semibold text-white mt-2">{totals.inWorkshopItems}</div>
          <div className="text-xs text-zinc-400 mt-1">
            {totals.partialOrders} ticket(s) en entrega parcial activa
          </div>
        </div>
      </div>

      {/* Branch Performance + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 gildux-card rounded-2xl p-5 space-y-4">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
            Desempeño por Sucursal (Querétaro)
          </div>
          <div className="space-y-4">
            {byBranch.map((b) => {
              const pct = Math.round((b.totalCollected / maxBranchTotal) * 100);
              return (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white flex items-center gap-1.5">
                      {b.name}
                      {b.has_workshop && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#A8844F]/25 text-[#E3C492]">
                          Taller Central
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-[#E3C492]">{formatCurrency(b.totalCollected)}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div className="h-full gildux-gradient rounded-full" style={{ width: `${Math.max(6, pct)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{b.ordersReceived} pedidos recibidos · {b.activeItems} piezas físicas actuales</span>
                    <span>Servicios {formatCurrency(b.serviceCollected)} · Tienda {formatCurrency(b.retailRevenue)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 gildux-card rounded-2xl p-5 space-y-4">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
            Piezas por Categoría de Restauración
          </div>
          <div className="space-y-3">
            {byCategory.map((c) => {
              const label = CATEGORIES.find((x) => x.key === c.category)?.label || c.category;
              const pct = Math.round((c.count / maxCatCount) * 100);
              return (
                <div key={c.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-200">{label}</span>
                    <span className="text-zinc-400">
                      <strong className="text-white">{c.count}</strong> pzas · {formatCurrency(c.revenue)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-[#A8844F] rounded-full" style={{ width: `${Math.max(8, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Payment methods + Low stock Ledernov alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="gildux-card rounded-2xl p-5 space-y-3">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
            Cobros por Método de Pago
          </div>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(byPaymentMethod).map(([method, amount]) => (
              <div key={method} className="p-3.5 rounded-xl bg-[#151515] border border-zinc-800">
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">{method}</div>
                <div className="text-lg font-semibold text-white mt-1">{formatCurrency(amount)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="gildux-card rounded-2xl p-5 space-y-3">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" /> Stock Bajo en Productos Ledernov ({lowStockProducts.length})
          </div>
          {lowStockProducts.length === 0 ? (
            <div className="text-xs text-emerald-400 py-3">Todo el inventario Ledernov está en niveles óptimos.</div>
          ) : (
            <div className="space-y-2">
              {lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-amber-950/30 border border-amber-700/40">
                  <span className="text-white font-medium">{p.name} <span className="text-zinc-400">({p.sku})</span></span>
                  <span className="text-amber-300 font-semibold">Quedan {p.stock} uds (mín. {p.min_stock})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
