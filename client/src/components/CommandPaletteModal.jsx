import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  CornerDownLeft,
  Plus,
  QrCode,
  Globe,
  ClipboardList,
  ArrowRight,
  Command,
  X
} from 'lucide-react';
import { ORDER_STATUS_META, formatCurrency } from '../lib/api.js';

export function CommandPaletteModal({
  navGroups = [],
  orders = [],
  permissions = {},
  onSelectTab,
  onSelectOrder,
  onNewOrder,
  onOpenQrScanner,
  onOpenPortal,
  onClose
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    // 1. Quick Actions
    const quickActions = [
      ...(permissions.canCreateOrder
        ? [{ id: 'act-new', group: 'Acciones Rápidas', title: 'Nuevo Ticket Multi-Prenda', subtitle: 'Alt+N · Registrar ingreso en mostrador', icon: Plus, run: () => { onClose(); onNewOrder(); } }]
        : []),
      { id: 'act-qr', group: 'Acciones Rápidas', title: 'Abrir Escáner QR de Etiquetas', subtitle: 'Alt+Q · Cámara o lector USB de taller', icon: QrCode, run: () => { onClose(); onOpenQrScanner(); } },
      { id: 'act-portal', group: 'Acciones Rápidas', title: 'Abrir Portal Público del Cliente', subtitle: 'Rastreo, cotizador y agenda web', icon: Globe, run: () => { onClose(); onOpenPortal(); } }
    ];

    for (const act of quickActions) {
      if (!q || act.title.toLowerCase().includes(q) || act.subtitle.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    // 2. Navigation Modules
    for (const group of navGroups) {
      for (const item of group.items) {
        if (!q || item.label.toLowerCase().includes(q) || group.title.toLowerCase().includes(q)) {
          list.push({
            id: `nav-${item.key}`,
            group: 'Módulos del Atelier',
            title: item.label,
            subtitle: group.title,
            badge: item.badge > 0 ? String(item.badge) : null,
            icon: item.icon,
            run: () => {
              onSelectTab(item.key);
              onClose();
            }
          });
        }
      }
    }

    // 3. Matching Orders / Folios
    const matchedOrders = orders
      .filter((o) => {
        if (!q) return o.status !== 'cerrado';
        return (
          String(o.folio).toLowerCase().includes(q) ||
          (o.customer_name || '').toLowerCase().includes(q) ||
          (o.customer_phone || '').toLowerCase().includes(q) ||
          (o.items || []).some((it) => (it.item_name || '').toLowerCase().includes(q) || (it.brand || '').toLowerCase().includes(q))
        );
      })
      .slice(0, q ? 8 : 5);

    for (const ord of matchedOrders) {
      const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.abierto;
      list.push({
        id: `ord-${ord.id}`,
        group: 'Folios & Tickets',
        title: `#${ord.folio} · ${ord.customer_name}`,
        subtitle: `${ord.origin_branch_name} · ${ord.metrics.delivered_items}/${ord.metrics.total_items} pzas · ${formatCurrency(ord.total_amount)}`,
        badge: meta.label,
        icon: ClipboardList,
        run: () => {
          onSelectOrder(ord.id);
          onClose();
        }
      });
    }

    return list;
  }, [query, navGroups, orders, permissions.canCreateOrder, onClose, onNewOrder, onOpenQrScanner, onOpenPortal, onSelectTab, onSelectOrder]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function handleKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter' && entries[activeIndex]) {
      e.preventDefault();
      entries[activeIndex].run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }

  // Group entries for editorial display while tracking flat index
  const grouped = [];
  let cursor = 0;
  for (const entry of entries) {
    let g = grouped.find((x) => x.name === entry.group);
    if (!g) {
      g = { name: entry.group, items: [] };
      grouped.push(g);
    }
    g.items.push({ ...entry, flatIndex: cursor++ });
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="atelier-panel-elevated atelier-corners rounded-lg w-full max-w-2xl overflow-hidden animate-atelier-in"
      >
        {/* Search Input Header */}
        <div className="px-5 py-4 border-b border-[#C8A267]/20 bg-[#0F0C0A] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#C8A267] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ir a módulo, buscar folio (#0047), cliente o acción rápida..."
            className="flex-1 bg-transparent text-sm text-[#F5EFE4] placeholder-[#6D6458] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-[#8E8375] hover:text-[#F5EFE4] hover:bg-[#1B1612] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto p-3 space-y-4">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#8E8375]">
              Sin coincidencias para <span className="text-[#EAD2A8]">"{query}"</span>.
            </div>
          ) : (
            grouped.map((g) => (
              <div key={g.name} className="space-y-1">
                <div className="px-3 pb-1 flex items-center gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.24em] text-[#C8A267] font-semibold">
                    {g.name}
                  </span>
                  <span className="flex-1 h-px bg-[#C8A267]/12" />
                </div>
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.flatIndex === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(item.flatIndex)}
                      onClick={item.run}
                      className={`w-full text-left px-3 py-2.5 rounded-md flex items-center justify-between gap-3 transition cursor-pointer border ${
                        active
                          ? 'bg-gradient-to-r from-[#231B12] to-[#16120E] border-[#C8A267]/45 text-[#F7F2E8]'
                          : 'border-transparent text-[#DFD3C3] hover:bg-[#15120E]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 border ${
                            active
                              ? 'bg-[#C8A267]/20 border-[#C8A267]/50 text-[#EAD2A8]'
                              : 'bg-[#171310] border-[#C8A267]/16 text-[#8E8375]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-medium truncate">{item.title}</div>
                          <div className="text-[11px] text-[#8E8375] truncate">{item.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.badge && (
                          <span className="font-mono-gildux text-[10px] px-2 py-0.5 rounded bg-[#1B1611] border border-[#C8A267]/22 text-[#EAD2A8]">
                            {item.badge}
                          </span>
                        )}
                        {active && <ArrowRight className="w-3.5 h-3.5 text-[#C8A267]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Keyboard Legend & Counter Shortcuts Strip */}
        <div className="px-5 py-3 border-t border-[#C8A267]/16 bg-[#0C0A08] space-y-2 text-[10px] text-[#8E8375]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <kbd className="font-mono-gildux px-1.5 py-0.5 rounded bg-[#181410] border border-[#C8A267]/20 text-[#EAD2A8]">↑↓</kbd>
                Navegar
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="font-mono-gildux px-1.5 py-0.5 rounded bg-[#181410] border border-[#C8A267]/20 text-[#EAD2A8]">
                  <CornerDownLeft className="w-2.5 h-2.5 inline" />
                </kbd>
                Abrir
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="font-mono-gildux px-1.5 py-0.5 rounded bg-[#181410] border border-[#C8A267]/20 text-[#EAD2A8]">Esc</kbd>
                Cerrar
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-mono-gildux text-[#C8A267]">
              <Command className="w-3 h-3" /> GILDUX Atelier Command
            </span>
          </div>
          <div className="pt-2 border-t border-[#C8A267]/10 flex items-center gap-3 flex-wrap text-[9.5px] text-[#7D7366]">
            <span className="uppercase tracking-[0.16em] text-[#C8A267]">Atajos Mostrador:</span>
            <span><kbd className="font-mono-gildux text-[#EAD2A8]">/</kbd> Buscar</span>
            <span><kbd className="font-mono-gildux text-[#EAD2A8]">Alt+N</kbd> Nuevo Ticket</span>
            <span><kbd className="font-mono-gildux text-[#EAD2A8]">Alt+Q</kbd> Escáner QR</span>
            <span><kbd className="font-mono-gildux text-[#EAD2A8]">Ctrl+K</kbd> / <kbd className="font-mono-gildux text-[#EAD2A8]">?</kbd> Comandos</span>
          </div>
        </div>
      </div>
    </div>
  );
}
