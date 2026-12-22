import { CATEGORIES } from './categories.data';

export interface NavLink {
  label: string;
  path: string;
}

/** Top navigation bar. "Categories" is a dropdown holding CATEGORY_LINKS. */
export const NAV_LINKS: NavLink[] = [
  { label: 'Home', path: '/' },
  { label: 'Shop', path: '/shop' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

/** Dropdown under "Categories": the six categories and New Arrivals. */
export const CATEGORY_LINKS: NavLink[] = [
  ...CATEGORIES.map((c) => ({ label: c.navLabel, path: `/shop/${c.id}` })),
  { label: 'New Arrivals', path: '/new-arrivals' },
];

/** Footer "Shop" column. */
export const SHOP_LINKS: NavLink[] = [
  { label: "Women's Clothing", path: '/shop' },
  ...CATEGORIES.map((c) => ({ label: c.navLabel, path: `/shop/${c.id}` })),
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
