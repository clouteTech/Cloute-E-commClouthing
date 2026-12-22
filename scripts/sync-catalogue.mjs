// Writes server/data/catalogue.json from the storefront's product data, so the server prices orders itself.
// Run after editing src/app/core/data/products.data.ts or product-details.data.ts: npm run sync:catalogue
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = join(root, 'src/app/core/data');
const out = mkdtempSync(join(tmpdir(), 'catalogue-'));

for (const name of ['products.data', 'product-details.data']) {
  const source = readFileSync(join(data, `${name}.ts`), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  writeFileSync(join(out, `${name}.mjs`), outputText.replace(/from '\.\/([\w.-]+)'/g, "from './$1.mjs'"));
}

const load = async (name) => import(pathToFileURL(join(out, `${name}.mjs`)));
const { PRODUCTS } = await load('products.data');
const details = Object.values(await load('product-details.data')).find((v) => v && typeof v === 'object' && !Array.isArray(v)) ?? {};

const catalogue = PRODUCTS.map((p) => {
  const extra = p.details ?? details[p.id];
  return {
    id: p.id, name: p.name, category: p.category, image: p.image, fit: p.fit, description: p.description,
    price: p.price, originalPrice: p.originalPrice, rating: p.rating, reviews: p.reviews, trending: p.trending, isNew: p.isNew, type: p.type,
    stock: p.stock, sizes: extra?.sizes, colors: extra?.colors,
    gallery: extra?.gallery, specs: extra?.specs, badge: extra?.badge, variant: extra?.variant,
  };
});

mkdirSync(join(root, 'server/data'), { recursive: true });
writeFileSync(join(root, 'server/data/catalogue.json'), JSON.stringify(catalogue, null, 2) + '\n');
rmSync(out, { recursive: true, force: true });
console.log(`Wrote ${catalogue.length} products to server/data/catalogue.json`);
