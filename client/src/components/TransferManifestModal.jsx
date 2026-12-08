import React from 'react';
import { Printer, X, Truck } from 'lucide-react';

export function TransferManifestModal({ bag, onClose }) {
  if (!bag) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#110F0D] border border-[#C8A267]/45 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl">
        <div className="print:hidden px-4 py-3 border-b border-[#C8A267]/20 flex items-center justify-between bg-[#0B0A09]">
          <span className="text-xs uppercase tracking-[0.2em] text-[#EAD2A8] font-medium flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#C8A267]" /> Manifiesto de Valija · {bag.code}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="gildux-gradient gildux-gradient-hover px-3 py-1.5 rounded-md text-xs text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar manifiesto"
              className="p-1.5 rounded-md text-[#9B9080] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-manifest-root" className="p-6 bg-white text-neutral-900 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="flex items-start justify-between border-b-2 border-neutral-900 pb-3">
            <div>
              <div className="font-serif-gildux text-2xl tracking-[0.24em] font-semibold">GILDUX</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-neutral-500">
                Manifiesto Oficial de Traslado entre Sucursales · Querétaro
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-bold">{bag.code}</div>
              <div className="text-[11px] text-neutral-600">
                {new Date(bag.created_at || Date.now()).toLocaleString('es-MX')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs bg-neutral-100 rounded-md p-3 border border-neutral-200">
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Origen</div>
              <div className="font-semibold text-neutral-900">{bag.from_branch_name}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Destino</div>
              <div className="font-semibold text-neutral-900">{bag.to_branch_name}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Mensajero / Estatus</div>
              <div className="font-semibold text-neutral-900">
                {bag.courier_name} · {bag.status === 'recibida' ? 'Recibida' : 'En Tránsito'}
              </div>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-900 text-white">
                <th className="text-left py-2 px-2.5">Folio</th>
                <th className="text-left py-2 px-2.5">Pieza / Artículo</th>
                <th className="text-left py-2 px-2.5">Cliente</th>
                <th className="text-center py-2 px-2.5 w-16">Check</th>
              </tr>
            </thead>
            <tbody>
              {(bag.items || []).map((it) => (
                <tr key={it.id} className="border-b border-neutral-200">
                  <td className="py-2 px-2.5 font-mono font-semibold">#{it.folio}</td>
                  <td className="py-2 px-2.5">{it.item_name}</td>
                  <td className="py-2 px-2.5">{it.customer_name}</td>
                  <td className="py-2 px-2.5 text-center font-mono">[ &nbsp; ]</td>
                </tr>
              ))}
            </tbody>
          </table>

          {bag.notes && (
            <div className="text-xs bg-amber-50 border border-amber-200 rounded p-2.5 text-neutral-800">
              <strong>Observaciones:</strong> {bag.notes}
            </div>
          )}

          <div className="grid grid-cols-3 gap-6 pt-8 text-center text-[11px] text-neutral-600">
            <div className="border-t border-neutral-400 pt-1.5">
              Entrega ({bag.from_branch_name})<br />Nombre y Firma
            </div>
            <div className="border-t border-neutral-400 pt-1.5">
              Mensajero ({bag.courier_name})<br />Firma de Custodia
            </div>
            <div className="border-t border-neutral-400 pt-1.5">
              Recibe ({bag.to_branch_name})<br />Nombre y Firma
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
