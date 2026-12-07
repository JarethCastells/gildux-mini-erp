import React, { useId } from 'react';

export function GilduxLogo({ compact = false }) {
  const gradId = useId();
  return (
    <div className="flex items-center gap-3 select-none">
      {/* Stylized symmetrical gold butterfly / leather-wing emblem inspired by gildux.mx */}
      <svg
        width={compact ? 32 : 40}
        height={compact ? 32 : 40}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="6" x2="44" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D4B27D" />
            <stop offset="50%" stopColor="#A8844F" />
            <stop offset="100%" stopColor="#70552E" />
          </linearGradient>
        </defs>
        <path
          d="M22.5 24C22.5 16.2 15.8 9.2 7.5 8.5C6.8 16.8 11.2 22.8 18.2 24.4C11.8 26.2 8.2 31.8 9.5 39.2C16.8 38.4 22.5 32.2 22.5 24Z"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          fill={`url(#${gradId})`}
          fillOpacity="0.16"
        />
        <path
          d="M25.5 24C25.5 16.2 32.2 9.2 40.5 8.5C41.2 16.8 36.8 22.8 29.8 24.4C36.2 26.2 39.8 31.8 38.5 39.2C31.2 38.4 25.5 32.2 25.5 24Z"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          fill={`url(#${gradId})`}
          fillOpacity="0.16"
        />
        <line x1="24" y1="9" x2="24" y2="39" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <div className="leading-none">
        <div className={`font-serif-gildux tracking-[0.22em] font-semibold text-white ${compact ? 'text-base' : 'text-xl'}`}>
          GILDUX
        </div>
        <div className="text-[10px] tracking-[0.26em] uppercase text-[#A8844F] mt-1 font-medium">
          Restoration Gallery
        </div>
      </div>
    </div>
  );
}
