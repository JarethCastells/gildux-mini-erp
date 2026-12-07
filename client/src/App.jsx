import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Wrench,
  BellRing,
  Bell,
  MessageSquare,
  Store,
  Globe,
  Plus,
  Search,
  Radio,
  AlertTriangle,
  Truck,
  ShoppingBag,
  BarChart3,
  Users,
  ShieldCheck,
  CalendarDays,
  Wallet,
  Gem,
  Download,
  Menu,
  X,
  Lock,
  Settings,
  LogOut
} from 'lucide-react';
import { GilduxLogo } from './components/GilduxLogo.jsx';
import { LoginView } from './components/LoginView.jsx';
import { DashboardView } from './components/DashboardView.jsx';
import { OrderDetailModal } from './components/OrderDetailModal.jsx';
import { NewOrderModal } from './components/NewOrderModal.jsx';

const SettingsView = lazy(() => import('./components/SettingsView.jsx').then((m) => ({ default: m.SettingsView })));
const WorkshopBoard = lazy(() => import('./components/WorkshopBoard.jsx').then((m) => ({ default: m.WorkshopBoard })));
const AlertsNotificationsView = lazy(() => import('./components/AlertsNotificationsView.jsx').then((m) => ({ default: m.AlertsNotificationsView })));
const BranchChatView = lazy(() => import('./components/BranchChatView.jsx').then((m) => ({ default: m.BranchChatView })));
const BranchesView = lazy(() => import('./components/BranchesView.jsx').then((m) => ({ default: m.BranchesView })));
const ShipmentsView = lazy(() => import('./components/ShipmentsView.jsx').then((m) => ({ default: m.ShipmentsView })));
const LedernovPosView = lazy(() => import('./components/LedernovPosView.jsx').then((m) => ({ default: m.LedernovPosView })));
const ReportsView = lazy(() => import('./components/ReportsView.jsx').then((m) => ({ default: m.ReportsView })));
const CustomersCrmView = lazy(() => import('./components/CustomersCrmView.jsx').then((m) => ({ default: m.CustomersCrmView })));
const AuditLogView = lazy(() => import('./components/AuditLogView.jsx').then((m) => ({ default: m.AuditLogView })));
const CalendarView = lazy(() => import('./components/CalendarView.jsx').then((m) => ({ default: m.CalendarView })));
const CashRegisterView = lazy(() => import('./components/CashRegisterView.jsx').then((m) => ({ default: m.CashRegisterView })));
const PreLovedView = lazy(() => import('./components/PreLovedView.jsx').then((m) => ({ default: m.PreLovedView })));
const CustomerPortalView = lazy(() => import('./components/CustomerPortalView.jsx').then((m) => ({ default: m.CustomerPortalView })));
import { api, setActorContext, playChime, ORDER_STATUS_META, formatCurrency, formatRelativeTime } from './lib/api.js';
import { getPermissions, getRoleMeta } from './lib/permissions.js';

