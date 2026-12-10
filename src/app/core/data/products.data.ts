import { Product } from '../models/product.model';

const image = (name: string) => `/assets/images/products/${name}.webp`;

/** Mock catalogue. Replace with an API call in ProductService. */
export const PRODUCTS: Product[] = [
  { id: 'everyday-runner', name: 'Everyday Runner', category: 'sports', image: image('everyday-runner'), price: 3499, originalPrice: 4999, rating: 4.7, reviews: 36, trending: false,
    description: 'A lightweight, all-day sneaker with breathable mesh, soft cushioning and a durable grip. Made for your commute, coffee runs and everything in between.' },
  { id: 'premium-fragrance', name: 'Premium Fragrances', category: 'beauty', image: image('premium-fragrance'), price: 499, originalPrice: 999, rating: 4.3, reviews: 64, trending: false,
    description: 'A pair of everyday fragrances for day and evening wear.' },
  { id: 'shoes', name: 'Shoes', category: 'fashion', image: image('shoes'), price: 3999, originalPrice: 5999, rating: 4.5, reviews: 1200, trending: true,
    description: 'Classic lace-up leather shoes with a cushioned insole, made for long working days.' },
  { id: 'smart-watch', name: 'Smart Watch', category: 'electronics', image: image('smart-watch'), fit: 'contain', price: 3999, originalPrice: 5999, rating: 4.5, reviews: 856, trending: true,
    description: 'Digital sports watch with a bright display, stopwatch and a comfortable strap.' },
  { id: 'laptop-backpack', name: 'Laptop Backpack', category: 'fashion', image: image('laptop-backpack'), fit: 'contain', price: 1999, originalPrice: 2999, rating: 4.5, reviews: 642, trending: true,
    description: 'Padded backpack with a laptop sleeve and several organiser pockets.' },
  { id: 'running-shoes', name: 'Running Shoes', category: 'sports', image: image('running-shoes'), price: 2999, originalPrice: 3999, rating: 4.5, reviews: 524, trending: true,
    description: 'Lightweight running shoes with a grippy sole and breathable upper.' },
  { id: 'water-bottle', name: 'Steel Water Bottle', category: 'sports', image: image('water-bottle'), fit: 'contain', price: 999, originalPrice: 1499, rating: 4.5, reviews: 421, trending: true,
    description: 'Durable steel bottle with a leak-resistant cap and protective base.' },
  { id: 'sunglasses', name: 'Stylish Sunglasses', category: 'fashion', image: image('sunglasses'), price: 1499, originalPrice: 2499, rating: 4.5, reviews: 703, trending: true,
    description: 'Metal-frame aviator sunglasses with tinted lenses.' },
  { id: 'headphones', name: 'Studio Headphones', category: 'electronics', image: image('headphones'), price: 2499, originalPrice: 4999, rating: 4.6, reviews: 932, trending: false,
    description: 'Over-ear headphones with deep bass and soft ear cushions.' },
  { id: 'ceramic-vase', name: 'Ceramic Flower Vase', category: 'home-living', image: image('ceramic-vase'), price: 899, originalPrice: 1299, rating: 4.3, reviews: 218, trending: false,
    description: 'Matte ceramic vase that suits dining tables and shelves.' },
  { id: 'lipstick', name: 'Matte Lipstick Set', category: 'beauty', image: image('lipstick'), price: 799, originalPrice: 1199, rating: 4.4, reviews: 367, trending: false,
    description: 'Three long-wearing matte shades for everyday and evening looks.' },
  { id: 'makeup-palette', name: 'Blush Palette', category: 'beauty', image: image('makeup-palette'), price: 1199, originalPrice: 1599, rating: 4.2, reviews: 154, trending: false,
    description: 'Blendable blush palette with a soft application brush.' },
  { id: 'football', name: 'Training Football', category: 'sports', image: image('football'), price: 1099, originalPrice: 1499, rating: 4.4, reviews: 289, trending: false,
    description: 'Size 5 football with a stitched cover for practice sessions.' },
  { id: 'teddy-bear', name: 'Plush Teddy Bear', category: 'toys', image: image('teddy-bear'), price: 699, originalPrice: 999, rating: 4.8, reviews: 512, trending: false,
    description: 'Soft plush bear with child-safe stitching.' },
  { id: 'tea-set', name: 'Clay Tea Set', category: 'kitchen', image: image('tea-set'), price: 1899, originalPrice: 2599, rating: 4.6, reviews: 176, trending: false,
    description: 'Hand-finished teapot with cups for a slow evening brew.' },
  { id: 'ceramic-bowl', name: 'Stoneware Serving Bowl', category: 'kitchen', image: image('ceramic-bowl'), price: 549, originalPrice: 799, rating: 4.3, reviews: 98, trending: false,
    description: 'Speckled stoneware bowl for snacks, fruit and salads.' },
];
