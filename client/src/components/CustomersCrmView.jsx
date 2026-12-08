import React, { useState, useEffect } from 'react';
import { Users, Crown, MessageCircle, Mail, Search, MapPin, RefreshCw } from 'lucide-react';
import { api, ORDER_STATUS_META, formatCurrency, formatRelativeTime } from '../lib/api.js';

export function CustomersCrmView({ orders, onSelectOrder, onNotifyToast }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('todos');

  async function loadCustomers() {
    setLoading(true);
    try {
      const data = await api.getCustomers();
      setCustomers(data);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, [orders.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = customers.filter((c) => {
    if (tierFilter !== 'todos' && c.tier !== tierFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.instagram || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const vipCount = customers.filter((c) => c.tier === 'VIP').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-gildux text-3xl text-[#F7F2E8]">
            Directorio CRM de Clientes
          </h1>
          <p className="text-sm text-[#9B9080] mt-1">
            Historial completo de restauraciones, nivel VIP, saldo acumulado y contacto directo por WhatsApp o Correo.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs px-3 py-1.5 rounded-full bg-[#C8A267]/20 border border-[#C8A267]/50 text-[#EAD2A8] flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" /> {vipCount} Cliente(s) VIP
          </span>
          <button
            onClick={loadCustomers}
            className="px-3 py-1.5 rounded-xl border border-[#C8A267]/24 text-xs text-[#F5EFE4] hover:border-[#C8A267] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualizar
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8E8375] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente por nombre, teléfono, correo o @instagram..."
            className="w-full bg-[#120F0D] border border-[#C8A267]/18 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-[#C8A267] focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          {['todos', 'VIP', 'Frecuente', 'Estándar'].map((t) => (
            <button
              key={t}
              onClick={() => setTierFilter(t)}
              className={`text-xs px-3 py-2 rounded-xl border cursor-pointer ${
                tierFilter === t
                  ? 'gildux-gradient border-[#C8A267] text-white font-medium'
                  : 'bg-[#120F0D] border-[#C8A267]/18 text-[#9B9080] hover:text-white'
              }`}
            >
              {t === 'todos' ? `Todos (${customers.length})` : t}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((c) => {
          const cleanPhone = (c.phone || '').replace(/\D/g, '');
          return (
            <div key={c.id} className="gildux-card gildux-card-hover rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-semibold text-white">{c.name}</span>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium flex items-center gap-1 ${
                        c.tier === 'VIP'
                          ? 'bg-[#C8A267]/25 border-[#C8A267] text-[#F2D8AC]'
                          : 'bg-[#1D1813] border-[#C8A267]/24 text-[#DFD3C3]'
                      }`}
                    >
                      {c.tier === 'VIP' && <Crown className="w-3 h-3" />}
                      {c.tier}
                    </span>
                  </div>
                  <div className="text-xs text-[#9B9080] mt-1 flex items-center gap-2 flex-wrap">
                    <span>{c.phone}</span>
                    {c.email && <span>· {c.email}</span>}
                    {c.instagram && <span className="text-[#C8A267]">· {c.instagram}</span>}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[11px] text-[#8E8375]">Valor Acumulado</div>
                  <div className="text-lg font-semibold text-[#EAD2A8]">{formatCurrency(c.lifetimeValue)}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs bg-[#120F0D] border border-[#C8A267]/18/90 rounded-xl p-3">
                <div>
                  <div className="text-[10px] uppercase text-[#8E8375]">Pedidos / Piezas</div>
                  <div className="font-medium text-white mt-0.5">
                    {c.ordersCount} ticket(s) · {c.itemsCount} pzas
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#8E8375]">Sucursal Habitual</div>
                  <div className="font-medium text-[#F5EFE4] mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#C8A267]" /> {c.favoriteBranch}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase text-[#8E8375]">Saldo Pendiente</div>
                  <div className={`font-semibold mt-0.5 ${c.balance > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
                    {formatCurrency(c.balance)}
                  </div>
                </div>
              </div>

              {/* Ticket History Pills */}
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[#8E8375]">Historial de Tickets</div>
                <div className="flex flex-wrap gap-2">
                  {c.orders.map((ord) => {
                    const full = orders.find((x) => x.id === ord.id);
                    const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.abierto;
                    return (
                      <button
                        key={ord.id}
                        onClick={() => full && onSelectOrder(full)}
                        className={`text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 hover:brightness-125 transition cursor-pointer ${meta.badge}`}
                      >
                        <span className="font-semibold">#{ord.folio}</span>
                        <span>· {ord.items_count} pzas</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick contact actions */}
              <div className="pt-2 border-t border-[#C8A267]/14 flex items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-[#8E8375]">
                  Última visita: {formatRelativeTime(c.lastVisit)}
                </span>
                <div className="flex items-center gap-2">
                  {cleanPhone && (
                    <a
                      href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                        `Hola ${c.name}, te saludamos desde GILDUX Restoration Gallery Querétaro.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/60 text-emerald-200 flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  {c.email && (
                    <a
                      href={`mailto:${c.email}`}
                      className="px-3 py-1.5 rounded-lg bg-[#1D1813] hover:bg-zinc-700 border border-[#C8A267]/24 text-[#F5EFE4] flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" /> Correo
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {!loading && filtered.length === 0 && (
          <div className="lg:col-span-2 gildux-card rounded-lg p-10 text-center text-[#8E8375] text-sm">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            No se encontraron clientes con ese criterio.
          </div>
        )}
      </div>
    </div>
  );
}
