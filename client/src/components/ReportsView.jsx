import React, { useEffect, useState } from 'react';
import { BarChart3, Download, TrendingUp, CheckCircle2, AlertTriangle, Wrench, RefreshCw, MessageCircle, Copy } from 'lucide-react';
import { api, CATEGORIES, formatCurrency } from '../lib/api.js';

export function ReportsView({ onNotifyToast }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  async function loadReport(customFrom = fromDate, customTo = toDate) {
    setLoading(true);
    try {
      const data = await api.getReportSummary({ from: customFrom, to: customTo });
      setReport(data);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function applyPreset(days) {
    if (days === null) {
      setFromDate('');
      setToDate('');
      loadReport('', '');
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    const f = start.toISOString().slice(0, 10);
    const t = end.toISOString().slice(0, 10);
    setFromDate(f);
    setToDate(t);
    loadReport(f, t);
  }

  useEffect(() => {
    loadReport('', '');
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
    return <div className="text-sm text-[#9B9080] py-12 text-center">Calculando métricas ejecutivas...</div>;
  }

  const { totals, byBranch, byCategory, byPaymentMethod, lowStockProducts } = report;
  const maxBranchTotal = Math.max(1, ...byBranch.map((b) => b.totalCollected));
  const maxCatCount = Math.max(1, ...byCategory.map((c) => c.count));

  // Artisanal SVG Donut Ring geometry for Querétaro branch revenue share
  const ringRadius = 62;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const branchGrand = Math.max(1, byBranch.reduce((s, b) => s + (b.totalCollected || 0), 0));
  const branchPalette = ['#EAD2A8', '#C8A267', '#856332'];
  let cumulativeFraction = 0;
  const donutSegments = byBranch.map((b, idx) => {
    const fraction = (b.totalCollected || 0) / branchGrand;
    const dash = Math.max(0, fraction * ringCircumference - 2.5);
    const offset = -cumulativeFraction * ringCircumference;
    cumulativeFraction += fraction;
    return {
      ...b,
      pct: Math.round(fraction * 100),
      color: branchPalette[idx % branchPalette.length],
      dash,
      offset
    };
  });

  const serviceShare = totals.grandRevenue > 0 ? Math.round((totals.serviceCollected / totals.grandRevenue) * 100) : 100;
  const retailShare = 100 - serviceShare;

  return (
    <div className="space-y-7 animate-atelier-in">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="atelier-eyebrow">Dirección Ejecutiva · Querétaro</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
            Reportes Ejecutivos
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Rendimiento financiero, carga del Taller Central Juriquilla, mezcla de categorías y ventas Ledernov.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => loadReport(fromDate, toDate)}
            className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#C8A267]" /> Actualizar
          </button>
          <button
            onClick={copyExecutiveDigest}
            className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[#C8A267]" /> Copiar Resumen
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(buildExecutiveDigestText())}`}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 rounded-lg bg-emerald-950/75 hover:bg-emerald-900 border border-emerald-700/55 text-xs text-emerald-200 flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" /> Enviar WhatsApp
          </a>
          <button
            onClick={exportCsv}
            className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="brass-divider" />

      {/* Date Range Filter Bar */}
      <div className="gildux-card rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#C8A267]">Periodo:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              loadReport(e.target.value, toDate);
            }}
            className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-md px-2.5 py-1.5 text-xs text-white"
            title="Fecha inicial"
          />
          <span className="text-xs text-[#8E8375]">→</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              loadReport(fromDate, e.target.value);
            }}
            className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-md px-2.5 py-1.5 text-xs text-white"
            title="Fecha final"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { label: 'Histórico', days: null },
            { label: 'Hoy', days: 0 },
            { label: '7 días', days: 7 },
            { label: '30 días', days: 30 }
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.days)}
              className={`text-[11px] px-2.5 py-1 rounded-md border cursor-pointer ${
                p.days === null && !fromDate && !toDate
                  ? 'gildux-gradient border-[#C8A267] text-white font-medium'
                  : 'bg-[#120F0D] border-[#C8A267]/18 text-[#9B9080] hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Architectural Continuous Executive KPI Strip */}
      <div className="atelier-panel atelier-corners rounded-lg overflow-hidden grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#C8A267]/16">
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
            <span>Ingresos Cobrados</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#C8A267]" />
          </div>
          <div className="font-serif-gildux text-4xl text-[#EAD2A8] mt-2 leading-none tabular-nums">
            {formatCurrency(totals.grandRevenue)}
          </div>
          <div className="text-[11px] text-[#9B9080] mt-2.5">
            Servicios {formatCurrency(totals.serviceCollected)} · Ledernov {formatCurrency(totals.retailRevenue)}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
            <span>Por Cobrar</span>
            <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="font-serif-gildux text-4xl text-[#F7F2E8] mt-2 leading-none tabular-nums">
            {formatCurrency(totals.servicePending)}
          </div>
          <div className="text-[11px] text-[#9B9080] mt-2.5">
            Facturado total: {formatCurrency(totals.serviceBilled)}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
            <span>Cumplimiento</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="font-serif-gildux text-4xl text-emerald-300 mt-2 leading-none tabular-nums">
            {totals.onTimeRate}%
          </div>
          <div className="text-[11px] text-[#9B9080] mt-2.5">
            {totals.deliveredItems}/{totals.totalItems} entregadas · {totals.overdueOrders} vencido(s)
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
            <span>Taller Juriquilla</span>
            <Wrench className="w-3.5 h-3.5 text-[#C8A267]" />
          </div>
          <div className="font-serif-gildux text-4xl text-[#F7F2E8] mt-2 leading-none tabular-nums">
            {String(totals.inWorkshopItems).padStart(2, '0')}
          </div>
          <div className="text-[11px] text-[#9B9080] mt-2.5">
            {totals.partialOrders} ticket(s) en entrega parcial activa
          </div>
        </div>
      </div>

      {/* Artisanal SVG Revenue Donut + Branch Ledger + Category Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bespoke SVG Donut Chart + Branch Breakdown */}
        <div className="lg:col-span-7 atelier-panel rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#C8A267]/16">
            <div>
              <div className="atelier-eyebrow">Distribución Financiera</div>
              <h2 className="font-serif-gildux text-2xl text-[#F7F2E8] mt-0.5">Participación por Boutique</h2>
            </div>
            <div className="text-right text-[11px] font-mono-gildux text-[#9B9080]">
              Servicios {serviceShare}% · Retail {retailShare}%
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            {/* Pure SVG Artisanal Donut */}
            <div className="sm:col-span-5 flex items-center justify-center">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                  <circle cx="80" cy="80" r={ringRadius} fill="none" stroke="#1E1914" strokeWidth="14" />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.id}
                      cx="80"
                      cy="80"
                      r={ringRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="14"
                      strokeDasharray={`${seg.dash} ${ringCircumference}`}
                      strokeDashoffset={seg.offset}
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-[9px] uppercase tracking-[0.22em] text-[#9B9080]">Total Red</span>
                  <span className="font-serif-gildux text-2xl text-[#EAD2A8] leading-tight mt-0.5 tabular-nums">
                    {formatCurrency(totals.grandRevenue)}
                  </span>
                </div>
              </div>
            </div>

            {/* Branch Ledger Bars */}
            <div className="sm:col-span-7 space-y-4">
              {donutSegments.map((b) => {
                const pct = Math.round((b.totalCollected / maxBranchTotal) * 100);
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[#F5EFE4] flex items-center gap-2 truncate">
                        <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: b.color }} />
                        <span className="truncate">{b.name}</span>
                        {b.has_workshop && (
                          <span className="text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded bg-[#C8A267]/20 text-[#EAD2A8] shrink-0">
                            Taller
                          </span>
                        )}
                      </span>
                      <span className="font-mono-gildux font-semibold text-[#EAD2A8] shrink-0">
                        {formatCurrency(b.totalCollected)} <span className="text-[#8E8375] font-normal">({b.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#1D1813] overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{ width: `${Math.max(6, pct)}%`, backgroundColor: b.color }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-[#8E8375]">
                      <span>{b.ordersReceived} tickets · {b.activeItems} pzas activas</span>
                      <span className="font-mono-gildux">
                        Serv {formatCurrency(b.serviceCollected)} · Retail {formatCurrency(b.retailRevenue)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Service vs Ledernov Proportion Strip */}
          <div className="pt-3 border-t border-[#C8A267]/14 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#9B9080]">
              <span>Mezcla Restauración ({serviceShare}%) vs. Tienda Ledernov ({retailShare}%)</span>
              <span className="font-mono-gildux text-[#EAD2A8]">{formatCurrency(totals.grandRevenue)}</span>
            </div>
            <div className="h-2 bg-[#1D1813] flex overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#C8A267] to-[#EAD2A8]" style={{ width: `${serviceShare}%` }} />
              <div className="h-full bg-emerald-500/75" style={{ width: `${retailShare}%` }} />
            </div>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="lg:col-span-5 atelier-panel rounded-lg p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#C8A267]/16">
            <div className="atelier-eyebrow">Especialidades del Taller</div>
            <h2 className="font-serif-gildux text-2xl text-[#F7F2E8] mt-0.5">Piezas por Categoría</h2>
          </div>
          <div className="space-y-3.5">
            {byCategory.map((c) => {
              const label = CATEGORIES.find((x) => x.key === c.category)?.label || c.category;
              const pct = Math.round((c.count / maxCatCount) * 100);
              return (
                <div key={c.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-[#F5EFE4] truncate">{label}</span>
                    <span className="font-mono-gildux text-[#9B9080] shrink-0">
                      <strong className="text-[#EAD2A8]">{c.count}</strong> pzas · {formatCurrency(c.revenue)}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#1D1813] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#856332] to-[#EAD2A8]"
                      style={{ width: `${Math.max(8, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quality Control (QC 4/4) & Warranties — Taller Central Juriquilla */}
      {report.quality && (
        <div className="atelier-panel atelier-corners rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[#C8A267]/16">
            <div>
              <div className="atelier-eyebrow">Excelencia Artesanal · Taller Juriquilla</div>
              <h2 className="font-serif-gildux text-2xl text-[#F7F2E8] mt-0.5">
                Control de Calidad (QC 4/4) &amp; Garantías
              </h2>
            </div>
            <span className="font-mono-gildux text-xs text-emerald-300">
              Aprobación QC: {report.quality.qcPassRate}% ({report.quality.qcApprovedCount}/{report.quality.qcEligibleCount})
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8375]">Checklist QC 4/4</div>
              <div className="font-serif-gildux text-3xl text-emerald-300 mt-1 tabular-nums">
                {report.quality.qcPassRate}%
              </div>
              <div className="h-1 bg-[#1D1813] mt-2 overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${Math.max(8, report.quality.qcPassRate)}%` }} />
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8375]">Tasa Garantías</div>
              <div className="font-serif-gildux text-3xl text-[#EAD2A8] mt-1 tabular-nums">
                {report.quality.warrantyRate}%
              </div>
              <div className="text-[10.5px] text-[#9B9080] mt-1">
                {report.quality.warrantyItemsCount} pieza(s) con garantía
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8375]">Retrabajos Activos</div>
              <div className={`font-serif-gildux text-3xl mt-1 tabular-nums ${report.quality.activeReworks > 0 ? 'text-amber-300' : 'text-[#F5EFE4]'}`}>
                {String(report.quality.activeReworks).padStart(2, '0')}
              </div>
              <div className="text-[10.5px] text-[#9B9080] mt-1">en taller sin costo</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8375]">SLA Promedio Taller</div>
              <div className="font-serif-gildux text-3xl text-[#EAD2A8] mt-1 tabular-nums">
                {report.quality.avgTurnaroundDays ?? 2.5} d
              </div>
              <div className="text-[10.5px] text-[#9B9080] mt-1">
                {report.quality.totalWarranties} reingreso(s) histórico(s)
              </div>
            </div>
          </div>

          {report.quality.recentWarranties?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#C8A267]/14">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#C8A267]">
                Últimas Piezas en Garantía / Retrabajo
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {report.quality.recentWarranties.map((w) => (
                  <div key={w.id} className="ticket-stub rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[#F5EFE4] truncate">
                        <span className="font-mono-gildux text-[#EAD2A8]">#{w.folio}</span> · {w.item_name}
                      </div>
                      <div className="text-[11px] text-[#9B9080] truncate">
                        {w.customer_name}{w.warranty_reason ? ` — ${w.warranty_reason}` : ''}
                      </div>
                    </div>
                    <span className="font-mono-gildux text-[10px] px-2 py-0.5 rounded bg-rose-950/75 border border-rose-700/50 text-rose-200 shrink-0">
                      Garantía #{w.warranty_count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Payment methods + Low stock Ledernov alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="atelier-panel rounded-lg p-5 space-y-3.5">
          <div className="atelier-eyebrow">Tesorería · Métodos de Pago</div>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(byPaymentMethod).map(([method, amount]) => (
              <div key={method} className="p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/18">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375]">{method}</div>
                <div className="font-serif-gildux text-2xl font-medium text-[#F5EFE4] mt-1 tabular-nums">
                  {formatCurrency(amount)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="atelier-panel rounded-lg p-5 space-y-3.5">
          <div className="atelier-eyebrow">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Stock Bajo Ledernov ({lowStockProducts.length})
          </div>
          {lowStockProducts.length === 0 ? (
            <div className="text-xs text-emerald-300 py-3">Todo el inventario Ledernov está en niveles óptimos.</div>
          ) : (
            <div className="space-y-2">
              {lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-xs px-3 py-2.5 rounded-lg bg-amber-950/30 border border-amber-700/40">
                  <span className="text-[#F5EFE4] font-medium">
                    {p.name} <span className="font-mono-gildux text-[#9B9080]">({p.sku})</span>
                  </span>
                  <span className="font-mono-gildux text-amber-300 font-semibold">
                    {p.stock} uds (mín. {p.min_stock})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
