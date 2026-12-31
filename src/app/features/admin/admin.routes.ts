import { Route, Routes } from '@angular/router';
import { permissionGuard } from '../../core/accounts/permission.guard';
import { AdminLayoutComponent } from './layout/admin-layout.component';

const page = (title: string) => `${title} | CLOUTE Admin`;

/** Masters menu: Warehouse Master and the centralised Pincode Master, each with list, add, view and edit pages. */
const masterRoutes = (): Routes => {
  const warehouses = () => import('./pages/warehouse-list.component').then((m) => m.WarehouseListComponent);
  const warehouse = () => import('./pages/warehouse-form.component').then((m) => m.WarehouseFormComponent);
  const pincodes = () => import('./pages/pincode-list.component').then((m) => m.PincodeListComponent);
  const pincode = () => import('./pages/pincode-form.component').then((m) => m.PincodeFormComponent);
  return [
    { path: 'masters/warehouses', title: page('Warehouse Master'), loadComponent: warehouses },
    { path: 'masters/warehouses/new', title: page('Add Warehouse'), data: { mode: 'new' }, loadComponent: warehouse },
    { path: 'masters/warehouses/:id', title: page('View Warehouse'), data: { mode: 'view' }, loadComponent: warehouse },
    { path: 'masters/warehouses/:id/edit', title: page('Edit Warehouse'), data: { mode: 'edit' }, loadComponent: warehouse },
    { path: 'masters/pincodes', title: page('Pincode Master'), loadComponent: pincodes },
    { path: 'masters/pincodes/new', title: page('Add Pincode'), data: { mode: 'new' }, loadComponent: pincode },
    { path: 'masters/pincodes/:code', title: page('View Pincode'), data: { mode: 'view' }, loadComponent: pincode },
    { path: 'masters/pincodes/:code/edit', title: page('Edit Pincode'), data: { mode: 'edit' }, loadComponent: pincode },
    // The old city masters are now one Pincode Master; old links open it filtered by that city's warehouse.
    { path: 'masters/bangalore', redirectTo: () => '/admin/masters/pincodes?warehouse=WH-BLR' },
    { path: 'masters/chennai', redirectTo: () => '/admin/masters/pincodes?warehouse=WH-CHN' },
    { path: 'masters/:old/:rest', redirectTo: '/admin/masters/pincodes' },
  ];
};

/** The permission each page needs. */
const PERMISSIONS: Record<string, string> = {
  '': 'dashboard:view', graph: 'dashboard:view',
  products: 'products:view', 'products/new': 'products:create', 'products/:id': 'products:view', 'products/:id/edit': 'products:edit',
  customers: 'users:view', users: 'users:view', 'users/new': 'users:create', 'users/:id': 'users:view', 'users/:id/edit': 'users:edit',
  roles: 'roles:view', 'roles/new': 'roles:create', 'roles/admins/new': 'admins.manage', 'roles/admins/:id/edit': 'admins.manage',
  'roles/:id': 'roles:view', 'roles/:id/edit': 'roles:edit',
  categories: 'categories:view', orders: 'orders:view', returns: 'returns:view', 'returns/:id': 'returns:view',
  payments: 'payments:view', inventory: 'inventory:view', 'inventory/:id': 'inventory:view', reports: 'reports:view', settings: 'settings:view',
};

function protect(route: Route): Route {
  const path = route.path ?? '';
  const permission = path.startsWith('masters/') ? (/\/(new|edit)$/.test(path) ? 'settings:edit' : 'settings:view') : PERMISSIONS[path];
  return permission && !route.redirectTo ? { ...route, canActivate: [permissionGuard(permission)] } : route;
}

