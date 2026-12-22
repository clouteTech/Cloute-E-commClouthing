import { LucideIconData } from '@lucide/angular';

export type CategoryId = 'dresses-gowns' | 'sarees' | 'kurtas-sets' | 'winter-wear' | 'casual-wear' | 'jewellery';

export interface Category {
  id: CategoryId;
  /** Full name, used on cards and headings. */
  name: string;
  /** Short name for the navigation bar. */
  navLabel: string;
  description: string;
<<<<<<< HEAD
=======
  /** Subcategories an administrator can pick for a product. Keep in step with server/src/categories.js. */
  subcategories: string[];
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  /** Real photograph shown on the category card. */
  image: string;
  icon: LucideIconData;
}
