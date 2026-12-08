import React, { useState } from 'react';
import { SlidersHorizontal, Sparkles } from 'lucide-react';

export function BeforeAfterComparator({ beforePhoto, afterPhoto, itemName = '' }) {
  const [split, setSplit] = useState(50);

  if (!beforePhoto || !afterPhoto) return null;

  return (
    <div className="bg-[#0D0B09] border border-[#C8A267]/30 rounded-lg p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#EAD2A8] font-medium">
          <Sparkles className="w-3.5 h-3.5 text-[#C8A267]" /> Comparador Antes / Después {itemName ? `· ${itemName}` : ''}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-[#9B9080]">
          <button
            type="button"
            onClick={() => setSplit(100)}
            className="px-2 py-0.5 rounded border border-[#C8A267]/20 hover:border-[#C8A267] text-[#DFD3C3] cursor-pointer"
          >
            Antes
          </button>
          <button
            type="button"
            onClick={() => setSplit(50)}
            className="px-2 py-0.5 rounded border border-[#C8A267]/20 hover:border-[#C8A267] text-[#DFD3C3] cursor-pointer"
          >
            50/50
          </button>
          <button
            type="button"
            onClick={() => setSplit(0)}
            className="px-2 py-0.5 rounded border border-[#C8A267]/20 hover:border-[#C8A267] text-[#EAD2A8] cursor-pointer"
          >
            Después
          </button>
        </div>
      </div>

      <div className="relative w-full h-56 sm:h-64 rounded-md overflow-hidden border border-[#C8A267]/20 select-none bg-black">
        {/* After (base layer) */}
        <img
          src={afterPhoto.data_url}
          alt="Después de restauración"
          className="absolute inset-0 w-full h-full object-cover"
          draggable={false}
        />

        {/* Before (clipped overlay) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img
            src={beforePhoto.data_url}
            alt="Antes de restauración"
            className="w-full h-full object-cover"
            draggable={false}
          />
        </div>

        {/* Vertical Brass Divider */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-[#EAD2A8] shadow-[0_0_10px_rgba(200,162,103,0.9)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-[#120F0D] border border-[#EAD2A8] flex items-center justify-center text-[#EAD2A8] shadow-lg">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Corner Badges */}
        <span className="absolute top-2.5 left-2.5 text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-black/75 border border-white/15 text-zinc-200 pointer-events-none">
          Antes
        </span>
        <span className="absolute top-2.5 right-2.5 text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-950/85 border border-emerald-500/40 text-emerald-200 pointer-events-none">
          Después · Restaurado
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-[10px] uppercase tracking-wider text-[#8E8375]">Deslizar</span>
        <input
          type="range"
          min="0"
          max="100"
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Comparador Antes y Después"
          className="flex-1 accent-[#C8A267] cursor-pointer"
        />
        <span className="text-[10px] font-mono-folio text-[#EAD2A8] w-8 text-right">{split}%</span>
      </div>
    </div>
  );
}
