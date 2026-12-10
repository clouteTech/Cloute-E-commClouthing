import { ProductDetails } from '../models/product.model';

const specs = (rows: Record<string, string>) => Object.entries(rows).map(([label, value]) => ({ label, value }));

/** Specifications per product id. Sample values: confirm them before going live. */
export const PRODUCT_DETAILS: Record<string, ProductDetails> = {
  'everyday-runner': {
    variant: 'Cloud / Blue',
    badge: 'NEW SEASON',
    gallery: [
      { src: '/assets/images/products/everyday-runner.webp', label: 'Full view' },
      { src: '/assets/images/products/everyday-runner-detail.webp', label: 'Material detail' },
    ],
    colors: ['Cloud / Blue'],
    sizes: ['UK 8', 'UK 9'],
    ratings: 128,
    summary: 'The Everyday Runner balances a breathable upper with responsive EVA cushioning. A padded collar and flexible sole keep every step comfortable, from weekday plans to weekend escapes.',
    specs: specs({ Upper: 'Breathable mesh & synthetic overlays', Sole: 'EVA midsole · textured rubber outsole', Fit: 'Regular fit · true to size', Care: 'Wipe clean with a soft, damp cloth' }),
    sampleReviews: [
      { quote: 'Light, comfortable and easy to style.', author: 'Riya M.' },
      { quote: 'Perfect fit. My new everyday pair.', author: 'Arjun K.' },
    ],
  },
  shoes: { sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'], specs: specs({ Material: 'Leather', Closure: 'Lace-up', Insole: 'Cushioned' }) },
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
