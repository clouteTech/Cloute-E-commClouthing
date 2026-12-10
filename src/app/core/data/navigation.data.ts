export interface NavLink {
  label: string;
  path: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: 'Home', path: '/' },
  { label: 'Shop', path: '/shop' },
  { label: 'Categories', path: '/categories' },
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
