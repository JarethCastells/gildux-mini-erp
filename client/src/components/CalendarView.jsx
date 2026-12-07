import React, { useState, useMemo } from 'react';
import { Calendar as CalIcon, ChevronLeft, ChevronRight, Plus, Clock, MapPin, CheckCircle2, X } from 'lucide-react';
import { api, ORDER_STATUS_META } from '../lib/api.js';

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export function CalendarView({
  orders,
  appointments,
  branches,
  activeBranchId,
  onSelectOrder,
  onAppointmentAdded,
  onAppointmentUpdated,
  onNotifyToast
}) {
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [showNewAppt, setShowNewAppt] = useState(false);
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    branch_id: activeBranchId || 'plaza-el-puente',
    date: todayIso,
    time_slot: '11:00',
    service_interest: 'Valoración y recepción de piezas',
    notes: ''
  });

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function shiftMonth(delta) {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  }

  const dayOrders = orders.filter((o) => o.due_date === selectedDate);
  const dayAppointments = appointments.filter((a) => a.date === selectedDate);

  async function handleCreateAppointment(e) {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.customer_phone.trim()) return;
    try {
      const created = await api.createAppointment({ ...form, date: form.date || selectedDate });
      onAppointmentAdded(created);
      setShowNewAppt(false);
      setSelectedDate(created.date);
      setForm({
        customer_name: '',
        customer_phone: '',
        branch_id: activeBranchId || 'plaza-el-puente',
        date: selectedDate,
        time_slot: '11:00',
        service_interest: 'Valoración y recepción de piezas',
        notes: ''
      });
      onNotifyToast(`Cita agendada para ${created.customer_name} el ${created.date} (${created.time_slot}).`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  async function markAppointmentStatus(appt, status) {
    try {
      const updated = await api.updateAppointment(appt.id, { status });
      onAppointmentUpdated(updated);
      onNotifyToast(`Cita de ${appt.customer_name} marcada como ${status}.`);
    } catch (err) {
      onNotifyToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-gildux text-2xl text-white tracking-wide">
            Calendario de Entregas y Citas en Sucursal
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Agenda visual de fechas promesa de entrega y citas de recepción en las 3 sucursales de Querétaro.
          </p>
        </div>

        <button
          onClick={() => {
            setForm((f) => ({ ...f, date: selectedDate }));
            setShowNewAppt((v) => !v);
          }}
          className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
        >
          {showNewAppt ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showNewAppt ? 'Cerrar' : 'Agendar Cita'}
        </button>
      </div>

      {showNewAppt && (
        <form onSubmit={handleCreateAppointment} className="gildux-card rounded-2xl p-5 space-y-4">
          <div className="text-xs uppercase tracking-[0.18em] text-[#C6A36C] font-medium">
            Nueva Cita de Recepción / Valoración
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Nombre del cliente *"
              value={form.customer_name}
              onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              className="bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <input
              required
              placeholder="WhatsApp / Teléfono *"
              value={form.customer_phone}
              onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
              className="bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <select
              value={form.branch_id}
              onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
              className="bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.short_name}</option>
              ))}
            </select>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <input
              type="time"
              value={form.time_slot}
              onChange={(e) => setForm({ ...form, time_slot: e.target.value })}
              className="bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <input
              placeholder="Servicio / Piezas"
              value={form.service_interest}
              onChange={(e) => setForm({ ...form, service_interest: e.target.value })}
              className="bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="flex gap-3">
            <input
              placeholder="Notas adicionales..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="flex-1 bg-[#101010] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="gildux-gradient gildux-gradient-hover px-5 py-2 rounded-lg text-xs font-medium text-white cursor-pointer">
              Confirmar Cita
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Calendar Grid */}
        <div className="lg:col-span-8 gildux-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-serif-gildux text-lg text-[#E3C492]">
              <CalIcon className="w-4 h-4" />
              {MONTHS_ES[viewMonth]} {viewYear}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setViewYear(today.getFullYear());
                  setViewMonth(today.getMonth());
                  setSelectedDate(todayIso);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
              >
                Hoy
              </button>
              <button
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] uppercase tracking-wider text-zinc-500">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-20 rounded-xl bg-[#121212]/40" />;
              const cOrders = orders.filter((o) => o.due_date === cell.iso);
              const cAppts = appointments.filter((a) => a.date === cell.iso);
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-20 rounded-xl p-2 border text-left flex flex-col justify-between transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#A8844F]/20 border-[#A8844F]'
                      : isToday
                      ? 'bg-[#191713] border-[#A8844F]/45'
                      : 'bg-[#151515] border-zinc-800/80 hover:border-zinc-700'
                  }`}
                >
                  <span className={`text-xs font-semibold ${isToday ? 'text-[#E3C492]' : 'text-zinc-300'}`}>
                    {cell.day}
                  </span>
                  <div className="space-y-0.5 overflow-hidden">
                    {cOrders.length > 0 && (
                      <div className="text-[10px] px-1.5 py-0.5 rounded bg-[#A8844F]/25 text-[#F0D5A8] truncate">
                        {cOrders.length} entrega{cOrders.length > 1 ? 's' : ''}
                      </div>
                    )}
                    {cAppts.length > 0 && (
                      <div className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950/80 text-sky-300 truncate">
                        {cAppts.length} cita{cAppts.length > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details */}
        <div className="lg:col-span-4 gildux-card rounded-2xl p-5 space-y-5 h-fit">
          <div className="border-b border-zinc-800 pb-3">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#C6A36C]">Agenda del Día</div>
            <div className="font-serif-gildux text-xl text-white mt-0.5">{selectedDate}</div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-zinc-400">Entregas Promesa ({dayOrders.length})</div>
            {dayOrders.length === 0 ? (
              <div className="text-xs text-zinc-600 py-2">Sin entregas programadas este día.</div>
            ) : (
              dayOrders.map((o) => {
                const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
                return (
                  <div
                    key={o.id}
                    onClick={() => onSelectOrder(o)}
                    className="p-3 rounded-xl bg-[#161616] border border-zinc-800 hover:border-[#A8844F] transition cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E3C492]">#{o.folio} · {o.customer_name}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${meta.badge}`}>{meta.label}</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 flex items-center gap-2">
                      <MapPin className="w-3 h-3 text-[#A8844F]" /> {o.pickup_branch_name} · {o.metrics.pending_items} pendiente(s)
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-2.5 pt-2 border-t border-zinc-800">
            <div className="text-xs font-medium text-zinc-400">Citas en Sucursal ({dayAppointments.length})</div>
            {dayAppointments.length === 0 ? (
              <div className="text-xs text-zinc-600 py-2">Sin citas agendadas este día.</div>
            ) : (
              dayAppointments.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-[#161616] border border-zinc-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{a.customer_name}</span>
                    <span className="text-[#E3C492] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {a.time_slot}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400">{a.service_interest}</div>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-zinc-500">{a.branch_name}</span>
                    {a.status !== 'atendida' ? (
                      <button
                        onClick={() => markAppointmentStatus(a, 'atendida')}
                        className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Marcar atendida
                      </button>
                    ) : (
                      <span className="text-emerald-400">✓ Atendida</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
