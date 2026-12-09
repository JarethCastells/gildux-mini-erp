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
  ArrowUpRight,
  QrCode,
  Sparkles,
  CalendarDays,
  ShoppingBag
} from 'lucide-react';
import { ORDER_STATUS_META, formatCurrency, formatRelativeTime } from '../lib/api.js';
import { getRoleMeta } from '../lib/permissions.js';

export function DashboardView({
  currentUser,
  branches,
  orders,
  alerts,
  appointments = [],
  products = [],
  permissions,
  wsConnected,
  onNavigate,
  onSelectOrder,
  onNewOrder,
  onOpenPortal,
  onOpenQrScanner,
  onOpenPendingBalances
}) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const formattedDate = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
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
  const readyForPickupItems = orders.reduce(
    (sum, o) => sum + o.items.filter((i) => i.status === 'listo_entrega').length,
    0
  );
  const urgentAlertsCount = alerts.filter((a) => a.severity === 'critica' || a.severity === 'alta').length;
  const completionPct = orders.length > 0 ? Math.round((closedCount / orders.length) * 100) : 0;
  const pendingBalanceOrders = orders.filter((o) => Math.max(0, (Number(o.total_amount) || 0) - (Number(o.paid_amount) || 0)) > 0);
  const pendingBalanceTotal = pendingBalanceOrders.reduce(
    (sum, o) => sum + Math.max(0, (Number(o.total_amount) || 0) - (Number(o.paid_amount) || 0)),
    0
  );

  return (
    <div className="space-y-8 animate-atelier-in">
      {/* Editorial Atelier Hero */}
      <section className="space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="atelier-eyebrow">{formattedDate}</span>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-gildux uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full border border-[#C8A267]/20 bg-[#14110E] text-[#EAD2A8]">
                <Radio className={`w-3 h-3 ${wsConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
                {wsConnected ? 'Querétaro Live' : 'Reconectando'}
              </span>
            </div>

            <h1 className="font-serif-gildux text-4xl sm:text-5xl font-medium text-[#F7F2E8] leading-[1.04]">
              {greeting},{' '}
              <span className="italic text-[#EAD2A8] font-normal">
                {currentUser?.name?.split(' ')[0] || 'Equipo'}
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-[#9B9080] flex items-center gap-2 flex-wrap">
              <span>{roleMeta.label}</span>
              <span className="text-[#C8A267]/40">·</span>
              <span className="text-[#DFD3C3]">{currentUser?.branch_name || 'Querétaro'}</span>
              {readyForPickupItems > 0 && (
                <>
                  <span className="text-[#C8A267]/40">·</span>
                  <span className="text-emerald-300 font-medium">
                    {readyForPickupItems} pieza(s) listas para entrega
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {permissions.canCreateOrder && (
              <button
                onClick={onNewOrder}
                className="gildux-gradient gildux-gradient-hover px-4 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Nuevo Ticket
              </button>
            )}
            {onOpenQrScanner && (
              <button
                onClick={onOpenQrScanner}
                className="atelier-btn-ghost px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-[#C8A267]" /> Escanear QR
              </button>
            )}
            {permissions.allowedTabs.includes('workshop') && (
              <button
                onClick={() => onNavigate('workshop')}
                className="atelier-btn-ghost px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-[#C8A267]" /> Taller Central
              </button>
            )}
            {permissions.allowedTabs.includes('cash') && (
              <button
                onClick={() => onNavigate('cash')}
                className="atelier-btn-ghost px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5 text-[#C8A267]" /> Corte de Caja
              </button>
            )}
            {onOpenPendingBalances && pendingBalanceOrders.length > 0 && (
              <button
                onClick={onOpenPendingBalances}
                aria-label="Ver pedidos con saldo pendiente"
                className="px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer bg-amber-950/60 hover:bg-amber-900/75 border border-amber-600/50 text-amber-200 transition"
              >
                <Wallet className="w-3.5 h-3.5 text-amber-300" />
                <span>Cobranza: {formatCurrency(pendingBalanceTotal)}</span>
                <span className="font-mono-folio text-[10px] px-1.5 py-0.5 rounded bg-amber-900/70 text-amber-100">
                  {pendingBalanceOrders.length}
                </span>
              </button>
            )}
            <button
              onClick={onOpenPortal}
              className="px-3.5 py-2.5 rounded-lg bg-transparent hover:bg-[#C8A267]/10 border border-[#C8A267]/25 text-xs text-[#EAD2A8] flex items-center gap-1.5 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#C8A267]" /> Portal Cliente
            </button>
          </div>
        </div>

        <div className="brass-divider" />

        {/* Architectural Continuous Ledger KPI Strip with Registration Marks */}
        <div className="atelier-panel atelier-corners rounded-lg overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#C8A267]/16">
          <button
            onClick={() => onNavigate('orders')}
            className="text-left p-5 sm:p-6 hover:bg-[#C8A267]/[0.045] transition group cursor-pointer"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
              <span>Tickets Activos</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C8A267] opacity-55 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
            </div>
            <div className="font-serif-gildux text-5xl text-[#F7F2E8] mt-2.5 leading-none tabular-nums">
              {String(openOrders.length).padStart(2, '0')}
            </div>
            <div className="text-[11px] text-[#C8A267] mt-2.5 font-medium">
              {partialCount} en entrega parcial abierta
            </div>
          </button>

          <button
            onClick={() => permissions.allowedTabs.includes('workshop') && onNavigate('workshop')}
            className="text-left p-5 sm:p-6 hover:bg-[#C8A267]/[0.045] transition group cursor-pointer border-l lg:border-l-0 border-[#C8A267]/16"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
              <span>Taller Juriquilla</span>
              <span className="font-mono-gildux text-[10px] text-[#C8A267]">
                {Math.min(100, Math.round((inWorkshopItems / 25) * 100))}% cap.
              </span>
            </div>
            <div className="font-serif-gildux text-5xl text-[#EAD2A8] mt-2.5 leading-none tabular-nums">
              {String(inWorkshopItems).padStart(2, '0')}
            </div>
            <div className="h-[3px] bg-[#241F1A] overflow-hidden mt-2.5">
              <div
                className="h-full bg-gradient-to-r from-[#C8A267] to-[#EAD2A8]"
                style={{ width: `${Math.max(8, Math.min(100, Math.round((inWorkshopItems / 25) * 100)))}%` }}
              />
            </div>
            <div className="text-[11px] text-[#9B9080] mt-1.5">
              {inWorkshopItems}/25 meta diaria · {totalActiveItems} en red
            </div>
          </button>

          <button
            onClick={() => permissions.allowedTabs.includes('alerts') && onNavigate('alerts')}
            className="text-left p-5 sm:p-6 hover:bg-[#C8A267]/[0.045] transition group cursor-pointer"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
              <span>Radar de Alertas</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-400 opacity-65 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
            </div>
            <div className="font-serif-gildux text-5xl text-[#F7F2E8] mt-2.5 leading-none tabular-nums">
              {String(alerts.length).padStart(2, '0')}
            </div>
            <div className="text-[11px] text-amber-300 mt-2.5">
              {urgentAlertsCount} vencidas o sin atender
            </div>
          </button>

          <div className="p-5 sm:p-6 border-l lg:border-l-0 border-[#C8A267]/16">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#9B9080]">
              <span>Tasa de Cierre</span>
              <span className="font-mono-gildux text-emerald-400 text-xs">{completionPct}%</span>
            </div>
            <div className="font-serif-gildux text-5xl text-[#F7F2E8] mt-2.5 leading-none tabular-nums">
              {String(closedCount).padStart(2, '0')}
            </div>
            <div className="h-[3px] bg-[#241F1A] overflow-hidden mt-3.5">
              <div
                className="h-full bg-gradient-to-r from-[#C8A267] to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.max(10, completionPct)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Querétaro 3-Boutique Network Topology */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="atelier-eyebrow">Red Querétaro · 2 Recepciones → 1 Taller Central</div>
          {permissions.allowedTabs.includes('branches') && (
            <button
              onClick={() => onNavigate('branches')}
              className="text-[11px] text-[#C8A267] hover:text-[#EAD2A8] transition cursor-pointer"
            >
              Directorio de Boutiques →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {branches.map((b) => (
            <div
              key={b.id}
              onClick={() => permissions.allowedTabs.includes('branches') && onNavigate('branches')}
              className={`rounded-lg px-4 py-4 border flex items-center justify-between gap-3 transition cursor-pointer relative overflow-hidden ${
                b.has_workshop
                  ? 'bg-gradient-to-br from-[#201911] via-[#15120E] to-[#100D0B] border-[#C8A267]/45 shadow-[inset_0_1px_0_rgba(234,210,168,0.14)]'
                  : 'bg-[#120F0D] border-[#C8A267]/16 hover:border-[#C8A267]/40'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono-gildux text-[10px] px-1.5 py-0.5 rounded bg-[#1E1913] border border-[#C8A267]/30 text-[#EAD2A8]">
                    {b.code}
                  </span>
                  <span className="text-xs font-semibold text-[#F5EFE4] truncate">{b.short_name}</span>
                  {b.has_workshop && (
                    <span className="text-[9px] uppercase tracking-[0.18em] text-[#C8A267] inline-flex items-center gap-0.5">
                      <Sparkles className="w-2.5 h-2.5" /> Taller
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#8E8375] truncate">{b.manager_name}</div>
              </div>
              <div className="text-right shrink-0 pl-3 border-l border-[#C8A267]/14">
                <div className="font-serif-gildux text-3xl text-[#EAD2A8] leading-none tabular-nums">
                  {b.active_items_count}
                </div>
                <div className="text-[9px] uppercase tracking-[0.18em] text-[#8E8375] mt-1">piezas</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main 2-Column Atelier Workspace */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Active Atelier Tickets Ledger */}
        <div className="xl:col-span-7 atelier-panel rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex items-end justify-between pb-3.5 border-b border-[#C8A267]/16">
            <div>
              <div className="atelier-eyebrow">Mesa de Trabajo</div>
              <h2 className="font-serif-gildux text-2xl text-[#F7F2E8] mt-1">Tickets Activos Recientes</h2>
            </div>
            <button
              onClick={() => onNavigate('orders')}
              className="text-xs text-[#C8A267] hover:text-[#EAD2A8] flex items-center gap-1 cursor-pointer transition"
            >
              Ver libro completo <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#C8A267]/12">
            {orders.slice(0, 6).map((o) => {
              const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
              const pct = o.metrics.total_items > 0
                ? Math.round((o.metrics.delivered_items / o.metrics.total_items) * 100)
                : 0;
              return (
                <div
                  key={o.id}
                  onClick={() => onSelectOrder(o.id)}
                  className="py-3.5 first:pt-1 last:pb-1 hover:bg-[#C8A267]/[0.045] -mx-2.5 px-2.5 rounded-md transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="font-mono-gildux text-xs font-semibold text-[#EAD2A8] bg-[#191510] border border-[#C8A267]/30 group-hover:border-[#C8A267]/65 px-2.5 py-1.5 rounded-md shrink-0 transition">
                      #{o.folio}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-[#F5EFE4] truncate">{o.customer_name}</span>
                        {o.priority !== 'normal' && (
                          <span
                            className={`text-[9px] uppercase tracking-[0.16em] px-1.5 py-0.5 rounded font-semibold ${
                              o.priority === 'vip'
                                ? 'bg-[#C8A267]/25 text-[#EAD2A8] border border-[#C8A267]/40'
                                : 'bg-rose-950/80 text-rose-200 border border-rose-700/50'
                            }`}
                          >
                            {o.priority}
                          </span>
                        )}
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9B9080] mt-1 flex items-center gap-3 flex-wrap">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#C8A267]" /> {o.origin_branch_name}
                          {o.pickup_branch_id && o.pickup_branch_id !== o.origin_branch_id && (
                            <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded bg-sky-950/75 border border-sky-700/50 text-sky-200">
                              → Entrega: {o.pickup_branch_name}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#8E8375]" /> {o.due_date}
                        </span>
                        <span className="font-mono-gildux text-[#C8A267]">
                          {o.metrics.delivered_items}/{o.metrics.total_items} pzas
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0 pl-14 sm:pl-0">
                    <div className="text-right">
                      <div className="font-mono-gildux text-sm font-semibold text-[#F5EFE4]">
                        {formatCurrency(o.total_amount)}
                      </div>
                      {(() => {
                        const bal = Math.max(0, (Number(o.total_amount) || 0) - (Number(o.paid_amount) || 0));
                        return bal > 0 ? (
                          <div className="font-mono-gildux text-[10px] text-amber-300">Resta {formatCurrency(bal)}</div>
                        ) : (
                          <div className="font-mono-gildux text-[10px] text-emerald-400">Liquidado</div>
                        );
                      })()}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-[3px] bg-[#25201B] overflow-hidden">
                        <div
                          className={`h-full ${pct === 100 ? 'bg-emerald-400' : 'bg-[#C8A267]'}`}
                          style={{ width: `${Math.max(12, pct)}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-[#8E8375]">{formatRelativeTime(o.last_activity_at)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actionable Priorities Dossier */}
        <div className="xl:col-span-5 atelier-panel rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex items-end justify-between pb-3.5 border-b border-[#C8A267]/16">
            <div>
              <div className="atelier-eyebrow">Atención Requerida</div>
              <h2 className="font-serif-gildux text-2xl text-[#F7F2E8] mt-1">¿Qué Procede?</h2>
            </div>
            {permissions.allowedTabs.includes('alerts') && (
              <button
                onClick={() => onNavigate('alerts')}
                className="text-xs text-[#C8A267] hover:text-[#EAD2A8] flex items-center gap-1 cursor-pointer transition"
              >
                Gestionar <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-3">
            {alerts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8E8375] border border-dashed border-[#C8A267]/22 rounded-lg">
                Sin alertas pendientes. Todos los tickets operan dentro de promesa.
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
                    : 'border-l-[#C8A267]';
                return (
                  <div
                    key={a.id}
                    onClick={() => ord && onSelectOrder(ord.id)}
                    className={`p-3.5 rounded-lg bg-[#14110E] border border-[#C8A267]/14 border-l-2 ${borderAccent} hover:border-[#C8A267]/45 transition cursor-pointer space-y-1`}
                  >
                    <div className="text-xs font-semibold text-[#F5EFE4] flex items-center gap-1.5">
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
                    <p className="text-xs text-[#9B9080] leading-relaxed">{a.message}</p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Today's Appointments Concierge Strip */}
      {(() => {
        const todayIso = new Date().toISOString().slice(0, 10);
        const todayAppts = appointments.filter((a) => a.date === todayIso && a.status !== 'cancelada');
        return (
          <section className="atelier-panel rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-end justify-between pb-3 border-b border-[#C8A267]/16">
              <div>
                <div className="atelier-eyebrow">Recepción & Valoraciones · Hoy</div>
                <h2 className="font-serif-gildux text-2xl text-[#F7F2E8] mt-0.5 flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-[#C8A267]" /> Agenda de Hoy ({todayAppts.length})
                </h2>
              </div>
              {permissions.allowedTabs.includes('calendar') && (
                <button
                  onClick={() => onNavigate('calendar')}
                  className="text-xs text-[#C8A267] hover:text-[#EAD2A8] flex items-center gap-1 cursor-pointer transition"
                >
                  Abrir Calendario <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {todayAppts.length === 0 ? (
              <div className="text-xs text-[#8E8375] py-3">
                Sin citas programadas para hoy. Puedes agendar valoraciones desde <strong>Calendario &amp; Citas</strong>.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {todayAppts.slice(0, 6).map((a) => {
                  const br = branches.find((b) => b.id === a.branch_id);
                  return (
                    <div
                      key={a.id}
                      onClick={() => permissions.allowedTabs.includes('calendar') && onNavigate('calendar')}
                      className="ticket-stub rounded-lg p-3.5 space-y-1.5 hover:border-[#C8A267]/55 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-gildux text-xs font-semibold text-[#EAD2A8]">{a.time_slot}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#1B1611] border border-[#C8A267]/25 text-[#DFD3C3]">
                          {br?.short_name || a.branch_id}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#F5EFE4] truncate">{a.customer_name}</div>
                      <div className="text-[11px] text-[#9B9080] truncate">{a.service_interest}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* Low Stock Ledernov Alert Strip */}
      {(() => {
        const lowStock = products.filter((p) => Number(p.stock) <= Number(p.min_stock));
        if (lowStock.length === 0) return null;
        return (
          <section className="atelier-panel rounded-lg p-5 border-amber-600/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#C8A267]/16">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-amber-400" />
                <span className="text-xs uppercase tracking-[0.18em] text-amber-300 font-semibold">
                  Stock Bajo — Tienda Ledernov ({lowStock.length} SKU)
                </span>
              </div>
              {permissions.allowedTabs.includes('pos') && (
                <button
                  type="button"
                  onClick={() => onNavigate('pos')}
                  className="text-xs text-[#EAD2A8] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Gestionar Inventario <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStock.slice(0, 8).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => permissions.allowedTabs.includes('pos') && onNavigate('pos')}
                  className="text-xs px-3 py-1.5 rounded-md bg-amber-950/45 border border-amber-700/45 text-amber-200 hover:border-amber-400 flex items-center gap-2 cursor-pointer transition"
                >
                  <span className="font-mono-folio text-[10px] text-amber-300/80">{p.sku}</span>
                  <span>{p.name}</span>
                  <span className="font-mono-folio font-semibold text-amber-300">({p.stock} uds)</span>
                </button>
              ))}
            </div>
          </section>
        );
      })()}
    </div>
  );
}
