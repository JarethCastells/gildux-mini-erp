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
    <div className="min-h-screen bg-[#1E1E1E] text-white">
      {/* Luxury public header */}
      <header className="border-b border-[#A8844F]/25 bg-[#121212]/95 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-2">
          <GilduxLogo compact />
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <button
              onClick={() => setTab('track')}
              className={`text-xs px-3 py-2 rounded-full transition cursor-pointer ${
                tab === 'track' ? 'gildux-gradient text-white font-medium' : 'text-zinc-300 hover:text-white'
              }`}
            >
              Rastrear Pedido
            </button>
            <button
              onClick={() => setTab('quote')}
              className={`text-xs px-3 py-2 rounded-full transition flex items-center gap-1 cursor-pointer ${
                tab === 'quote' ? 'gildux-gradient text-white font-medium' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" /> Cotizador
            </button>
            <button
              onClick={() => setTab('request')}
              className={`text-xs px-3 py-2 rounded-full transition cursor-pointer ${
                tab === 'request' ? 'gildux-gradient text-white font-medium' : 'text-zinc-300 hover:text-white'
              }`}
            >
              Agendar Servicio
            </button>
            <button
              onClick={onBackToErp}
              className="ml-1 text-xs px-3 py-2 rounded-full border border-zinc-700 text-zinc-300 hover:text-white hover:border-[#A8844F] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> ERP
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="text-center space-y-2">
          <div className="text-xs uppercase tracking-[0.28em] text-[#C6A36C]">
            Cuidado Artesanal en tus Piezas de Lujo
          </div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-white tracking-wider">
            {tab === 'track'
              ? 'Rastrea tu Restauración'
              : tab === 'quote'
              ? 'Cotizador de Restauración'
              : 'Registra tu Pedido en Línea'}
          </h1>
          <p className="text-sm text-zinc-400 max-w-xl mx-auto">
            {tab === 'track'
              ? 'Consulta en tiempo real en qué sucursal de Querétaro se encuentra cada prenda de tu ticket.'
              : tab === 'quote'
              ? 'Estima el costo y tiempo aproximado de tus piezas antes de dejarlas en cualquiera de nuestras 3 sucursales.'
              : 'Registra tus piezas desde la web y déjalas en tu sucursal más cercana. Todo se sincroniza automáticamente con nuestro Taller Central.'}
          </p>
        </div>

        {/* TAB 1: TRACK */}
        {tab === 'track' && (
          <div className="space-y-6">
            <form onSubmit={handleTrack} className="gildux-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={folioInput}
                  onChange={(e) => setFolioInput(e.target.value)}
                  placeholder="Ingresa tu número de ticket (ej. 0047, 0048, 0050)"
                  className="w-full bg-[#101010] border border-zinc-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white focus:border-[#A8844F] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingTrack}
                className="gildux-gradient gildux-gradient-hover px-6 py-3 rounded-xl text-sm font-medium text-white cursor-pointer"
              >
                {loadingTrack ? 'Buscando...' : 'Consultar Estatus'}
              </button>
            </form>

            {trackError && (
              <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-700/60 text-sm text-rose-200 text-center">
                {trackError}
              </div>
            )}

            {tracked && (
              <div className="gildux-card rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800">
                  <div>
                    <div className="font-serif-gildux text-2xl text-[#E3C492]">Ticket #{tracked.folio}</div>
                    <div className="text-sm text-zinc-300 mt-0.5">
                      {tracked.customer_name} · Entrega estimada: <span className="text-white">{tracked.due_date}</span>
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

                <div className="space-y-3">
                  {tracked.items.map((item) => {
                    const st = getItemStatusMeta(item.status);
                    const stepIdx = ITEM_STATUSES.findIndex((s) => s.key === item.status);
                    return (
                      <div key={item.id} className="p-4 rounded-xl bg-[#161616] border border-zinc-800 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-medium text-white">
                              {item.item_name} {item.brand ? `· ${item.brand}` : ''}
                            </div>
                            <div className="text-xs text-zinc-400">{item.service_type}</div>
                          </div>
                          <span className={`text-xs px-2.5 py-1 rounded-full border ${st.color}`}>
                            {st.label}
                          </span>
                        </div>
                        <div className="text-xs text-[#C6A36C] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" /> Ubicación actual: {item.current_branch_name}
                        </div>
                        <div className="grid grid-cols-6 gap-1">
                          {ITEM_STATUSES.map((s, idx) => (
                            <div
                              key={s.key}
                              className={`h-1.5 rounded-full ${
                                idx <= stepIdx ? 'bg-[#A8844F]' : 'bg-zinc-800'
                              }`}
                            />
                          ))}
                        </div>
                        {(item.photos || []).length > 0 && (
                          <div className="pt-2 border-t border-zinc-800/80 flex items-center gap-3 flex-wrap">
                            {item.photos.map((ph) => (
                              <div key={ph.id} className="space-y-1">
                                <img
                                  src={ph.data_url}
                                  alt={ph.stage}
                                  className="w-20 h-20 object-cover rounded-lg border border-[#A8844F]/40"
                                />
                                <div className="text-[10px] uppercase tracking-wider text-center text-[#C6A36C]">
                                  {ph.stage === 'despues' ? 'Después' : 'Antes'}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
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
            <div className="gildux-card rounded-2xl p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Tipo de Pieza</label>
                  <select
                    value={quoteCat}
                    onChange={(e) => handleSelectQuoteCategory(e.target.value)}
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Marca (Opcional)</label>
                  <input
                    value={quoteBrand}
                    onChange={(e) => setQuoteBrand(e.target.value)}
                    placeholder="Ej. Louis Vuitton, Balenciaga, Ferragamo"
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Servicio Estimado</label>
                <select
                  value={quoteServiceId}
                  onChange={(e) => setQuoteServiceId(e.target.value)}
                  className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {catServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} — desde {formatCurrency(s.basePrice)} (~{s.days} días)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quoteLuxuryCare}
                    onChange={(e) => setQuoteLuxuryCare(e.target.checked)}
                    className="accent-[#A8844F] w-4 h-4"
                  />
                  Incluir tratamiento de piel exótica / alta gama (+20%)
                </label>

                <button
                  type="button"
                  onClick={addQuoteItem}
                  className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Agregar a mi Cotización
                </button>
              </div>
            </div>

            {quoteItems.length > 0 && (
              <div className="gildux-card rounded-2xl p-6 space-y-4 border-[#A8844F]/50">
                <div className="flex items-center justify-between">
                  <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
                    Resumen de Cotización ({quoteItems.length} pieza(s))
                  </div>
                  <div className="text-xs text-zinc-400">Tiempo estimado en Taller: ~{maxDays} días hábiles</div>
                </div>

                <div className="space-y-2">
                  {quoteItems.map((q) => (
                    <div key={q.uid} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#151515] border border-zinc-800 text-xs">
                      <div>
                        <div className="font-semibold text-white">{q.item_name}</div>
                        <div className="text-zinc-400">{q.service_type}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-[#E3C492]">{formatCurrency(q.price)}</span>
                        <button
                          onClick={() => setQuoteItems((prev) => prev.filter((x) => x.uid !== q.uid))}
                          className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-zinc-800">
                  <div>
                    <div className="text-xs text-zinc-400">Total Estimado</div>
                    <div className="text-2xl font-semibold text-[#E3C492]">{formatCurrency(quoteTotal)} MXN</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getQuoteWhatsAppLink()}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/60 text-xs font-medium text-emerald-200 flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" /> Enviar por WhatsApp
                    </a>
                    <button
                      onClick={convertQuoteToOrder}
                      className="gildux-gradient gildux-gradient-hover px-5 py-2.5 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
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
            <div className="gildux-card rounded-2xl p-8 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h2 className="font-serif-gildux text-2xl text-[#E3C492]">
                ¡Pedido #{createdOrder.folio} Registrado!
              </h2>
              <p className="text-sm text-zinc-300 max-w-md mx-auto">
                Presenta tu folio <strong className="text-white">#{createdOrder.folio}</strong> al entregar tus piezas en{' '}
                <strong className="text-[#E3C492]">{createdOrder.origin_branch_name}</strong>. Te notificaremos por WhatsApp y correo en cada avance.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={() => {
                    setFolioInput(createdOrder.folio);
                    setCreatedOrder(null);
                    setTab('track');
                  }}
                  className="gildux-gradient px-5 py-2.5 rounded-xl text-sm font-medium text-white cursor-pointer"
                >
                  Rastrear mi Pedido
                </button>
                <button
                  onClick={() => setCreatedOrder(null)}
                  className="px-5 py-2.5 rounded-xl text-sm border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
                >
                  Registrar otro
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateWebOrder} className="gildux-card rounded-2xl p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Tu Nombre Completo *</label>
                  <input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">WhatsApp *</label>
                  <input
                    required
                    value={form.customer_phone}
                    onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                    placeholder="442 123 4567"
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={form.customer_email}
                    onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Sucursal en Querétaro donde dejarás tus piezas</label>
                  <select
                    value={form.origin_branch_id}
                    onChange={(e) => setForm({ ...form, origin_branch_id: e.target.value })}
                    className="w-full bg-[#101010] border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.18em] text-[#C6A36C]">Piezas a Restaurar</span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems([...items, { category: 'bolso', item_name: '', brand: '', service_type: SERVICE_SUGGESTIONS[2], price: 800 }])
                    }
                    className="text-xs text-[#E3C492] flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Agregar otra pieza
                  </button>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-[#141414] border border-zinc-800">
                    <select
                      value={it.category}
                      onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)))}
                      className="sm:col-span-3 bg-[#0e0e0e] border border-zinc-700 rounded-lg px-2.5 py-2 text-xs text-white"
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
                      className="sm:col-span-5 bg-[#0e0e0e] border border-zinc-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    />
                    <input
                      placeholder="Marca"
                      value={it.brand}
                      onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, brand: e.target.value } : x)))}
                      className="sm:col-span-3 bg-[#0e0e0e] border border-zinc-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    />
                    <div className="sm:col-span-1 flex items-center justify-end">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems(items.filter((_, i) => i !== idx))}
                          className="text-zinc-500 hover:text-rose-400 cursor-pointer"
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
                className="gildux-gradient gildux-gradient-hover w-full py-3 rounded-xl text-sm font-medium text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> {submitting ? 'Enviando...' : 'Generar Ticket de Servicio'}
              </button>
            </form>
          ))}
      </main>
    </div>
  );
}
