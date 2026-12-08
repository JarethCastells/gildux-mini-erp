import React, { useState, useEffect } from 'react';
import {
  Search,
  MapPin,
  CheckCircle2,
  Sparkles,
  Plus,
  Trash2,
  ArrowLeft,
  Calculator,
  MessageCircle,
  ArrowRight
} from 'lucide-react';
import { GilduxLogo } from './GilduxLogo.jsx';
import { BeforeAfterComparator } from './BeforeAfterComparator.jsx';
import {
  api,
  CATEGORIES,
  ITEM_STATUSES,
  ORDER_STATUS_META,
  SERVICE_SUGGESTIONS,
  formatCurrency,
  getItemStatusMeta
} from '../lib/api.js';

const QUOTE_CATALOG = [
  { id: 'q1', category: 'calzado', label: 'Lavado profundo de Sneakers y media suela', basePrice: 550, days: 3 },
  { id: 'q2', category: 'calzado', label: 'Lustrado artesanal y detallado de calzado de piel', basePrice: 480, days: 2 },
  { id: 'q3', category: 'calzado', label: 'Restauración de color / texturizado gamuza y ante', basePrice: 850, days: 4 },
  { id: 'q4', category: 'bolso', label: 'Limpieza e hidratación de bolso de piel', basePrice: 1100, days: 4 },
  { id: 'q5', category: 'bolso', label: 'Restauración de asas, ribetes y esquinas', basePrice: 1850, days: 5 },
  { id: 'q6', category: 'bolso', label: 'Retoque completo de pintura para bolso de lujo', basePrice: 2400, days: 6 },
  { id: 'q7', category: 'chamarra', label: 'Limpieza, hidratación y nutrición de chamarra de piel', basePrice: 900, days: 4 },
  { id: 'q8', category: 'chamarra', label: 'Restauración localizada de color en chamarra', basePrice: 1250, days: 5 },
  { id: 'q9', category: 'prenda', label: 'Desmanchado fino y planchado artesanal de prenda/camisa', basePrice: 350, days: 2 },
  { id: 'q10', category: 'piel', label: 'Limpieza, hidratación y pulido de cinturón o cartera', basePrice: 580, days: 3 },
  { id: 'q11', category: 'tapiceria', label: 'Limpieza y sanitización de tapicería / sillón', basePrice: 1800, days: 3 }
];