/** Administrators only: guarded by adminGuard in app.routes.ts, and enforced again by the API. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', title: page('Dashboard'), loadComponent: () => import('./pages/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'graph', title: page('Graph View'), loadComponent: () => import('./pages/graph-view.component').then((m) => m.GraphViewComponent) },
      { path: 'products', title: page('Product Master'), loadComponent: () => import('./pages/products.component').then((m) => m.ProductsComponent) },
      { path: 'products/new', title: page('Add Product'), data: { mode: 'new' }, loadComponent: () => import('./pages/product-form.component').then((m) => m.ProductFormComponent) },
      { path: 'products/:id', title: page('View Product'), data: { mode: 'view' }, loadComponent: () => import('./pages/product-form.component').then((m) => m.ProductFormComponent) },
      { path: 'products/:id/edit', title: page('Edit Product'), data: { mode: 'edit' }, loadComponent: () => import('./pages/product-form.component').then((m) => m.ProductFormComponent) },
      ...masterRoutes(),
      { path: 'customers', title: page('Customers'), loadComponent: () => import('./pages/customers.component').then((m) => m.CustomersComponent) },
      { path: 'users', title: page('User Management'), loadComponent: () => import('./pages/users.component').then((m) => m.UsersComponent) },
      { path: 'users/new', title: page('Add New User'), loadComponent: () => import('./pages/user-form.component').then((m) => m.UserFormComponent) },
      { path: 'users/:id', title: page('User Profile'), loadComponent: () => import('./pages/user-profile.component').then((m) => m.UserProfileComponent) },
      { path: 'users/:id/edit', title: page('Edit User'), loadComponent: () => import('./pages/user-form.component').then((m) => m.UserFormComponent) },
      { path: 'roles', title: page('Role Management'), loadComponent: () => import('./pages/roles.component').then((m) => m.RolesComponent) },
      { path: 'roles/admins/new', title: page('Add Admin Account'), data: { adminOnly: true }, loadComponent: () => import('./pages/user-form.component').then((m) => m.UserFormComponent) },
      { path: 'roles/admins/:id/edit', title: page('Edit Admin Account'), data: { adminOnly: true }, loadComponent: () => import('./pages/user-form.component').then((m) => m.UserFormComponent) },
      { path: 'roles/new', title: page('Add New Role'), data: { mode: 'new' }, loadComponent: () => import('./pages/role-form.component').then((m) => m.RoleFormComponent) },
      { path: 'roles/:id', title: page('View Role'), data: { mode: 'view' }, loadComponent: () => import('./pages/role-form.component').then((m) => m.RoleFormComponent) },
      { path: 'roles/:id/edit', title: page('Edit Role'), data: { mode: 'edit' }, loadComponent: () => import('./pages/role-form.component').then((m) => m.RoleFormComponent) },
      { path: 'categories', title: page('Category Management'), loadComponent: () => import('./pages/categories.component').then((m) => m.CategoriesComponent) },
      { path: 'orders', title: page('Order Management'), loadComponent: () => import('./pages/orders.component').then((m) => m.AdminOrdersComponent) },
      { path: 'returns', title: page('Returns & Refunds'), loadComponent: () => import('./pages/returns.component').then((m) => m.AdminReturnsComponent) },
      { path: 'returns/:id', title: page('Return Request'), loadComponent: () => import('./pages/return-detail.component').then((m) => m.AdminReturnDetailComponent) },
      { path: 'payments', title: page('Payment Management'), loadComponent: () => import('./pages/payments.component').then((m) => m.PaymentsComponent) },
      { path: 'inventory', title: page('Inventory'), loadComponent: () => import('./pages/inventory.component').then((m) => m.InventoryComponent) },
      { path: 'inventory/:id', title: page('Inventory Details'), loadComponent: () => import('./pages/inventory-detail.component').then((m) => m.InventoryDetailComponent) },
      { path: 'reports', title: page('Reports'), loadComponent: () => import('./pages/reports.component').then((m) => m.ReportsComponent) },
      { path: 'settings', title: page('Settings'), loadComponent: () => import('./pages/settings.component').then((m) => m.SettingsComponent) },
      { path: 'no-access', title: page('No Access'), loadComponent: () => import('./pages/no-access.component').then((m) => m.NoAccessComponent) },
      { path: '**', redirectTo: '' },
    ].map(protect),
  },
];
