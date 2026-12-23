export type AccountType = 'customer' | 'admin';
export const ACCOUNT_STATUSES = ['Active', 'Inactive', 'Blocked'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** One record per person, customer or admin. The single source for login and User Management. */
export interface Account {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  accountType: AccountType;
  roleId: string;
  status: AccountStatus;
  createdAt: string;
  lastLoginAt: string | null;
  /** Set on soft delete. The record stays so that past orders keep their owner. */
  deletedAt: string | null;
  /** SHA-256. Absent for accounts created with a mobile number. Never shown. */
  passwordHash?: string;
  gender: string;
  dateOfBirth: string;
  avatar?: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  status: 'Active' | 'Inactive';
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export const SUPER_ADMIN_ROLE = 'ROL-001';
export const CUSTOMER_ROLE = 'ROL-007';
/** The default roles can never be deleted or renamed. */
export const isDefaultRole = (id: string): boolean => /^ROL-00[1-7]$/.test(id);
/** Super Admin always has everything, and Customer never has admin access. */
export const isLockedRole = (id: string): boolean => id === SUPER_ADMIN_ROLE || id === CUSTOMER_ROLE;
/** The account created on first use. It cannot be deleted, disabled or demoted. */
export const PRIMARY_ADMIN_ID = 'USR-1000';

export const ACTIONS = ['view', 'create', 'edit', 'delete'] as const;
export type Action = (typeof ACTIONS)[number];

export const MODULES: readonly { key: string; label: string; actions: readonly Action[] }[] = [
  { key: 'dashboard', label: 'Dashboard', actions: ['view'] },
  { key: 'users', label: 'User Management', actions: ACTIONS },
  { key: 'roles', label: 'Role Management', actions: ACTIONS },
  { key: 'categories', label: 'Category Management', actions: ACTIONS },
  { key: 'products', label: 'Product Management', actions: ACTIONS },
  { key: 'orders', label: 'Order Management', actions: ACTIONS },
  { key: 'payments', label: 'Payment Management', actions: ['view', 'edit'] },
  { key: 'inventory', label: 'Inventory Management', actions: ACTIONS },
  { key: 'returns', label: 'Return & Refund', actions: ACTIONS },
  { key: 'invoices', label: 'Invoice Management', actions: ['view', 'create', 'edit'] },
  { key: 'reports', label: 'Reports', actions: ['view'] },
  { key: 'settings', label: 'Settings', actions: ['view', 'edit'] },
];

export const EXTRA_PERMISSIONS: readonly { key: string; label: string }[] = [
  { key: 'orders.approve', label: 'Approve Orders' },
  { key: 'orders.cancel', label: 'Cancel Orders' },
  { key: 'returns.approve', label: 'Approve Returns' },
  { key: 'refunds.process', label: 'Process Refunds' },
  { key: 'invoices.download', label: 'Download Invoices' },
  { key: 'reports.export', label: 'Export Reports' },
  { key: 'users.manage', label: 'Manage Users' },
  { key: 'roles.assign', label: 'Assign Roles' },
  { key: 'admins.manage', label: 'Manage Admin Accounts' },
];

export const ALL_PERMISSIONS: readonly string[] = [
  ...MODULES.flatMap((m) => m.actions.map((a) => `${m.key}:${a}`)),
  ...EXTRA_PERMISSIONS.map((p) => p.key),
];

export const isAvailable = (account: Account): boolean => account.status === 'Active' && !account.deletedAt;

/** What an account may do in the admin console. */
export function permissionsOf(account: Account | undefined, roles: readonly Role[]): ReadonlySet<string> {
  if (!account || account.accountType !== 'admin' || !isAvailable(account)) return new Set();
  if (account.roleId === SUPER_ADMIN_ROLE) return new Set(ALL_PERMISSIONS);
  const role = roles.find((r) => r.id === account.roleId);
  return new Set(role?.status === 'Active' ? role.permissions : []);
}

export function splitName(name: string): { name: string; firstName: string; lastName: string } {
  const [firstName = '', ...rest] = name.trim().split(/\s+/);
  return { name: name.trim(), firstName, lastName: rest.join(' ') };
}

/** "USR-1248" -> "USR-1249". */
export function nextId(prefix: string, ids: readonly string[], start: number, pad = 0): string {
  const highest = ids.reduce((max, id) => (id.startsWith(`${prefix}-`) ? Math.max(max, Number(id.slice(prefix.length + 1)) || 0) : max), start - 1);
  return `${prefix}-${String(highest + 1).padStart(pad, '0')}`;
}