export function CustomerPortalView({ branches, initialFolio = '', onBackToErp, onNotifyToast }) {
  const [tab, setTab] = useState('track'); // 'track' | 'quote' | 'request'
  const [folioInput, setFolioInput] = useState(initialFolio || '0047');
  const [tracked, setTracked] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [loadingTrack, setLoadingTrack] = useState(false);

  // Interactive Quote Calculator state
  const [quoteCat, setQuoteCat] = useState('calzado');
  const [quoteServiceId, setQuoteServiceId] = useState('q1');
  const [quoteBrand, setQuoteBrand] = useState('');
  const [quoteLuxuryCare, setQuoteLuxuryCare] = useState(false);
  const [quoteItems, setQuoteItems] = useState([]);

  // Public web order form
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    customer_instagram: '',
    origin_branch_id: 'plaza-el-puente',
    notes: ''
  });
  const [items, setItems] = useState([
    { category: 'calzado', item_name: '', brand: '', service_type: SERVICE_SUGGESTIONS[0], price: 650 }
  ]);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialFolio) {
      setFolioInput(initialFolio);
      setLoadingTrack(true);
      api
        .publicTrack(initialFolio)
        .then((data) => {
          setTracked(data);
          setTrackError('');
        })
        .catch((err) => {
          setTracked(null);
          setTrackError(err.message);
        })
        .finally(() => setLoadingTrack(false));
    }
  }, [initialFolio]);

  const catServices = QUOTE_CATALOG.filter((q) => q.category === quoteCat);
  const quoteTotal = quoteItems.reduce((sum, x) => sum + x.price, 0);
  const maxDays = quoteItems.reduce((m, x) => Math.max(m, x.days), 0);

  function handleSelectQuoteCategory(cat) {
    setQuoteCat(cat);
    const first = QUOTE_CATALOG.find((q) => q.category === cat);
    if (first) setQuoteServiceId(first.id);
  }

  function addQuoteItem() {
    const svc = QUOTE_CATALOG.find((q) => q.id === quoteServiceId) || catServices[0];
    if (!svc) return;
    const price = quoteLuxuryCare ? Math.round(svc.basePrice * 1.2) : svc.basePrice;
    const catLabel = CATEGORIES.find((c) => c.key === svc.category)?.label || svc.category;
    setQuoteItems((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        category: svc.category,
        item_name: quoteBrand ? `${catLabel.split('/')[0].trim()} ${quoteBrand}` : catLabel.split('/')[0].trim(),
        brand: quoteBrand.trim(),
        service_type: `${svc.label}${quoteLuxuryCare ? ' (Tratamiento Lujo)' : ''}`,
        price,
        days: svc.days
      }
    ]);
    setQuoteBrand('');
  }

  function convertQuoteToOrder() {
    if (quoteItems.length === 0) return;
    setItems(
      quoteItems.map((q) => ({
        category: q.category,
        item_name: q.item_name,
        brand: q.brand,
        service_type: q.service_type,
        price: q.price
      }))
    );
    setTab('request');
    onNotifyToast('Cotización cargada en el formulario. Completa tus datos para generar tu ticket.');
  }

  function getQuoteWhatsAppLink() {
    const lines = quoteItems.map((q, i) => `${i + 1}. ${q.item_name} — ${q.service_type} (${formatCurrency(q.price)})`).join('\n');
    const msg = `Hola GILDUX Querétaro, generé esta cotización estimada en su portal:\n${lines}\nTotal estimado: ${formatCurrency(quoteTotal)} MXN. ¿Podemos confirmar disponibilidad?`;
    return `https://wa.me/524427803878?text=${encodeURIComponent(msg)}`;
  }

  async function handleTrack(e) {
    e.preventDefault();
    if (!folioInput.trim()) return;
    setLoadingTrack(true);
    setTrackError('');
    try {
      const data = await api.publicTrack(folioInput);
      setTracked(data);
    } catch (err) {
      setTracked(null);
      setTrackError(err.message);
    } finally {
      setLoadingTrack(false);
    }
  }

  async function handleCreateWebOrder(e) {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.customer_phone.trim()) return;
    if (items.some((i) => !i.item_name.trim())) {
      onNotifyToast('Describe cada pieza que deseas restaurar.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createOrder({
        ...form,
        pickup_branch_id: form.origin_branch_id,
        source: 'web',
        items
      });
      setCreatedOrder(res);
      onNotifyToast(`¡Solicitud web #${res.folio} registrada y sincronizada en las 3 sucursales!`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080706] text-[#F5EFE4] atelier-pattern">
      {/* Luxury Maison Concierge Header */}
      <header className="border-b border-[#C8A267]/20 bg-[#0D0B09]/92 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <GilduxLogo compact showMaison />
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#14110E] border border-[#C8A267]/20">
              <button
                onClick={() => setTab('track')}
                className={`text-xs px-3 py-1.5 rounded-md transition cursor-pointer ${
                  tab === 'track' ? 'gildux-gradient' : 'text-[#9B9080] hover:text-[#F5EFE4]'
                }`}
              >
                Rastrear Pieza
              </button>
              <button
                onClick={() => setTab('quote')}
                className={`text-xs px-3 py-1.5 rounded-md transition flex items-center gap-1 cursor-pointer ${
                  tab === 'quote' ? 'gildux-gradient' : 'text-[#9B9080] hover:text-[#F5EFE4]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" /> Cotizador
              </button>
              <button
                onClick={() => setTab('request')}
                className={`text-xs px-3 py-1.5 rounded-md transition cursor-pointer ${
                  tab === 'request' ? 'gildux-gradient' : 'text-[#9B9080] hover:text-[#F5EFE4]'
                }`}
              >
                Agendar Servicio
              </button>
            </div>
            <button
              onClick={onBackToErp}
              className="atelier-btn-ghost text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#C8A267]" /> ERP
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-9 animate-atelier-in">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-[#C8A267]">
            <span className="w-8 h-px bg-[#C8A267]/45" />
            <span>Concierge Digital · Querétaro</span>
            <span className="w-8 h-px bg-[#C8A267]/45" />
          </div>
          <h1 className="font-serif-gildux text-4xl sm:text-5xl text-[#F7F2E8] font-medium leading-tight">
            {tab === 'track' ? (
              <>
                Rastrea tu <span className="italic text-[#EAD2A8] font-normal">Restauración</span>
              </>
            ) : tab === 'quote' ? (
              <>
                Cotizador <span className="italic text-[#EAD2A8] font-normal">Atelier</span>
              </>
            ) : (
              <>
                Agenda tu <span className="italic text-[#EAD2A8] font-normal">Servicio</span>
              </>
            )}
          </h1>
          <p className="text-sm text-[#9B9080] max-w-xl mx-auto leading-relaxed">
            {tab === 'track'
              ? 'Consulta en vivo en qué boutique de Querétaro o etapa del Taller Central Juriquilla se encuentra cada pieza.'
              : tab === 'quote'
              ? 'Estima el costo artesanal y tiempo de taller de tus piezas antes de entregarlas en Juriquilla, Plaza El Puente o Antea.'
              : 'Registra tus piezas en línea y entrégalas en tu boutique más cercana. Sincronización directa con Taller Central.'}
          </p>
        </div>

        {/* TAB 1: TRACK */}
        {tab === 'track' && (
          <div className="space-y-6">
            <form onSubmit={handleTrack} className="atelier-panel atelier-corners rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8E8375] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={folioInput}
                  onChange={(e) => setFolioInput(e.target.value)}
                  placeholder="Ingresa tu folio de ticket (ej. 0047, 0048, 0050)"
                  className="atelier-input w-full rounded-lg pl-10 pr-4 py-3 text-sm font-mono-gildux"
                />
              </div>
              <button
                type="submit"
                disabled={loadingTrack}
                className="gildux-gradient gildux-gradient-hover px-6 py-3 rounded-lg text-sm cursor-pointer shrink-0"
              >
                {loadingTrack ? 'Consultando...' : 'Consultar Estatus'}
              </button>
            </form>

            {trackError && (
              <div className="p-4 rounded-lg bg-rose-950/45 border border-rose-700/55 text-sm text-rose-200 text-center">
                {trackError}
              </div>
            )}

            {tracked && (
              <div className="atelier-panel-elevated atelier-corners rounded-lg p-6 sm:p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#C8A267]/18">
                  <div>
                    <div className="atelier-eyebrow">Certificado de Seguimiento</div>
                    <div className="font-serif-gildux text-3xl text-[#EAD2A8] mt-1">
                      Folio <span className="font-mono-gildux text-2xl">#{tracked.folio}</span>
                    </div>
                    <div className="text-xs sm:text-sm text-[#9B9080] mt-1">
                      {tracked.customer_name} · Promesa de entrega:{' '}
                      <span className="font-mono-gildux text-[#F5EFE4]">{tracked.due_date}</span>
                    </div>
                  </div>
                  <span
                    className={`text-xs px-3 py-1 rounded-full border font-medium ${
                      (ORDER_STATUS_META[tracked.status] || ORDER_STATUS_META.abierto).badge
                    }`}
                  >
                    {(ORDER_STATUS_META[tracked.status] || ORDER_STATUS_META.abierto).label}
                  </span>
                </div>

                <div className="space-y-4">
                  {tracked.items.map((item) => {
                    const st = getItemStatusMeta(item.status);
                    const stepIdx = ITEM_STATUSES.findIndex((s) => s.key === item.status);
                    return (
                      <div key={item.id} className="ticket-stub rounded-lg p-4 sm:p-5 space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-base font-medium text-[#F5EFE4]">
                              {item.item_name}{' '}
                              {item.brand && <span className="text-[#C8A267] font-serif-gildux italic">· {item.brand}</span>}
                            </div>
                            <div className="text-xs text-[#9B9080] mt-0.5">{item.service_type}</div>
                          </div>
                          <span className={`text-[11px] px-2.5 py-1 rounded-full border ${st.color}`}>
                            {st.label}
                          </span>
                        </div>

                        <div className="text-xs text-[#EAD2A8] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#C8A267]" /> Ubicación actual: {item.current_branch_name}
                        </div>

                        {/* 6-Stage Atelier Progress Rail */}
                        <div className="grid grid-cols-6 gap-1.5 pt-1">
                          {ITEM_STATUSES.map((s, idx) => (
                            <div key={s.key} className="space-y-1.5">
                              <div
                                className={`h-1.5 rounded-xs transition-all ${
                                  idx <= stepIdx
                                    ? 'bg-gradient-to-r from-[#C8A267] to-[#EAD2A8]'
                                    : 'bg-[#241F1A]'
                                }`}
                              />
                              <div
                                className={`hidden sm:block text-[9px] uppercase tracking-[0.12em] truncate ${
                                  idx === stepIdx
                                    ? 'text-[#EAD2A8] font-semibold'
                                    : idx < stepIdx
                                    ? 'text-[#9B9080]'
                                    : 'text-[#5C544A]'
                                }`}
                              >
                                {s.short}
                              </div>
                            </div>
                          ))}
                        </div>

                        {(item.photos || []).length > 0 && (() => {
                          const beforePh = item.photos.find((p) => p.stage === 'antes');
                          const afterPh = item.photos.find((p) => p.stage === 'despues');
                          return (
                            <div className="pt-3 border-t border-[#C8A267]/15 space-y-3">
                              {beforePh && afterPh && (
                                <BeforeAfterComparator
                                  beforePhoto={beforePh}
                                  afterPhoto={afterPh}
                                  itemName={item.item_name}
                                />
                              )}
                              <div className="flex items-center gap-3 flex-wrap">
                                {item.photos.map((ph) => (
                                  <div key={ph.id} className="space-y-1">
                                    <img
                                      src={ph.data_url}
                                      alt={ph.stage}
                                      className="w-22 h-22 object-cover rounded-md border border-[#C8A267]/40"
                                    />
                                    <div className="text-[9.5px] uppercase tracking-[0.18em] text-center text-[#C8A267]">
                                      {ph.stage === 'despues' ? 'Después' : 'Antes'}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INTERACTIVE QUOTE CALCULATOR */}
        {tab === 'quote' && (
          <div className="space-y-5">
            <div className="atelier-panel atelier-corners rounded-lg p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">Tipo de Pieza</label>
                  <select
                    value={quoteCat}
                    onChange={(e) => handleSelectQuoteCategory(e.target.value)}
                    className="atelier-input w-full rounded-lg px-3 py-2.5 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">Casa / Marca (Opcional)</label>
                  <input
                    value={quoteBrand}
                    onChange={(e) => setQuoteBrand(e.target.value)}
                    placeholder="Ej. Louis Vuitton, Hermès, Ferragamo"
                    className="atelier-input w-full rounded-lg px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">Tratamiento Artesanal Estimado</label>
                <select
                  value={quoteServiceId}
                  onChange={(e) => setQuoteServiceId(e.target.value)}
                  className="atelier-input w-full rounded-lg px-3 py-2.5 text-sm"
                >
                  {catServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} — desde {formatCurrency(s.basePrice)} (~{s.days} días)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#C8A267]/14">
                <label className="flex items-center gap-2 text-xs text-[#DFD3C3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quoteLuxuryCare}
                    onChange={(e) => setQuoteLuxuryCare(e.target.checked)}
                    className="accent-[#C8A267] w-4 h-4"
                  />
                  Incluir tratamiento de piel exótica / alta gama (+20%)
                </label>

                <button
                  type="button"
                  onClick={addQuoteItem}
                  className="gildux-gradient gildux-gradient-hover px-4 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Agregar a mi Cotización
                </button>
              </div>
            </div>

            {quoteItems.length > 0 && (
              <div className="atelier-panel-elevated atelier-corners rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="atelier-eyebrow">
                    Resumen de Cotización ({quoteItems.length} pieza(s))
                  </div>
                  <div className="text-xs font-mono-gildux text-[#9B9080]">Tiempo estimado en Taller: ~{maxDays} días hábiles</div>
                </div>

                <div className="space-y-2">
                  {quoteItems.map((q) => (
                    <div key={q.uid} className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/16 text-xs">
                      <div>
                        <div className="font-semibold text-[#F5EFE4]">{q.item_name}</div>
                        <div className="text-[#9B9080] mt-0.5">{q.service_type}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-gildux font-semibold text-[#EAD2A8]">{formatCurrency(q.price)}</span>
                        <button
                          onClick={() => setQuoteItems((prev) => prev.filter((x) => x.uid !== q.uid))}
                          className="text-[#8E8375] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="stitch-divider" />

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080]">Total Estimado</div>
                    <div className="font-serif-gildux text-3xl font-semibold text-[#EAD2A8] tabular-nums">
                      {formatCurrency(quoteTotal)} <span className="text-sm font-mono-gildux text-[#9B9080]">MXN</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getQuoteWhatsAppLink()}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2.5 rounded-lg bg-emerald-950/75 hover:bg-emerald-900 border border-emerald-700/55 text-xs font-medium text-emerald-200 flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" /> Enviar por WhatsApp
                    </a>
                    <button
                      onClick={convertQuoteToOrder}
                      className="gildux-gradient gildux-gradient-hover px-5 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      Convertir en Pedido Web <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: REQUEST ORDER */}
        {tab === 'request' &&
          (createdOrder ? (
            <div className="atelier-panel-elevated atelier-corners rounded-lg p-8 sm:p-10 text-center space-y-5">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <div className="atelier-eyebrow justify-center">Confirmación de Atelier</div>
              <h2 className="font-serif-gildux text-3xl text-[#EAD2A8]">
                ¡Folio #{createdOrder.folio} Registrado!
              </h2>
              <p className="text-sm text-[#DFD3C3] max-w-md mx-auto leading-relaxed">
                Presenta tu folio <strong className="font-mono-gildux text-[#F5EFE4]">#{createdOrder.folio}</strong> al entregar tus piezas en{' '}
                <strong className="text-[#EAD2A8]">{createdOrder.origin_branch_name}</strong>. Te notificaremos por WhatsApp y correo en cada avance.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={() => {
                    setFolioInput(createdOrder.folio);
                    setCreatedOrder(null);
                    setTab('track');
                  }}
                  className="gildux-gradient gildux-gradient-hover px-5 py-2.5 rounded-lg text-sm cursor-pointer"
                >
                  Rastrear mi Pedido
                </button>
                <button
                  onClick={() => setCreatedOrder(null)}
                  className="atelier-btn-ghost px-5 py-2.5 rounded-lg text-sm cursor-pointer"
                >
                  Registrar otro
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateWebOrder} className="atelier-panel atelier-corners rounded-lg p-6 sm:p-7 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">Tu Nombre Completo *</label>
                  <input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="atelier-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">WhatsApp *</label>
                  <input
                    required
                    value={form.customer_phone}
                    onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                    placeholder="442 123 4567"
                    className="atelier-input w-full rounded-lg px-3.5 py-2.5 text-sm font-mono-gildux"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">Correo Electrónico</label>
                  <input
                    type="email"
                    value={form.customer_email}
                    onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                    className="atelier-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-[#9B9080] block mb-1.5">Boutique de Recepción (Querétaro)</label>
                  <select
                    value={form.origin_branch_id}
                    onChange={(e) => setForm({ ...form, origin_branch_id: e.target.value })}
                    className="atelier-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="stitch-divider" />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="atelier-eyebrow">Piezas a Restaurar</span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems([...items, { category: 'bolso', item_name: '', brand: '', service_type: SERVICE_SUGGESTIONS[2], price: 800 }])
                    }
                    className="text-xs text-[#EAD2A8] flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Agregar otra pieza
                  </button>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3.5 rounded-lg bg-[#120F0D] border border-[#C8A267]/16">
                    <select
                      value={it.category}
                      onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)))}
                      className="sm:col-span-3 atelier-input rounded-md px-2.5 py-2 text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>{c.label}</option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="Ej. Chamarra de piel negra"
                      value={it.item_name}
                      onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, item_name: e.target.value } : x)))}
                      className="sm:col-span-5 atelier-input rounded-md px-2.5 py-2 text-xs"
                    />
                    <input
                      placeholder="Marca"
                      value={it.brand}
                      onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, brand: e.target.value } : x)))}
                      className="sm:col-span-3 atelier-input rounded-md px-2.5 py-2 text-xs"
                    />
                    <div className="sm:col-span-1 flex items-center justify-end">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems(items.filter((_, i) => i !== idx))}
                          className="text-[#8E8375] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="gildux-gradient gildux-gradient-hover w-full py-3.5 rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> {submitting ? 'Registrando solicitud...' : 'Generar Ticket de Servicio'}
              </button>
            </form>
          ))}
      </main>
    </div>
  );
}
