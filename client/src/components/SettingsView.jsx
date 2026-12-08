import React, { useState, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Bell,
  UserCheck,
  LogOut,
  Users,
  Plus,
  ShieldCheck,
  Database,
  Download,
  KeyRound,
  Power,
  Activity,
  RefreshCw
} from 'lucide-react';
import { api, playChime, getAuthToken } from '../lib/api.js';
import { getRoleMeta, ROLES } from '../lib/permissions.js';

export function SettingsView({
  currentUser,
  branches,
  permissions,
  soundEnabled,
  onToggleSound,
  toastsEnabled,
  onToggleToasts,
  onLogout,
  onNotifyToast
}) {
  const [users, setUsers] = useState([]);
  const [health, setHealth] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [showChangePass, setShowChangePass] = useState(false);
  const [passForm, setPassForm] = useState({ current_password: '', new_password: '' });
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'recepcion',
    branch_id: 'plaza-el-puente'
  });

  const roleMeta = getRoleMeta(currentUser?.role);
  const tokenQs = encodeURIComponent(getAuthToken());

  async function loadHealth(notify = false) {
    setCheckingHealth(true);
    try {
      const data = await api.getHealth();
      setHealth(data);
      if (notify) onNotifyToast(`Sistema saludable (${data.dbMode?.toUpperCase() || 'WAL'} · ${data.tablesCount} tablas).`);
    } catch (err) {
      if (notify) onNotifyToast(err.message, 'error');
    } finally {
      setCheckingHealth(false);
    }
  }

  useEffect(() => {
    loadHealth(false);
    if (permissions.canManageUsers) {
      api.getUsers().then(setUsers).catch(() => {});
    }
  }, [permissions.canManageUsers]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreateUser(e) {
    e.preventDefault();
    try {
      const created = await api.createUser(newUser);
      setUsers((prev) => [...prev, created]);
      setShowAddUser(false);
      setNewUser({ name: '', email: '', password: '', role: 'recepcion', branch_id: 'plaza-el-puente' });
      onNotifyToast(`Usuario ${created.name} (${created.email}) creado correctamente.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleChangeOwnPassword(e) {
    e.preventDefault();
    try {
      await api.changePassword(passForm);
      setPassForm({ current_password: '', new_password: '' });
      setShowChangePass(false);
      onNotifyToast('Contraseña actualizada correctamente.');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleToggleUserActive(u) {
    try {
      const updated = await api.updateUser(u.id, { is_active: !u.is_active });
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      onNotifyToast(`Cuenta ${updated.email} ${updated.is_active ? 'activada' : 'desactivada'}.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6 animate-atelier-in">
      <div>
        <div className="atelier-eyebrow">Maison GILDUX · Sistema &amp; Accesos</div>
        <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
          Configuración <span className="italic text-[#EAD2A8] font-normal">&amp; Preferencias</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
          Administra sonido, avisos en vivo, contraseña de tu sesión, cuentas de personal y respaldos autenticados.
        </p>
      </div>

      <div className="brass-divider" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Audio & Notification Preferences */}
        <div className="lg:col-span-6 gildux-card rounded-lg p-5 space-y-4">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
            <Bell className="w-4 h-4" /> Sonido y Notificaciones en Vivo
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[#14110E] border border-[#C8A267]/18 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-[#EAD2A8] shrink-0 mt-0.5" />
                ) : (
                  <VolumeX className="w-5 h-5 text-[#8E8375] shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-medium text-white">Alertas sonoras en tiempo real</div>
                  <div className="text-xs text-[#9B9080] mt-0.5">
                    Reproduce un tono discreto al recibir un nuevo pedido web o un mensaje de otra sucursal.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  onToggleSound(next);
                  if (next) playChime('chat');
                }}
                className={`w-12 h-6 rounded-full transition relative shrink-0 cursor-pointer ${
                  soundEnabled ? 'bg-[#C8A267]' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                    soundEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#14110E] border border-[#C8A267]/18 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Bell className="w-5 h-5 text-[#EAD2A8] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium text-white">Avisos flotantes (Toasts)</div>
                  <div className="text-xs text-[#9B9080] mt-0.5">
                    Muestra confirmaciones breves en la esquina inferior al actualizar tickets o cobros.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleToasts(!toastsEnabled)}
                className={`w-12 h-6 rounded-full transition relative shrink-0 cursor-pointer ${
                  toastsEnabled ? 'bg-[#C8A267]' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                    toastsEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => playChime('order')}
              className="text-xs px-3.5 py-2 rounded-xl border border-[#C8A267]/40 text-[#EAD2A8] hover:bg-[#C8A267]/15 cursor-pointer"
            >
              Probar tono de notificación
            </button>
          </div>
        </div>

        {/* Active Account Card */}
        <div className="lg:col-span-6 gildux-card rounded-lg p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
              <UserCheck className="w-4 h-4" /> Tu Cuenta y Sesión Activa
            </div>

            <div className="p-4 rounded-xl bg-[#14110E] border border-[#C8A267]/18 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-base font-semibold text-white">{currentUser?.name}</div>
                <span className={`text-[11px] px-2.5 py-0.5 rounded-full border ${roleMeta.badge}`}>
                  {roleMeta.label}
                </span>
              </div>
              <div className="text-xs text-[#9B9080]">{currentUser?.email}</div>
              <div className="text-xs text-[#C8A267]">
                Sucursal asignada: {currentUser?.branch_name}
              </div>
              <p className="text-[11px] text-[#8E8375] pt-1">{roleMeta.description}</p>
            </div>

            {showChangePass && (
              <form onSubmit={handleChangeOwnPassword} className="p-3.5 rounded-xl bg-[#14110E] border border-[#C9A46A]/35 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  required
                  type="password"
                  placeholder="Contraseña actual *"
                  value={passForm.current_password}
                  onChange={(e) => setPassForm({ ...passForm, current_password: e.target.value })}
                  className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Nueva contraseña (mín. 6) *"
                  value={passForm.new_password}
                  onChange={(e) => setPassForm({ ...passForm, new_password: e.target.value })}
                  className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
                />
                <button type="submit" className="gildux-gradient rounded-lg text-xs py-2 cursor-pointer">
                  Guardar Clave
                </button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C8A267]/18">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowChangePass((v) => !v)}
                className="text-xs px-3 py-2 rounded-xl border border-[#C8A267]/24 text-[#F5EFE4] hover:border-[#C8A267] flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Cambiar clave
              </button>
              {permissions.canDownloadBackups && (
                <>
                  <a
                    href={`/api/system/backup/json?token=${tokenQs}`}
                    className="text-xs px-3 py-2 rounded-xl border border-[#C8A267]/24 text-[#F5EFE4] hover:border-[#C8A267] flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> JSON
                  </a>
                  <a
                    href={`/api/system/backup/sqlite?token=${tokenQs}`}
                    className="text-xs px-3 py-2 rounded-xl border border-[#C8A267]/45 text-[#EAD2A8] hover:bg-[#C8A267]/15 flex items-center gap-1.5"
                  >
                    <Database className="w-3.5 h-3.5" /> SQLite
                  </a>
                </>
              )}
            </div>
            <button
              onClick={onLogout}
              className="text-xs px-4 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Cerrar Sesión
            </button>
          </div>
        </div>
      </div>

      {/* System Health & Telemetry Panel */}
      <div className="atelier-panel atelier-corners rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" /> Estado del Sistema y Base de Datos
          </div>
          <button
            type="button"
            onClick={() => loadHealth(true)}
            disabled={checkingHealth}
            className="atelier-btn-ghost px-3 py-1.5 rounded-md text-xs text-[#EAD2A8] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            {checkingHealth ? 'Verificando...' : 'Diagnosticar'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
            <div className="text-[10px] uppercase tracking-wider text-[#8E8375]">Servicio</div>
            <div className="font-mono-folio text-sm text-emerald-400 mt-1">
              {health?.ok ? 'ONLINE' : 'Verificando...'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
            <div className="text-[10px] uppercase tracking-wider text-[#8E8375]">Motor SQLite</div>
            <div className="font-mono-folio text-sm text-[#EAD2A8] mt-1 uppercase">
              {health?.dbMode || 'wal'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
            <div className="text-[10px] uppercase tracking-wider text-[#8E8375]">Tablas / Sucursales</div>
            <div className="font-mono-folio text-sm text-[#F5EFE4] mt-1">
              {health?.tablesCount ?? '—'} / {health?.branchesCount ?? '—'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
            <div className="text-[10px] uppercase tracking-wider text-[#8E8375]">Folios Registrados</div>
            <div className="font-mono-folio text-sm text-[#F5EFE4] mt-1">
              {health?.ordersCount ?? '—'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
            <div className="text-[10px] uppercase tracking-wider text-[#8E8375]">Uptime</div>
            <div className="font-mono-folio text-sm text-[#DFD3C3] mt-1">
              {health?.uptimeSeconds !== undefined
                ? `${Math.floor(health.uptimeSeconds / 60)}m ${health.uptimeSeconds % 60}s`
                : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Staff Accounts Management (Admin Only) */}
      {permissions.canManageUsers && (
        <div className="gildux-card rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
              <Users className="w-4 h-4" /> Cuentas del Personal ({users.length})
            </div>
            <button
              onClick={() => setShowAddUser((v) => !v)}
              className="gildux-gradient gildux-gradient-hover text-xs px-3.5 py-2 rounded-xl text-white font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nuevo Usuario
            </button>
          </div>

          {showAddUser && (
            <form onSubmit={handleCreateUser} className="p-4 rounded-xl bg-[#14110E] border border-[#C8A267]/35 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                required
                placeholder="Nombre completo *"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
              <input
                required
                type="email"
                placeholder="correo@gildux.mx *"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Contraseña (mín. 6) *"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>{r.shortLabel}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  disabled={newUser.role === 'taller'}
                  value={newUser.role === 'taller' ? 'juriquilla' : newUser.branch_id}
                  onChange={(e) => setNewUser({ ...newUser, branch_id: e.target.value })}
                  className="flex-1 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2 py-2 text-xs text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.short_name}</option>
                  ))}
                </select>
                <button type="submit" className="gildux-gradient px-3 py-2 rounded-lg text-xs text-white font-medium cursor-pointer">
                  Crear
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {users.map((u) => {
              const rm = getRoleMeta(u.role);
              const isSelf = u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className={`p-3.5 rounded-xl bg-[#14110E] border border-[#C8A267]/18 flex items-center justify-between gap-3 ${
                    !u.is_active ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#C8A267] shrink-0" />
                      {u.name}
                      {!u.is_active && <span className="text-[10px] text-rose-400">(Inactiva)</span>}
                    </div>
                    <div className="text-xs text-[#9B9080] truncate">{u.email} · {u.branch_name}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] px-2.5 py-0.5 rounded-full border ${rm.badge}`}>
                      {rm.shortLabel}
                    </span>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleToggleUserActive(u)}
                        title={u.is_active ? 'Desactivar cuenta' : 'Reactivar cuenta'}
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          u.is_active
                            ? 'border-[#C8A267]/24 text-[#9B9080] hover:text-rose-300 hover:border-rose-700'
                            : 'border-emerald-700/60 text-emerald-300 hover:bg-emerald-950/60'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
