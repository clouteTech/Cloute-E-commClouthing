/** A photo attached to a review. The picture itself is kept in IndexedDB under `id`. */
export interface ReviewImage {
  id: string;
  name: string;
  type: string;
  size: number;
}

export type ReviewStatus = 'Published';

/** One customer's review of one product, written from a delivered order. */
export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  orderId: string;
  customerId: string;
  customerName: string;
  /** Whole stars, 1 to 5. */
  rating: number;
  text: string;
  /** ISO date and time. */
  createdAt: string;
  updatedAt?: string;
  status: ReviewStatus;
  images: ReviewImage[];
}

/** What the review form sends: photos already saved keep their entry, new ones come as files. */
export interface ReviewDraft {
  rating: number;
  text: string;
  keep: ReviewImage[];
  files: File[];
}
