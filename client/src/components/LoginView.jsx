import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ArrowRight, Globe, ShieldCheck, Wrench, Store, Sparkles } from 'lucide-react';
import { GilduxLogo } from './GilduxLogo.jsx';
import { api } from '../lib/api.js';

const DEMO_ACCOUNTS = [
  { label: 'Administrador', email: 'admin@gildux.mx', pass: 'gildux2026', desc: '3 sucursales · Total', icon: ShieldCheck },
  { label: 'Taller Juriquilla', email: 'taller@gildux.mx', pass: 'taller2026', desc: 'Taller Central Único', icon: Wrench },
  { label: 'Plaza El Puente', email: 'puente@gildux.mx', pass: 'puente2026', desc: 'Mostrador y Entregas', icon: Store },
  { label: 'Antea / Jurica', email: 'antea@gildux.mx', pass: 'antea2026', desc: 'Mostrador y Entregas', icon: Store }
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
    <div className="min-h-screen bg-[#0B0A09] text-[#F4EFE6] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Editorial Maison Panel */}
      <section className="lg:col-span-6 relative overflow-hidden border-b lg:border-b-0 lg:border-r border-[#C9A46A]/18 bg-[#0F0D0B] atelier-pattern p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
        <div className="pointer-events-none absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#C9A46A]/12 blur-[110px]" />

        <div className="relative z-10 flex items-center justify-between">
          <GilduxLogo />
          <button
            onClick={onOpenPortal}
            className="lg:hidden text-xs px-3 py-1.5 rounded-full border border-[#C9A46A]/40 text-[#E8CFA3] flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" /> Portal Cliente
          </button>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-[#C9A46A]">
            <Sparkles className="w-3.5 h-3.5" /> Atelier Operating System · Querétaro
          </div>
          <h1 className="font-serif-gildux text-4xl sm:text-5xl lg:text-[54px] font-medium leading-[1.06] tracking-tight text-[#F7F2E8]">
            El arte de restaurar lo{' '}
            <span className="italic text-[#E8CFA3]">extraordinario.</span>
          </h1>
          <p className="text-sm text-[#9D9384] leading-relaxed">
            Control integral de tickets multi-prenda con entregas parciales, logística centralizada hacia el Taller Juriquilla, notificaciones WhatsApp/OpenWA y corte diario de boutique.
          </p>

          {/* Editorial Metrics Rail */}
          <div className="grid grid-cols-3 border-t border-b border-[#C9A46A]/20 py-4 pt-5 gap-4">
            <div>
              <div className="font-serif-gildux text-2xl sm:text-3xl text-[#E8CFA3] leading-none">100k+</div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8475] mt-1.5">Servicios</div>
            </div>
            <div className="border-l border-[#C9A46A]/15 pl-4">
              <div className="font-serif-gildux text-2xl sm:text-3xl text-[#F4EFE6] leading-none">03</div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8475] mt-1.5">Sucursales Qro</div>
            </div>
            <div className="border-l border-[#C9A46A]/15 pl-4">
              <div className="font-serif-gildux text-2xl sm:text-3xl text-[#F4EFE6] leading-none">01</div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8E8475] mt-1.5">Taller Central</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-[#8E8475]">
          <span>Juriquilla · Plaza El Puente · Antea</span>
          <button
            onClick={onOpenPortal}
            className="text-[#E8CFA3] hover:text-white flex items-center gap-1.5 transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" /> Abrir Portal Público del Cliente
          </button>
        </div>
      </section>

      {/* Right Authentication Panel */}
      <section className="lg:col-span-6 p-6 sm:p-10 lg:p-14 flex flex-col justify-center items-center">
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.26em] text-[#C9A46A]">Acceso de Personal</div>
            <h2 className="font-serif-gildux text-3xl sm:text-4xl font-medium text-[#F4EFE6]">
              Bienvenido de vuelta
            </h2>
            <p className="text-xs sm:text-sm text-[#9D9384]">
              Inicia sesión con la cuenta asignada a tu boutique o taller.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-700/60 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-[11px] uppercase tracking-[0.16em] text-[#9D9384] block mb-1.5">
                Correo Corporativo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8E8475] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@gildux.mx"
                  className="w-full bg-[#13110F] border border-[#C9A46A]/22 rounded-xl pl-10 pr-4 py-3 text-sm text-[#F4EFE6] focus:border-[#C9A46A] focus:outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-[0.16em] text-[#9D9384] block mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8E8475] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#13110F] border border-[#C9A46A]/22 rounded-xl pl-10 pr-11 py-3 text-sm text-[#F4EFE6] focus:border-[#C9A46A] focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8475] hover:text-[#F4EFE6] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="gildux-gradient gildux-gradient-hover w-full py-3.5 rounded-xl text-sm tracking-wide flex items-center justify-center gap-2 transition cursor-pointer mt-2"
            >
              {loading ? 'Verificando acceso...' : 'Ingresar al Atelier ERP'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Compact Demo Role Switcher */}
          <div className="pt-5 border-t border-[#C9A46A]/15 space-y-3">
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#8E8475]">
              Acceso rápido por perfil (Demo)
            </div>
            <div className="grid grid-cols-2 gap-2">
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
                    className="text-left p-2.5 rounded-xl bg-[#13110F] hover:bg-[#1B1713] border border-[#C9A46A]/15 hover:border-[#C9A46A]/50 transition flex items-center gap-2 cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#C9A46A] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F4EFE6] truncate">{acc.label}</div>
                      <div className="text-[10px] text-[#8E8475] truncate">{acc.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#8E8475] pt-1">
            <span>¿Buscas el estatus de tus piezas?</span>
            <button
              type="button"
              onClick={onOpenPortal}
              className="text-[#E8CFA3] hover:underline font-medium cursor-pointer"
            >
              Rastrear sin login →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
