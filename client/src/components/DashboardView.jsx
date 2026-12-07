import React from 'react';
import {
  Wrench,
  AlertTriangle,
  MapPin,
  Clock,
  ChevronRight,
  Plus,
  Wallet,
  Globe,
  Radio,
  ArrowUpRight
} from 'lucide-react';
import { ORDER_STATUS_META, formatCurrency, formatRelativeTime } from '../lib/api.js';
import { getRoleMeta } from '../lib/permissions.js';

export function DashboardView({
  currentUser,
  branches,
  orders,
  alerts,
  permissions,
  wsConnected,
  onNavigate,
  onSelectOrder,
  onNewOrder,
  onOpenPortal
}) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const formattedDate = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(now);
  const roleMeta = getRoleMeta(currentUser?.role);

  const openOrders = orders.filter((o) => o.status === 'abierto' || o.status === 'entrega_parcial');
  const partialCount = orders.filter((o) => o.status === 'entrega_parcial').length;
  const closedCount = orders.filter((o) => o.status === 'cerrado').length;
  const inWorkshopItems = orders.reduce(
    (sum, o) => sum + o.items.filter((i) => i.status === 'en_taller').length,
    0
  );
  const totalActiveItems = orders.reduce(
    (sum, o) => sum + o.items.filter((i) => i.status !== 'entregado').length,
    0
  );
  const urgentAlertsCount = alerts.filter((a) => a.severity === 'critica' || a.severity === 'alta').length;
  const completionPct = orders.length > 0 ? Math.round((closedCount / orders.length) * 100) : 0;

  return (
    <div className="space-y-7">
      {/* Editorial Atelier Header (Non-generic, architectural layout) */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap text-[11px] uppercase tracking-[0.22em] text-[#C9A46A]">
              <span>{formattedDate}</span>
              <span className="text-[#C9A46A]/40">•</span>
              <span className="flex items-center gap-1.5">
                <Radio className={`w-3 h-3 ${wsConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
                {wsConnected ? 'Red Querétaro en vivo' : 'Reconectando'}
              </span>
            </div>
            <h1 className="font-serif-gildux text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#F7F2E8] leading-[1.08]">
              {greeting}, <span className="italic text-[#E8CFA3]">{currentUser?.name?.split(' ')[0] || 'Equipo'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#9D9384]">
              {roleMeta.label} · {currentUser?.branch_name || 'Querétaro'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {permissions.canCreateOrder && (
              <button
                onClick={onNewOrder}
                className="gildux-gradient gildux-gradient-hover px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Nuevo Ticket
              </button>
            )}
            {permissions.allowedTabs.includes('workshop') && (
              <button
                onClick={() => onNavigate('workshop')}
                className="px-3.5 py-2.5 rounded-xl bg-[#141210] hover:bg-[#1C1814] border border-[#C9A46A]/22 text-xs text-[#E8CFA3] flex items-center gap-1.5 transition cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-[#C9A46A]" /> Taller Central
              </button>
            )}
            {permissions.allowedTabs.includes('cash') && (
              <button
                onClick={() => onNavigate('cash')}
                className="px-3.5 py-2.5 rounded-xl bg-[#141210] hover:bg-[#1C1814] border border-[#C9A46A]/22 text-xs text-[#F4EFE6] flex items-center gap-1.5 transition cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5 text-[#C9A46A]" /> Corte de Caja
              </button>
            )}
            <button
              onClick={onOpenPortal}
              className="px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#C9A46A]/10 border border-[#C9A46A]/30 text-xs text-[#E8CFA3] flex items-center gap-1.5 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" /> Portal Cliente
            </button>
          </div>
        </div>

        <div className="brass-divider" />

        {/* Architectural Continuous KPI Strip (replaces generic identical boxes) */}
        <div className="gildux-card rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#C9A46A]/14">
          <button
            onClick={() => onNavigate('orders')}
            className="text-left p-4 sm:p-6 hover:bg-[#C9A46A]/[0.04] transition group cursor-pointer"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#9D9384]">
              <span>Tickets Activos</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C9A46A] opacity-60 group-hover:opacity-100 transition" />
            </div>
            <div className="font-serif-gildux text-4xl sm:text-5xl text-[#F7F2E8] mt-2 leading-none tabular-nums">
              {openOrders.length}
            </div>
            <div className="text-[11px] text-[#C9A46A] mt-2">
              {partialCount} en entrega parcial
            </div>
          </button>

          <button
            onClick={() => permissions.allowedTabs.includes('workshop') && onNavigate('workshop')}
            className="text-left p-4 sm:p-6 hover:bg-[#C9A46A]/[0.04] transition group cursor-pointer border-l lg:border-l-0 border-[#C9A46A]/14"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#9D9384]">
              <span>En Taller Juriquilla</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C9A46A] opacity-60 group-hover:opacity-100 transition" />
            </div>
            <div className="font-serif-gildux text-4xl sm:text-5xl text-[#E8CFA3] mt-2 leading-none tabular-nums">
              {inWorkshopItems}
            </div>
            <div className="text-[11px] text-[#9D9384] mt-2">
              de {totalActiveItems} piezas en circulación
            </div>
          </button>

          <button
            onClick={() => permissions.allowedTabs.includes('alerts') && onNavigate('alerts')}
            className="text-left p-4 sm:p-6 hover:bg-[#C9A46A]/[0.04] transition group cursor-pointer"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#9D9384]">
              <span>Alertas de Seguimiento</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-400 opacity-60 group-hover:opacity-100 transition" />
            </div>
            <div className="font-serif-gildux text-4xl sm:text-5xl text-[#F7F2E8] mt-2 leading-none tabular-nums">
              {alerts.length}
            </div>
            <div className="text-[11px] text-amber-300 mt-2">
              {urgentAlertsCount} vencidas o sin atender
            </div>
          </button>

          <div className="p-4 sm:p-6 border-l lg:border-l-0 border-[#C9A46A]/14">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#9D9384]">
              <span>Tasa de Cierre</span>
              <span className="font-mono-gildux text-emerald-400">{completionPct}%</span>
            </div>
            <div className="font-serif-gildux text-4xl sm:text-5xl text-[#F7F2E8] mt-2 leading-none tabular-nums">
              {closedCount}
            </div>
            <div className="h-1 rounded-full bg-[#24201B] overflow-hidden mt-3">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.max(10, completionPct)}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Querétaro Boutique Network Strip */}
      <section className="space-y-2.5">
        <div className="text-[10px] uppercase tracking-[0.22em] text-[#8E8475]">
          Pulso de la Red Querétaro (2 Recepciones ──▶ 1 Taller Central)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {branches.map((b) => (
            <div
              key={b.id}
              onClick={() => permissions.allowedTabs.includes('branches') && onNavigate('branches')}
              className={`rounded-xl px-4 py-3.5 border flex items-center justify-between gap-3 transition cursor-pointer ${
                b.has_workshop
                  ? 'bg-gradient-to-r from-[#1D1710] to-[#13110F] border-[#C9A46A]/45'
                  : 'bg-[#12100E] border-[#C9A46A]/14 hover:border-[#C9A46A]/35'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono-gildux text-[10px] text-[#C9A46A]">{b.code}</span>
                  <span className="text-xs font-semibold text-[#F4EFE6] truncate">{b.short_name}</span>
                </div>
                <div className="text-[11px] text-[#8E8475] truncate mt-0.5">{b.manager_name}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-serif-gildux text-2xl text-[#E8CFA3] leading-none">{b.active_items_count}</div>
                <div className="text-[10px] text-[#8E8475]">piezas</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main 2-column Atelier Workspace */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Active Atelier Tickets */}
        <div className="xl:col-span-7 gildux-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#C9A46A]/14">
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-[#C9A46A]">Mesa de Trabajo</div>
              <h2 className="font-serif-gildux text-xl text-[#F7F2E8] mt-0.5">Tickets Activos Recientes</h2>
            </div>
            <button
              onClick={() => onNavigate('orders')}
              className="text-xs text-[#C9A46A] hover:text-[#E8CFA3] flex items-center gap-1 cursor-pointer"
            >
              Ver todos <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#C9A46A]/10">
            {orders.slice(0, 6).map((o) => {
              const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
              const pct = o.metrics.total_items > 0
                ? Math.round((o.metrics.delivered_items / o.metrics.total_items) * 100)
                : 0;
              return (
                <div
                  key={o.id}
                  onClick={() => onSelectOrder(o.id)}
                  className="py-3.5 first:pt-1 last:pb-1 hover:bg-[#C9A46A]/[0.04] -mx-2 px-2 rounded-xl transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="font-mono-gildux text-sm font-semibold text-[#E8CFA3] bg-[#1C1813] border border-[#C9A46A]/25 px-2.5 py-1.5 rounded-lg shrink-0">
                      #{o.folio}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-[#F4EFE6] truncate">{o.customer_name}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9D9384] mt-1 flex items-center gap-3 flex-wrap">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#C9A46A]" /> {o.origin_branch_name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {o.due_date}
                        </span>
                        <span className="font-mono-gildux text-[#C9A46A]">
                          {o.metrics.delivered_items}/{o.metrics.total_items} pzas
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 pl-14 sm:pl-0">
                    <div className="font-mono-gildux text-sm font-semibold text-[#F4EFE6]">
                      {formatCurrency(o.total_amount)}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1 rounded-full bg-[#24201B] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct === 100 ? 'bg-emerald-500' : 'bg-[#C9A46A]'}`}
                          style={{ width: `${Math.max(12, pct)}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-[#8E8475]">{formatRelativeTime(o.last_activity_at)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actionable Priorities */}
        <div className="xl:col-span-5 gildux-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#C9A46A]/14">
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-[#C9A46A]">Atención Requerida</div>
              <h2 className="font-serif-gildux text-xl text-[#F7F2E8] mt-0.5">¿Qué Procede?</h2>
            </div>
            {permissions.allowedTabs.includes('alerts') && (
              <button
                onClick={() => onNavigate('alerts')}
                className="text-xs text-[#C9A46A] hover:text-[#E8CFA3] flex items-center gap-1 cursor-pointer"
              >
                Gestionar <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-3">
            {alerts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8E8475] border border-dashed border-[#C9A46A]/20 rounded-xl">
                Sin alertas pendientes. Todos los pedidos están al día.
              </div>
            ) : (
              alerts.slice(0, 5).map((a) => {
                const ord = orders.find((o) => o.id === a.orderId);
                const borderAccent =
                  a.severity === 'critica'
                    ? 'border-l-rose-500'
                    : a.severity === 'alta'
                    ? 'border-l-amber-400'
                    : a.severity === 'info'
                    ? 'border-l-emerald-400'
                    : 'border-l-[#C9A46A]';
                return (
                  <div
                    key={a.id}
                    onClick={() => ord && onSelectOrder(ord.id)}
                    className={`p-3.5 rounded-xl bg-[#15120F] border border-[#C9A46A]/14 border-l-2 ${borderAccent} hover:border-[#C9A46A]/45 transition cursor-pointer space-y-1`}
                  >
                    <div className="text-xs font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          a.severity === 'critica'
                            ? 'text-rose-400'
                            : a.severity === 'info'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      />
                      {a.title}
                    </div>
                    <p className="text-xs text-[#9D9384] leading-relaxed">{a.message}</p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
