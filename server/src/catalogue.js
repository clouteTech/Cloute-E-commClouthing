import { CATEGORY_IDS, isJewellery } from './categories.js';
import { HttpError, text } from './http.js';

/** Stock given to a product the first time it is seeded from data/catalogue.json. */
export const DEFAULT_STOCK = 50;

/**
 * The catalogue is stored in the database so an administrator can add, edit and remove products, prices and stock.
 * `data/catalogue.json` only seeds products that are not in the database yet.
 * The returned Map is live: it is refreshed after every change.
 */
export function createCatalogue(db, seed) {
  const insert = db.prepare('INSERT OR IGNORE INTO products (id, data_json, stock, updated_at) VALUES (?, ?, ?, ?)');
  for (const { stock, ...product } of seed) {
    insert.run(product.id, JSON.stringify(product), Number.isInteger(stock) ? stock : DEFAULT_STOCK, new Date().toISOString());
  }
  const map = new Map();
  const reload = () => {
    map.clear();
    for (const row of db.prepare('SELECT * FROM products ORDER BY rowid').all()) {
      map.set(row.id, { ...JSON.parse(row.data_json), stock: row.stock, updatedAt: row.updated_at });
    }
  };
  reload();
  return { map, reload };
}

const list = (body, key, { max = 12, length = 24 } = {}) => {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.length > max) throw new HttpError(400, `Enter a valid ${key} list.`);
  const items = value.map((v) => (typeof v === 'string' ? v.trim() : ''));
  if (items.some((v) => !v || v.length > length) || new Set(items).size !== items.length) throw new HttpError(400, `Enter a valid ${key} list.`);
  return items.length ? items : undefined;
};

const wholeNumber = (body, key, { min = 0, max = 10_000_000 } = {}) => {
  const value = body[key];
  if (!Number.isInteger(value) || value < min || value > max) throw new HttpError(400, `Enter a valid ${key}.`);
  return value;
};

const IMAGE = /^(\/assets\/[\w./-]+|https:\/\/[^\s"'<>]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;
const MAX_IMAGE = 900_000;

/** A URL-safe id from the product name; a number is added when it is taken. */
export function newProductId(name, exists) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'product';
  let id = base;
  for (let n = 2; exists(id); n += 1) id = `${base}-${n}`;
  return id;
}

/**
 * Checks an administrator's product and returns the fields to store. Everything is validated again here,
 * whatever the browser sent. `current` is the stored product when editing (its id, rating and reviews are kept).
 */
export function productInput(body, current = {}) {
  const name = text(body, 'name', { max: 120 });
  const description = text(body, 'description', { max: 1200 });
  const category = body.category;
  if (!CATEGORY_IDS.includes(category)) throw new HttpError(400, 'Choose a valid category.');
  const price = wholeNumber(body, 'price', { min: 1 });
  const originalPrice = wholeNumber(body, 'originalPrice', { min: 1 });
  if (originalPrice < price) throw new HttpError(400, 'The original price cannot be lower than the selling price.');
  const stock = wholeNumber(body, 'stock', { max: 1_000_000 });

  if (!Array.isArray(body.gallery) || !body.gallery.length || body.gallery.length > 12) throw new HttpError(400, 'Add between 1 and 12 product images.');
  const gallery = body.gallery.map((g) => {
    const src = typeof g?.src === 'string' ? g.src.trim() : '';
    const label = typeof g?.label === 'string' ? g.label.trim().slice(0, 40) : '';
    if (!IMAGE.test(src) || src.length > MAX_IMAGE) throw new HttpError(400, 'One of the product images is not valid or is too large.');
    return { src, label: label || 'Product view' };
  });

  const specs = (Array.isArray(body.specs) ? body.specs : []).slice(0, 20).map((s) => ({
    label: typeof s?.label === 'string' ? s.label.trim().slice(0, 40) : '',
    value: typeof s?.value === 'string' ? s.value.trim().slice(0, 120) : '',
  })).filter((s) => s.label && s.value);

  const sizes = list(body, 'sizes');
  if (isJewellery(category) && sizes) throw new HttpError(400, 'Jewellery does not have clothing sizes.');
  const optional = (key, max) => (typeof body[key] === 'string' && body[key].trim() ? body[key].trim().slice(0, max) : undefined);

  return {
    stock,
    data: {
      ...current,
      name, description, category, price, originalPrice,
      image: gallery[0].src,
      gallery,
      sizes,
      colors: list(body, 'colors'),
      specs,
      badge: optional('badge', 40),
      variant: optional('variant', 60),
      type: isJewellery(category) ? optional('type', 40) : undefined,
      trending: body.trending === true,
      isNew: body.isNew === true,
      stock: undefined,
      updatedAt: undefined,
    },
  };
}
