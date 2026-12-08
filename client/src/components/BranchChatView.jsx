import React, { useState, useRef, useEffect } from 'react';
import { Send, Wrench, Hash, Radio } from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api.js';

export function BranchChatView({ messages, branches, activeBranchId, orders, onSelectOrder, onNotifyToast }) {
  const [text, setText] = useState('');
  const [orderFolio, setOrderFolio] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const activeBranch = branches.find((b) => b.id === activeBranchId) || branches[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await api.sendChat({
        channel: 'general',
        from_branch_id: activeBranchId,
        sender_name: activeBranch?.manager_name || activeBranch?.short_name,
        order_folio: orderFolio,
        message: text.trim()
      });
      setText('');
      setOrderFolio('');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5 animate-atelier-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="atelier-eyebrow">Coordinación en Tiempo Real · Querétaro</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
            Chat Interno <span className="italic text-[#EAD2A8] font-normal">entre Sucursales</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Comunicación instantánea vía WebSockets entre Taller Central Juriquilla, Plaza El Puente y Antea.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono-folio text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-3 py-1.5 rounded-md">
          <Radio className="w-3.5 h-3.5 animate-pulse" /> Sincronizado en vivo
        </div>
      </div>

      <div className="brass-divider" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Online branches sidebar */}
        <div className="lg:col-span-4 gildux-card rounded-lg p-4 space-y-3 h-fit">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium">
            Sucursales en Querétaro
          </div>
          {branches.map((b) => (
            <div
              key={b.id}
              className={`p-3 rounded-xl border ${
                b.id === activeBranchId
                  ? 'bg-[#C8A267]/15 border-[#C8A267]/50'
                  : 'bg-[#14110E] border-[#C8A267]/18'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white flex items-center gap-1.5">
                  {b.short_name}
                  {b.has_workshop && <Wrench className="w-3.5 h-3.5 text-[#C8A267]" />}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  {b.online_sessions > 0 ? `${b.online_sessions} en línea` : 'Disponible'}
                </span>
              </div>
              <div className="text-xs text-[#9B9080] mt-1">{b.manager_name}</div>
              <div className="text-[11px] text-[#8E8375] mt-0.5">{b.active_items_count} piezas activas aquí</div>
            </div>
          ))}
        </div>

        {/* Chat window */}
        <div className="lg:col-span-8 gildux-card rounded-lg flex flex-col h-[68dvh] min-h-[420px] lg:h-[560px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#C8A267]/18 bg-[#100D0B] flex items-center justify-between">
            <div className="text-sm font-medium text-white">
              # canal-sucursales-queretaro
            </div>
            <div className="text-xs text-[#9B9080]">
              Escribiendo como: <span className="text-[#EAD2A8]">{activeBranch?.short_name}</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
            {messages.map((m) => {
              const isMine = m.from_branch_id === activeBranchId;
              const linkedOrder = m.order_folio ? orders.find((o) => o.folio === m.order_folio) : null;
              return (
                <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-2 text-[11px] text-[#9B9080] mb-1 px-1">
                    <span className="font-medium text-[#F5EFE4]">{m.sender_name}</span>
                    <span className="text-[#C8A267]">({m.branch_name})</span>
                    <span>· {formatRelativeTime(m.created_at)}</span>
                  </div>
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed border ${
                      isMine
                        ? 'bg-[#C8A267]/20 border-[#C8A267]/45 text-white'
                        : 'bg-[#191919] border-[#C8A267]/18 text-[#F5EFE4]'
                    }`}
                  >
                    {m.order_folio && (
                      <button
                        onClick={() => linkedOrder && onSelectOrder(linkedOrder)}
                        className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#C8A267]/25 text-[#EAD2A8] border border-[#C8A267]/40 mb-1.5 mr-2 hover:bg-[#C8A267]/40 cursor-pointer"
                      >
                        <Hash className="w-3 h-3" /> Pedido {m.order_folio}
                      </button>
                    )}
                    <p>{m.message}</p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="p-3.5 border-t border-[#C8A267]/18 bg-[#100D0B] flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={orderFolio}
              onChange={(e) => setOrderFolio(e.target.value)}
              className="bg-[#1b1b1b] border border-[#C8A267]/24 rounded-xl px-2.5 py-2 text-xs text-[#F5EFE4] sm:w-40"
            >
              <option value="">Sin folio</option>
              {orders.map((o) => (
                <option key={o.id} value={o.folio}>
                  #{o.folio} ({o.customer_name.split(' ')[0]})
                </option>
              ))}
            </select>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escribe un mensaje para las otras sucursales o Taller Juriquilla..."
              className="flex-1 bg-[#1b1b1b] border border-[#C8A267]/24 rounded-xl px-3.5 py-2 text-sm text-white focus:border-[#C8A267] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-xl text-sm font-medium text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" /> Enviar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
