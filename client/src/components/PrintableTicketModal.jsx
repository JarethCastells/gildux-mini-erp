import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Printer, Copy, Check, Tag, Receipt } from 'lucide-react';
import { ORDER_STATUS_META, formatCurrency, getItemStatusMeta } from '../lib/api.js';

export function PrintableTicketModal({ order, branches, onClose }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [printMode, setPrintMode] = useState('receipt'); // 'receipt' | 'tags'

  const trackUrl = `${window.location.origin}/?track=${order.folio}`;
  const originBranch = branches.find((b) => b.id === order.origin_branch_id);
  const pickupBranch = branches.find((b) => b.id === order.pickup_branch_id);
  const balance = Math.max(0, (order.total_amount || 0) - (order.paid_amount || 0));
  const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.abierto;

  useEffect(() => {
    QRCode.toDataURL(trackUrl, {
      width: 168,
      margin: 1,
      color: { dark: '#141414', light: '#FFFFFF' }
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [trackUrl]);

  function handleCopyLink() {
    navigator.clipboard?.writeText(trackUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#141414] border border-[#A8844F]/40 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Top actions bar (hidden on print) */}
        <div className="no-print px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-[#101010]">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPrintMode('receipt')}
              className={`text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                printMode === 'receipt'
                  ? 'gildux-gradient text-white font-medium'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" /> Comprobante Cliente
            </button>
            <button
              onClick={() => setPrintMode('tags')}
              className={`text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                printMode === 'tags'
                  ? 'gildux-gradient text-white font-medium'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              <Tag className="w-3.5 h-3.5" /> Etiquetas Taller ({order.items.length})
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="text-xs px-3 py-1.5 rounded-lg border border-zinc-700 text-zinc-200 hover:border-[#A8844F] flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Enlace copiado' : 'Copiar QR'}
            </button>
            <button
              onClick={() => window.print()}
              className="gildux-gradient gildux-gradient-hover text-xs px-3.5 py-1.5 rounded-lg text-white font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable area */}
        <div className="overflow-y-auto p-6 bg-zinc-900/60">
          {printMode === 'receipt' ? (
            <div
              id="printable-ticket-root"
              className="bg-white text-neutral-900 rounded-xl p-7 shadow-xl max-w-xl mx-auto space-y-5 border border-neutral-200"
            >
              {/* Brand Header */}
              <div className="flex items-start justify-between border-b-2 border-[#A8844F] pb-4 gap-4">
                <div>
                  <div className="font-serif-gildux text-2xl tracking-[0.22em] font-bold text-neutral-900">
                    GILDUX
                  </div>
                  <div className="text-[10px] tracking-[0.26em] uppercase text-[#8B6A37] font-semibold">
                    Restoration Gallery · Querétaro
                  </div>
                  <div className="text-xs text-neutral-500 mt-1.5">
                    {originBranch?.name || order.origin_branch_name}
                  </div>
                  {originBranch?.phone && (
                    <div className="text-[11px] text-neutral-500">{originBranch.phone} · info@gildux.mx</div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest text-neutral-500">Folio de Ticket</div>
                  <div className="font-serif-gildux text-3xl font-bold text-neutral-900">#{order.folio}</div>
                  <div className="text-[11px] font-medium text-[#8B6A37] mt-0.5">{statusMeta.label}</div>
                </div>
              </div>

              {/* Customer & Dates */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-neutral-50 rounded-lg p-3.5 border border-neutral-200">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500">Cliente</div>
                  <div className="font-semibold text-neutral-900 text-sm">{order.customer_name}</div>
                  <div className="text-neutral-600">{order.customer_phone}</div>
                  {order.customer_email && <div className="text-neutral-600">{order.customer_email}</div>}
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500">Fechas y Entrega</div>
                  <div className="text-neutral-700">
                    Recepción: <span className="font-medium">{new Date(order.created_at).toLocaleDateString('es-MX')}</span>
                  </div>
                  <div className="text-neutral-900 font-semibold">
                    Entrega estimada: {order.due_date}
                  </div>
                  <div className="text-neutral-600 mt-0.5">
                    Recoge en: <span className="font-medium">{pickupBranch?.short_name || order.pickup_branch_name}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div>
                <div className="text-[10px] uppercase tracking-widest text-neutral-500 font-semibold mb-2">
                  Detalle de Artículos ({order.items.length})
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-300 text-neutral-500 text-left">
                      <th className="py-1.5">Pieza / Servicio</th>
                      <th className="py-1.5">Estatus</th>
                      <th className="py-1.5 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {order.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2 pr-2">
                          <div className="font-semibold text-neutral-900">
                            {it.item_name} {it.brand ? `(${it.brand})` : ''}
                          </div>
                          <div className="text-[11px] text-neutral-500">{it.service_type}</div>
                        </td>
                        <td className="py-2 pr-2 text-[11px] text-neutral-700">
                          {getItemStatusMeta(it.status).short}
                        </td>
                        <td className="py-2 text-right font-medium text-neutral-900 whitespace-nowrap">
                          {formatCurrency(it.price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals + QR Code */}
              <div className="flex items-center justify-between gap-5 pt-4 border-t border-neutral-300">
                <div className="flex items-center gap-3.5">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt={`QR rastreo pedido ${order.folio}`}
                      className="w-24 h-24 rounded-lg border border-neutral-300 p-1 bg-white"
                    />
                  )}
                  <div className="text-[11px] text-neutral-600 max-w-[210px] leading-snug">
                    <div className="font-semibold text-neutral-900 mb-0.5">Rastrea tu pedido en vivo</div>
                    Escanea este código QR para ver el avance de cada prenda y saber en qué sucursal se encuentra.
                  </div>
                </div>

                <div className="text-right space-y-1 text-xs min-w-[155px]">
                  <div className="flex justify-between gap-4 text-neutral-600">
                    <span>Total:</span>
                    <span className="font-semibold text-neutral-900">{formatCurrency(order.total_amount)}</span>
                  </div>
                  <div className="flex justify-between gap-4 text-neutral-600">
                    <span>Pagado:</span>
                    <span className="font-medium text-emerald-700">{formatCurrency(order.paid_amount)}</span>
                  </div>
                  <div className="flex justify-between gap-4 pt-1 border-t border-neutral-300 text-sm font-bold text-neutral-900">
                    <span>Saldo:</span>
                    <span>{formatCurrency(balance)}</span>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-neutral-500 text-center pt-3 border-t border-neutral-200 leading-relaxed">
                Los tickets con varios artículos permanecen abiertos en entregas parciales hasta la recolección de todas las piezas.
                Taller Central: Sucursal Juriquilla · GILDUX Restoration Gallery.
              </div>
            </div>
          ) : (
            /* PER-ITEM WORKSHOP TAGS (RECORTABLES PARA IDENTIFICACIÓN EN TALLER) */
            <div
              id="printable-ticket-root"
              className="bg-white text-neutral-900 rounded-xl p-6 shadow-xl max-w-xl mx-auto space-y-4 border border-neutral-200"
            >
              <div className="text-center border-b border-neutral-300 pb-3">
                <div className="font-serif-gildux text-lg font-bold tracking-[0.2em]">
                  GILDUX · ETIQUETAS DE TALLER CENTRAL
                </div>
                <div className="text-[11px] text-neutral-500">
                  Recorta y coloca 1 etiqueta por pieza para trazabilidad entre sucursales y Taller Juriquilla
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {order.items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="border-2 border-dashed border-neutral-400 rounded-xl p-3.5 space-y-2 bg-neutral-50/50 break-inside-avoid"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-neutral-300 pb-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-widest text-[#8B6A37] font-bold">
                          GILDUX QRO
                        </div>
                        <div className="font-serif-gildux text-2xl font-bold leading-none mt-0.5">
                          #{order.folio}
                        </div>
                        <div className="text-[11px] font-semibold text-neutral-700 mt-1">
                          PIEZA {idx + 1} DE {order.items.length}
                        </div>
                      </div>
                      {qrDataUrl && (
                        <img src={qrDataUrl} alt="QR" className="w-14 h-14 border border-neutral-300 rounded bg-white p-0.5" />
                      )}
                    </div>

                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-neutral-900 leading-snug">
                        {it.item_name} {it.brand ? `(${it.brand})` : ''}
                      </div>
                      <div className="text-[11px] text-neutral-600">{it.service_type}</div>
                    </div>

                    <div className="pt-1.5 border-t border-neutral-200 text-[10px] text-neutral-700 space-y-0.5">
                      <div><strong>Cliente:</strong> {order.customer_name}</div>
                      <div><strong>Entrega en:</strong> {pickupBranch?.short_name || order.pickup_branch_name}</div>
                      <div><strong>Fecha promesa:</strong> {order.due_date}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
