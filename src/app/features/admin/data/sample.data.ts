import { Order } from '../../../core/models/order.model';
import { Product } from '../../../core/models/product.model';
import { ACTIONS, AccessRole, AdminUser, MODULES, UserRole } from './admin.model';

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

/** Newest first. IDs count down from USR-1248. */
const USER_ROWS: [name: string, mobile: string, role: UserRole, active: boolean, joinedDaysAgo: number][] = [
  ['Ananya Patel', '+91 98765 43210', 'Customer', true, 2],
  ['Rahul Verma', '+91 98980 12345', 'Manager', true, 5],
  ['Sneha Reddy', '+91 99887 76655', 'Customer', false, 9],
  ['Arjun Mehta', '+91 98220 45678', 'Customer', true, 24],
  ['Priya Sharma', '+91 98111 22334', 'Admin', true, 38],
  ['Karan Shah', '+91 97654 32109', 'Customer', true, 51],
  ['Prema Nair', '+91 98450 11223', 'Manager', true, 66],
  ['Kavya Menon', '+91 99001 23456', 'Customer', true, 80],
  ['Rohan Das', '+91 98300 65432', 'Customer', false, 94],
  ['Ishita Gupta', '+91 97410 55667', 'Customer', true, 130],
  ['Vikram Singh', '+91 98101 77889', 'Customer', true, 170],
  ['Admin', '+91 98000 00001', 'Admin', true, 400],
];

/** There is no user API yet. These records seed the browser store once. */
export const SAMPLE_USERS: AdminUser[] = USER_ROWS.map(([name, mobile, role, active, joined], index) => ({
  id: `USR-${1248 - index}`,
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
  mobile,
  role,
  active,
  joinedAt: daysAgo(joined),
}));

const all = (...modules: readonly string[]) => modules.flatMap((m) => ACTIONS.map((a) => `${m}:${a}`));

export const SAMPLE_ROLES: AccessRole[] = [
  { id: 'ROL-001', name: 'Super Admin', description: 'Full administrative access', userIds: ['USR-1237'], active: true, permissions: all(...MODULES) },
  { id: 'ROL-002', name: 'Product Manager', description: 'Manage the product catalog', userIds: ['USR-1244'], active: true, permissions: all('Products', 'Categories') },
  { id: 'ROL-003', name: 'Order Manager', description: 'Track and manage orders', userIds: ['USR-1247'], active: true, permissions: ['Orders:View', 'Orders:Edit'] },
  { id: 'ROL-004', name: 'Reports Analyst', description: 'Read sales performance reports', userIds: ['USR-1242'], active: false, permissions: ['Reports:View'] },
];

/** Preview orders for the "Sample orders" switch. Held in memory only, never saved. */
export function buildSampleOrders(products: readonly Product[]): Order[] {
  const customers = SAMPLE_USERS.filter((u) => u.role === 'Customer');
  const payments = ['UPI', 'Credit / Debit Card', 'Cash on Delivery'];

  return Array.from({ length: 150 }, (_, i) => {
    // Denser towards today, so the revenue trend rises.
    const placedAt = daysAgo(Math.pow(i / 150, 1.4) * 200);
    const product = products[(i * 7) % products.length];
    const quantity = 1 + (i % 3);
    const total = product.price * quantity;
    const name = customers[i % customers.length].name;
    return {
      id: `SMP-${String(1150 - i)}`,
      placedAt,
      lines: [{ key: product.id, product, quantity, total }],
      summary: { subtotal: product.originalPrice * quantity, discount: (product.originalPrice - product.price) * quantity, delivery: 0, total },
      address: { id: 'sample', name, label: 'Home', line: 'Sample address', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', phone: '' },
      payment: payments[i % payments.length],
    };
  });
}
