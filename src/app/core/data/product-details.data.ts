import { ProductDetails } from '../models/product.model';

const specs = (rows: Record<string, string>) => Object.entries(rows).map(([label, value]) => ({ label, value }));

/** Specifications per product id. Sample values: confirm them before going live. */
export const PRODUCT_DETAILS: Record<string, ProductDetails> = {
  'running-shoes': { sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'], specs: specs({ Upper: 'Breathable', Sole: 'Grippy outsole', Weight: 'Lightweight' }) },
  'smart-watch': { specs: specs({ Display: 'Bright digital', Features: 'Stopwatch', Strap: 'Comfort fit' }) },
  'laptop-backpack': { specs: specs({ Build: 'Padded', Compartments: 'Laptop sleeve and organiser pockets' }) },
  'water-bottle': { specs: specs({ Material: 'Steel', Cap: 'Leak-resistant', Base: 'Protective' }) },
  sunglasses: { specs: specs({ Frame: 'Metal aviator', Lens: 'Tinted' }) },
  headphones: { specs: specs({ Type: 'Over-ear', Sound: 'Deep bass', Cushions: 'Soft' }) },
  'ceramic-vase': { specs: specs({ Material: 'Ceramic', Finish: 'Matte' }) },
  lipstick: { specs: specs({ Finish: 'Matte', Pack: '3 shades', Wear: 'Long-wearing' }) },
  'makeup-palette': { specs: specs({ Type: 'Blush palette', Includes: 'Application brush' }) },
  football: { specs: specs({ Size: '5', Cover: 'Stitched', Use: 'Practice' }) },
  'teddy-bear': { specs: specs({ Material: 'Plush', Stitching: 'Child-safe' }) },
  'tea-set': { specs: specs({ Material: 'Clay', Finish: 'Hand-finished', Includes: 'Teapot and cups' }) },
  'ceramic-bowl': { specs: specs({ Material: 'Stoneware', Finish: 'Speckled' }) },
  'premium-fragrance': { specs: specs({ Pack: '2 bottles', Use: 'Day and evening' }) },
};
