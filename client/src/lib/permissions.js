// Role-based access control & business limitations for GILDUX Mini ERP

export const ROLES = [
  {
    id: 'administrador',
    label: 'Administrador General',
    shortLabel: 'Admin',
    description: 'Acceso total a las 3 sucursales, reportes, OpenWA, respaldos y configuración.',
    badge: 'bg-[#A8844F]/25 text-[#F0D5A8] border-[#A8844F]/60'
  },
  {
    id: 'taller',
    label: 'Maestro de Taller (Juriquilla)',
    shortLabel: 'Taller',
    description: 'Operación exclusiva en Taller Central Juriquilla: estatus de taller, fotos QC y valijas.',
    badge: 'bg-sky-950/80 text-sky-300 border-sky-700/60'
  },
  {
    id: 'recepcion',
    label: 'Recepción Sucursal',
    shortLabel: 'Recepción',
    description: 'Mostrador, recepción/entrega de tickets, cobros, citas, tienda Ledernov y corte de caja.',
    badge: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
  }
];

export const LIMITS = {
  MAX_ITEMS_PER_ORDER: 15,
  MIN_PHONE_DIGITS: 10,
  MAX_PHOTO_MB: 8
};

export const ROLE_PERMISSIONS = {
  administrador: {
    allowedTabs: ['dashboard', 'orders', 'workshop', 'calendar', 'shipments', 'alerts', 'customers', 'pos', 'preloved', 'cash', 'reports', 'audit', 'chat', 'branches', 'settings'],
    canCreateOrder: true,
    canRecordPayment: true,
    canDeliverItem: true,
    canEditWorkshopStages: true,
    canTriggerWarranty: true,
    canEditOpenWaConfig: true,
    canEditTemplates: true,
    canEditBranches: true,
    canAdjustStock: true,
    canExportReports: true,
    canDownloadBackups: true,
    canManageUsers: true,
    canSwitchBranch: true,
    lockedBranchId: null
  },
  taller: {
    allowedTabs: ['dashboard', 'orders', 'workshop', 'shipments', 'calendar', 'chat', 'settings'],
    canCreateOrder: false,
    canRecordPayment: false,
    canDeliverItem: false,
    canEditWorkshopStages: true,
    canTriggerWarranty: true,
    canEditOpenWaConfig: false,
    canEditTemplates: false,
    canEditBranches: false,
    canAdjustStock: false,
    canExportReports: false,
    canDownloadBackups: false,
    canManageUsers: false,
    canSwitchBranch: false,
    lockedBranchId: 'juriquilla'
  },
  recepcion: {
    allowedTabs: ['dashboard', 'orders', 'calendar', 'alerts', 'customers', 'pos', 'preloved', 'cash', 'chat', 'branches', 'settings'],
    canCreateOrder: true,
    canRecordPayment: true,
    canDeliverItem: true,
    canEditWorkshopStages: false,
    canTriggerWarranty: true,
    canEditOpenWaConfig: false,
    canEditTemplates: false,
    canEditBranches: false,
    canAdjustStock: false,
    canExportReports: false,
    canDownloadBackups: false,
    canManageUsers: false,
    canSwitchBranch: false,
    lockedBranchId: null
  }
};

export function getPermissions(role) {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.administrador;
}

export function getRoleMeta(role) {
  return ROLES.find((r) => r.id === role) || ROLES[0];
}

export function validatePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= LIMITS.MIN_PHONE_DIGITS;
}
