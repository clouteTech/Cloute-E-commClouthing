import { CategoryId } from './category.model';

export interface Product {
  id: string;
  name: string;
  category: CategoryId;
  image: string;
  /** 'contain' keeps narrow photos whole inside the card. */
  fit?: 'contain';
  description: string;
  /** Selling price in INR. */
  price: number;
  originalPrice: number;
  rating: number;
  reviews: number;
  trending: boolean;
  /** Listed under New Arrivals. */
  isNew?: boolean;
  /** Jewellery type, for example Necklace set. */
  type?: string;
  /** Units on the shelf; unknown while only the built-in data is shown. */
  stock?: number;
  /** Everything below is shown on the product details page only. */
  details?: ProductDetails;
}

export interface ProductDetails {
  variant?: string;
  badge?: string;
  gallery?: { src: string; label: string }[];
  colors?: string[];
  sizes?: string[];
  ratings?: number;
  summary?: string;
  specs: { label: string; value: string }[];
  /** Demo quotes only. Replace with real customer reviews. */
  sampleReviews?: { quote: string; author: string }[];
}

export interface CartItem {
  productId: string;
  quantity: number;
  size?: string;
  color?: string;
}

export interface CartLine {
  /** Unique per product + size + colour. */
  key: string;
  product: Product;
  quantity: number;
  size?: string;
  color?: string;
  total: number;
}

export function discountPercent(product: Product): number {
  return Math.round((1 - product.price / product.originalPrice) * 100);
}
