import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ArrowRight, Globe, ShieldCheck, Wrench, Store, Compass } from 'lucide-react';
import { GilduxLogo } from './GilduxLogo.jsx';
import { api } from '../lib/api.js';

const DEMO_ACCOUNTS = [
  { label: 'Administrador', email: 'admin@gildux.mx', pass: 'gildux2026', desc: 'Dirección · 3 Sucursales', icon: ShieldCheck },
  { label: 'Taller Juriquilla', email: 'taller@gildux.mx', pass: 'taller2026', desc: 'Maestro de Taller Central', icon: Wrench },
  { label: 'Plaza El Puente', email: 'puente@gildux.mx', pass: 'puente2026', desc: 'Boutique & Mostrador', icon: Store },
  { label: 'Antea / Jurica', email: 'antea@gildux.mx', pass: 'antea2026', desc: 'Boutique & Mostrador', icon: Store }
];

export function LoginView({ onAuthenticated, onOpenPortal }) {
  const [email, setEmail] = useState('admin@gildux.mx');
  const [password, setPassword] = useState('gildux2026');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submitCredentials(targetEmail, targetPassword) {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ email: targetEmail, password: targetPassword });
      onAuthenticated(res);
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitCredentials(email, password);
  }

  return (
    <div className="min-h-screen bg-[#080706] text-[#F5EFE4] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Bespoke Maison Editorial Cover */}
      <section className="lg:col-span-7 relative overflow-hidden border-b lg:border-b-0 lg:border-r border-[#C8A267]/20 bg-[#0D0B09] atelier-pattern p-6 sm:p-10 lg:p-16 flex flex-col justify-between">
        {/* Ambient brass studio light */}
        <div className="pointer-events-none absolute -top-28 right-10 w-80 h-80 rounded-full bg-[#C8A267]/12 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#856332]/15 blur-[130px]" />

        {/* Architectural watermark monogram */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 240"
          className="pointer-events-none hidden lg:block absolute right-[-40px] bottom-12 w-[360px] h-[360px] opacity-[0.045]"
          fill="none"
        >
          <path
            d="M112 120C112 81 79 46 37 42C34 84 56 114 91 122C59 131 41 159 47 196C84 192 112 161 112 120Z"
            stroke="#EAD2A8"
            strokeWidth="2"
          />
          <path
            d="M128 120C128 81 161 46 203 42C206 84 184 114 149 122C181 131 199 159 193 196C156 192 128 161 128 120Z"
            stroke="#EAD2A8"
            strokeWidth="2"
          />
          <line x1="120" y1="30" x2="120" y2="210" stroke="#EAD2A8" strokeWidth="1.5" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-4">
          <GilduxLogo showMaison />
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 font-mono-gildux text-[10px] uppercase tracking-[0.2em] text-[#9B9080] px-3 py-1.5 rounded-md border border-[#C8A267]/18 bg-[#13100D]/80">
              <Compass className="w-3 h-3 text-[#C8A267]" /> 20.5888° N · QRO
            </span>
            <button
              onClick={onOpenPortal}
              className="lg:hidden text-xs px-3 py-1.5 rounded-md border border-[#C8A267]/40 text-[#EAD2A8] flex items-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" /> Portal Cliente
            </button>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-7 max-w-xl">
          <div className="atelier-eyebrow">Atelier Operating System · Edición Querétaro</div>

          <h1 className="font-serif-gildux text-4xl sm:text-6xl lg:text-[62px] font-medium leading-[1.01] tracking-tight text-[#F7F2E8]">
            El arte de restaurar lo{' '}
            <span className="italic text-[#EAD2A8] font-normal">extraordinario.</span>
          </h1>

          <p className="text-sm sm:text-[15px] text-[#9B9080] leading-relaxed max-w-lg">
            Plataforma privada de gestión artesanal para tickets multi-prenda con entregas parciales, valijas hacia el{' '}
            <span className="text-[#EAD2A8]">Taller Central Juriquilla</span>, seguimiento WhatsApp/SMTP y corte diario de boutique.
          </p>

          {/* Architectural Ledger Rail with Corner Registration Marks */}
          <div className="atelier-corners border border-[#C8A267]/22 bg-[#110E0B]/85 backdrop-blur-xs grid grid-cols-3 divide-x divide-[#C8A267]/16">
            <div className="p-4 sm:p-5">
              <div className="font-serif-gildux text-3xl sm:text-4xl text-[#EAD2A8] leading-none tabular-nums">100k+</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375] mt-2">Piezas Restauradas</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="font-serif-gildux text-3xl sm:text-4xl text-[#F5EFE4] leading-none tabular-nums">03</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375] mt-2">Boutiques Qro</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="font-serif-gildux text-3xl sm:text-4xl text-[#F5EFE4] leading-none tabular-nums">01</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#8E8375] mt-2">Taller Central</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex items-center justify-between pt-6 border-t border-[#C8A267]/15 text-xs text-[#8E8375]">
          <div className="flex items-center gap-4 font-mono-gildux text-[11px]">
            <span className="text-[#EAD2A8]">JUR · Taller Central</span>
            <span className="text-[#C8A267]/35">/</span>
            <span>PTE · Plaza El Puente</span>
            <span className="text-[#C8A267]/35">/</span>
            <span>ANT · Antea</span>
          </div>
          <button
            onClick={onOpenPortal}
            className="text-[#EAD2A8] hover:text-white flex items-center gap-1.5 transition cursor-pointer font-medium"
          >
            <Globe className="w-3.5 h-3.5 text-[#C8A267]" /> Portal Público del Cliente →
          </button>
        </div>
      </section>

      {/* Right Bespoke Credential Dossier */}
      <section className="lg:col-span-5 p-6 sm:p-10 lg:p-14 flex flex-col justify-center items-center bg-[#080706]">
        <div className="w-full max-w-md space-y-7 animate-atelier-in">
          <div className="space-y-2">
            <div className="atelier-eyebrow">Credenciales de Personal</div>
            <h2 className="font-serif-gildux text-3xl sm:text-4xl font-medium text-[#F5EFE4]">
              Acceso al Atelier
            </h2>
            <p className="text-xs sm:text-sm text-[#9B9080]">
              Ingresa con tu cuenta corporativa asignada a sucursal o taller.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-700/60 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5 font-medium">
                Correo Corporativo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8E8375] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@gildux.mx"
                  className="atelier-input w-full rounded-lg pl-10 pr-4 py-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5 font-medium">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8E8375] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="atelier-input w-full rounded-lg pl-10 pr-11 py-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8375] hover:text-[#F5EFE4] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="gildux-gradient gildux-gradient-hover w-full py-3.5 rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              {loading ? 'Verificando credencial...' : 'Ingresar al Atelier ERP'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="stitch-divider" />

          {/* Demo Role Profiles */}
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#8E8375]">
              Acceso rápido por perfil (Demo Querétaro)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      submitCredentials(acc.email, acc.pass);
                    }}
                    className="text-left p-3 rounded-lg bg-[#110E0B] hover:bg-[#191511] border border-[#C8A267]/16 hover:border-[#C8A267]/50 transition flex items-start gap-2.5 cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-md bg-[#1B1611] border border-[#C8A267]/25 flex items-center justify-center shrink-0 group-hover:border-[#C8A267]/60">
                      <Icon className="w-3.5 h-3.5 text-[#C8A267]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F5EFE4] truncate">{acc.label}</div>
                      <div className="text-[10px] text-[#8E8375] truncate mt-0.5">{acc.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#8E8375] pt-1">
            <span>¿Eres cliente rastreando una pieza?</span>
            <button
              type="button"
              onClick={onOpenPortal}
              className="text-[#EAD2A8] hover:underline font-medium cursor-pointer"
            >
              Rastrear sin login →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
