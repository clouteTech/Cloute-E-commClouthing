export interface NavLink {
  label: string;
  path: string;
}

/** Top navigation bar. About and Contact are reachable from the footer only. */
export const NAV_LINKS: NavLink[] = [
  { label: 'Home', path: '/' },
  { label: 'Shop', path: '/shop' },
  { label: 'Categories', path: '/categories' },
];

/** Footer "Quick Links". */
export const QUICK_LINKS: NavLink[] = [
  ...NAV_LINKS,
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export const CARE_LINKS: NavLink[] = [
  { label: 'Help Center', path: '/help' },
  { label: 'My Orders', path: '/orders' },
  { label: 'Track Order', path: '/track-order' },
  { label: 'Returns & Refunds', path: '/returns' },
  { label: 'Shipping Policy', path: '/shipping' },
  { label: 'Privacy Policy', path: '/privacy' },
];
