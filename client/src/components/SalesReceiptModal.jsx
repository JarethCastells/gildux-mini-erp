import React from 'react';
import { Printer, X, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../lib/api.js';

export function SalesReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  function handlePrint() {
    window.print();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#110F0D] border border-[#C8A267]/45 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        {/* Controls (hidden on print) */}
        <div className="print:hidden px-4 py-3 border-b border-[#C8A267]/20 flex items-center justify-between bg-[#0B0A09]">
          <span className="text-xs uppercase tracking-[0.2em] text-[#EAD2A8] font-medium">
            Comprobante de Venta · {receipt.kind}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="gildux-gradient gildux-gradient-hover px-3 py-1.5 rounded-md text-xs text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#9B9080] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Luxury Ticket Body */}
        <div id="printable-receipt-root" className="p-6 bg-white text-neutral-900 space-y-4">
          <div className="text-center border-b border-neutral-300 pb-3">
            <div className="font-serif-gildux text-2xl tracking-[0.28em] font-semibold text-neutral-900">GILDUX</div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-neutral-500 mt-0.5">
              Restoration Gallery · Querétaro
            </div>
            <div className="text-[11px] text-neutral-600 mt-1">
              {receipt.branchName || 'Boutique GILDUX'} · {receipt.dateLabel}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs border-b border-dashed border-neutral-300 pb-2.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-neutral-500">Comprobante</div>
              <div className="font-mono font-semibold text-neutral-900">{receipt.code}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-neutral-500">Cliente</div>
              <div className="font-semibold text-neutral-900">{receipt.customerName || 'Venta en Mostrador'}</div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-neutral-900">{receipt.title}</div>
                {receipt.subtitle && <div className="text-[11px] text-neutral-600">{receipt.subtitle}</div>}
                {receipt.orderFolio && (
                  <div className="text-[11px] text-amber-800 font-medium mt-0.5">
                    Vinculado al Folio #{receipt.orderFolio}
                  </div>
                )}
              </div>
              <div className="font-mono font-semibold text-neutral-900 whitespace-nowrap">
                {formatCurrency(receipt.totalAmount)}
              </div>
            </div>
          </div>

          <div className="border-t border-neutral-300 pt-3 flex items-center justify-between">
            <div className="text-xs text-neutral-600">
              Método de pago: <strong className="capitalize text-neutral-900">{receipt.paymentMethod}</strong>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-neutral-500">Total Pagado</div>
              <div className="font-mono text-lg font-bold text-neutral-900">{formatCurrency(receipt.totalAmount)}</div>
            </div>
          </div>

          {receipt.cert && (
            <div className="p-2.5 rounded-md bg-amber-50 border border-amber-300 text-[11px] text-amber-950 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Autenticidad certificada: <strong>{receipt.cert}</strong></span>
            </div>
          )}

          <div className="text-center text-[10px] text-neutral-500 pt-2 border-t border-dashed border-neutral-300">
            Gracias por tu preferencia · https://gildux.mx<br />
            Juriquilla (Taller Central) · Plaza El Puente · Antea
          </div>
        </div>
      </div>
    </div>
  );
}
