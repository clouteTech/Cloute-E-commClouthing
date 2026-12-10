import { LucideCookingPot, LucideHeadphones, LucideIconData, LucideSofa } from '@lucide/angular';
import { Category } from '../models/category.model';

// Lucide has no hanger, lipstick or teddy bear, so these three are drawn in the same 24px stroke style.
const hanger: LucideIconData = {
  name: 'hanger',
  node: [['path', { d: 'M12 9V8a2.5 2.5 0 1 0-2.5-2.5' }], ['path', { d: 'M12 9 2.8 15.9A1.2 1.2 0 0 0 3.5 18h17a1.2 1.2 0 0 0 .7-2.1Z' }]],
};

const lipstick: LucideIconData = {
  name: 'lipstick',
  node: [['path', { d: 'M9 11V4.5L15 2v9' }], ['path', { d: 'M8 11h8v4H8z' }], ['path', { d: 'M7 15h10v6a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1Z' }]],
};

const teddy: LucideIconData = {
  name: 'teddy',
  node: [
    ['circle', { cx: '6', cy: '6', r: '3' }],
    ['circle', { cx: '18', cy: '6', r: '3' }],
    ['circle', { cx: '12', cy: '13', r: '8' }],
    ['ellipse', { cx: '12', cy: '16', rx: '3.5', ry: '2.8' }],
    ['path', { d: 'M9 11h.01' }],
    ['path', { d: 'M15 11h.01' }],
    ['path', { d: 'M11.5 15h1' }],
  ],
};

const basketball: LucideIconData = {
  name: 'basketball',
  node: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M2 12h20' }],
    ['path', { d: 'M12 2v20' }],
    ['path', { d: 'M5 5c3.5 3.5 3.5 10.5 0 14' }],
    ['path', { d: 'M19 5c-3.5 3.5-3.5 10.5 0 14' }],
  ],
};

export const CATEGORIES: Category[] = [
  { id: 'electronics', name: 'Electronics', icon: LucideHeadphones.icon },
  { id: 'fashion', name: 'Fashion', icon: hanger },
  { id: 'home-living', name: 'Home & Living', icon: LucideSofa.icon },
  { id: 'beauty', name: 'Beauty', icon: lipstick },
  { id: 'sports', name: 'Sports', icon: basketball },
  { id: 'toys', name: 'Toys', icon: teddy },
  { id: 'kitchen', name: 'Kitchen', icon: LucideCookingPot.icon },
];
