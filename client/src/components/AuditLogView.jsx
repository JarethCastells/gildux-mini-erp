import React, { useState } from 'react';
import { ShieldCheck, Radio, MapPin, Download, Database } from 'lucide-react';
import { formatRelativeTime, getAuthToken } from '../lib/api.js';

const ROLE_LABELS = {
  administrador: { label: 'Administrador', badge: 'bg-[#C8A267]/25 text-[#EAD2A8] border-[#C8A267]/50' },
  taller: { label: 'Maestro Taller', badge: 'bg-sky-950/80 text-sky-300 border-sky-700/60' },
  recepcion: { label: 'Recepción', badge: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60' }
};

export function AuditLogView({ logs, branches, permissions = {} }) {
  const canDownloadBackups = permissions.canDownloadBackups !== false;
  const [roleFilter, setRoleFilter] = useState('todos');
  const [branchFilter, setBranchFilter] = useState('todas');

  const filtered = logs.filter((l) => {
    if (roleFilter !== 'todos' && l.actor_role !== roleFilter) return false;
    if (branchFilter !== 'todas' && l.branch_id !== branchFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-gildux text-3xl text-[#F7F2E8]">
            Bitácora de Auditoría en Tiempo Real
          </h1>
          <p className="text-sm text-[#9B9080] mt-1">
            Trazabilidad completa de pedidos, entregas parciales, cobros y movimientos de taller por rol y sucursal.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-[#120F0D] border border-[#C8A267]/24 rounded-xl px-3 py-2 text-xs text-[#F5EFE4]"
          >
            <option value="todos">Todos los roles</option>
            <option value="administrador">Administrador</option>
            <option value="taller">Maestro Taller</option>
            <option value="recepcion">Recepción</option>
          </select>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="bg-[#120F0D] border border-[#C8A267]/24 rounded-xl px-3 py-2 text-xs text-[#F5EFE4]"
          >
            <option value="todas">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.short_name}</option>
            ))}
          </select>
          {canDownloadBackups && (
            <>
              <a
                href={`/api/system/backup/json?token=${encodeURIComponent(getAuthToken())}`}
                className="px-3 py-2 rounded-xl border border-[#C8A267]/45 text-xs text-[#EAD2A8] hover:bg-[#C8A267]/15 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Respaldo JSON
              </a>
              <a
                href={`/api/system/backup/sqlite?token=${encodeURIComponent(getAuthToken())}`}
                className="gildux-gradient gildux-gradient-hover px-3 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" /> Respaldo SQLite
              </a>
            </>
          )}
        </div>
      </div>

      <div className="gildux-card rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#9B9080] pb-2 border-b border-[#C8A267]/18">
          <span className="flex items-center gap-1.5 text-[#C8A267] font-medium uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> Eventos Registrados ({filtered.length})
          </span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Registro automático activo
          </span>
        </div>

        <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
          {filtered.map((entry) => {
            const roleMeta = ROLE_LABELS[entry.actor_role] || ROLE_LABELS.administrador;
            return (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl bg-[#14110E] border border-[#C8A267]/18/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${roleMeta.badge}`}>
                      {roleMeta.label}
                    </span>
                    <span className="font-medium text-white">{entry.actor_name}</span>
                    <span className="text-[#8E8375] flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C8A267]" /> {entry.branch_name}
                    </span>
                    {entry.entity_ref && (
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#1D1813] text-[#EAD2A8]">
                        {entry.entity_ref}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#DFD3C3] leading-relaxed">{entry.summary}</p>
                </div>
                <div className="text-[11px] text-[#8E8375] whitespace-nowrap shrink-0">
                  {formatRelativeTime(entry.created_at)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
