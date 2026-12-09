import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Plus,
  MessageCircle,
  Mail,
  Clock,
  Sparkles,
  Package,
  ExternalLink,
  Printer,
  Camera,
  Trash2,
  CreditCard,
  Wallet,
  History,
  RotateCcw,
  Link2
} from 'lucide-react';
import {
  api,
  CATEGORIES,
  ITEM_STATUSES,
  ORDER_STATUS_META,
  SERVICE_SUGGESTIONS,
  formatCurrency,
  formatRelativeTime,
  getItemStatusMeta,
  getNextItemStatus
} from '../lib/api.js';
import { PrintableTicketModal } from './PrintableTicketModal.jsx';
import { BeforeAfterComparator } from './BeforeAfterComparator.jsx';

const QC_STEPS = [
  { key: 'limpieza', label: 'Limpieza' },
  { key: 'hidratacion', label: 'Hidratación' },
  { key: 'color_acabado', label: 'Color / Acabado' },
  { key: 'empaque_cubrepolvo', label: 'Cubrepolvo GILDUX' }
];

function compressImageToDataUrl(file, maxSize = 900) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function OrderDetailModal({ order, branches, activeBranchId, permissions = {}, onClose, onOrderUpdated, onNotifyToast }) {
  const canDeliver = permissions.canDeliverItem !== false;
  const canPay = permissions.canRecordPayment !== false;
  const canWarranty = permissions.canTriggerWarranty !== false;
  const [busyItemId, setBusyItemId] = useState(null);
  const [warrantyItemId, setWarrantyItemId] = useState(null);
  const [warrantyReason, setWarrantyReason] = useState('');
  const [uploadingKey, setUploadingKey] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState(null);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [showPrintTicket, setShowPrintTicket] = useState(false);
  const [sendingNotif, setSendingNotif] = useState(false);
  const [lastWaLink, setLastWaLink] = useState(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    method: 'tarjeta',
    reference: '',
    note: ''
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const [showTimeline, setShowTimeline] = useState(false);

  useEffect(() => {
    if (!order?.id) return;
    api.getOrderTimeline(order.id).then(setTimeline).catch(() => {});
  }, [order?.id, order?.last_activity_at]);

  const [newItem, setNewItem] = useState({
    category: 'calzado',
    item_name: '',
    brand: '',
    service_type: SERVICE_SUGGESTIONS[0],
    price: 550
  });

  if (!order) return null;

  const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.abierto;
  const balance = Math.max(0, (order.total_amount || 0) - (order.paid_amount || 0));

  async function handleUpdateItemStatus(item, nextStatus) {
    if (nextStatus === 'entregado' && !canDeliver) {
      onNotifyToast('Tu rol actual no tiene permiso para registrar entregas al cliente en mostrador.', 'error');
      return;
    }
    setBusyItemId(item.id);
    try {
      const updated = await api.updateItem(item.id, { status: nextStatus });
      onOrderUpdated(updated);
      if (nextStatus === 'entregado') {
        const remaining = updated.metrics.pending_items;
        onNotifyToast(
          remaining > 0
            ? `Entrega parcial registrada en #${updated.folio}. El ticket sigue ABIERTO (${remaining} pendiente${remaining > 1 ? 's' : ''}).`
            : `¡Todas las prendas de #${updated.folio} fueron entregadas! Ticket CERRADO.`
        );
      } else {
        onNotifyToast(`"${item.item_name}" actualizado a ${getItemStatusMeta(nextStatus).short}.`);
      }
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleToggleQc(item, qcKey) {
    setBusyItemId(item.id);
    try {
      const current = item.qc_checks || {};
      const nextQc = { ...current, [qcKey]: !current[qcKey] };
      const updated = await api.updateItem(item.id, { qc_checks: nextQc });
      onOrderUpdated(updated);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleOpenWarranty(item) {
    setBusyItemId(item.id);
    try {
      const updated = await api.triggerWarranty(
        item.id,
        warrantyReason.trim() || 'Revisión de garantía sin costo en Taller Central'
      );
      onOrderUpdated(updated);
      setWarrantyItemId(null);
      setWarrantyReason('');
      onNotifyToast(`"${item.item_name}" reingresó por Garantía al Taller Central Juriquilla.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleAddItem(e) {
    e.preventDefault();
    if (!newItem.item_name.trim()) return;
    try {
      const updated = await api.addOrderItem(order.id, newItem);
      onOrderUpdated(updated);
      setShowAddItem(false);
      setNewItem({ category: 'calzado', item_name: '', brand: '', service_type: SERVICE_SUGGESTIONS[0], price: 550 });
      onNotifyToast(`Artículo agregado al pedido #${order.folio}.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handlePhotoUpload(itemId, stage, file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      onNotifyToast('La imagen supera el límite de 8 MB. Elige un archivo más ligero.', 'error');
      return;
    }
    const key = `${itemId}-${stage}`;
    setUploadingKey(key);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const updated = await api.uploadItemPhoto(itemId, {
        stage,
        data_url: dataUrl,
        caption: stage === 'antes' ? 'Estado al recibir en taller' : 'Resultado final restaurado',
        uploaded_by_branch: activeBranchId || 'juriquilla'
      });
      onOrderUpdated(updated);
      onNotifyToast(`Foto "${stage === 'antes' ? 'Antes' : 'Después'}" guardada y visible en el portal del cliente.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleDeletePhoto(photoId) {
    if (confirmDeletePhotoId !== photoId) {
      setConfirmDeletePhotoId(photoId);
      return;
    }
    try {
      const updated = await api.deletePhoto(photoId);
      onOrderUpdated(updated);
      if (previewPhoto?.id === photoId) setPreviewPhoto(null);
      setConfirmDeletePhotoId(null);
      onNotifyToast('Fotografía eliminada del expediente.');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function handleReopenOrder() {
    setReopening(true);
    try {
      const updated = await api.updateOrder(order.id, { status: 'abierto' });
      onOrderUpdated(updated);
      setConfirmReopen(false);
      onNotifyToast(`Folio #${order.folio} reabierto y registrado en auditoría.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setReopening(false);
    }
  }

  async function handleRecordPayment(e, overrideAmount) {
    if (e) e.preventDefault();
    if (!canPay) {
      onNotifyToast('Tu rol actual no tiene permiso para registrar cobros o abonos.', 'error');
      return;
    }
    const amt = Number(overrideAmount ?? paymentForm.amount);
    if (!amt || amt <= 0) {
      onNotifyToast('Ingresa un monto válido mayor a $0.', 'error');
      return;
    }
    if (amt > balance) {
      onNotifyToast(`El monto (${formatCurrency(amt)}) excede el saldo pendiente (${formatCurrency(balance)}).`, 'error');
      return;
    }
    setSavingPayment(true);
    try {
      const updated = await api.addPayment(order.id, {
        amount: amt,
        method: paymentForm.method,
        reference: paymentForm.reference || (overrideAmount ? 'LIQUIDACION' : ''),
        received_branch_id: activeBranchId || order.pickup_branch_id,
        note: paymentForm.note || (overrideAmount ? 'Liquidación total de saldo' : 'Abono parcial')
      });
      onOrderUpdated(updated);
      setPaymentForm({ amount: '', method: 'tarjeta', reference: '', note: '' });
      setShowPaymentForm(false);
      onNotifyToast(`Pago de ${formatCurrency(amt)} registrado en pedido #${order.folio}.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleQuickNotify(channel, templateKey, extraDays) {
    const destination = channel === 'whatsapp' ? order.customer_phone : order.customer_email;
    if (!destination) {
      onNotifyToast(`Este cliente no tiene ${channel === 'whatsapp' ? 'teléfono' : 'correo'} registrado.`, 'error');
      return;
    }
    setSendingNotif(true);
    try {
      const res = await api.sendNotification({
        orderId: order.id,
        orderFolio: order.folio,
        recipientType: 'cliente',
        recipientName: order.customer_name,
        channel,
        destination,
        templateKey,
        extraDays
      });
      if (res.whatsappUrl) setLastWaLink(res.whatsappUrl);
      onNotifyToast(
        channel === 'whatsapp'
          ? `Notificación WhatsApp (${res.provider}) registrada para ${order.customer_name}.`
          : `Correo enviado/registrado a ${order.customer_email}.`
      );
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSendingNotif(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4">
        <div className="atelier-panel-elevated atelier-corners w-full sm:max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92vh] rounded-none sm:rounded-lg overflow-hidden flex flex-col animate-atelier-in">
          {/* Editorial Dossier Header */}
          <div className="px-6 py-5 border-b border-[#C8A267]/20 flex items-start justify-between gap-4 bg-[#0D0B09]">
            <div>
              <div className="atelier-eyebrow">Expediente de Restauración · Querétaro</div>
              <div className="flex items-center gap-3 flex-wrap mt-1">
                <span className="font-serif-gildux text-3xl text-[#EAD2A8] leading-none">
                  Folio <span className="font-mono-gildux text-2xl">#{order.folio}</span>
                </span>
                <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${statusMeta.badge}`}>
                  {statusMeta.label}
                </span>
                {order.source === 'web' && (
                  <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-sky-950/70 text-sky-200 border border-sky-700/50">
                    Portal Web
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#9B9080] mt-1.5">
                Cliente: <span className="text-[#F5EFE4] font-medium">{order.customer_name}</span> ·{' '}
                <span className="font-mono-gildux">{order.customer_phone}</span>
                {order.customer_email ? ` · ${order.customer_email}` : ''}
                {order.customer_instagram ? ` · ${order.customer_instagram}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              {(order.status === 'cerrado' || order.status === 'cancelado') && (
                confirmReopen ? (
                  <div className="flex items-center gap-1.5 bg-amber-950/70 border border-amber-600/50 rounded-lg px-2.5 py-1.5 text-[11px]">
                    <span className="text-amber-200">¿Reabrir?</span>
                    <button
                      disabled={reopening}
                      onClick={handleReopenOrder}
                      className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-black font-semibold cursor-pointer"
                    >
                      {reopening ? '...' : 'Sí'}
                    </button>
                    <button
                      onClick={() => setConfirmReopen(false)}
                      className="px-1.5 py-0.5 text-[#DFD3C3] hover:text-white cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmReopen(true)}
                    className="atelier-btn-ghost text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-300" /> Reabrir
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/?track=${encodeURIComponent(order.folio)}`;
                  navigator.clipboard?.writeText(url);
                  onNotifyToast(`Enlace de rastreo copiado: ?track=${order.folio}`);
                }}
                aria-label={`Copiar enlace de rastreo para folio ${order.folio}`}
                className="atelier-btn-ghost text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[#C8A267]" /> Enlace
              </button>
              <button
                onClick={() => setShowPrintTicket(true)}
                className="atelier-btn-ghost text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#C8A267]" /> Ticket / QR
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-[#9B9080] hover:text-[#F5EFE4] hover:bg-[#1B1612] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-6">
            {/* Architectural 4-Column Continuous Ledger Strip */}
            <div className="atelier-panel rounded-lg overflow-hidden grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#C8A267]/16">
              <div className="p-4">
                <div className="text-[9.5px] uppercase tracking-[0.2em] text-[#8E8375] flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-[#C8A267]" /> Recepción / Entrega
                </div>
                <div className="text-sm font-medium mt-1.5 text-[#F5EFE4]">{order.origin_branch_name}</div>
                <div className="text-[11px] text-[#9B9080] mt-0.5">Recoge en: {order.pickup_branch_name}</div>
              </div>
              <div className="p-4 border-l sm:border-l-0 border-[#C8A267]/16">
                <div className="text-[9.5px] uppercase tracking-[0.2em] text-[#8E8375] flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-[#C8A267]" /> Fecha Promesa
                </div>
                <div className="font-mono-gildux text-sm font-medium mt-1.5 text-[#F5EFE4]">{order.due_date}</div>
                <div className="text-[11px] text-[#9B9080] mt-0.5 capitalize">Prioridad: {order.priority}</div>
              </div>
              <div className="p-4">
                <div className="text-[9.5px] uppercase tracking-[0.2em] text-[#8E8375] flex items-center gap-1.5">
                  <Package className="w-3 h-3 text-[#C8A267]" /> Entregas Parciales
                </div>
                <div className="font-mono-gildux text-sm font-medium mt-1.5 text-[#F5EFE4]">
                  {order.metrics.delivered_items} / {order.metrics.total_items} entregadas
                </div>
                <div className="text-[11px] text-[#C8A267] mt-0.5">
                  {order.metrics.pending_items > 0
                    ? `${order.metrics.pending_items} pendiente(s) — Abierto`
                    : 'Cerrado al 100%'}
                </div>
              </div>
              <div className="p-4 border-l sm:border-l-0 border-[#C8A267]/16">
                <div className="text-[9.5px] uppercase tracking-[0.2em] text-[#8E8375] flex items-center gap-1.5">
                  <Wallet className="w-3 h-3 text-[#C8A267]" /> Estado de Cuenta
                </div>
                <div className="font-mono-gildux text-sm font-semibold mt-1.5 text-[#EAD2A8]">{formatCurrency(order.total_amount)}</div>
                <div className="text-[11px] text-[#9B9080] mt-0.5">
                  Pagado {formatCurrency(order.paid_amount)} · Resta{' '}
                  <span className={balance > 0 ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                    {formatCurrency(balance)}
                  </span>
                </div>
              </div>
            </div>

            {order.notes && (
              <div className="text-xs text-[#DFD3C3] bg-[#C8A267]/10 border border-[#C8A267]/25 rounded-lg px-4 py-3">
                <span className="text-[#EAD2A8] font-medium uppercase tracking-[0.14em] text-[10px] mr-2">Notas:</span>
                {order.notes}
              </div>
            )}

            {/* Multi-item list with Before & After photos */}
            <div>
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="atelier-eyebrow">
                  Piezas en este Folio ({order.items.length})
                </h3>
                {order.status !== 'cerrado' && (
                  <button
                    onClick={() => setShowAddItem((v) => !v)}
                    className="atelier-btn-ghost text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C8A267]" /> Agregar pieza
                  </button>
                )}
              </div>

              {showAddItem && (
                <form
                  onSubmit={handleAddItem}
                  className="mb-4 p-4 rounded-xl bg-[#15120F] border border-[#C8A267]/35 grid grid-cols-1 sm:grid-cols-5 gap-3"
                >
                  <select
                    value={newItem.category}
                    onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Artículo (ej. Camisa blanca)"
                    value={newItem.item_name}
                    onChange={(e) => setNewItem({ ...newItem, item_name: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white sm:col-span-2"
                  />
                  <input
                    placeholder="Marca (ej. Gucci)"
                    value={newItem.brand}
                    onChange={(e) => setNewItem({ ...newItem, brand: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Precio $"
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: Number(e.target.value) })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                  <input
                    placeholder="Servicio a realizar"
                    value={newItem.service_type}
                    onChange={(e) => setNewItem({ ...newItem, service_type: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white sm:col-span-4"
                  />
                  <button
                    type="submit"
                    className="gildux-gradient gildux-gradient-hover text-xs font-medium text-white rounded-lg px-3 py-2 cursor-pointer"
                  >
                    Guardar
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {order.items.map((item) => {
                  const st = getItemStatusMeta(item.status);
                  const next = getNextItemStatus(item.status);
                  const isDelivered = item.status === 'entregado';
                  const stepIdx = ITEM_STATUSES.findIndex((s) => s.key === item.status);
                  const photos = item.photos || [];

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl p-4 border transition space-y-3 ${
                        isDelivered
                          ? 'bg-[#120F0D] border-[#C8A267]/14 opacity-85'
                          : 'bg-[#161310] border-[#C8A267]/18 hover:border-[#C8A267]/40'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-white">{item.item_name}</span>
                            {item.brand && (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-[#1D1813] text-[#DFD3C3]">
                                {item.brand}
                              </span>
                            )}
                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full border ${st.color}`}>
                              {st.label}
                            </span>
                            {Number(item.warranty_count) > 0 && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-950/80 border border-rose-700/60 text-rose-200 font-medium">
                                Garantía #{item.warranty_count}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#9B9080] mt-1">
                            {item.service_type} · <span className="text-[#DFD3C3]">{formatCurrency(item.price)}</span>
                          </p>
                          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[#9B9080]">
                            <span className="flex items-center gap-1 text-[#C8A267]">
                              <MapPin className="w-3 h-3" /> Ubicación actual: {item.current_branch_name}
                            </span>
                            {item.delivered_at && (
                              <span className="text-emerald-400">
                                ✓ Entregado el {new Date(item.delivered_at).toLocaleDateString('es-MX')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <select
                            disabled={busyItemId === item.id}
                            value={item.status}
                            onChange={(e) => handleUpdateItemStatus(item, e.target.value)}
                            className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-xs text-[#F5EFE4] cursor-pointer"
                          >
                            {ITEM_STATUSES.map((s) => (
                              <option key={s.key} value={s.key}>{s.short}</option>
                            ))}
                          </select>

                            {!isDelivered && next && (
                              <button
                                disabled={busyItemId === item.id}
                                onClick={() => handleUpdateItemStatus(item, next.key)}
                                className={`text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition cursor-pointer ${
                                  next.key === 'entregado'
                                    ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                    : 'gildux-gradient gildux-gradient-hover text-white'
                                }`}
                              >
                                {next.key === 'entregado' ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Entregar pieza
                                  </>
                                ) : (
                                  <>
                                    Avanzar a {next.short} <ArrowRight className="w-3.5 h-3.5" />
                                  </>
                                )}
                              </button>
                            )}

                            {isDelivered && (
                              <button
                                disabled={busyItemId === item.id}
                                onClick={() => setWarrantyItemId(warrantyItemId === item.id ? null : item.id)}
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-rose-700/60 bg-rose-950/40 hover:bg-rose-950/80 text-rose-200 cursor-pointer"
                              >
                                Garantía / Retrabajo
                              </button>
                            )}
                          </div>
                        </div>

                        {warrantyItemId === item.id && (
                          <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-rose-950/25 border border-rose-700/50">
                            <input
                              value={warrantyReason}
                              onChange={(e) => setWarrantyReason(e.target.value)}
                              placeholder="Motivo de garantía/revisión (sin costo adicional)..."
                              className="flex-1 bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-1.5 text-xs text-white"
                            />
                            <button
                              disabled={busyItemId === item.id}
                              onClick={() => handleOpenWarranty(item)}
                              className="px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-xs font-medium text-white cursor-pointer"
                            >
                              Enviar a Taller Juriquilla
                            </button>
                          </div>
                        )}

                      {/* Visual progress bar */}
                      <div className="grid grid-cols-6 gap-1">
                        {ITEM_STATUSES.map((s, idx) => (
                          <div
                            key={s.key}
                            title={s.label}
                            className={`h-1.5 rounded-full ${
                              idx <= stepIdx
                                ? isDelivered
                                  ? 'bg-emerald-500/70'
                                  : 'bg-[#C8A267]'
                                : 'bg-[#1D1813]'
                            }`}
                          />
                        ))}
                      </div>

                      {/* Workshop QC Checklist (4 points) */}
                      {(() => {
                        const qc = item.qc_checks || {};
                        const passedCount = QC_STEPS.filter((q) => qc[q.key]).length;
                        return (
                          <div className="pt-2 border-t border-[#C8A267]/12 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11px] text-[#8E8375] mr-1">Control Calidad (QC):</span>
                              {QC_STEPS.map((q) => {
                                const done = Boolean(qc[q.key]);
                                return (
                                  <button
                                    key={q.key}
                                    type="button"
                                    disabled={busyItemId === item.id}
                                    onClick={() => handleToggleQc(item, q.key)}
                                    className={`text-[11px] px-2 py-0.5 rounded-full border transition cursor-pointer ${
                                      done
                                        ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                                        : 'bg-[#100D0B] border-[#C8A267]/18 text-[#9B9080] hover:border-[#C8A267]/50 hover:text-[#F5EFE4]'
                                    }`}
                                  >
                                    {done ? '✓ ' : ''}{q.label}
                                  </button>
                                );
                              })}
                            </div>
                            <span
                              className={`text-[11px] font-medium ${
                                passedCount === QC_STEPS.length ? 'text-emerald-400' : 'text-[#8E8375]'
                              }`}
                            >
                              {passedCount === QC_STEPS.length ? '✓ QC Aprobado 4/4' : `${passedCount}/4`}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Before & After Photos Bar */}
                      <div className="pt-2 border-t border-[#C8A267]/14 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-[#8E8375] flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5 text-[#C8A267]" /> Evidencia Taller:
                          </span>
                          <label className="text-[11px] px-2.5 py-1 rounded-lg bg-[#100D0B] hover:bg-[#1D1813] border border-[#C8A267]/24 text-[#F5EFE4] cursor-pointer">
                            {uploadingKey === `${item.id}-antes` ? 'Subiendo...' : '+ Foto Antes'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handlePhotoUpload(item.id, 'antes', e.target.files?.[0])}
                            />
                          </label>
                          <label className="text-[11px] px-2.5 py-1 rounded-lg bg-[#C8A267]/15 hover:bg-[#C8A267]/25 border border-[#C8A267]/40 text-[#EAD2A8] cursor-pointer">
                            {uploadingKey === `${item.id}-despues` ? 'Subiendo...' : '+ Foto Después'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handlePhotoUpload(item.id, 'despues', e.target.files?.[0])}
                            />
                          </label>
                        </div>

                        {photos.length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap">
                            {photos.map((ph) => (
                              <div key={ph.id} className="relative group">
                                <img
                                  src={ph.data_url}
                                  alt={ph.stage}
                                  onClick={() => setPreviewPhoto(ph)}
                                  className="w-12 h-12 object-cover rounded-lg border border-[#C8A267]/24 hover:border-[#C8A267] cursor-pointer"
                                />
                                <span
                                  className={`absolute bottom-0.5 left-0.5 text-[9px] uppercase px-1 rounded font-semibold ${
                                    ph.stage === 'despues'
                                      ? 'bg-emerald-900/90 text-emerald-200'
                                      : 'bg-black/80 text-[#F5EFE4]'
                                  }`}
                                >
                                  {ph.stage === 'despues' ? 'Desp' : 'Antes'}
                                </span>
                                <button
                                  onClick={() => handleDeletePhoto(ph.id)}
                                  onMouseLeave={() => confirmDeletePhotoId === ph.id && setConfirmDeletePhotoId(null)}
                                  title={confirmDeletePhotoId === ph.id ? 'Clic de nuevo para confirmar eliminación' : 'Eliminar foto'}
                                  className={`absolute -top-1.5 -right-1.5 rounded-full transition cursor-pointer ${
                                    confirmDeletePhotoId === ph.id
                                      ? 'bg-rose-600 text-white px-1.5 py-0.5 text-[9px] font-bold opacity-100 shadow-lg'
                                      : 'bg-rose-700 text-white p-0.5 opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  {confirmDeletePhotoId === ph.id ? '¿Borrar?' : <Trash2 className="w-2.5 h-2.5" />}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {(() => {
                        const beforePh = photos.find((p) => p.stage === 'antes');
                        const afterPh = photos.find((p) => p.stage === 'despues');
                        return beforePh && afterPh ? (
                          <BeforeAfterComparator
                            beforePhoto={beforePh}
                            afterPhoto={afterPh}
                            itemName={item.item_name}
                          />
                        ) : null;
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Payments & Balance Section */}
            <div className="rounded-xl bg-[#120F0D] border border-[#C8A267]/18 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs uppercase tracking-[0.16em] text-[#C8A267] font-medium flex items-center gap-2">
                  <CreditCard className="w-3.5 h-3.5" /> Pagos, Anticipos y Liquidación
                </div>
                {!canPay ? (
                  <span className="text-[11px] text-[#8E8375]">Solo Recepción / Admin puede registrar pagos</span>
                ) : balance > 0 ? (
                  <div className="flex items-center gap-2">
                    <button
                      disabled={savingPayment}
                      onClick={() => handleRecordPayment(null, balance)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-medium cursor-pointer"
                    >
                      Liquidar Saldo ({formatCurrency(balance)})
                    </button>
                    <button
                      onClick={() => setShowPaymentForm((v) => !v)}
                      className="text-xs px-3 py-1.5 rounded-lg border border-[#C8A267]/40 text-[#EAD2A8] hover:bg-[#C8A267]/15 cursor-pointer"
                    >
                      + Registrar Abono
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-emerald-400 font-medium">✓ Pagado al 100%</span>
                )}
              </div>

              {showPaymentForm && balance > 0 && (
                <form
                  onSubmit={handleRecordPayment}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#191919] border border-[#C8A267]/30"
                >
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    placeholder={`Monto (máx ${balance})`}
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                  <select
                    value={paymentForm.method}
                    onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                  >
                    <option value="tarjeta">Tarjeta</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia SPEI</option>
                  </select>
                  <input
                    placeholder="Referencia / Nota"
                    value={paymentForm.reference}
                    onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                    className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="gildux-gradient gildux-gradient-hover rounded-lg text-xs font-medium text-white py-2 cursor-pointer"
                  >
                    {savingPayment ? 'Guardando...' : 'Aplicar Abono'}
                  </button>
                </form>
              )}

              {(order.payments || []).length > 0 && (
                <div className="space-y-1.5">
                  {order.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#161310] border border-[#C8A267]/14"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-emerald-400">{formatCurrency(p.amount)}</span>
                        <span className="capitalize text-[#DFD3C3]">{p.method}</span>
                        <span className="text-[#8E8375]">· {p.branch_name}</span>
                        {p.note && <span className="text-[#9B9080]">({p.note})</span>}
                      </div>
                      <span className="text-[11px] text-[#8E8375]">
                        {new Date(p.created_at).toLocaleDateString('es-MX')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick customer notification bar */}
            <div className="rounded-xl bg-[#120F0D] border border-[#C8A267]/25 p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs uppercase tracking-[0.16em] text-[#C8A267] font-medium flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5" /> Notificar al Cliente (WhatsApp / OpenWA y Correo)
                </div>
                {lastWaLink && (
                  <a
                    href={lastWaLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 underline"
                  >
                    Abrir WhatsApp Web <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={sendingNotif}
                  onClick={() => handleQuickNotify('whatsapp', 'pedido_listo')}
                  className="text-xs px-3 py-2 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/60 text-emerald-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp: "Tu pedido está listo"
                </button>
                <button
                  disabled={sendingNotif}
                  onClick={() => handleQuickNotify('whatsapp', 'solicitar_tiempo', 2)}
                  className="text-xs px-3 py-2 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 border border-amber-700/60 text-amber-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" /> Pedir +2 días por WhatsApp
                </button>
                <button
                  disabled={sendingNotif}
                  onClick={() => handleQuickNotify('email', 'pedido_listo')}
                  className="text-xs px-3 py-2 rounded-lg bg-[#1D1813] hover:bg-zinc-700 border border-[#C8A267]/24 text-[#F5EFE4] flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" /> Correo: "Pedido listo"
                </button>
                <button
                  disabled={sendingNotif}
                  onClick={() => handleQuickNotify('whatsapp', 'gracias_preferencia')}
                  className="text-xs px-3 py-2 rounded-lg bg-[#C8A267]/20 hover:bg-[#C8A267]/30 border border-[#C8A267]/40 text-[#EAD2A8] flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> "Gracias por tu preferencia"
                </button>
                {balance > 0 && (
                  <button
                    disabled={sendingNotif}
                    onClick={() => handleQuickNotify('whatsapp', 'recordatorio_saldo')}
                    className="text-xs px-3 py-2 rounded-lg bg-amber-950/75 hover:bg-amber-900/75 border border-amber-600/55 text-amber-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5" /> Recordar Saldo ({formatCurrency(balance)})
                  </button>
                )}
              </div>
            </div>

            {/* Ticket Timeline */}
            <div className="rounded-xl bg-[#120F0D] border border-[#C8A267]/18 p-4 space-y-3">
              <button
                type="button"
                onClick={() => setShowTimeline((v) => !v)}
                className="w-full flex items-center justify-between text-xs uppercase tracking-[0.16em] text-[#C8A267] font-medium cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5" /> Línea de Tiempo del Ticket ({timeline.length} evento{timeline.length === 1 ? '' : 's'})
                </span>
                <span className="text-[11px] text-[#9B9080] normal-case tracking-normal">
                  {showTimeline ? 'Ocultar' : 'Ver historial completo'}
                </span>
              </button>

              {showTimeline && (
                <div className="space-y-2.5 pt-2 border-t border-[#C8A267]/14 max-h-60 overflow-y-auto pr-1">
                  {timeline.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-3 text-xs">
                      <span className="w-2 h-2 rounded-full bg-[#C8A267] mt-1.5 shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-white">{ev.title}</span>
                          <span className="text-[11px] text-[#8E8375] whitespace-nowrap">
                            {formatRelativeTime(ev.timestamp)}
                          </span>
                        </div>
                        <p className="text-[#9B9080] leading-snug mt-0.5">{ev.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Printable QR Ticket Modal */}
      {showPrintTicket && (
        <PrintableTicketModal
          order={order}
          branches={branches}
          onClose={() => setShowPrintTicket(false)}
        />
      )}

      {/* Photo Lightbox */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-6 cursor-pointer"
        >
          <div className="max-w-3xl max-h-[85vh] space-y-2" onClick={(e) => e.stopPropagation()}>
            <img
              src={previewPhoto.data_url}
              alt={previewPhoto.stage}
              className="max-h-[76vh] rounded-xl border border-[#C8A267]/50 mx-auto"
            />
            <div className="flex items-center justify-between text-xs text-[#DFD3C3] px-1">
              <span className="uppercase tracking-wider text-[#EAD2A8] font-semibold">
                {previewPhoto.stage === 'despues' ? 'Después de Restauración' : 'Antes de Restauración'}
              </span>
              <button onClick={() => setPreviewPhoto(null)} className="text-[#9B9080] hover:text-white cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
