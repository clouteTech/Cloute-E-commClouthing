/** The store's fixed set of categories. Keep in step with src/app/core/data/categories.data.ts. */
export const CATEGORY_IDS = ['dresses-gowns', 'sarees', 'kurtas-sets', 'winter-wear', 'casual-wear', 'jewellery'];
export const isJewellery = (category) => category === 'jewellery';
<<<<<<< HEAD
=======

/** Subcategories of each category. Keep in step with src/app/core/data/categories.data.ts. 'Other' is the fallback. */
export const SUBCATEGORIES = {
  'dresses-gowns': ['Gowns', 'Maxi Dresses', 'Midi Dresses', 'Party Dresses', 'Other'],
  sarees: ['Silk Sarees', 'Cotton Sarees', 'Designer Sarees', 'Banarasi Sarees', 'Other'],
  'kurtas-sets': ['Kurta Sets', 'Anarkali Sets', 'Cotton Kurtas', 'Other'],
  'winter-wear': ['Coats', 'Sweaters', 'Cardigans', 'Jackets', 'Other'],
  'casual-wear': ['Co-ord Sets', 'Tops & Jeans', 'Blazers', 'Other'],
  jewellery: ['Necklace Sets', 'Bangles', 'Earrings', 'Other'],
};

/** Words in a product's name or type that place it in a subcategory; used once to fill in products saved before subcategories existed. */
const HINTS = [
  ['dresses-gowns', 'Gowns', /gown/], ['dresses-gowns', 'Maxi Dresses', /maxi/], ['dresses-gowns', 'Midi Dresses', /midi/],
  ['sarees', 'Banarasi Sarees', /banarasi/], ['sarees', 'Silk Sarees', /silk/], ['sarees', 'Cotton Sarees', /cotton/], ['sarees', 'Designer Sarees', /sequin|zari|embroider|designer/],
  ['kurtas-sets', 'Anarkali Sets', /anarkali/], ['kurtas-sets', 'Kurta Sets', /kurta set/],
  ['winter-wear', 'Coats', /coat/], ['winter-wear', 'Sweaters', /sweater/], ['winter-wear', 'Cardigans', /cardigan/], ['winter-wear', 'Jackets', /jacket|puffer/],
  ['casual-wear', 'Co-ord Sets', /set\b/], ['casual-wear', 'Blazers', /blazer/], ['casual-wear', 'Tops & Jeans', /jeans|top|tee|trouser/],
  ['jewellery', 'Necklace Sets', /necklace/], ['jewellery', 'Bangles', /bangle/], ['jewellery', 'Earrings', /earring/],
];

export function inferSubcategory(product) {
  if (!SUBCATEGORIES[product.category]) return undefined;
  const words = `${product.name ?? ''} ${product.type ?? ''}`.toLowerCase();
  return HINTS.find(([category, , pattern]) => category === product.category && pattern.test(words))?.[1] ?? 'Other';
}
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
