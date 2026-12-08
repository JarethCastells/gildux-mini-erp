import React, { useEffect, useState, useCallback } from 'react';
import { Wallet, CreditCard, ArrowLeftRight, CheckCircle2, RefreshCw, Lock, Download } from 'lucide-react';
import { api, formatCurrency, formatRelativeTime } from '../lib/api.js';

export function CashRegisterView({ branches, activeBranchId, onNotifyToast }) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [fromDate, setFromDate] = useState(todayIso);
  const [toDate, setToDate] = useState(todayIso);
  const [branchId, setBranchId] = useState(activeBranchId || 'todas');
  const [summary, setSummary] = useState(null);
  const [countedCash, setCountedCash] = useState('');
  const [notes, setNotes] = useState('');
  const [closing, setClosing] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const data = await api.getCashSummary({ from: fromDate, to: toDate, branch: branchId });
      setSummary(data);
      setCountedCash(String(data.totals.efectivo || 0));
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }, [fromDate, toDate, branchId, onNotifyToast]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  async function handleCloseTurn(e) {
    e.preventDefault();
    if (!summary) return;
    setClosing(true);
    try {
      const targetBranch = branchId === 'todas' ? activeBranchId || 'juriquilla' : branchId;
      await api.closeCashRegister({
        branch_id: targetBranch,
        closing_date: toDate,
        expected_cash: summary.totals.efectivo || 0,
        counted_cash: Number(countedCash) || 0,
        card_total: summary.totals.tarjeta || 0,
        transfer_total: summary.totals.transferencia || 0,
        notes
      });
      setNotes('');
      onNotifyToast('Corte de caja cerrado y registrado en la bitácora de auditoría.');
      loadSummary();
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setClosing(false);
    }
  }

  function setRangeDays(days) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    setFromDate(start.toISOString().slice(0, 10));
    setToDate(end.toISOString().slice(0, 10));
  }

  function exportCashCsv() {
    if (!summary) return;
    const rows = [
      ['Fecha/Hora', 'Tipo', 'Sucursal', 'Referencia', 'Metodo', 'Monto MXN'],
      ...(summary.movements || []).map((m) => [
        m.created_at,
        m.kind || 'cobro',
        m.branch_name || m.branch_id || branchId,
        m.reference || m.label || '',
        m.method || '',
        m.amount || 0
      ]),
      [],
      ['RESUMEN PERIODO', `${fromDate} a ${toDate}`, branchId, 'Efectivo', '', summary.totals?.efectivo || 0],
      ['RESUMEN PERIODO', `${fromDate} a ${toDate}`, branchId, 'Tarjeta', '', summary.totals?.tarjeta || 0],
      ['RESUMEN PERIODO', `${fromDate} a ${toDate}`, branchId, 'Transferencia', '', summary.totals?.transferencia || 0],
      ['RESUMEN PERIODO', `${fromDate} a ${toDate}`, branchId, 'TOTAL', '', summary.grandTotal || 0]
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gildux-corte-caja-${fromDate}-a-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotifyToast(`Corte de caja exportado a CSV (${fromDate} → ${toDate}).`);
  }

  const expectedCash = summary?.totals?.efectivo || 0;
  const diff = (Number(countedCash) || 0) - expectedCash;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-4 border-b border-[#C8A267]/18">
        <div>
          <div className="atelier-eyebrow mb-1.5">Maison GILDUX · Tesorería por Boutique</div>
          <h1 className="font-serif-gildux text-3xl text-[#F7F2E8]">
            Corte de Caja por Periodo y Sucursal
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Consolidado diario o por rango de fechas en servicios, tienda Ledernov y boutique PreLoved.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="Desde"
            className="bg-[#120F0D] border border-[#C8A267]/24 rounded-md px-2.5 py-2 text-xs text-white"
          />
          <span className="text-xs text-[#8E8375]">→</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            title="Hasta"
            className="bg-[#120F0D] border border-[#C8A267]/24 rounded-md px-2.5 py-2 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => setRangeDays(0)}
            className="px-2.5 py-2 rounded-md border border-[#C8A267]/20 bg-[#120F0D] text-[11px] text-[#DFD3C3] hover:border-[#C8A267] cursor-pointer"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setRangeDays(7)}
            className="px-2.5 py-2 rounded-md border border-[#C8A267]/20 bg-[#120F0D] text-[11px] text-[#DFD3C3] hover:border-[#C8A267] cursor-pointer"
          >
            7d
          </button>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="bg-[#120F0D] border border-[#C8A267]/24 rounded-md px-3 py-2 text-xs text-[#F5EFE4]"
          >
            <option value="todas">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.short_name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCashCsv}
            disabled={!summary}
            className="atelier-btn-ghost px-3 py-2 rounded-md text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#C8A267]" /> CSV
          </button>
          <button
            onClick={loadSummary}
            className="p-2 rounded-md border border-[#C8A267]/24 text-[#DFD3C3] hover:border-[#C8A267] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {summary && (
        <>
          {/* Method KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="gildux-card rounded-lg p-5">
              <div className="flex items-center justify-between text-xs text-[#9B9080]">
                <span>Efectivo Esperado</span>
                <Wallet className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{formatCurrency(summary.totals.efectivo)}</div>
            </div>
            <div className="gildux-card rounded-lg p-5">
              <div className="flex items-center justify-between text-xs text-[#9B9080]">
                <span>Terminal / Tarjeta</span>
                <CreditCard className="w-4 h-4 text-[#C8A267]" />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{formatCurrency(summary.totals.tarjeta)}</div>
            </div>
            <div className="gildux-card rounded-lg p-5">
              <div className="flex items-center justify-between text-xs text-[#9B9080]">
                <span>Transferencias SPEI</span>
                <ArrowLeftRight className="w-4 h-4 text-sky-400" />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{formatCurrency(summary.totals.transferencia)}</div>
            </div>
            <div className="gildux-card rounded-lg p-5 border-[#C8A267]/50">
              <div className="text-xs text-[#C8A267]">Total del Día</div>
              <div className="text-3xl font-semibold text-[#EAD2A8] mt-1.5">{formatCurrency(summary.grandTotal)}</div>
              <div className="text-[11px] text-[#9B9080] mt-1">{summary.movements.length} movimiento(s)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Close Turn Form */}
            <form onSubmit={handleCloseTurn} className="lg:col-span-5 gildux-card rounded-lg p-5 space-y-4 h-fit">
              <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
                <Lock className="w-4 h-4" /> Registrar Cierre de Turno
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-[#9B9080] block mb-1">Efectivo contado físicamente en caja ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={countedCash}
                    onChange={(e) => setCountedCash(e.target.value)}
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#14110E] border border-[#C8A267]/18">
                  <span className="text-[#9B9080]">Diferencia en efectivo:</span>
                  <span className={`font-semibold ${diff === 0 ? 'text-emerald-400' : diff > 0 ? 'text-sky-300' : 'text-rose-400'}`}>
                    {diff === 0 ? 'Cuadrado ($0)' : `${diff > 0 ? '+' : ''}${formatCurrency(diff)}`}
                  </span>
                </div>
                <div>
                  <label className="text-xs text-[#9B9080] block mb-1">Observaciones de cierre</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Retiro de efectivo, fondo de caja siguiente turno, etc."
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={closing}
                className="gildux-gradient gildux-gradient-hover w-full py-2.5 rounded-xl text-xs font-medium text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> {closing ? 'Cerrando...' : 'Cerrar Corte de Caja'}
              </button>
            </form>

            {/* Movements + Past Closings */}
            <div className="lg:col-span-7 space-y-5">
              <div className="gildux-card rounded-lg p-5 space-y-3">
                <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium">
                  Movimientos del {summary.date} ({summary.movements.length})
                </div>
                {summary.movements.length === 0 ? (
                  <div className="text-xs text-[#8E8375] py-4 text-center">Sin cobros registrados en esta fecha.</div>
                ) : (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                    {summary.movements.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-[#14110E] border border-[#C8A267]/18">
                        <div>
                          <span className="text-[#EAD2A8] font-medium">{m.type}</span> ·{' '}
                          <span className="text-[#F5EFE4]">{m.description}</span>
                          <div className="text-[11px] text-[#8E8375]">{m.branch_name} · {m.method}</div>
                        </div>
                        <span className="font-semibold text-emerald-400 whitespace-nowrap">{formatCurrency(m.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="gildux-card rounded-lg p-5 space-y-3">
                <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium">
                  Historial de Cortes Cerrados ({summary.closings.length})
                </div>
                {summary.closings.length === 0 ? (
                  <div className="text-xs text-[#8E8375] py-3">Aún no se han cerrado turnos.</div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {summary.closings.map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2.5 rounded-xl bg-[#14110E] border border-[#C8A267]/18">
                        <div>
                          <span className="font-semibold text-white">{c.closing_date}</span> ·{' '}
                          <span className="text-[#C8A267]">{c.branch_name}</span>
                          <div className="text-[11px] text-[#8E8375]">Cerrado por {c.closed_by} · {formatRelativeTime(c.created_at)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-[#EAD2A8]">{formatCurrency(c.grand_total)}</div>
                          <div className="text-[11px] text-[#9B9080]">Dif. efectivo: {formatCurrency(c.difference)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
