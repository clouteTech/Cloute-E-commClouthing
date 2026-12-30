import { LucideIconData } from '@lucide/angular';

/** The six built-in ids, plus any an administrator adds in Category Management. */
export type CategoryId = string;

export interface Category {
  id: CategoryId;
  /** Full name, used on cards and headings. */
  name: string;
  /** Short name for the navigation bar. */
  navLabel: string;
  description: string;
  /** Subcategories an administrator can pick for a product. */
  subcategories: string[];
  /** Real photograph shown on the category card. */
  image: string;
  /** Plain icon data, so it can be stored with the category. */
  icon: LucideIconData;
}

/** What an administrator sets when adding or editing a category. The id is made from the name and never changes. */
export type CategoryEdit = Omit<Category, 'id'>;
