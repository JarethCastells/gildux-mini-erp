import React, { useState } from 'react';
import { ShieldCheck, Radio, MapPin, Download, Database, FileSpreadsheet } from 'lucide-react';
import { formatRelativeTime, getAuthToken } from '../lib/api.js';

const ROLE_LABELS = {
  administrador: { label: 'Administrador', badge: 'bg-[#C8A267]/22 text-[#EAD2A8] border-[#C8A267]/50' },
  taller: { label: 'Maestro Taller', badge: 'bg-sky-950/75 text-sky-200 border-sky-700/55' },
  recepcion: { label: 'Recepción', badge: 'bg-emerald-950/75 text-emerald-200 border-emerald-700/55' }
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

  function exportAuditCsv() {
    const rows = [
      ['Fecha', 'Rol', 'Usuario', 'Sucursal', 'Accion', 'Entidad', 'Referencia', 'Resumen'],
      ...filtered.map((e) => [
        e.created_at,
        e.actor_role,
        e.actor_name,
        e.branch_name || e.branch_id,
        e.action,
        e.entity_type,
        e.entity_ref || '',
        e.summary
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gildux-auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 animate-atelier-in">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="atelier-eyebrow">Gobierno & Trazabilidad · Querétaro</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
            Bitácora de <span className="italic text-[#EAD2A8] font-normal">Auditoría</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Registro inmutable de tickets, entregas parciales, cobros, movimientos de taller y respaldos del sistema.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="atelier-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="todos">Todos los roles</option>
            <option value="administrador">Administrador</option>
            <option value="taller">Maestro Taller</option>
            <option value="recepcion">Recepción</option>
          </select>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="atelier-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="todas">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.short_name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportAuditCsv}
            className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#C8A267]" /> CSV
          </button>
          {canDownloadBackups && (
            <>
              <a
                href={`/api/system/backup/json?token=${encodeURIComponent(getAuthToken())}`}
                className="atelier-btn-ghost px-3 py-2 rounded-lg text-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#C8A267]" /> JSON
              </a>
              <a
                href={`/api/system/backup/sqlite?token=${encodeURIComponent(getAuthToken())}`}
                className="gildux-gradient gildux-gradient-hover px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" /> Respaldo SQLite
              </a>
            </>
          )}
        </div>
      </div>

      <div className="brass-divider" />

      <div className="atelier-panel atelier-corners rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between text-xs text-[#9B9080] pb-3 border-b border-[#C8A267]/16">
          <span className="flex items-center gap-1.5 text-[10.5px] text-[#C8A267] font-semibold uppercase tracking-[0.2em]">
            <ShieldCheck className="w-4 h-4" /> Eventos Registrados ({filtered.length})
          </span>
          <span className="flex items-center gap-1.5 font-mono-gildux text-[11px] text-emerald-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Registro automático en vivo
          </span>
        </div>

        <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
          {filtered.map((entry) => {
            const roleMeta = ROLE_LABELS[entry.actor_role] || ROLE_LABELS.administrador;
            return (
              <div
                key={entry.id}
                className="ticket-stub rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${roleMeta.badge}`}>
                      {roleMeta.label}
                    </span>
                    <span className="font-medium text-[#F5EFE4]">{entry.actor_name}</span>
                    <span className="text-[#8E8375] flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C8A267]" /> {entry.branch_name}
                    </span>
                    {entry.entity_ref && (
                      <span className="font-mono-gildux text-[11px] px-1.5 py-0.5 rounded bg-[#1B1611] border border-[#C8A267]/22 text-[#EAD2A8]">
                        {entry.entity_ref}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#DFD3C3] leading-relaxed">{entry.summary}</p>
                </div>
                <div className="font-mono-gildux text-[10.5px] text-[#8E8375] whitespace-nowrap shrink-0">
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
