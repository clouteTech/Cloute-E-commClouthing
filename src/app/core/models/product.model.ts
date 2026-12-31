import { CategoryId } from './category.model';

export type ProductStatus = 'active' | 'inactive';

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
  subcategory?: string;
  /** Inactive products show as Out of Stock and cannot be bought. Absent in the built-in data (= active). */
  status?: ProductStatus;
  /** Units sold. */
  sold?: number;
  /**
   * Stock of each size (see core/inventory/size-stock.ts). With sizes, `stock` and `sold` above are their totals.
   * Absent for products without sizes and on servers that do not keep it: then `stock` alone counts.
   */
  sizeStock?: import('../inventory/size-stock').SizeStock[];
  /** GST rate in per cent. Absent: the category's default for the price (core/tax/gst-config.ts). */
  gstRate?: number | null;
  /** HSN code for the invoice. Absent: the category's default. */
  hsn?: string;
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
  /** Ticked in the bag for this order. Absent means ticked: new items and bags saved before selection existed. */
  selected?: boolean;
}

export interface CartLine {
  /** Unique per product + size + colour. */
  key: string;
  product: Product;
  quantity: number;
  size?: string;
  color?: string;
  /** Price after discount × quantity, before GST. */
  total: number;
  /** GST rate and HSN code, fixed when the order is placed. */
  gst?: import('../tax/gst').TaxProfile;
}

export function discountPercent(product: Product): number {
  return Math.round((1 - product.price / product.originalPrice) * 100);
}

/** Percentage between the actual price (MRP) and the offer price. */
export const discountOf = (offerPrice: number, mrp: number): number =>
  mrp > 0 && offerPrice > 0 && offerPrice <= mrp ? Math.round((1 - offerPrice / mrp) * 100) : 0;

/** True when customers can buy the product: it is Active and has stock. An Inactive product is Out of Stock. */
export const isAvailable = (product: Pick<Product, 'status' | 'stock'>): boolean =>
  product.status !== 'inactive' && (product.stock ?? 1) > 0;
