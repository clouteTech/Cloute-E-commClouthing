import { ProductDetails } from '../models/product.model';

const specs = (rows: Record<string, string>) => Object.entries(rows).map(([label, value]) => ({ label, value }));
const photo = (name: string) => `/assets/images/fashion/${name}.webp`;

/**
 * Gallery, options and specifications per product id. SAMPLE values: check the fabric, care and measurements against
 * your real garments, and replace the close-up views with extra photographs in Admin > Products.
 * Jewellery has no sizes, so it shows no size selector.
 */
export const PRODUCT_DETAILS: Record<string, ProductDetails> = {
  'designer-evening-gown': {
    badge: 'New', colors: ['Rust Red'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('gown'), label: 'Full look' }, { src: photo('gown-detail-1'), label: 'Upper detail' }, { src: photo('gown-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Stretch satin with soft lining', Fit: 'Fitted bodice, A-line skirt with train', Length: 'Floor length', Neckline: 'Draped cowl neck', Closure: 'Adjustable crossover straps', Care: 'Dry clean recommended' }),
    sampleReviews: [{ quote: 'The satin has a beautiful sheen and the cowl neckline is very flattering.', author: 'Sample customer' }],
  },
  'traditional-silk-saree': {
    badge: 'Bestseller', colors: ['Crimson Red'], sizes: ['Free Size'], gallery: [{ src: photo('saree'), label: 'Full look' }, { src: photo('saree-detail-1'), label: 'Upper detail' }, { src: photo('saree-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Silk blend with gold zari weave', Length: '5.5 m saree plus 0.8 m blouse piece', Border: 'Woven zari border with tassels', Occasion: 'Festive and wedding wear', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'The zari work is rich and the drape is lovely.', author: 'Sample customer' }],
  },
  'embroidered-kurta-set': {
    badge: 'New', colors: ['Royal Blue'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('kurta-set'), label: 'Full look' }, { src: photo('kurta-set-detail-1'), label: 'Upper detail' }, { src: photo('kurta-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Soft viscose blend', Includes: 'Kurta and palazzo', Work: 'White floral thread embroidery', Fit: 'Straight kurta, wide-leg palazzo', Care: 'Gentle hand wash or dry clean' }),
    sampleReviews: [{ quote: 'Comfortable all day, and the embroidery looks lovely.', author: 'Sample customer' }],
  },
  'anarkali-kurta-set': {
    colors: ['Red'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('anarkali-set'), label: 'Full look' }, { src: photo('anarkali-set-detail-1'), label: 'Upper detail' }, { src: photo('anarkali-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Georgette with sequin print and chiffon dupatta', Includes: 'Anarkali kurta, trousers and dupatta', Fit: 'Fitted bodice, flared skirt', Sleeves: 'Three-quarter', Care: 'Dry clean recommended' }),
    sampleReviews: [{ quote: 'The flare is lovely and the dupatta is a nice touch.', author: 'Sample customer' }],
  },
  'long-knit-cardigan': {
    colors: ['Heather Grey'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('cardigan'), label: 'Full look' }, { src: photo('cardigan-detail-1'), label: 'Upper detail' }, { src: photo('cardigan-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Textured acrylic-wool blend knit', Fit: 'Relaxed, full length', Features: 'Hood, patch pockets, button front', Season: 'Winter', Care: 'Hand wash cold; dry flat' }),
    sampleReviews: [{ quote: 'Warm, soft and goes over everything.', author: 'Sample customer' }],
  },
  'everyday-casual-outfit': {
    badge: 'New', colors: ['Olive and Beige'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('casual-outfit'), label: 'Full look' }, { src: photo('casual-outfit-detail-1'), label: 'Upper detail' }, { src: photo('casual-outfit-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Shirt-jacket, top and jeans', Fabric: 'Cotton twill, jersey and stretch denim', Fit: 'Relaxed jacket, straight jeans', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'An easy outfit that works for weekends and the office.', author: 'Sample customer' }],
  },
  'traditional-necklace-set': {
    badge: 'New', colors: ['Gold'], gallery: [{ src: photo('jewellery-set'), label: 'Full set' }, { src: photo('jewellery-set-detail-1'), label: 'Necklace detail' }, { src: photo('jewellery-set-detail-2'), label: 'Earrings detail' }],
    specs: specs({ Type: 'Necklace set', Material: 'Gold-tone alloy with faux pearls and red stones', Includes: 'Choker necklace and a pair of earrings', Closure: 'Adjustable dori tie', Care: 'Keep dry; store in the box' }),
    sampleReviews: [{ quote: 'Looks rich and sits well on the neckline.', author: 'Sample customer' }],
  },
  'elegant-party-wear-gown': {
    badge: 'Bestseller', colors: ['Sky Blue'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('elegant-party-wear-gown'), label: 'Full look' }],
    specs: specs({ Fabric: 'Satin with lace appliqué', Fit: 'Fitted bodice, full ball skirt', Length: 'Floor length', Neckline: 'Off-shoulder', Sleeves: 'Full sleeve, sheer lace', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'The lace work and the full skirt look stunning at parties.', author: 'Sample customer' }],
  },
  'tie-strap-maxi-dress': {
    badge: 'New', colors: ['Dusty Rose'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('tie-strap-maxi-dress'), label: 'Full look' }, { src: photo('tie-strap-maxi-dress-detail-1'), label: 'Upper detail' }, { src: photo('tie-strap-maxi-dress-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Lightweight chiffon with lining', Fit: 'Ruched bodice, flowing skirt', Length: 'Maxi', Straps: 'Tie-up shoulder straps', Care: 'Hand wash cold' }),
    sampleReviews: [{ quote: 'So light and comfortable, and the colour is lovely.', author: 'Sample customer' }],
  },
  'ruffle-chiffon-maxi-dress': {
    colors: ['Sunshine Yellow'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('ruffle-chiffon-maxi-dress'), label: 'Full look' }, { src: photo('ruffle-chiffon-maxi-dress-detail-1'), label: 'Upper detail' }, { src: photo('ruffle-chiffon-maxi-dress-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Soft chiffon with lining', Fit: 'Fitted bodice, flared skirt', Length: 'Maxi', Neckline: 'V-neck, slim straps', Care: 'Hand wash cold' }),
    sampleReviews: [{ quote: 'Great for brunches and holidays. The ruffles move beautifully.', author: 'Sample customer' }],
  },
  'satin-puff-sleeve-midi-dress': {
    badge: 'New', colors: ['Burnt Orange'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('satin-puff-sleeve-midi-dress'), label: 'Full look' }, { src: photo('satin-puff-sleeve-midi-dress-detail-1'), label: 'Upper detail' }, { src: photo('satin-puff-sleeve-midi-dress-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Satin with lining', Fit: 'Fitted waist, full skirt', Length: 'Midi', Sleeves: 'Puff sleeve with bow detail', Care: 'Dry clean recommended' }),
    sampleReviews: [{ quote: 'The colour pops in photos and the skirt has lovely volume.', author: 'Sample customer' }],
  },
  'olive-green-cotton-saree': {
    colors: ['Olive Green'], sizes: ['Free Size'], gallery: [{ src: photo('olive-green-cotton-saree'), label: 'Full look' }, { src: photo('olive-green-cotton-saree-detail-1'), label: 'Upper detail' }, { src: photo('olive-green-cotton-saree-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Cotton blend', Length: '5.5 m saree plus blouse piece', Pallu: 'Tasselled ends', Occasion: 'Everyday and office wear', Care: 'Gentle machine wash' }),
    sampleReviews: [{ quote: 'Easy to drape and very comfortable for long days.', author: 'Sample customer' }],
  },
  'sky-blue-sequin-saree': {
    badge: 'New', colors: ['Sky Blue'], sizes: ['Free Size'], gallery: [{ src: photo('sky-blue-sequin-saree'), label: 'Full look' }],
    specs: specs({ Fabric: 'Organza-style net with sequin work', Length: '5.5 m saree plus blouse piece', Work: 'Sequin and thread embroidery', Occasion: 'Parties and receptions', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'The sequins catch the light without being too heavy.', author: 'Sample customer' }],
  },
  'green-zari-striped-saree': {
    badge: 'Bestseller', colors: ['Green and Purple'], sizes: ['Free Size'], gallery: [{ src: photo('green-zari-striped-saree'), label: 'Full look' }, { src: photo('green-zari-striped-saree-detail-1'), label: 'Upper detail' }, { src: photo('green-zari-striped-saree-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Cotton-silk blend with zari weave', Length: '5.5 m saree plus blouse piece', Border: 'Woven paisley border', Pallu: 'Zari stripes with tassels', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'A statement saree. The border and zari work are beautiful.', author: 'Sample customer' }],
  },
  'teal-embroidered-saree': {
    colors: ['Teal'], sizes: ['Free Size'], gallery: [{ src: photo('teal-embroidered-saree'), label: 'Full look' }],
    specs: specs({ Fabric: 'Silk blend', Length: '5.5 m saree plus blouse piece', Work: 'Embroidered border and motifs', Occasion: 'Festive and wedding wear', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'The teal and pink combination is very elegant.', author: 'Sample customer' }],
  },
  'black-striped-pallu-saree': {
    badge: 'New', colors: ['Black'], sizes: ['Free Size'], gallery: [{ src: photo('black-striped-pallu-saree'), label: 'Full look' }, { src: photo('black-striped-pallu-saree-detail-1'), label: 'Upper detail' }, { src: photo('black-striped-pallu-saree-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Cotton blend', Length: '5.5 m saree plus blouse piece', Pallu: 'Multicolour stripes with tassels', Occasion: 'Everyday and casual wear', Care: 'Gentle machine wash' }),
    sampleReviews: [{ quote: 'Light fabric and a pallu that gets compliments.', author: 'Sample customer' }],
  },
  'mustard-banarasi-style-saree': {
    badge: 'New', colors: ['Mustard and Maroon'], sizes: ['Free Size'], gallery: [{ src: photo('mustard-banarasi-style-saree'), label: 'Full look' }, { src: photo('mustard-banarasi-style-saree-detail-1'), label: 'Upper detail' }, { src: photo('mustard-banarasi-style-saree-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Silk blend with zari weave', Length: '5.5 m saree plus blouse piece', Border: 'Maroon woven border with figures', Occasion: 'Weddings and festive wear', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'Rich colours and a heavy, graceful fall.', author: 'Sample customer' }],
  },
  'white-embroidered-kurta-set': {
    badge: 'New', colors: ['White'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('white-embroidered-kurta-set'), label: 'Full look' }, { src: photo('white-embroidered-kurta-set-detail-1'), label: 'Upper detail' }, { src: photo('white-embroidered-kurta-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Kurta, trousers and dupatta', Fabric: 'Cotton silk blend with net dupatta', Work: 'Embroidered yoke and cuffs', Fit: 'Straight kurta, slim trousers', Care: 'Dry clean recommended' }),
    sampleReviews: [{ quote: 'Looks graceful and the dupatta is lovely.', author: 'Sample customer' }],
  },
  'peach-organza-sleeve-kurta-set': {
    colors: ['Peach'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('peach-organza-sleeve-kurta-set'), label: 'Full look' }, { src: photo('peach-organza-sleeve-kurta-set-detail-1'), label: 'Upper detail' }, { src: photo('peach-organza-sleeve-kurta-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Kurta and trousers', Fabric: 'Cotton with organza sleeve panels', Work: 'Floral embroidery on sleeves and yoke', Fit: 'A-line kurta, straight trousers', Care: 'Gentle hand wash' }),
    sampleReviews: [{ quote: 'The sleeves are the highlight, so pretty.', author: 'Sample customer' }],
  },
  'brown-anarkali-kurta-set': {
    colors: ['Chocolate Brown'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('brown-anarkali-kurta-set'), label: 'Full look' }, { src: photo('brown-anarkali-kurta-set-detail-1'), label: 'Upper detail' }, { src: photo('brown-anarkali-kurta-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Anarkali kurta, trousers and dupatta', Fabric: 'Cotton with block-print dupatta', Fit: 'Fitted bodice, pleated flare', Sleeves: 'Full sleeve', Care: 'Hand wash cold' }),
    sampleReviews: [{ quote: 'The flare is gorgeous and the dupatta print is beautiful.', author: 'Sample customer' }],
  },
  'green-floral-embroidered-kurta-set': {
    badge: 'New', colors: ['Sage Green'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('green-floral-embroidered-kurta-set'), label: 'Full look' }, { src: photo('green-floral-embroidered-kurta-set-detail-1'), label: 'Upper detail' }, { src: photo('green-floral-embroidered-kurta-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Kurta, trousers and dupatta', Fabric: 'Silk blend with organza dupatta', Work: 'Floral thread and sequin embroidery', Fit: 'Straight kurta, slim trousers', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'The embroidery is detailed and the colour is soft and rich.', author: 'Sample customer' }],
  },
  'red-ajrakh-print-kurta-set': {
    colors: ['Red and Navy'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('red-ajrakh-print-kurta-set'), label: 'Full look' }, { src: photo('red-ajrakh-print-kurta-set-detail-1'), label: 'Upper detail' }, { src: photo('red-ajrakh-print-kurta-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Kurta, trousers and dupatta', Fabric: 'Cotton', Print: 'Block-style print on yoke, trousers and dupatta', Fit: 'Straight kurta, slim trousers', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'Comfortable cotton and a lovely colour combination.', author: 'Sample customer' }],
  },
  'beige-double-breasted-coat': {
    badge: 'New', colors: ['Beige'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('beige-double-breasted-coat'), label: 'Full look' }, { src: photo('beige-double-breasted-coat-detail-1'), label: 'Upper detail' }, { src: photo('beige-double-breasted-coat-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Wool-blend suiting', Fit: 'Tailored, mid-thigh length', Closure: 'Double-breasted buttons', Lining: 'Fully lined', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'A classic coat that is warm without being bulky.', author: 'Sample customer' }],
  },
  'camel-long-coat': {
    colors: ['Camel'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('camel-long-coat'), label: 'Full look' }, { src: photo('camel-long-coat-detail-1'), label: 'Upper detail' }, { src: photo('camel-long-coat-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Wool-blend', Fit: 'Relaxed, below-hip length', Closure: 'Open front', Lining: 'Lined', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'Warm and stylish. It goes with everything.', author: 'Sample customer' }],
  },
  'cream-ribbed-knit-sweater': {
    badge: 'New', colors: ['Cream'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('cream-ribbed-knit-sweater'), label: 'Full look' }, { src: photo('cream-ribbed-knit-sweater-detail-1'), label: 'Upper detail' }, { src: photo('cream-ribbed-knit-sweater-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Soft knit', Fit: 'Relaxed', Neckline: 'Mock neck', Sleeves: 'Full sleeve with ribbed cuffs', Care: 'Hand wash cold, dry flat' }),
    sampleReviews: [{ quote: 'Very soft and the textured panels look premium.', author: 'Sample customer' }],
  },
  'red-heart-knit-sweater': {
    badge: 'New', colors: ['Red'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('red-heart-knit-sweater'), label: 'Full look' }, { src: photo('red-heart-knit-sweater-detail-1'), label: 'Upper detail' }, { src: photo('red-heart-knit-sweater-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Soft knit', Fit: 'Regular', Neckline: 'Crew neck', Sleeves: 'Full sleeve with contrast cuffs', Care: 'Hand wash cold' }),
    sampleReviews: [{ quote: 'Cheerful colour and cosy fabric.', author: 'Sample customer' }],
  },
  'navy-quilted-puffer-jacket': {
    colors: ['Navy'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('navy-quilted-puffer-jacket'), label: 'Full look' }, { src: photo('navy-quilted-puffer-jacket-detail-1'), label: 'Upper detail' }, { src: photo('navy-quilted-puffer-jacket-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Water-resistant shell with padded fill', Fit: 'Regular, hip length', Closure: 'Front zip', Pockets: 'Two side pockets', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'Warm and light, and the zip is smooth.', author: 'Sample customer' }],
  },
  'brown-double-breasted-long-coat': {
    badge: 'Bestseller', colors: ['Chocolate Brown'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('brown-double-breasted-long-coat'), label: 'Full look' }, { src: photo('brown-double-breasted-long-coat-detail-1'), label: 'Upper detail' }, { src: photo('brown-double-breasted-long-coat-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Wool-blend', Fit: 'Relaxed, knee length', Closure: 'Double-breasted buttons with belt', Lining: 'Red lining', Care: 'Dry clean only' }),
    sampleReviews: [{ quote: 'A showstopper coat that keeps the wind out.', author: 'Sample customer' }],
  },
  'brown-cable-knit-sweater': {
    colors: ['Chocolate Brown'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('brown-cable-knit-sweater'), label: 'Full look' }, { src: photo('brown-cable-knit-sweater-detail-1'), label: 'Upper detail' }, { src: photo('brown-cable-knit-sweater-detail-2'), label: 'Lower detail' }],
    specs: specs({ Fabric: 'Cable knit', Fit: 'Regular', Neckline: 'Crew neck', Sleeves: 'Full sleeve with ribbed cuffs', Care: 'Hand wash cold, dry flat' }),
    sampleReviews: [{ quote: 'The knit pattern is rich and the fit is spot on.', author: 'Sample customer' }],
  },
  'navy-jacket-plaid-trouser-set': {
    badge: 'New', colors: ['Navy and Brown'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('navy-jacket-plaid-trouser-set'), label: 'Full look' }, { src: photo('navy-jacket-plaid-trouser-set-detail-1'), label: 'Upper detail' }, { src: photo('navy-jacket-plaid-trouser-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Jacket, tee and trousers', Fabric: 'Cotton jacket, jersey tee, woven trousers', Fit: 'Relaxed jacket, wide-leg trousers', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'An easy street look that is comfortable all day.', author: 'Sample customer' }],
  },
  'flared-sleeve-top-wide-jeans': {
    colors: ['Black and Denim Blue'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('flared-sleeve-top-wide-jeans'), label: 'Full look' }],
    specs: specs({ Includes: 'Top and jeans', Fabric: 'Ribbed knit top, cotton denim', Fit: 'Fitted top, wide-leg jeans', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'The sleeves make a simple outfit feel special.', author: 'Sample customer' }],
  },
  'grey-blazer-smart-casual-look': {
    colors: ['Grey and Blue'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('grey-blazer-smart-casual-look'), label: 'Full look' }, { src: photo('grey-blazer-smart-casual-look-detail-1'), label: 'Upper detail' }, { src: photo('grey-blazer-smart-casual-look-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Blazer, shirt and jeans', Fabric: 'Woven blazer, cotton shirt, stretch denim', Fit: 'Relaxed blazer, slim jeans', Care: 'Dry clean blazer; machine wash the rest' }),
    sampleReviews: [{ quote: 'Looks sharp and polished without being formal.', author: 'Sample customer' }],
  },
  'white-blouse-linen-trouser-set': {
    colors: ['White and Beige'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('white-blouse-linen-trouser-set'), label: 'Full look' }, { src: photo('white-blouse-linen-trouser-set-detail-1'), label: 'Upper detail' }, { src: photo('white-blouse-linen-trouser-set-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Blouse and trousers', Fabric: 'Cotton blouse, linen-blend trousers', Fit: 'Relaxed blouse, tapered trousers', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'Light and breezy, perfect for warm weather.', author: 'Sample customer' }],
  },
  'pinstripe-baseball-tee-jeans': {
    badge: 'New', colors: ['Red and Cream'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('pinstripe-baseball-tee-jeans'), label: 'Full look' }, { src: photo('pinstripe-baseball-tee-jeans-detail-1'), label: 'Upper detail' }, { src: photo('pinstripe-baseball-tee-jeans-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Tee and jeans', Fabric: 'Cotton jersey tee, cotton denim', Fit: 'Oversized tee, relaxed jeans', Care: 'Machine wash cold' }),
    sampleReviews: [{ quote: 'Fun and easy to style. The patch detail is cute.', author: 'Sample customer' }],
  },
  'ribbed-turtleneck-pleated-trousers': {
    colors: ['Cream and Charcoal'], sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], gallery: [{ src: photo('ribbed-turtleneck-pleated-trousers'), label: 'Full look' }, { src: photo('ribbed-turtleneck-pleated-trousers-detail-1'), label: 'Upper detail' }, { src: photo('ribbed-turtleneck-pleated-trousers-detail-2'), label: 'Lower detail' }],
    specs: specs({ Includes: 'Turtleneck and trousers', Fabric: 'Fine rib knit, wool-blend trousers', Fit: 'Slim top, wide pleated trousers', Care: 'Hand wash knit; dry clean trousers' }),
    sampleReviews: [{ quote: 'Clean, classic and very comfortable.', author: 'Sample customer' }],
  },
  'gold-kundan-necklace-set': {
    badge: 'New', colors: ['Gold and Green'], gallery: [{ src: photo('gold-kundan-necklace-set'), label: 'Full set' }, { src: photo('gold-kundan-necklace-set-detail-1'), label: 'Necklace' }, { src: photo('gold-kundan-necklace-set-detail-2'), label: 'Pendant detail' }],
    specs: specs({ Type: 'Necklace set', Material: 'Gold-tone alloy with kundan-style stones', Includes: 'Necklace and a pair of earrings', Closure: 'Adjustable dori tie', Care: 'Keep dry; store in the box' }),
    sampleReviews: [{ quote: 'Looks like real antique jewellery and sits beautifully.', author: 'Sample customer' }],
  },
  'antique-gold-bangles': {
    colors: ['Antique Gold'], gallery: [{ src: photo('antique-gold-bangles'), label: 'Full set' }, { src: photo('antique-gold-bangles-detail-1'), label: 'Close-up' }, { src: photo('antique-gold-bangles-detail-2'), label: 'Side view' }],
    specs: specs({ Type: 'Bangles', Material: 'Gold-tone alloy', Includes: 'Set of 2 bangles', Finish: 'Antique gold', Care: 'Keep dry; store in the box' }),
    sampleReviews: [{ quote: 'The carving is detailed and they feel solid.', author: 'Sample customer' }],
  },
  'layered-necklace-and-bangle-stack': {
    badge: 'New', colors: ['Gold'], gallery: [{ src: photo('layered-necklace-and-bangle-stack'), label: 'Full view' }, { src: photo('layered-necklace-and-bangle-stack-detail-1'), label: 'Layered necklaces' }, { src: photo('layered-necklace-and-bangle-stack-detail-2'), label: 'Rings and bracelet' }],
    specs: specs({ Type: 'Layered necklaces and stacking pieces', Material: 'Gold-tone alloy', Style: 'Minimal, delicate', Care: 'Keep dry; store in the box' }),
    sampleReviews: [{ quote: 'Dainty and easy to wear every day.', author: 'Sample customer' }],
  },
  'green-stone-necklace-set': {
    colors: ['Gold and Green'], gallery: [{ src: photo('green-stone-necklace-set'), label: 'Full view' }, { src: photo('green-stone-necklace-set-detail-1'), label: 'Necklace detail' }, { src: photo('green-stone-necklace-set-detail-2'), label: 'Earring detail' }],
    specs: specs({ Type: 'Necklace set', Material: 'Gold-tone alloy with stones', Includes: 'Necklace and a pair of earrings', Closure: 'Adjustable hook', Care: 'Keep dry; store in the box' }),
    sampleReviews: [{ quote: 'Elegant and light. Goes well with sarees and kurtas.', author: 'Sample customer' }],
  },
};
