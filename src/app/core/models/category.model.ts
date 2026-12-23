import { LucideIconData } from '@lucide/angular';

export type CategoryId = 'dresses-gowns' | 'sarees' | 'kurtas-sets' | 'winter-wear' | 'casual-wear' | 'jewellery';

export interface Category {
  id: CategoryId;
  /** Full name, used on cards and headings. */
  name: string;
  /** Short name for the navigation bar. */
  navLabel: string;
  description: string;
  /** Real photograph shown on the category card. */
  image: string;
  icon: LucideIconData;
}
