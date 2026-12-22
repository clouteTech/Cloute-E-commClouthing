import { LucideCrown, LucideGem, LucideShirt, LucideSnowflake, LucideSparkles, LucideWandSparkles } from '@lucide/angular';
import { Category } from '../models/category.model';

const photo = (name: string) => `/assets/images/fashion/${name}.webp`;

/** The store's fixed categories. Keep in step with server/src/categories.js. */
export const CATEGORIES: Category[] = [
  { id: 'dresses-gowns', name: 'Dresses & Gowns', navLabel: 'Dresses & Gowns', icon: LucideCrown.icon, image: photo('gown'),
<<<<<<< HEAD
    description: 'Party gowns, evening gowns and designer dresses.' },
  { id: 'sarees', name: 'Sarees', navLabel: 'Sarees', icon: LucideSparkles.icon, image: photo('saree'),
    description: 'Silk, designer, printed and festive sarees.' },
  { id: 'kurtas-sets', name: 'Kurtas & Kurta Sets', navLabel: 'Kurtas & Sets', icon: LucideWandSparkles.icon, image: photo('kurta-set'),
    description: 'Embroidered kurta sets, cotton kurtas and ethnic wear.' },
  { id: 'winter-wear', name: 'Winter Wear', navLabel: 'Winter Wear', icon: LucideSnowflake.icon, image: photo('cardigan'),
    description: 'Sweaters, cardigans, jackets and long coats.' },
  { id: 'casual-wear', name: 'Casual Outfits', navLabel: 'Casual Wear', icon: LucideShirt.icon, image: photo('casual-outfit'),
    description: 'Tops, shirts, jeans and everyday outfits.' },
  { id: 'jewellery', name: "Women's Jewellery", navLabel: 'Jewellery', icon: LucideGem.icon, image: photo('jewellery-set'),
    description: 'Necklaces, earrings, bangles, bracelets and rings.' },
=======
    description: 'Party gowns, evening gowns and designer dresses.', subcategories: ['Gowns', 'Maxi Dresses', 'Midi Dresses', 'Party Dresses', 'Other'] },
  { id: 'sarees', name: 'Sarees', navLabel: 'Sarees', icon: LucideSparkles.icon, image: photo('saree'),
    description: 'Silk, designer, printed and festive sarees.', subcategories: ['Silk Sarees', 'Cotton Sarees', 'Designer Sarees', 'Banarasi Sarees', 'Other'] },
  { id: 'kurtas-sets', name: 'Kurtas & Kurta Sets', navLabel: 'Kurtas & Sets', icon: LucideWandSparkles.icon, image: photo('kurta-set'),
    description: 'Embroidered kurta sets, cotton kurtas and ethnic wear.', subcategories: ['Kurta Sets', 'Anarkali Sets', 'Cotton Kurtas', 'Other'] },
  { id: 'winter-wear', name: 'Winter Wear', navLabel: 'Winter Wear', icon: LucideSnowflake.icon, image: photo('cardigan'),
    description: 'Sweaters, cardigans, jackets and long coats.', subcategories: ['Coats', 'Sweaters', 'Cardigans', 'Jackets', 'Other'] },
  { id: 'casual-wear', name: 'Casual Outfits', navLabel: 'Casual Wear', icon: LucideShirt.icon, image: photo('casual-outfit'),
    description: 'Tops, shirts, jeans and everyday outfits.', subcategories: ['Co-ord Sets', 'Tops & Jeans', 'Blazers', 'Other'] },
  { id: 'jewellery', name: "Women's Jewellery", navLabel: 'Jewellery', icon: LucideGem.icon, image: photo('jewellery-set'),
    description: 'Necklaces, earrings, bangles, bracelets and rings.', subcategories: ['Necklace Sets', 'Bangles', 'Earrings', 'Other'] },
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
];
