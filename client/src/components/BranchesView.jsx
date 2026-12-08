import React, { useState } from 'react';
import { MapPin, Phone, Clock, Wrench, Package, Edit3, Check, X } from 'lucide-react';
import { api } from '../lib/api.js';

export function BranchesView({ branches, permissions = {}, onBranchUpdated, onNotifyToast }) {
  const canEditBranches = permissions.canEditBranches !== false;
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({});

  function startEdit(branch) {
    setEditingId(branch.id);
    setDraft({
      name: branch.name,
      address: branch.address,
      phone: branch.phone,
      hours: branch.hours,
      manager_name: branch.manager_name
    });
  }

  async function saveEdit(id) {
    try {
      const updated = await api.updateBranch(id, draft);
      onBranchUpdated(updated);
      setEditingId(null);
      onNotifyToast('Información de sucursal actualizada.');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6 animate-atelier-in">
      <div>
        <div className="atelier-eyebrow">Red de Boutiques · Querétaro</div>
        <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
          Directorio de <span className="italic text-[#EAD2A8] font-normal">Sucursales</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
          3 boutiques sincronizadas en tiempo real. Solo <strong className="text-[#EAD2A8]">Sucursal Juriquilla</strong> cuenta con Taller Central de restauración.
        </p>
      </div>

      <div className="brass-divider" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {branches.map((b) => {
          const isEditing = editingId === b.id;
          return (
            <div
              key={b.id}
              className={`rounded-2xl p-5 border flex flex-col justify-between space-y-4 ${
                b.has_workshop
                  ? 'bg-gradient-to-b from-[#211B13] to-[#121212] border-[#C8A267]/60 shadow-lg'
                  : 'gildux-card'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono tracking-wider text-[#C8A267]">{b.code}</span>
                    {isEditing ? (
                      <input
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="mt-1 w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-sm text-white"
                      />
                    ) : (
                      <h2 className="text-lg font-semibold text-white mt-0.5">{b.name}</h2>
                    )}
                  </div>
                  {canEditBranches && !isEditing ? (
                    <button
                      onClick={() => startEdit(b)}
                      className="p-1.5 rounded-lg text-[#9B9080] hover:text-white hover:bg-[#1D1813] cursor-pointer"
                      title="Editar sucursal"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  ) : isEditing ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => saveEdit(b.id)}
                        className="p-1.5 rounded-lg bg-emerald-700 text-white cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg bg-[#1D1813] text-[#DFD3C3] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  {b.has_workshop ? (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-[#C8A267]/25 border border-[#C8A267] text-[#EAD2A8] flex items-center gap-1.5 font-medium">
                      <Wrench className="w-3.5 h-3.5" /> Taller Central Único
                    </span>
                  ) : (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-[#1D1813] border border-[#C8A267]/24 text-[#DFD3C3]">
                      Recepción y Entrega
                    </span>
                  )}
                  {b.receives_shipments && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-sky-950/70 border border-sky-700/60 text-sky-300">
                      Recepción Paquetería Nacional
                    </span>
                  )}
                </div>

                <div className="space-y-2.5 text-xs text-[#DFD3C3] pt-1">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#C8A267] shrink-0 mt-0.5" />
                    {isEditing ? (
                      <textarea
                        rows={2}
                        value={draft.address}
                        onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                        className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    ) : (
                      <span>{b.address}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#C8A267] shrink-0" />
                    {isEditing ? (
                      <input
                        value={draft.phone}
                        onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                        className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    ) : (
                      <span>{b.phone}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#C8A267] shrink-0" />
                    {isEditing ? (
                      <input
                        value={draft.hours}
                        onChange={(e) => setDraft({ ...draft, hours: e.target.value })}
                        className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    ) : (
                      <span>{b.hours}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#C8A267]/14 flex items-center justify-between text-xs">
                <div>
                  <div className="text-[#8E8375]">Responsable</div>
                  {isEditing ? (
                    <input
                      value={draft.manager_name}
                      onChange={(e) => setDraft({ ...draft, manager_name: e.target.value })}
                      className="mt-1 bg-[#0D0B09] border border-[#C8A267]/24 rounded px-2 py-1 text-xs text-white"
                    />
                  ) : (
                    <div className="text-white font-medium">{b.manager_name}</div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[#8E8375] flex items-center justify-end gap-1">
                    <Package className="w-3.5 h-3.5 text-[#C8A267]" /> Piezas físicas
                  </div>
                  <div className="text-lg font-semibold text-[#EAD2A8]">{b.active_items_count}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