export default function App() {
  const initialTrackFolio = new URLSearchParams(window.location.search).get('track') || '';
  const [mode, setMode] = useState(initialTrackFolio ? 'portal' : 'erp'); // 'erp' | 'portal'
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('gildux_token') || '');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeBranchId, setActiveBranchId] = useState('juriquilla');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);

  const [branches, setBranches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [settings, setSettings] = useState({});
  const [shipments, setShipments] = useState([]);
  const [workerStatus, setWorkerStatus] = useState(null);
  const [products, setProducts] = useState([]);
  const [productSales, setProductSales] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [prelovedItems, setPrelovedItems] = useState([]);
  const [transfers, setTransfers] = useState([]);

  const [wsConnected, setWsConnected] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [branchFilter, setBranchFilter] = useState('todas');
  const [priorityFilter, setPriorityFilter] = useState('todas');

  // Preferences managed from SettingsView (persisted in localStorage)
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('gildux_sound') !== 'false');
  const [toastsEnabled, setToastsEnabled] = useState(() => localStorage.getItem('gildux_toasts') !== 'false');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [liveFeed, setLiveFeed] = useState([]);
  const [toasts, setToasts] = useState([]);

  const wsRef = useRef(null);
  const searchInputRef = useRef(null);
  const notifRef = useRef(null);
  const activeTabRef = useRef(activeTab);
  const soundEnabledRef = useRef(soundEnabled);
  const toastsEnabledRef = useRef(toastsEnabled);

  const activeRole = currentUser?.role || 'administrador';
  const permissions = getPermissions(activeRole);
  const roleMeta = getRoleMeta(activeRole);
  const effectiveBranchId = permissions.canSwitchBranch
    ? activeBranchId
    : currentUser?.branch_id || permissions.lockedBranchId || activeBranchId;

  const pushToast = useCallback((message, type = 'info') => {
    if (!toastsEnabledRef.current && type !== 'error') return;
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  function handleToggleSound(val) {
    setSoundEnabled(val);
    localStorage.setItem('gildux_sound', String(val));
  }

  function handleToggleToasts(val) {
    setToastsEnabled(val);
    localStorage.setItem('gildux_toasts', String(val));
  }

  // Restore existing session on mount
  useEffect(() => {
    api.getBranches().then(setBranches).catch(() => {});
    const savedToken = localStorage.getItem('gildux_token');
    if (!savedToken) {
      setAuthChecking(false);
      return;
    }
    api
      .getMe(savedToken)
      .then(({ user }) => {
        setAuthToken(savedToken);
        setCurrentUser(user);
        setActiveBranchId(user.branch_id);
        setActorContext(user.role, user.branch_id, user.name, savedToken);
      })
      .catch(() => {
        localStorage.removeItem('gildux_token');
        setAuthToken('');
        setCurrentUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  function handleAuthenticated({ token, user }) {
    localStorage.setItem('gildux_token', token);
    setAuthToken(token);
    setCurrentUser(user);
    setActiveBranchId(user.branch_id);
    setActiveTab('dashboard');
    setActorContext(user.role, user.branch_id, user.name, token);
    setMode('erp');
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    localStorage.removeItem('gildux_token');
    setAuthToken('');
    setCurrentUser(null);
    setActorContext('administrador', 'juriquilla', '', '');
    setMobileMenuOpen(false);
    setNotifPopoverOpen(false);
  }

  // Close notification popover on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifPopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Ensure activeTab is permitted for logged-in role
  useEffect(() => {
    if (currentUser && !permissions.allowedTabs.includes(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [currentUser, permissions.allowedTabs, activeTab]);

  useEffect(() => {
    function onKeyDown(e) {
      const tag = (e.target?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'Escape') {
        setSelectedOrderId(null);
        setShowNewOrder(false);
        setMobileMenuOpen(false);
        setNotifPopoverOpen(false);
        return;
      }
      if (!currentUser) return;
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (permissions.canCreateOrder) {
          setShowNewOrder(true);
        } else {
          pushToast('Tu rol actual no tiene permiso para crear nuevos pedidos.', 'error');
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentUser, permissions.canCreateOrder, pushToast]);

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (activeTab === 'chat') setUnreadChatCount(0);
  }, [activeTab]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    toastsEnabledRef.current = toastsEnabled;
  }, [toastsEnabled]);

  const loadAll = useCallback(async () => {
    if (!currentUser) return;
    try {
      const [b, o, a, n, c, s, sh, wsSt, prods, sales, audit, appts, plv, tr] = await Promise.all([
        api.getBranches(),
        api.getOrders(),
        api.getAlerts(),
        api.getNotifications(),
        api.getChat(),
        api.getSettings(),
        api.getShipments(),
        api.getWorkerStatus(),
        api.getProducts(),
        api.getProductSales(),
        api.getAuditLogs(),
        api.getAppointments(),
        api.getPreLoved(),
        api.getTransfers()
      ]);
      setBranches(b);
      setOrders(o);
      setAlerts(a);
      setNotifications(n);
      setChatMessages(c);
      setSettings(s);
      setShipments(sh);
      setWorkerStatus(wsSt);
      setProducts(prods);
      setProductSales(sales);
      setAuditLogs(audit);
      setAppointments(appts);
      setPrelovedItems(plv);
      setTransfers(tr);
    } catch (err) {
      pushToast(`Error cargando datos: ${err.message}`, 'error');
    }
  }, [currentUser, pushToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Real-time WebSocket connection across all branches
  useEffect(() => {
    if (!currentUser) return;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${proto}://${window.location.host}/ws`;
    let reconnectTimer;

    function connect() {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        ws.send(JSON.stringify({ type: 'presence:branch', branchId: effectiveBranchId }));
      };

      ws.onclose = () => {
        setWsConnected(false);
        reconnectTimer = setTimeout(connect, 2500);
      };

      ws.onmessage = (event) => {
        try {
          const { type, payload } = JSON.parse(event.data);
          if (type === 'order:created') {
            setOrders((prev) => [payload, ...prev.filter((o) => o.id !== payload.id)]);
            api.getBranches().then(setBranches).catch(() => {});
            setLiveFeed((prev) => [
              {
                id: `ord-${payload.id}-${Date.now()}`,
                title: `Nuevo pedido #${payload.folio}`,
                detail: `${payload.customer_name} · ${payload.origin_branch_name}`,
                orderId: payload.id,
                timestamp: new Date().toISOString()
              },
              ...prev.slice(0, 9)
            ]);
            if (soundEnabledRef.current) playChime('order');
            pushToast(`Nuevo pedido #${payload.folio} (${payload.origin_branch_name})`);
          } else if (type === 'order:updated') {
            setOrders((prev) => prev.map((o) => (o.id === payload.id ? payload : o)));
            api.getBranches().then(setBranches).catch(() => {});
          } else if (type === 'alerts:refresh') {
            setAlerts(payload);
          } else if (type === 'notification:sent') {
            setNotifications((prev) => [payload, ...prev]);
          } else if (type === 'chat:message') {
            setChatMessages((prev) => (prev.some((m) => m.id === payload.id) ? prev : [...prev, payload]));
            if (activeTabRef.current !== 'chat') {
              setUnreadChatCount((c) => c + 1);
              setLiveFeed((prev) => [
                {
                  id: `chat-${payload.id}`,
                  title: `Mensaje de ${payload.branch_name}`,
                  detail: `${payload.sender_name}: ${payload.message}`,
                  goTab: 'chat',
                  timestamp: payload.created_at
                },
                ...prev.slice(0, 9)
              ]);
              if (soundEnabledRef.current) playChime('chat');
            }
          } else if (type === 'branch:updated' || type === 'presence:update') {
            api.getBranches().then(setBranches).catch(() => {});
          } else if (type === 'settings:updated') {
            setSettings(payload);
          } else if (type === 'shipment:created') {
            setShipments((prev) => [payload, ...prev.filter((x) => x.id !== payload.id)]);
          } else if (type === 'shipment:updated') {
            setShipments((prev) => prev.map((x) => (x.id === payload.id ? payload : x)));
          } else if (type === 'worker:status') {
            setWorkerStatus(payload);
          } else if (type === 'products:updated') {
            setProducts((prev) => prev.map((p) => (p.id === payload.id ? payload : p)));
          } else if (type === 'sale:created') {
            setProductSales((prev) => [payload, ...prev.filter((x) => x.id !== payload.id)]);
          } else if (type === 'audit:new') {
            setAuditLogs((prev) => [payload, ...prev.filter((x) => x.id !== payload.id)].slice(0, 120));
          } else if (type === 'appointment:created') {
            setAppointments((prev) => [...prev.filter((x) => x.id !== payload.id), payload]);
          } else if (type === 'appointment:updated') {
            setAppointments((prev) => prev.map((x) => (x.id === payload.id ? payload : x)));
          } else if (type === 'preloved:updated') {
            setPrelovedItems((prev) => {
              const exists = prev.some((x) => x.id === payload.id);
              return exists ? prev.map((x) => (x.id === payload.id ? payload : x)) : [payload, ...prev];
            });
          } else if (type === 'transfers:refresh') {
            setTransfers(payload);
          }
        } catch {
          // ignore
        }
      };
    }

    connect();
    return () => {
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [currentUser, pushToast]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!currentUser) return;
    setActorContext(activeRole, effectiveBranchId, currentUser.name, authToken);
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'presence:branch', branchId: effectiveBranchId }));
    }
  }, [currentUser, effectiveBranchId, activeRole, authToken]);

  // Public Customer Portal (accessible with or without login)
  if (mode === 'portal') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0B0A09] flex items-center justify-center text-xs text-[#9D9384]">Cargando Portal del Cliente...</div>}>
        <CustomerPortalView
          branches={branches}
          initialFolio={initialTrackFolio}
          onBackToErp={() => {
            if (window.location.search) {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setMode('erp');
          }}
          onNotifyToast={pushToast}
        />
      </Suspense>
    );
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#181818] flex flex-col items-center justify-center gap-4 text-zinc-400">
        <GilduxLogo />
        <div className="text-xs tracking-widest uppercase">Verificando sesión...</div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onAuthenticated={handleAuthenticated} onOpenPortal={() => setMode('portal')} />;
  }

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || null;

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'todos' && o.status !== statusFilter) return false;
    if (priorityFilter !== 'todas' && o.priority !== priorityFilter) return false;
    if (
      branchFilter !== 'todas' &&
      o.origin_branch_id !== branchFilter &&
      o.pickup_branch_id !== branchFilter &&
      !o.items.some((i) => i.current_branch_id === branchFilter && i.status !== 'entregado')
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        o.folio.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        o.items.some((i) => i.item_name.toLowerCase().includes(q) || i.brand.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const openOrdersCount = orders.filter((o) => o.status === 'abierto' || o.status === 'entrega_parcial').length;
  const inWorkshopItems = orders.reduce(
    (sum, o) => sum + o.items.filter((i) => i.status === 'en_taller').length,
    0
  );
  const urgentAlertsCount = alerts.filter((a) => a.severity === 'critica' || a.severity === 'alta').length;
  const activeShipmentsCount = shipments.filter((s) => s.status !== 'entregado_cliente').length;
  const totalNotifCount = alerts.length + unreadChatCount;

  const navGroups = [
    {
      title: 'Operación Diaria',
      items: [
        { key: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
        { key: 'orders', label: 'Pedidos & Tickets', icon: ClipboardList, badge: openOrdersCount },
        { key: 'workshop', label: 'Taller & Logística', icon: Wrench, badge: inWorkshopItems },
        { key: 'calendar', label: 'Calendario & Citas', icon: CalendarDays },
        { key: 'shipments', label: 'Envíos Nacionales', icon: Truck, badge: activeShipmentsCount }
      ]
    },
    {
      title: 'Comercial & Clientes',
      items: [
        { key: 'alerts', label: 'Alertas & OpenWA', icon: BellRing, badge: alerts.length, alertBadge: urgentAlertsCount > 0 },
        { key: 'customers', label: 'Clientes CRM', icon: Users },
        { key: 'pos', label: 'Tienda Ledernov', icon: ShoppingBag },
        { key: 'preloved', label: 'Boutique PreLoved', icon: Gem }
      ]
    },
    {
      title: 'Dirección & Sistema',
      items: [
        { key: 'cash', label: 'Corte de Caja', icon: Wallet },
        { key: 'reports', label: 'Reportes', icon: BarChart3 },
        { key: 'audit', label: 'Auditoría', icon: ShieldCheck },
        { key: 'chat', label: 'Chat Sucursales', icon: MessageSquare, badge: unreadChatCount, alertBadge: unreadChatCount > 0 },
        { key: 'branches', label: 'Sucursales (3)', icon: Store },
        { key: 'settings', label: 'Configuración', icon: Settings }
      ]
    }
  ]
    .map((group) => ({
      ...group,
      items: group.items.filter((it) => permissions.allowedTabs.includes(it.key))
    }))
    .filter((group) => group.items.length > 0);

  function selectTab(key) {
    setActiveTab(key);
    setMobileMenuOpen(false);
    setNotifPopoverOpen(false);
  }

  function renderSidebarContent() {
    return (
      <>
        <div className="p-5 border-b border-zinc-800/80 space-y-3.5">
          <div className="flex items-center justify-between">
            <GilduxLogo compact />
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div>
            <label className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 flex items-center justify-between mb-1">
              <span>Sucursal activa</span>
              {!permissions.canSwitchBranch && (
                <span className="text-[#C6A36C] flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" /> Asignada
                </span>
              )}
            </label>
            <select
              disabled={!permissions.canSwitchBranch}
              value={effectiveBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="w-full bg-[#1A1A1A] disabled:opacity-75 border border-[#A8844F]/35 rounded-xl px-3 py-2 text-xs text-[#E3C492] font-medium focus:outline-none"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.short_name} {b.has_workshop ? '★' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="p-3 space-y-4 overflow-y-auto flex-1">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-medium">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => selectTab(item.key)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-[13px] transition whitespace-nowrap cursor-pointer border ${
                      active
                        ? 'bg-[#1D1812] border-[#C9A46A]/45 text-[#F4EFE6] font-semibold shadow-sm'
                        : 'border-transparent text-[#9D9384] hover:text-[#F4EFE6] hover:bg-[#161310]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C9A46A]' : ''}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge > 0 && (
                      <span
                        className={`text-[10px] font-mono-gildux px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                          item.alertBadge
                            ? 'bg-rose-600 text-white'
                            : active
                            ? 'bg-[#C9A46A] text-[#0E0C0A]'
                            : 'bg-[#211D18] text-[#C9A46A]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Authenticated User Footer */}
        <div className="p-3.5 border-t border-zinc-800/80 space-y-2.5 shrink-0 bg-[#0d0d0d]">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{currentUser.name}</div>
              <div className="text-[10px] text-[#C6A36C] truncate">{roleMeta.shortLabel} · {currentUser.branch_name}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="p-2 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-950/50 transition cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => {
              setMobileMenuOpen(false);
              setMode('portal');
            }}
            className="w-full py-2 px-3 rounded-xl border border-[#A8844F]/40 bg-[#A8844F]/10 hover:bg-[#A8844F]/20 text-xs text-[#E3C492] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" /> Portal del Cliente
          </button>

          <div className="flex items-center justify-between text-[10px] px-1">
            <span className="text-zinc-500">Tiempo Real</span>
            <span className={`flex items-center gap-1 ${wsConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
              <Radio className={`w-3 h-3 ${wsConnected ? 'animate-pulse' : ''}`} />
              {wsConnected ? 'Conectado' : 'Reconectando'}
            </span>
          </div>
        </div>
      </>
    );
  }

  const mobileQuickTabs = [
    { key: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
    { key: 'orders', label: 'Pedidos', icon: ClipboardList, badge: openOrdersCount },
    permissions.allowedTabs.includes('workshop')
      ? { key: 'workshop', label: 'Taller', icon: Wrench, badge: inWorkshopItems }
      : { key: 'calendar', label: 'Citas', icon: CalendarDays },
    { key: 'chat', label: 'Chat', icon: MessageSquare, badge: unreadChatCount }
  ];

  return (
    <div className="min-h-screen bg-[#0B0A09] text-[#F4EFE6] flex flex-col lg:flex-row">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex lg:w-72 bg-[#0F0D0B] border-r border-[#C9A46A]/18 flex-col shrink-0 h-screen sticky top-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 bg-black/80 backdrop-blur-xs" />
          <aside className="relative z-10 w-[82vw] max-w-xs bg-[#0F0D0B] border-r border-[#C9A46A]/28 flex flex-col h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Adaptive Top bar (Sound replaced by Notification Center Bell!) */}
        <header className="h-16 px-3 sm:px-6 border-b border-[#C9A46A]/14 bg-[#0F0D0B]/88 backdrop-blur-md sticky top-0 z-20 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 rounded-xl bg-[#111111] border border-zinc-800 text-zinc-200 hover:border-[#A8844F] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 max-w-md min-w-0">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'orders' && e.target.value.trim()) setActiveTab('orders');
                }}
                placeholder="Buscar folio, cliente o prenda..."
                className="w-full bg-[#0f0f0f] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-[#A8844F] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Notification Center Bell & Popover */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifPopoverOpen((v) => !v)}
                aria-label="Abrir notificaciones"
                title="Centro de Notificaciones"
                className={`relative p-2 rounded-xl border transition cursor-pointer ${
                  notifPopoverOpen
                    ? 'border-[#A8844F] bg-[#A8844F]/20 text-[#E3C492]'
                    : 'border-zinc-800 bg-[#111111] text-zinc-200 hover:border-[#A8844F]/50'
                }`}
              >
                <Bell className="w-4 h-4" />
                {totalNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center shadow">
                    {totalNotifCount > 9 ? '9+' : totalNotifCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-12 w-[calc(100vw-24px)] sm:w-96 max-h-[75vh] bg-[#131313] border border-[#A8844F]/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col z-40">
                  <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between bg-[#0f0f0f]">
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E3C492]">
                      Notificaciones ({totalNotifCount})
                    </div>
                    <button
                      onClick={() => selectTab('settings')}
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" /> Sonido / Ajustes
                    </button>
                  </div>

                  <div className="overflow-y-auto p-3 space-y-2.5">
                    {liveFeed.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => {
                          if (ev.orderId) setSelectedOrderId(ev.orderId);
                          if (ev.goTab) selectTab(ev.goTab);
                          setNotifPopoverOpen(false);
                        }}
                        className="p-3 rounded-xl bg-[#A8844F]/12 border border-[#A8844F]/35 hover:border-[#A8844F] transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#F0D5A8]">{ev.title}</span>
                          <span className="text-[10px] text-zinc-400">{formatRelativeTime(ev.timestamp)}</span>
                        </div>
                        <div className="text-[11px] text-zinc-300 mt-0.5 line-clamp-2">{ev.detail}</div>
                      </div>
                    ))}

                    {alerts.length === 0 && liveFeed.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500">
                        Sin notificaciones pendientes.
                      </div>
                    ) : (
                      alerts.map((a) => {
                        const ord = orders.find((o) => o.id === a.orderId);
                        return (
                          <div
                            key={a.id}
                            onClick={() => {
                              if (ord) setSelectedOrderId(ord.id);
                              setNotifPopoverOpen(false);
                            }}
                            className="p-3 rounded-xl bg-[#181818] border border-zinc-800 hover:border-[#A8844F]/50 transition cursor-pointer space-y-1"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                              <AlertTriangle
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  a.severity === 'critica'
                                    ? 'text-rose-400'
                                    : a.severity === 'info'
                                    ? 'text-emerald-400'
                                    : 'text-amber-400'
                                }`}
                              />
                              <span className="truncate">{a.title}</span>
                            </div>
                            <p className="text-[11px] text-zinc-400 line-clamp-2">{a.message}</p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {permissions.allowedTabs.includes('alerts') && (
                    <div className="p-2.5 border-t border-zinc-800 bg-[#0f0f0f]">
                      <button
                        onClick={() => selectTab('alerts')}
                        className="w-full py-2 rounded-xl text-xs font-medium text-[#E3C492] hover:bg-[#A8844F]/15 transition cursor-pointer"
                      >
                        Abrir Centro de Alertas & OpenWA →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {permissions.canCreateOrder && (
              <button
                onClick={() => setShowNewOrder(true)}
                title="Crear nuevo pedido (Alt+N)"
                className="gildux-gradient gildux-gradient-hover px-3 sm:px-4 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 shadow-lg cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Nuevo Pedido</span>
              </button>
            )}
          </div>
        </header>

        <main className="p-4 sm:p-6 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto flex-1">
          <Suspense fallback={<div className="py-16 text-center text-xs text-[#9D9384]">Cargando módulo...</div>}>
          {activeTab === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              branches={branches}
              orders={orders}
              alerts={alerts}
              permissions={permissions}
              wsConnected={wsConnected}
              onNavigate={selectTab}
              onSelectOrder={setSelectedOrderId}
              onNewOrder={() => setShowNewOrder(true)}
              onOpenPortal={() => setMode('portal')}
            />
          )}

          {/* ORDERS LIST (Responsive Cards on Mobile + Table on Desktop) */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                <div>
                  <h1 className="font-serif-gildux text-xl sm:text-2xl text-white tracking-wide">
                    Pedidos y Tickets Multi-Prenda
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                    Toca cualquier ticket para ver sus prendas, ubicación por sucursal y entregas parciales.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="bg-[#141414] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200"
                  >
                    <option value="todos">Todos los estatus</option>
                    <option value="abierto">Abiertos</option>
                    <option value="entrega_parcial">Entrega Parcial</option>
                    <option value="cerrado">Cerrados</option>
                  </select>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="bg-[#141414] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200"
                  >
                    <option value="todas">Todas las sucursales</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.short_name}</option>
                    ))}
                  </select>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="bg-[#141414] border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200"
                  >
                    <option value="todas">Prioridad: Todas</option>
                    <option value="vip">VIP</option>
                    <option value="urgente">Urgente</option>
                    <option value="normal">Normal</option>
                  </select>
                  <button
                    onClick={() => {
                      const rows = [
                        ['Folio', 'Cliente', 'Telefono', 'Prioridad', 'Sucursal Origen', 'Fecha Entrega', 'Estatus', 'Articulos', 'Entregados', 'Total', 'Pagado'],
                        ...filteredOrders.map((o) => [
                          o.folio,
                          o.customer_name,
                          o.customer_phone,
                          o.priority,
                          o.origin_branch_name,
                          o.due_date,
                          o.status,
                          o.metrics.total_items,
                          o.metrics.delivered_items,
                          o.total_amount,
                          o.paid_amount
                        ])
                      ];
                      const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
                      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `gildux-pedidos-${new Date().toISOString().slice(0, 10)}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      pushToast(`Exportados ${filteredOrders.length} pedido(s) a CSV.`);
                    }}
                    className="px-3 py-2 rounded-xl border border-[#A8844F]/45 text-xs text-[#E3C492] hover:bg-[#A8844F]/15 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
              </div>

              {/* Mobile Card View (< md) */}
              <div className="md:hidden space-y-3">
                {filteredOrders.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
                  return (
                    <div
                      key={o.id}
                      onClick={() => setSelectedOrderId(o.id)}
                      className="gildux-card rounded-2xl p-4 space-y-2.5 active:scale-[0.99] transition cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#E3C492]">#{o.folio}</span>
                            {o.priority !== 'normal' && (
                              <span
                                className={`text-[10px] uppercase px-1.5 py-0.5 rounded font-semibold ${
                                  o.priority === 'vip' ? 'bg-[#A8844F]/25 text-[#F0D5A8]' : 'bg-rose-950/80 text-rose-300'
                                }`}
                              >
                                {o.priority}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-medium text-white mt-0.5">{o.customer_name}</div>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </div>

                      <div className="text-xs text-zinc-300 line-clamp-2">
                        {o.items.map((i) => i.item_name).join(' · ')}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-2 border-t border-zinc-800/80">
                        <span>{o.origin_branch_name} · {o.due_date}</span>
                        <span className="font-semibold text-white">
                          {o.metrics.delivered_items}/{o.metrics.total_items} · {formatCurrency(o.total_amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View (md+) */}
              <div className="hidden md:block gildux-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#121212] border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                      <tr>
                        <th className="px-4 py-3">Folio</th>
                        <th className="px-4 py-3">Cliente</th>
                        <th className="px-4 py-3">Artículos & Ubicación</th>
                        <th className="px-4 py-3">Sucursal Origen</th>
                        <th className="px-4 py-3">Fecha Entrega</th>
                        <th className="px-4 py-3">Estatus Ticket</th>
                        <th className="px-4 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {filteredOrders.map((o) => {
                        const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
                        return (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrderId(o.id)}
                            className="hover:bg-[#A8844F]/10 transition cursor-pointer"
                          >
                            <td className="px-4 py-3.5 font-semibold text-[#E3C492] whitespace-nowrap">
                              <div>#{o.folio}</div>
                              {o.priority !== 'normal' && (
                                <span
                                  className={`inline-block mt-0.5 text-[10px] uppercase px-1.5 py-0.5 rounded font-semibold ${
                                    o.priority === 'vip'
                                      ? 'bg-[#A8844F]/25 text-[#F0D5A8]'
                                      : 'bg-rose-950/80 text-rose-300'
                                  }`}
                                >
                                  {o.priority}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-medium text-white">{o.customer_name}</div>
                              <div className="text-xs text-zinc-500">{o.customer_phone}</div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="text-xs text-zinc-200">
                                {o.items.map((i) => i.item_name).join(' · ')}
                              </div>
                              <div className="text-[11px] text-[#C6A36C] mt-0.5">
                                {o.metrics.delivered_items} de {o.metrics.total_items} entregadas
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-zinc-300">{o.origin_branch_name}</td>
                            <td className="px-4 py-3.5 text-xs text-zinc-300 whitespace-nowrap">{o.due_date}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className={`text-[11px] px-2.5 py-1 rounded-full border ${meta.badge}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-white whitespace-nowrap">
                              {formatCurrency(o.total_amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'workshop' && (
            <WorkshopBoard
              orders={orders}
              branches={branches}
              transfers={transfers}
              activeBranchId={effectiveBranchId}
              permissions={permissions}
              onSelectOrder={(o) => setSelectedOrderId(o.id)}
              onOrderUpdated={(updated) => setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))}
              onTransfersUpdated={setTransfers}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              orders={orders}
              appointments={appointments}
              branches={branches}
              activeBranchId={effectiveBranchId}
              onSelectOrder={(o) => setSelectedOrderId(o.id)}
              onAppointmentAdded={(created) => setAppointments((prev) => [...prev.filter((x) => x.id !== created.id), created])}
              onAppointmentUpdated={(updated) => setAppointments((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'shipments' && (
            <ShipmentsView
              shipments={shipments}
              orders={orders}
              onShipmentAdded={(created) => setShipments((prev) => [created, ...prev.filter((x) => x.id !== created.id)])}
              onShipmentUpdated={(updated) => setShipments((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsNotificationsView
              alerts={alerts}
              notifications={notifications}
              orders={orders}
              settings={settings}
              workerStatus={workerStatus}
              permissions={permissions}
              onSelectOrder={(o) => setSelectedOrderId(o.id)}
              onSettingsUpdated={setSettings}
              onWorkerScanned={({ alerts: nextAlerts, worker }) => {
                setAlerts(nextAlerts);
                setWorkerStatus(worker);
              }}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersCrmView
              orders={orders}
              onSelectOrder={(o) => setSelectedOrderId(o.id)}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'pos' && (
            <LedernovPosView
              products={products}
              sales={productSales}
              orders={orders}
              activeBranchId={effectiveBranchId}
              branches={branches}
              permissions={permissions}
              onProductUpdated={(updated) => setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))}
              onSaleCreated={(sale) => setProductSales((prev) => [sale, ...prev.filter((x) => x.id !== sale.id)])}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'preloved' && (
            <PreLovedView
              items={prelovedItems}
              branches={branches}
              activeBranchId={effectiveBranchId}
              onItemAdded={(created) => setPrelovedItems((prev) => [created, ...prev.filter((x) => x.id !== created.id)])}
              onItemUpdated={(updated) => setPrelovedItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'cash' && (
            <CashRegisterView
              branches={branches}
              activeBranchId={effectiveBranchId}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'reports' && <ReportsView onNotifyToast={pushToast} />}

          {activeTab === 'audit' && <AuditLogView logs={auditLogs} branches={branches} permissions={permissions} />}

          {activeTab === 'chat' && (
            <BranchChatView
              messages={chatMessages}
              branches={branches}
              activeBranchId={effectiveBranchId}
              orders={orders}
              onSelectOrder={(o) => setSelectedOrderId(o.id)}
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'branches' && (
            <BranchesView
              branches={branches}
              permissions={permissions}
              onBranchUpdated={(updated) =>
                setBranches((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)))
              }
              onNotifyToast={pushToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              branches={branches}
              permissions={permissions}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              toastsEnabled={toastsEnabled}
              onToggleToasts={handleToggleToasts}
              onLogout={handleLogout}
              onNotifyToast={pushToast}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111111]/95 backdrop-blur border-t border-[#A8844F]/25 px-2 py-1.5 flex items-center justify-around">
        {mobileQuickTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] transition cursor-pointer ${
                active ? 'text-[#E3C492] font-semibold' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span className="absolute top-0 right-1.5 text-[9px] min-w-[16px] h-4 px-1 rounded-full bg-[#A8844F] text-black font-bold flex items-center justify-center">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] text-zinc-400 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span>Más</span>
        </button>
      </nav>

      {/* Modals */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          branches={branches}
          activeBranchId={effectiveBranchId}
          permissions={permissions}
          onClose={() => setSelectedOrderId(null)}
          onOrderUpdated={(updated) => setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))}
          onNotifyToast={pushToast}
        />
      )}

      {showNewOrder && permissions.canCreateOrder && (
        <NewOrderModal
          branches={branches}
          activeBranchId={effectiveBranchId}
          onClose={() => setShowNewOrder(false)}
          onCreated={(created) => setOrders((prev) => [created, ...prev.filter((o) => o.id !== created.id)])}
          onNotifyToast={pushToast}
        />
      )}

      {/* Live Toast Stack */}
      <div className="fixed bottom-18 md:bottom-4 right-4 left-4 sm:left-auto z-50 space-y-2 sm:max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl text-xs shadow-2xl border backdrop-blur ${
              t.type === 'error'
                ? 'bg-rose-950/95 border-rose-600/70 text-rose-100'
                : 'bg-[#141414]/95 border-[#A8844F]/60 text-zinc-100'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
