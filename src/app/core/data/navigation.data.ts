import { CATEGORIES } from './categories.data';

export interface NavLink {
  label: string;
  path: string;
}

<<<<<<< HEAD
/** Top navigation bar. The Collections dropdown sits after "Shop". */
=======
/** Top navigation bar. "Categories" is a dropdown holding CATEGORY_LINKS. */
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
export const NAV_LINKS: NavLink[] = [
  { label: 'Home', path: '/' },
  { label: 'Shop', path: '/shop' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

<<<<<<< HEAD
/** Footer "Shop" column. */
export const SHOP_LINKS: NavLink[] = [
  { label: "Women's Clothing", path: '/shop' },
  ...CATEGORIES.map((c) => ({ label: c.navLabel, path: `/collections/${c.id}` })),
=======
/** Dropdown under "Categories": the six categories and New Arrivals. */
export const CATEGORY_LINKS: NavLink[] = [
  ...CATEGORIES.map((c) => ({ label: c.navLabel, path: `/shop/${c.id}` })),
  { label: 'New Arrivals', path: '/new-arrivals' },
];

/** Footer "Shop" column. */
export const SHOP_LINKS: NavLink[] = [
  { label: "Women's Clothing", path: '/shop' },
  ...CATEGORIES.map((c) => ({ label: c.navLabel, path: `/shop/${c.id}` })),
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
