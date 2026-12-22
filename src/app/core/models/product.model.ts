import { CategoryId } from './category.model';

<<<<<<< HEAD
=======
export type ProductStatus = 'active' | 'inactive';

>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
<<<<<<< HEAD
=======
  subcategory?: string;
  /** Inactive products show as Out of Stock and cannot be bought. Absent in the built-in data (= active). */
  status?: ProductStatus;
  /** Units sold. */
  sold?: number;
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
<<<<<<< HEAD
=======

/** Percentage between the actual price (MRP) and the offer price. */
export const discountOf = (offerPrice: number, mrp: number): number =>
  mrp > 0 && offerPrice > 0 && offerPrice <= mrp ? Math.round((1 - offerPrice / mrp) * 100) : 0;

/** True when customers can buy the product: it is Active and has stock. An Inactive product is Out of Stock. */
export const isAvailable = (product: Pick<Product, 'status' | 'stock'>): boolean =>
  product.status !== 'inactive' && (product.stock ?? 1) > 0;
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
