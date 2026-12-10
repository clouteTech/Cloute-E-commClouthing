import { LucideIconData } from '@lucide/angular';

export type CategoryId = 'electronics' | 'fashion' | 'home-living' | 'beauty' | 'sports' | 'toys' | 'kitchen';

export interface Category {
  id: CategoryId;
  name: string;
  icon: LucideIconData;
}
