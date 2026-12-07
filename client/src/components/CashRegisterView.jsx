import React, { useEffect, useState, useCallback } from 'react';
import { Wallet, CreditCard, ArrowLeftRight, CheckCircle2, RefreshCw, Lock } from 'lucide-react';
import { api, formatCurrency, formatRelativeTime } from '../lib/api.js';

export function CashRegisterView({ branches, activeBranchId, onNotifyToast }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [branchId, setBranchId] = useState(activeBranchId || 'todas');
  const [summary, setSummary] = useState(null);
  const [countedCash, setCountedCash] = useState('');
  const [notes, setNotes] = useState('');
  const [closing, setClosing] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const data = await api.getCashSummary({ date, branch: branchId });
      setSummary(data);
      setCountedCash(String(data.totals.efectivo || 0));
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }, [date, branchId, onNotifyToast]);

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
        closing_date: date,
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

  const expectedCash = summary?.totals?.efectivo || 0;
  const diff = (Number(countedCash) || 0) - expectedCash;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-gildux text-2xl text-white tracking-wide">
            Corte de Caja Diario por Sucursal
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Consolidado diario de cobros en servicios, tienda Ledernov y boutique PreLoved.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="bg-[#141414] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
          />
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="bg-[#141414] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200"
          >
            <option value="todas">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.short_name}</option>
            ))}
          </select>
          <button
            onClick={loadSummary}
            className="p-2 rounded-xl border border-zinc-700 text-zinc-300 hover:border-[#A8844F] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {summary && (
        <>
          {/* Method KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="gildux-card rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Efectivo Esperado</span>
                <Wallet className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{formatCurrency(summary.totals.efectivo)}</div>
            </div>
            <div className="gildux-card rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Terminal / Tarjeta</span>
                <CreditCard className="w-4 h-4 text-[#A8844F]" />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{formatCurrency(summary.totals.tarjeta)}</div>
            </div>
            <div className="gildux-card rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Transferencias SPEI</span>
                <ArrowLeftRight className="w-4 h-4 text-sky-400" />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{formatCurrency(summary.totals.transferencia)}</div>
            </div>
            <div className="gildux-card rounded-2xl p-5 border-[#A8844F]/50">
              <div className="text-xs text-[#C6A36C]">Total del Día</div>
              <div className="text-3xl font-semibold text-[#E3C492] mt-1.5">{formatCurrency(summary.grandTotal)}</div>
              <div className="text-[11px] text-zinc-400 mt-1">{summary.movements.length} movimiento(s)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Close Turn Form */}
            <form onSubmit={handleCloseTurn} className="lg:col-span-5 gildux-card rounded-2xl p-5 space-y-4 h-fit">
              <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium flex items-center gap-2">
                <Lock className="w-4 h-4" /> Registrar Cierre de Turno
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Efectivo contado físicamente en caja ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={countedCash}
                    onChange={(e) => setCountedCash(e.target.value)}
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#151515] border border-zinc-800">
                  <span className="text-zinc-400">Diferencia en efectivo:</span>
                  <span className={`font-semibold ${diff === 0 ? 'text-emerald-400' : diff > 0 ? 'text-sky-300' : 'text-rose-400'}`}>
                    {diff === 0 ? 'Cuadrado ($0)' : `${diff > 0 ? '+' : ''}${formatCurrency(diff)}`}
                  </span>
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Observaciones de cierre</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Retiro de efectivo, fondo de caja siguiente turno, etc."
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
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
              <div className="gildux-card rounded-2xl p-5 space-y-3">
                <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
                  Movimientos del {summary.date} ({summary.movements.length})
                </div>
                {summary.movements.length === 0 ? (
                  <div className="text-xs text-zinc-500 py-4 text-center">Sin cobros registrados en esta fecha.</div>
                ) : (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                    {summary.movements.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-[#151515] border border-zinc-800">
                        <div>
                          <span className="text-[#E3C492] font-medium">{m.type}</span> ·{' '}
                          <span className="text-zinc-200">{m.description}</span>
                          <div className="text-[11px] text-zinc-500">{m.branch_name} · {m.method}</div>
                        </div>
                        <span className="font-semibold text-emerald-400 whitespace-nowrap">{formatCurrency(m.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="gildux-card rounded-2xl p-5 space-y-3">
                <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
                  Historial de Cortes Cerrados ({summary.closings.length})
                </div>
                {summary.closings.length === 0 ? (
                  <div className="text-xs text-zinc-500 py-3">Aún no se han cerrado turnos.</div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {summary.closings.map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2.5 rounded-xl bg-[#151515] border border-zinc-800">
                        <div>
                          <span className="font-semibold text-white">{c.closing_date}</span> ·{' '}
                          <span className="text-[#C6A36C]">{c.branch_name}</span>
                          <div className="text-[11px] text-zinc-500">Cerrado por {c.closed_by} · {formatRelativeTime(c.created_at)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-[#E3C492]">{formatCurrency(c.grand_total)}</div>
                          <div className="text-[11px] text-zinc-400">Dif. efectivo: {formatCurrency(c.difference)}</div>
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
