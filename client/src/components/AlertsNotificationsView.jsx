import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Clock,
  MessageCircle,
  Mail,
  CheckCircle2,
  Settings2,
  ExternalLink,
  BellRing,
  Save,
  Activity,
  RefreshCw,
  Wifi
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api.js';

export function AlertsNotificationsView({
  alerts,
  notifications,
  orders,
  settings,
  workerStatus,
  permissions = {},
  onSelectOrder,
  onSettingsUpdated,
  onWorkerScanned,
  onNotifyToast
}) {
  const canEditConfig = permissions.canEditOpenWaConfig !== false;
  const [formSettings, setFormSettings] = useState(settings || {});
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [testingOpenWa, setTestingOpenWa] = useState(false);
  const [openWaResult, setOpenWaResult] = useState(null);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [smtpResult, setSmtpResult] = useState(null);
  const [templates, setTemplates] = useState({});
  const [selectedTpl, setSelectedTpl] = useState('pedido_listo');
  const [savingTpl, setSavingTpl] = useState(false);
  const [notifChannelFilter, setNotifChannelFilter] = useState('todos');
  const [notifSearch, setNotifSearch] = useState('');
  const [busyAlert, setBusyAlert] = useState(null);
  const [waLinks, setWaLinks] = useState({});

  useEffect(() => {
    setFormSettings(settings || {});
  }, [settings]);

  useEffect(() => {
    api.getTemplates().then(setTemplates).catch(() => {});
  }, []);

  async function handleSaveTemplate() {
    const current = templates[selectedTpl];
    if (!current) return;
    setSavingTpl(true);
    try {
      const updated = await api.updateSettings({ [`tpl_${selectedTpl}`]: current.currentText });
      onSettingsUpdated(updated);
      onNotifyToast('Plantilla de mensaje guardada y activa para WhatsApp y Correo.');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSavingTpl(false);
    }
  }

  function handleResetTemplate() {
    const current = templates[selectedTpl];
    if (!current) return;
    setTemplates((prev) => ({
      ...prev,
      [selectedTpl]: { ...current, currentText: current.defaultText }
    }));
  }

  async function handleAlertAction(alert, channel, templateKey, extraDays) {
    setBusyAlert(`${alert.id}-${channel}-${templateKey}`);
    try {
      const dest = channel === 'whatsapp' ? alert.customerPhone : alert.customerEmail;
      if (!dest) {
        onNotifyToast(`El cliente no tiene ${channel === 'whatsapp' ? 'WhatsApp' : 'correo'} registrado.`, 'error');
        return;
      }
      const res = await api.sendNotification({
        orderId: alert.orderId,
        orderFolio: alert.folio,
        recipientType: 'cliente',
        recipientName: alert.customerName,
        channel,
        destination: dest,
        templateKey,
        extraDays
      });
      if (res.whatsappUrl) {
        setWaLinks((prev) => ({ ...prev, [alert.id]: res.whatsappUrl }));
      }
      onNotifyToast(
        templateKey === 'solicitar_tiempo'
          ? `Solicitud de +${extraDays} días enviada a ${alert.customerName} y fecha promesa actualizada.`
          : `Notificación enviada a ${alert.customerName} (#${alert.folio}).`
      );
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setBusyAlert(null);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateSettings(formSettings);
      onSettingsUpdated(updated);
      onNotifyToast('Configuración de OpenWA y alertas automáticas guardada.');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleManualScan() {
    setScanning(true);
    try {
      const res = await api.scanAlerts();
      if (onWorkerScanned) onWorkerScanned(res);
      onNotifyToast(`Escaneo completado: ${res.alerts.length} alerta(s) activas detectadas.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setScanning(false);
    }
  }

  async function handleTestOpenWa() {
    setTestingOpenWa(true);
    try {
      const res = await api.testOpenWa({
        openwa_url: formSettings.openwa_url,
        openwa_api_key: formSettings.openwa_api_key
      });
      setOpenWaResult(res);
      onNotifyToast(res.reachable ? 'Conexión OpenWA exitosa.' : 'OpenWA sin respuesta; respaldo WhatsApp Web activo.', res.reachable ? 'info' : 'error');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setTestingOpenWa(false);
    }
  }

  async function handleTestSmtp() {
    setTestingSmtp(true);
    try {
      const res = await api.testSmtp({
        smtp_enabled: formSettings.smtp_enabled,
        smtp_host: formSettings.smtp_host,
        smtp_port: formSettings.smtp_port,
        smtp_user: formSettings.smtp_user,
        smtp_pass: formSettings.smtp_pass,
        email_from: formSettings.email_from
      });
      setSmtpResult(res);
      onNotifyToast(res.reachable ? 'Conexión SMTP verificada.' : 'SMTP sin conexión; respaldo en bitácora activo.', res.reachable ? 'info' : 'error');
    } catch (err) {
      onNotifyToast(err.message, 'error');
    } finally {
      setTestingSmtp(false);
    }
  }

  const severityStyle = {
    critica: 'border-rose-600/60 bg-rose-950/25',
    alta: 'border-amber-600/60 bg-amber-950/20',
    media: 'border-[#C8A267]/50 bg-[#C8A267]/10',
    info: 'border-emerald-700/50 bg-emerald-950/20'
  };

  return (
    <div className="space-y-6 animate-atelier-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="atelier-eyebrow">Automatización &amp; Mensajería · Querétaro</div>
          <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
            Alertas Inteligentes <span className="italic text-[#EAD2A8] font-normal">&amp; OpenWA</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
            Detección automática en segundo plano de pedidos sin atender o por vencer, WhatsApp (OpenWA) y Correo SMTP real.
          </p>
        </div>

        <div className="flex items-center gap-3 atelier-panel atelier-corners rounded-lg px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#DFD3C3]">
            <Activity className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="font-medium text-white">Monitor Automático (cada {workerStatus?.intervalMinutes || 5} min)</div>
              <div className="text-[11px] font-mono-folio text-[#8E8375]">
                {workerStatus?.lastRunAt
                  ? `Último escaneo: ${formatRelativeTime(workerStatus.lastRunAt)} · #${workerStatus.totalScans}`
                  : 'Activo en segundo plano'}
              </div>
            </div>
          </div>
          <button
            onClick={handleManualScan}
            disabled={scanning}
            className="atelier-btn-ghost px-2.5 py-1.5 rounded-md text-[#EAD2A8] flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Escaneando...' : 'Escanear'}
          </button>
        </div>
      </div>

      <div className="brass-divider" />

      {/* Active alerts */}
      <div className="space-y-3">
        <div className="text-xs uppercase tracking-[0.18em] text-[#C8A267] font-medium flex items-center gap-2">
          <BellRing className="w-4 h-4" /> Alertas Activas ({alerts.length})
        </div>

        {alerts.length === 0 ? (
          <div className="gildux-card rounded-lg p-8 text-center text-[#9B9080]">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            Todos los pedidos están al día y atendidos.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {alerts.map((alert) => {
              const relatedOrder = orders.find((o) => o.id === alert.orderId);
              return (
                <div
                  key={alert.id}
                  className={`rounded-2xl p-4 border space-y-3 ${severityStyle[alert.severity] || 'gildux-card'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          alert.severity === 'critica'
                            ? 'text-rose-400'
                            : alert.severity === 'alta'
                            ? 'text-amber-400'
                            : alert.severity === 'info'
                            ? 'text-emerald-400'
                            : 'text-[#C8A267]'
                        }`}
                      />
                      <span className="text-sm font-semibold text-white">{alert.title}</span>
                    </div>
                    {relatedOrder && (
                      <button
                        onClick={() => onSelectOrder(relatedOrder)}
                        className="text-xs text-[#EAD2A8] hover:underline shrink-0 cursor-pointer"
                      >
                        Abrir #{alert.folio}
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-[#DFD3C3] leading-relaxed">{alert.message}</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {alert.type !== 'listo_notificar' ? (
                      <>
                        <button
                          disabled={busyAlert !== null}
                          onClick={() => handleAlertAction(alert, 'whatsapp', 'solicitar_tiempo', 2)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-600/60 text-amber-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" /> Pedir +2 días (WhatsApp)
                        </button>
                        <button
                          disabled={busyAlert !== null}
                          onClick={() => handleAlertAction(alert, 'email', 'solicitar_tiempo', 2)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-[#1D1813] hover:bg-zinc-700 border border-[#C8A267]/24 text-[#F5EFE4] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" /> Pedir +2 días (Correo)
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          disabled={busyAlert !== null}
                          onClick={() => handleAlertAction(alert, 'whatsapp', 'pedido_listo')}
                          className="text-xs px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Avisar Listo (WhatsApp)
                        </button>
                        <button
                          disabled={busyAlert !== null}
                          onClick={() => handleAlertAction(alert, 'email', 'pedido_listo')}
                          className="text-xs px-3 py-1.5 rounded-lg bg-[#1D1813] hover:bg-zinc-700 border border-[#C8A267]/24 text-[#F5EFE4] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" /> Avisar Listo (Correo)
                        </button>
                      </>
                    )}

                    {waLinks[alert.id] && (
                      <a
                        href={waLinks[alert.id]}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs px-2.5 py-1.5 text-emerald-400 hover:text-emerald-300 flex items-center gap-1 underline"
                      >
                        Abrir chat <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* OpenWA Config + Notification History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSaveSettings} className="lg:col-span-5 gildux-card rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[#EAD2A8]">
            <Settings2 className="w-4 h-4" /> Integración OpenWA (WhatsApp) y Reglas
          </div>
          <p className="text-xs text-[#9B9080]">
            Conecta tu instancia local o en servidor de <strong className="text-[#F5EFE4]">@open-wa/wa-automate</strong> para envío automático. Si está desactivado, el sistema genera enlaces directos de WhatsApp Web.
          </p>

          <label className="flex items-center gap-2.5 text-xs text-[#F5EFE4] cursor-pointer">
            <input
              type="checkbox"
              checked={formSettings.openwa_enabled === 'true'}
              onChange={(e) => setFormSettings({ ...formSettings, openwa_enabled: e.target.checked ? 'true' : 'false' })}
              className="accent-[#C8A267] w-4 h-4"
            />
            Activar envío automático vía OpenWA API
          </label>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">URL del Servidor OpenWA</label>
              <input
                value={formSettings.openwa_url || ''}
                onChange={(e) => setFormSettings({ ...formSettings, openwa_url: e.target.value })}
                placeholder="http://localhost:8002"
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#9B9080] block mb-1">API Key de OpenWA (Opcional)</label>
              <input
                type="password"
                value={formSettings.openwa_api_key || ''}
                onChange={(e) => setFormSettings({ ...formSettings, openwa_api_key: e.target.value })}
                placeholder="••••••••••••"
                className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#9B9080] block mb-1">Correo Remitente</label>
                <input
                  value={formSettings.email_from || ''}
                  onChange={(e) => setFormSettings({ ...formSettings, email_from: e.target.value })}
                  className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#9B9080] block mb-1">Alerta sin atención (horas)</label>
                <input
                  type="number"
                  min="1"
                  value={formSettings.stale_hours_threshold || '24'}
                  onChange={(e) => setFormSettings({ ...formSettings, stale_hours_threshold: e.target.value })}
                  className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {/* SMTP Real Email Gateway */}
            <div className="pt-3 border-t border-[#C8A267]/18 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#EAD2A8]">
                  <Mail className="w-3.5 h-3.5" /> Correo Saliente Real (SMTP)
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-[#DFD3C3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formSettings.smtp_enabled === 'true'}
                    onChange={(e) => setFormSettings({ ...formSettings, smtp_enabled: e.target.checked ? 'true' : 'false' })}
                    className="accent-[#C8A267] w-3.5 h-3.5"
                  />
                  Activar SMTP
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-[10px] text-[#9B9080] block mb-1">Host SMTP</label>
                  <input
                    value={formSettings.smtp_host || ''}
                    onChange={(e) => setFormSettings({ ...formSettings, smtp_host: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#9B9080] block mb-1">Puerto</label>
                  <input
                    type="number"
                    value={formSettings.smtp_port || '587'}
                    onChange={(e) => setFormSettings({ ...formSettings, smtp_port: e.target.value })}
                    placeholder="587"
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-[#9B9080] block mb-1">Usuario SMTP</label>
                  <input
                    value={formSettings.smtp_user || ''}
                    onChange={(e) => setFormSettings({ ...formSettings, smtp_user: e.target.value })}
                    placeholder="alertas@gildux.mx"
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#9B9080] block mb-1">Contraseña / App Password</label>
                  <input
                    type="password"
                    value={formSettings.smtp_pass || ''}
                    onChange={(e) => setFormSettings({ ...formSettings, smtp_pass: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleTestOpenWa}
              disabled={testingOpenWa}
              className="flex-1 min-w-[115px] py-2.5 rounded-lg text-xs font-medium border border-[#C8A267]/45 text-[#EAD2A8] hover:bg-[#C8A267]/15 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wifi className="w-3.5 h-3.5" /> {testingOpenWa ? 'Probando...' : 'Probar OpenWA'}
            </button>
            {canEditConfig && (
              <button
                type="button"
                onClick={handleTestSmtp}
                disabled={testingSmtp}
                className="flex-1 min-w-[110px] py-2.5 rounded-lg text-xs font-medium border border-[#C8A267]/24 text-[#F5EFE4] hover:bg-[#1D1813] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" /> {testingSmtp ? 'Probando...' : 'Probar SMTP'}
              </button>
            )}
            {canEditConfig ? (
              <button
                type="submit"
                disabled={saving}
                className="gildux-gradient gildux-gradient-hover flex-1 min-w-[110px] py-2.5 rounded-lg text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Guardando...' : 'Guardar'}
              </button>
            ) : (
              <div className="flex-1 py-2.5 px-2 rounded-lg bg-[#110E0B] border border-[#C8A267]/18 text-[11px] text-[#8E8375] text-center">
                Solo Admin edita
              </div>
            )}
          </div>

          {openWaResult && (
            <div
              className={`p-3 rounded-xl border text-xs leading-relaxed ${
                openWaResult.reachable
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                  : 'bg-amber-950/35 border-amber-700/50 text-amber-200'
              }`}
            >
              <div className="font-semibold">
                {openWaResult.reachable ? '✓ Servidor OpenWA en línea' : '⚠ OpenWA no responde (Respaldo WA Web activo)'}
              </div>
              <div className="text-[11px] opacity-90 mt-0.5">{openWaResult.detail}</div>
            </div>
          )}

          {smtpResult && (
            <div
              className={`p-3 rounded-xl border text-xs leading-relaxed ${
                smtpResult.reachable
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                  : 'bg-amber-950/35 border-amber-700/50 text-amber-200'
              }`}
            >
              <div className="font-semibold">
                {smtpResult.reachable ? '✓ Servidor SMTP verificado' : '⚠ SMTP no configurado / sin conexión'}
              </div>
              <div className="text-[11px] opacity-90 mt-0.5">{smtpResult.detail}</div>
            </div>
          )}
        </form>

        <div className="lg:col-span-7 gildux-card rounded-lg p-5 flex flex-col space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-[#EAD2A8]">
              Historial de Notificaciones Enviadas ({notifications.length})
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <select
                value={notifChannelFilter}
                onChange={(e) => setNotifChannelFilter(e.target.value)}
                className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2 py-1 text-[11px] text-[#F5EFE4]"
              >
                <option value="todos">Todos los canales</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Correo</option>
              </select>
              <input
                value={notifSearch}
                onChange={(e) => setNotifSearch(e.target.value)}
                placeholder="Filtrar folio o cliente..."
                className="bg-[#0D0B09] border border-[#C8A267]/24 rounded-lg px-2.5 py-1 text-[11px] text-white w-36"
              />
            </div>
          </div>
          <div className="space-y-2.5 overflow-y-auto max-h-[340px] pr-1">
            {notifications
              .filter((n) => (notifChannelFilter === 'todos' ? true : n.channel === notifChannelFilter))
              .filter((n) => {
                if (!notifSearch.trim()) return true;
                const q = notifSearch.toLowerCase();
                return (
                  (n.recipient_name || '').toLowerCase().includes(q) ||
                  (n.order_folio || '').toLowerCase().includes(q) ||
                  (n.message || '').toLowerCase().includes(q)
                );
              })
              .map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-[#14110E] border border-[#C8A267]/18 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{n.recipient_name}</span>
                      {n.order_folio && <span className="text-[#C8A267]">#{n.order_folio}</span>}
                      <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-[#1D1813] text-[#DFD3C3]">
                        {n.channel} · {n.provider}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8E8375]">{formatRelativeTime(n.created_at)}</span>
                  </div>
                  <p className="text-xs text-[#9B9080] leading-relaxed">{n.message}</p>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Customizable Message Templates Editor */}
      {Object.keys(templates).length > 0 && (
        <div className="gildux-card rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-[#EAD2A8]">
                Editor de Plantillas de Mensajes (WhatsApp / Correo)
              </div>
              <div className="text-xs text-[#9B9080] mt-0.5">
                Variables disponibles: <code className="text-[#C8A267]">{'{{cliente}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{folio}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{sucursal}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{piezas}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{dias}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{saldo}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{paqueteria}}'}</code>,{' '}
                <code className="text-[#C8A267]">{'{{guia}}'}</code>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'pedido_listo', label: 'Pedido Listo' },
                { key: 'entrega_parcial', label: 'Entrega Parcial' },
                { key: 'solicitar_tiempo', label: 'Pedir +Tiempo' },
                { key: 'recordatorio_saldo', label: 'Recordar Saldo' },
                { key: 'gracias_preferencia', label: 'Gracias' },
                { key: 'guia_envio', label: 'Guía Envío' }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSelectedTpl(t.key)}
                  className={`text-xs px-3 py-1.5 rounded-full border cursor-pointer ${
                    selectedTpl === t.key
                      ? 'gildux-gradient border-[#C8A267] text-white font-medium'
                      : 'bg-[#120F0D] border-[#C8A267]/18 text-[#9B9080] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={3}
            value={templates[selectedTpl]?.currentText || ''}
            onChange={(e) =>
              setTemplates((prev) => ({
                ...prev,
                [selectedTpl]: { ...prev[selectedTpl], currentText: e.target.value }
              }))
            }
            className="w-full bg-[#0D0B09] border border-[#C8A267]/24 rounded-xl px-3.5 py-2.5 text-xs text-white leading-relaxed focus:border-[#C8A267] focus:outline-none"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleResetTemplate}
              className="px-3.5 py-2 rounded-lg border border-[#C8A267]/24 text-xs text-[#DFD3C3] hover:text-white cursor-pointer"
            >
              Restaurar predeterminada
            </button>
            <button
              type="button"
              disabled={savingTpl}
              onClick={handleSaveTemplate}
              className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> {savingTpl ? 'Guardando...' : 'Guardar Plantilla'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
