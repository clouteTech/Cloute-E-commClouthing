import { ALL_PERMISSIONS, Account, CUSTOMER_ROLE, PRIMARY_ADMIN_ID, Role, SUPER_ADMIN_ROLE } from './account.model';

const all = (module: string, ...actions: string[]) => actions.map((a) => `${module}:${a}`);
const CRUD = ['view', 'create', 'edit', 'delete'];

/** The roles every installation starts with. */
export function defaultRoles(): Role[] {
  const now = new Date().toISOString();
  const role = (id: string, name: string, description: string, permissions: readonly string[]): Role =>
    ({ id, name, description, permissions: [...permissions], status: 'Active', createdAt: now, updatedAt: now });
  return [
    role(SUPER_ADMIN_ROLE, 'Super Admin', 'Complete admin access', ALL_PERMISSIONS),
    role('ROL-002', 'Admin', 'Runs the store; cannot change roles or admin accounts',
      ALL_PERMISSIONS.filter((p) => !/^roles:(create|edit|delete)$/.test(p) && p !== 'admins.manage')),
    role('ROL-003', 'Manager', 'Day-to-day orders, products and returns', [
      'dashboard:view', 'users:view', 'categories:view', ...all('products', 'view', 'create', 'edit'), ...all('orders', 'view', 'edit'),
      'payments:view', ...all('inventory', 'view', 'edit'), ...all('returns', 'view', 'edit'), ...all('invoices', 'view', 'create'), 'reports:view',
      'orders.approve', 'orders.cancel', 'returns.approve', 'invoices.download', 'reports.export',
    ]),
    role('ROL-004', 'Order Manager', 'Track and manage orders', [
      'dashboard:view', ...all('orders', 'view', 'edit'), ...all('invoices', 'view', 'create', 'edit'), 'returns:view',
      'orders.approve', 'orders.cancel', 'invoices.download',
    ]),
    role('ROL-005', 'Product Manager', 'Manage products and categories', ['dashboard:view', ...all('products', ...CRUD), ...all('categories', ...CRUD)]),
    role('ROL-006', 'Inventory Manager', 'Manage stock', ['dashboard:view', 'products:view', ...all('inventory', ...CRUD)]),
    role(CUSTOMER_ROLE, 'Customer', 'Shops in the store; no admin access', []),
  ];
}

/** Without one account nobody could ever sign in, so the first Super Admin is created on first use. */
export function firstSuperAdmin(): Account {
  return {
    id: PRIMARY_ADMIN_ID, name: 'Super Admin', firstName: 'Super', lastName: 'Admin', email: 'admin@cloute.com', mobile: '',
    accountType: 'admin', roleId: SUPER_ADMIN_ROLE, status: 'Active', createdAt: new Date().toISOString(), lastLoginAt: null, deletedAt: null,
    passwordHash: 'bc78e58d55cde1346e68f8e5fe588dedf62fa457aa646a500a53347faff6ee24', // demo password, see README
    gender: '', dateOfBirth: '',
  };
}
