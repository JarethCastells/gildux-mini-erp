import React, { useId } from 'react';

export function GilduxLogo({ compact = false, showMaison = false }) {
  const gradId = useId();
  return (
    <div className="flex items-center gap-3 select-none">
      {/* Bespoke gilded crest emblem inspired by GILDUX Restoration Gallery */}
      <div
        className={`relative shrink-0 flex items-center justify-center rounded-lg border border-[#C8A267]/30 bg-gradient-to-b from-[#1E1913] to-[#0F0C0A] shadow-[inset_0_1px_0_rgba(234,210,168,0.18)] ${
          compact ? 'w-9 h-9' : 'w-11 h-11'
        }`}
      >
        <svg
          width={compact ? 24 : 30}
          height={compact ? 24 : 30}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
        >
          <defs>
            <linearGradient id={gradId} x1="4" y1="6" x2="44" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EAD2A8" />
              <stop offset="52%" stopColor="#C8A267" />
              <stop offset="100%" stopColor="#7D5D2E" />
            </linearGradient>
          </defs>
          <path
            d="M22.5 24C22.5 16.2 15.8 9.2 7.5 8.5C6.8 16.8 11.2 22.8 18.2 24.4C11.8 26.2 8.2 31.8 9.5 39.2C16.8 38.4 22.5 32.2 22.5 24Z"
            stroke={`url(#${gradId})`}
            strokeWidth="2.1"
            fill={`url(#${gradId})`}
            fillOpacity="0.18"
          />
          <path
            d="M25.5 24C25.5 16.2 32.2 9.2 40.5 8.5C41.2 16.8 36.8 22.8 29.8 24.4C36.2 26.2 39.8 31.8 38.5 39.2C31.2 38.4 25.5 32.2 25.5 24Z"
            stroke={`url(#${gradId})`}
            strokeWidth="2.1"
            fill={`url(#${gradId})`}
            fillOpacity="0.18"
          />
          <line x1="24" y1="8.5" x2="24" y2="39.5" stroke={`url(#${gradId})`} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="24" cy="24" r="2" fill={`url(#${gradId})`} />
        </svg>
      </div>
      <div className="leading-none">
        <div
          className={`font-serif-gildux tracking-[0.26em] font-semibold text-[#F5EFE4] ${
            compact ? 'text-[17px]' : 'text-[22px]'
          }`}
        >
          GILDUX
        </div>
        <div className="text-[9.5px] tracking-[0.28em] uppercase text-[#C8A267] mt-1 font-medium">
          {showMaison ? 'Maison · Querétaro' : 'Restoration Gallery'}
        </div>
      </div>
    </div>
  );
}
