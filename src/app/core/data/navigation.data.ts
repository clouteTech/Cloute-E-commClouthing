import { CATEGORIES } from './categories.data';

export interface NavLink {
  label: string;
  path: string;
}

/** Top navigation bar. The Collections dropdown sits after "Shop". */
export const NAV_LINKS: NavLink[] = [
  { label: 'Home', path: '/' },
  { label: 'Shop', path: '/shop' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

/** Footer "Shop" column: the first link, then one per category (built-in until the stored list loads). */
export const SHOP_LINKS: NavLink[] = [
  { label: "Women's Clothing", path: '/shop' },
  ...CATEGORIES.map((c) => ({ label: c.navLabel, path: `/collections/${c.id}` })),
];

/** Footer "Quick Links". */
export const QUICK_LINKS: NavLink[] = [
  { label: 'About Us', path: '/about' },
  { label: 'Contact Us', path: '/contact' },
  { label: 'My Orders', path: '/orders' },
  { label: 'Track Order', path: '/track-order' },
  { label: 'Help Center', path: '/help' },
];

/** Footer policies. */
export const POLICY_LINKS: NavLink[] = [
  { label: 'Return & Exchange Policy', path: '/returns' },
  { label: 'Shipping Policy', path: '/shipping' },
  { label: 'Privacy Policy', path: '/privacy' },
  { label: 'Terms & Conditions', path: '/terms' },
];
