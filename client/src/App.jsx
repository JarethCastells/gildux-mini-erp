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
  LogOut,
  QrCode,
  Command
} from 'lucide-react';
import { GilduxLogo } from './components/GilduxLogo.jsx';
import { LoginView } from './components/LoginView.jsx';
import { DashboardView } from './components/DashboardView.jsx';
import { OrderDetailModal } from './components/OrderDetailModal.jsx';
import { NewOrderModal } from './components/NewOrderModal.jsx';
import { QrScannerModal } from './components/QrScannerModal.jsx';
import { CommandPaletteModal } from './components/CommandPaletteModal.jsx';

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
import { api, setActorContext, playChime, CATEGORIES, ORDER_STATUS_META, formatCurrency, formatRelativeTime } from './lib/api.js';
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
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [branchFilter, setBranchFilter] = useState('todas');
  const [priorityFilter, setPriorityFilter] = useState('todas');
  const [paymentFilter, setPaymentFilter] = useState('todos');
  const [categoryFilter, setCategoryFilter] = useState('todas');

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
        setShowQrScanner(false);
        setShowCommandPalette(false);
        setMobileMenuOpen(false);
        setNotifPopoverOpen(false);
        return;
      }
      if (!currentUser) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
        return;
      }
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === '?' && !inInput) {
        e.preventDefault();
        setShowCommandPalette(true);
      } else if (e.altKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setShowQrScanner(true);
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
      <div className="min-h-screen bg-[#080706] flex flex-col items-center justify-center gap-5 text-[#9B9080]">
        <GilduxLogo showMaison />
        <div className="text-[10px] tracking-[0.28em] uppercase text-[#C8A267]">Verificando credencial...</div>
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
    const balance = Math.max(0, (Number(o.total_amount) || 0) - (Number(o.paid_amount) || 0));
    if (paymentFilter === 'con_saldo' && balance <= 0) return false;
    if (paymentFilter === 'liquidado' && balance > 0) return false;
    if (categoryFilter !== 'todas' && !o.items.some((i) => i.category === categoryFilter)) return false;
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
    const initials = (currentUser?.name || 'GX')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('');

    return (
      <>
        <div className="p-5 border-b border-[#C8A267]/16 space-y-4 bg-gradient-to-b from-[#13100D] to-[#0D0B09]">
          <div className="flex items-center justify-between">
            <GilduxLogo compact />
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#9B9080] hover:text-[#F5EFE4] hover:bg-[#1B1713] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div>
            <label className="text-[9.5px] uppercase tracking-[0.22em] text-[#8E8375] flex items-center justify-between mb-1.5">
              <span>Boutique Activa</span>
              {!permissions.canSwitchBranch && (
                <span className="text-[#C8A267] flex items-center gap-0.5">
                  <Lock className="w-2.5 h-2.5" /> Asignada
                </span>
              )}
            </label>
            <select
              disabled={!permissions.canSwitchBranch}
              value={effectiveBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="atelier-input w-full disabled:opacity-75 rounded-lg px-3 py-2 text-xs text-[#EAD2A8] font-medium"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.short_name} {b.has_workshop ? '★ Taller Central' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="p-3 space-y-5 overflow-y-auto flex-1">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 pb-1 flex items-center gap-2">
                <span className="text-[9.5px] uppercase tracking-[0.24em] text-[#7D7366] font-semibold">
                  {group.title}
                </span>
                <span className="flex-1 h-px bg-[#C8A267]/12" />
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => selectTab(item.key)}
                    className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-[13px] transition whitespace-nowrap cursor-pointer border ${
                      active
                        ? 'bg-gradient-to-r from-[#221B12] to-[#15120E] border-[#C8A267]/40 text-[#F7F2E8] font-semibold shadow-[inset_0_1px_0_rgba(234,210,168,0.12)]'
                        : 'border-transparent text-[#9B9080] hover:text-[#F5EFE4] hover:bg-[#15120F]'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#C8A267]" />
                    )}
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C8A267]' : 'text-[#7D7366]'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge > 0 && (
                      <span
                        className={`text-[10px] font-mono-gildux px-2 py-0.5 rounded-md font-semibold shrink-0 ${
                          item.alertBadge
                            ? 'bg-rose-600/90 text-white'
                            : active
                            ? 'bg-[#C8A267] text-[#0D0B09]'
                            : 'bg-[#1D1813] text-[#C8A267] border border-[#C8A267]/20'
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

        {/* Artisan Credential Footer */}
        <div className="p-3.5 border-t border-[#C8A267]/16 space-y-2.5 shrink-0 bg-[#0A0908]">
          <div className="flex items-center justify-between gap-2.5 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2B2216] to-[#14100C] border border-[#C8A267]/40 text-[#EAD2A8] font-serif-gildux font-semibold text-sm flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F5EFE4] truncate">{currentUser.name}</div>
                <div className="text-[10px] text-[#C8A267] truncate">{roleMeta.shortLabel} · {currentUser.branch_name}</div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="p-2 rounded-lg text-[#8E8375] hover:text-rose-300 hover:bg-rose-950/50 transition cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => {
              setMobileMenuOpen(false);
              setMode('portal');
            }}
            className="w-full py-2 px-3 rounded-lg border border-[#C8A267]/35 bg-[#C8A267]/10 hover:bg-[#C8A267]/20 text-xs text-[#EAD2A8] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#C8A267]" /> Portal del Cliente
          </button>

          <div className="flex items-center justify-between text-[10px] px-1">
            <span className="text-[#7D7366] uppercase tracking-[0.16em]">Enlace Live</span>
            <span className={`flex items-center gap-1 font-mono-gildux ${wsConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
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
    <div className="min-h-screen bg-[#080706] text-[#F5EFE4] flex flex-col lg:flex-row">
      {/* Desktop Sticky Atelier Folio Rail */}
      <aside className="hidden lg:flex lg:w-[276px] bg-[#0D0B09] border-r border-[#C8A267]/18 flex-col shrink-0 h-screen sticky top-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 bg-black/80 backdrop-blur-xs" />
          <aside className="relative z-10 w-[82vw] max-w-xs bg-[#0D0B09] border-r border-[#C8A267]/30 flex flex-col h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Bespoke Atelier Command Bar */}
        <header className="h-16 px-3 sm:px-6 border-b border-[#C8A267]/15 bg-[#0D0B09]/90 backdrop-blur-md sticky top-0 z-20 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 rounded-lg bg-[#14110E] border border-[#C8A267]/22 text-[#EAD2A8] hover:border-[#C8A267] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 max-w-md min-w-0">
              <Search className="w-4 h-4 text-[#8E8375] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'orders' && e.target.value.trim()) setActiveTab('orders');
                }}
                placeholder="Buscar folio, cliente o prenda..."
                className="atelier-input w-full rounded-lg pl-9 pr-9 py-2 text-xs"
              />
              <span className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono-gildux text-[#8E8375] bg-[#181410] border border-[#C8A267]/18 rounded">
                /
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Command Palette Trigger */}
            <button
              onClick={() => setShowCommandPalette(true)}
              title="Paleta de Comandos Rápida (Ctrl+K)"
              className="hidden sm:inline-flex atelier-btn-ghost px-2.5 py-2 rounded-lg text-xs items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Command className="w-3.5 h-3.5 text-[#C8A267]" />
              <span className="font-mono-gildux text-[10px] text-[#9B9080]">Ctrl+K</span>
            </button>

            {/* Counter QR Scanner Trigger */}
            <button
              onClick={() => setShowQrScanner(true)}
              title="Escanear código QR de etiqueta o ticket (Alt+Q)"
              className="atelier-btn-ghost px-2.5 sm:px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4 text-[#C8A267]" />
              <span className="hidden md:inline">QR</span>
            </button>

            {/* Notification Center Bell & Popover */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifPopoverOpen((v) => !v)}
                aria-label="Abrir notificaciones"
                title="Centro de Notificaciones"
                className={`relative p-2 rounded-lg border transition cursor-pointer ${
                  notifPopoverOpen
                    ? 'border-[#C8A267] bg-[#C8A267]/18 text-[#EAD2A8]'
                    : 'border-[#C8A267]/20 bg-[#14110E] text-[#DFD3C3] hover:border-[#C8A267]/50'
                }`}
              >
                <Bell className="w-4 h-4" />
                {totalNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-[10px] font-mono-gildux font-bold text-white flex items-center justify-center shadow">
                    {totalNotifCount > 9 ? '9+' : totalNotifCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-12 w-[calc(100vw-24px)] sm:w-96 max-h-[75vh] atelier-panel-elevated rounded-lg overflow-hidden flex flex-col z-40">
                  <div className="px-4 py-3 border-b border-[#C8A267]/16 flex items-center justify-between bg-[#0E0C0A]">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#EAD2A8]">
                      Notificaciones ({totalNotifCount})
                    </div>
                    <button
                      onClick={() => selectTab('settings')}
                      className="text-[11px] text-[#9B9080] hover:text-[#F5EFE4] flex items-center gap-1 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" /> Ajustes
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
                        className="p-3 rounded-lg bg-[#C8A267]/12 border border-[#C8A267]/35 hover:border-[#C8A267] transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#EAD2A8]">{ev.title}</span>
                          <span className="text-[10px] text-[#9B9080]">{formatRelativeTime(ev.timestamp)}</span>
                        </div>
                        <div className="text-[11px] text-[#DFD3C3] mt-0.5 line-clamp-2">{ev.detail}</div>
                      </div>
                    ))}

                    {alerts.length === 0 && liveFeed.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#8E8375]">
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
                            className="p-3 rounded-lg bg-[#15120F] border border-[#C8A267]/16 hover:border-[#C8A267]/50 transition cursor-pointer space-y-1"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[#F5EFE4]">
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
                            <p className="text-[11px] text-[#9B9080] line-clamp-2">{a.message}</p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {permissions.allowedTabs.includes('alerts') && (
                    <div className="p-2.5 border-t border-[#C8A267]/16 bg-[#0E0C0A]">
                      <button
                        onClick={() => selectTab('alerts')}
                        className="w-full py-2 rounded-lg text-xs font-medium text-[#EAD2A8] hover:bg-[#C8A267]/15 transition cursor-pointer"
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
                className="gildux-gradient gildux-gradient-hover px-3.5 sm:px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Nuevo Ticket</span>
              </button>
            )}
          </div>
        </header>

        <main className="p-4 sm:p-7 pb-24 md:pb-10 max-w-[1440px] w-full mx-auto flex-1">
          <Suspense fallback={<div className="py-16 text-center text-xs text-[#9B9080] tracking-widest uppercase">Cargando módulo...</div>}>
          {activeTab === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              branches={branches}
              orders={orders}
              alerts={alerts}
              appointments={appointments}
              products={products}
              permissions={permissions}
              wsConnected={wsConnected}
              onNavigate={selectTab}
              onSelectOrder={setSelectedOrderId}
              onNewOrder={() => setShowNewOrder(true)}
              onOpenPortal={() => setMode('portal')}
              onOpenQrScanner={() => setShowQrScanner(true)}
              onOpenPendingBalances={() => {
                setPaymentFilter('con_saldo');
                setStatusFilter('todos');
                selectTab('orders');
              }}
            />
          )}

          {/* ORDERS LIST (Luxury Claim-Check Stubs on Mobile + Editorial Ledger Table on Desktop) */}
          {activeTab === 'orders' && (
            <div className="space-y-6 animate-atelier-in">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                  <div className="atelier-eyebrow">Libro de Registro · Multi-Prenda</div>
                  <h1 className="font-serif-gildux text-3xl sm:text-4xl text-[#F7F2E8] mt-1">
                    Pedidos & Tickets
                  </h1>
                  <p className="text-xs sm:text-sm text-[#9B9080] mt-1">
                    Selecciona cualquier folio para consultar sus piezas, trazabilidad en Juriquilla y entregas parciales.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="atelier-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="todos">Todos los estatus</option>
                    <option value="abierto">Abiertos</option>
                    <option value="entrega_parcial">Entrega Parcial</option>
                    <option value="cerrado">Cerrados</option>
                  </select>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="atelier-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="todas">Todas las sucursales</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.short_name}</option>
                    ))}
                  </select>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="atelier-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="todas">Prioridad: Todas</option>
                    <option value="vip">VIP</option>
                    <option value="urgente">Urgente</option>
                    <option value="normal">Normal</option>
                  </select>
                  <select
                    value={paymentFilter}
                    onChange={(e) => setPaymentFilter(e.target.value)}
                    className="atelier-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="todos">Pago: Todos</option>
                    <option value="con_saldo">Con Saldo Pendiente</option>
                    <option value="liquidado">Liquidados</option>
                  </select>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filtrar por categoría de pieza"
                    className="atelier-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="todas">Categoría: Todas</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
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
                    className="atelier-btn-ghost px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C8A267]" /> CSV
                  </button>
                </div>
              </div>

              <div className="brass-divider" />

              {(statusFilter !== 'todos' ||
                branchFilter !== 'todas' ||
                priorityFilter !== 'todas' ||
                paymentFilter !== 'todos' ||
                categoryFilter !== 'todas' ||
                searchQuery.trim() !== '') && (
                <div className="flex items-center justify-between gap-3 flex-wrap px-3.5 py-2.5 rounded-lg bg-[#14110E] border border-[#C8A267]/25 text-xs">
                  <span className="font-mono-gildux text-[#DFD3C3]">
                    Mostrando <strong className="text-[#EAD2A8]">{filteredOrders.length}</strong> de {orders.length} folios
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('todos');
                      setBranchFilter('todas');
                      setPriorityFilter('todas');
                      setPaymentFilter('todos');
                      setCategoryFilter('todas');
                      setSearchQuery('');
                    }}
                    className="text-[#EAD2A8] hover:text-white underline underline-offset-2 flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Limpiar filtros
                  </button>
                </div>
              )}

              {/* Mobile Claim-Check Stub View (< md) */}
              <div className="md:hidden space-y-3">
                {filteredOrders.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
                  return (
                    <div
                      key={o.id}
                      onClick={() => setSelectedOrderId(o.id)}
                      className="ticket-stub rounded-lg p-4 space-y-2.5 active:scale-[0.99] transition cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-gildux font-semibold text-[#EAD2A8]">#{o.folio}</span>
                            {o.priority !== 'normal' && (
                              <span
                                className={`text-[9px] uppercase tracking-[0.16em] px-1.5 py-0.5 rounded font-semibold ${
                                  o.priority === 'vip' ? 'bg-[#C8A267]/25 text-[#EAD2A8]' : 'bg-rose-950/80 text-rose-200'
                                }`}
                              >
                                {o.priority}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-medium text-[#F5EFE4] mt-0.5">{o.customer_name}</div>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </div>

                      <div className="text-xs text-[#DFD3C3] line-clamp-2">
                        {o.items.map((i) => i.item_name).join(' · ')}
                      </div>

                      <div className="stitch-divider" />

                      <div className="flex items-center justify-between text-[11px] text-[#9B9080]">
                        <span>{o.origin_branch_name} · {o.due_date}</span>
                        <span className="font-mono-gildux font-semibold text-[#F5EFE4]">
                          {o.metrics.delivered_items}/{o.metrics.total_items} · {formatCurrency(o.total_amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Editorial Ledger Table (md+) */}
              <div className="hidden md:block atelier-panel atelier-corners rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#0F0C0A] border-b border-[#C8A267]/18 text-[10px] uppercase tracking-[0.2em] text-[#9B9080]">
                      <tr>
                        <th className="px-4 py-3.5 font-semibold">Folio</th>
                        <th className="px-4 py-3.5 font-semibold">Cliente</th>
                        <th className="px-4 py-3.5 font-semibold">Piezas & Avance</th>
                        <th className="px-4 py-3.5 font-semibold">Boutique Origen</th>
                        <th className="px-4 py-3.5 font-semibold">Promesa</th>
                        <th className="px-4 py-3.5 font-semibold">Estatus</th>
                        <th className="px-4 py-3.5 font-semibold text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C8A267]/12">
                      {filteredOrders.map((o) => {
                        const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.abierto;
                        return (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrderId(o.id)}
                            className="hover:bg-[#C8A267]/[0.06] transition cursor-pointer"
                          >
                            <td className="px-4 py-3.5 font-mono-gildux font-semibold text-[#EAD2A8] whitespace-nowrap">
                              <div>#{o.folio}</div>
                              {o.priority !== 'normal' && (
                                <span
                                  className={`inline-block mt-1 text-[9px] uppercase tracking-[0.16em] px-1.5 py-0.5 rounded font-semibold ${
                                    o.priority === 'vip'
                                      ? 'bg-[#C8A267]/25 text-[#EAD2A8] border border-[#C8A267]/35'
                                      : 'bg-rose-950/80 text-rose-200 border border-rose-700/50'
                                  }`}
                                >
                                  {o.priority}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-medium text-[#F5EFE4]">{o.customer_name}</div>
                              <div className="text-xs font-mono-gildux text-[#8E8375]">{o.customer_phone}</div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="text-xs text-[#DFD3C3]">
                                {o.items.map((i) => i.item_name).join(' · ')}
                              </div>
                              <div className="text-[11px] font-mono-gildux text-[#C8A267] mt-0.5">
                                {o.metrics.delivered_items} de {o.metrics.total_items} entregadas
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-[#DFD3C3]">
                              <div>{o.origin_branch_name}</div>
                              {o.pickup_branch_id && o.pickup_branch_id !== o.origin_branch_id && (
                                <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-sky-950/75 border border-sky-700/50 text-sky-200">
                                  Entrega → {o.pickup_branch_name}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-mono-gildux text-[#DFD3C3] whitespace-nowrap">{o.due_date}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className={`text-[10.5px] px-2.5 py-1 rounded-full border ${meta.badge}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono-gildux font-medium text-[#F5EFE4] whitespace-nowrap">
                              <div>{formatCurrency(o.total_amount)}</div>
                              {(() => {
                                const bal = Math.max(0, (Number(o.total_amount) || 0) - (Number(o.paid_amount) || 0));
                                return bal > 0 ? (
                                  <div className="text-[10px] text-amber-300 mt-0.5">Resta {formatCurrency(bal)}</div>
                                ) : (
                                  <div className="text-[10px] text-emerald-400 mt-0.5">Liquidado</div>
                                );
                              })()}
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
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D0B09]/95 backdrop-blur border-t border-[#C8A267]/22 px-2 py-1.5 flex items-center justify-around">
        {mobileQuickTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] transition cursor-pointer ${
                active ? 'text-[#EAD2A8] font-semibold' : 'text-[#8E8375]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span className="absolute top-0 right-1.5 text-[9px] font-mono-gildux min-w-[16px] h-4 px-1 rounded-full bg-[#C8A267] text-[#0D0B09] font-bold flex items-center justify-center">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] text-[#8E8375] cursor-pointer"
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

      {showQrScanner && (
        <QrScannerModal
          orders={orders}
          onFoundOrder={(ord) => {
            setOrders((prev) => (prev.some((o) => o.id === ord.id) ? prev : [ord, ...prev]));
            setSelectedOrderId(ord.id);
          }}
          onClose={() => setShowQrScanner(false)}
          onNotifyToast={pushToast}
        />
      )}

      {showCommandPalette && (
        <CommandPaletteModal
          navGroups={navGroups}
          orders={orders}
          permissions={permissions}
          onSelectTab={selectTab}
          onSelectOrder={setSelectedOrderId}
          onNewOrder={() => setShowNewOrder(true)}
          onOpenQrScanner={() => setShowQrScanner(true)}
          onOpenPortal={() => setMode('portal')}
          onClose={() => setShowCommandPalette(false)}
        />
      )}

      {/* Live Toast Stack */}
      <div className="fixed bottom-18 md:bottom-4 right-4 left-4 sm:left-auto z-50 space-y-2 sm:max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-lg text-xs shadow-2xl border backdrop-blur animate-atelier-in ${
              t.type === 'error'
                ? 'bg-rose-950/95 border-rose-600/70 text-rose-100'
                : 'bg-[#14110E]/95 border-[#C8A267]/55 text-[#F5EFE4]'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
