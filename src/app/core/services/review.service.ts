import { Injectable, computed, inject, signal } from '@angular/core';
import { REVIEW_SETTINGS } from '../config/review-settings';
import { deleteReviewImages, readReviewImage, saveReviewImages } from '../data/review-image-store';
import { Order } from '../models/order.model';
import { CartLine, Product } from '../models/product.model';
import { ProductReview, ReviewDraft, ReviewImage } from '../models/review.model';
import { orderStatus } from '../utils/order-status';
import { readStorage, writeStorage } from '../utils/storage';
import { AuthService } from './auth.service';

/**
 * Customer reviews, kept in this browser: the text and rating in localStorage, the photos in IndexedDB
 * (see review-image-store.ts). Frontend only: nothing here calls an API.
 *
 * Rules: only a signed-in customer can review, only a product from one of their own orders, and only once
 * that order is Delivered. One review per customer per product; writing again edits that review.
 */
const KEY = 'cloute.reviews.v1';

export interface ReviewError {
  field: 'rating' | 'text' | 'images' | 'order';
  message: string;
}

const isImage = (value: unknown): value is ReviewImage => {
  const image = value as ReviewImage;
  return !!image && typeof image.id === 'string' && typeof image.name === 'string' && typeof image.type === 'string';
};

/** Browser storage is untrusted: incomplete reviews are dropped, not shown half-way. */
function isReview(value: unknown): value is ProductReview {
  const review = value as ProductReview;
  return (
    !!review && typeof review.id === 'string' && typeof review.productId === 'string' && typeof review.customerId === 'string' &&
    typeof review.orderId === 'string' && typeof review.text === 'string' && typeof review.createdAt === 'string' &&
    Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5 &&
    Array.isArray(review.images) && review.images.every(isImage)
  );
}

function read(): ProductReview[] {
  const saved = readStorage(KEY);
  return Array.isArray(saved) ? saved.filter(isReview) : [];
}

const newest = (a: ProductReview, b: ProductReview) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt);
const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const mb = (bytes: number) => bytes / (1024 * 1024);

/** Checks one photo against REVIEW_SETTINGS. Returns the message to show, or null when it is fine. */
export function photoError(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const typeOk = REVIEW_SETTINGS.imageTypes.includes(file.type) && ['jpg', 'jpeg', 'png', 'webp'].includes(extension);
  if (!typeOk) return `${file.name} can't be added. Only ${REVIEW_SETTINGS.imageTypeNames} photos are accepted.`;
  if (mb(file.size) > REVIEW_SETTINGS.maxImageMb) return `${file.name} is ${mb(file.size).toFixed(1)} MB. Each photo must be ${REVIEW_SETTINGS.maxImageMb} MB or smaller.`;
  if (!file.size) return `${file.name} is empty.`;
  return null;
}

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly auth = inject(AuthService);
  private readonly saved = signal<ProductReview[]>(read());
  /** Object URLs of photos already read from IndexedDB, by photo id. */
  private readonly urls = signal<Record<string, string>>({});
  private readonly loading = new Set<string>();

  /** Every published review, newest first. */
  readonly reviews = computed(() => this.saved().filter((r) => r.status === 'Published').sort(newest));

  /** The signed-in customer's own reviews. */
  readonly mine = computed(() => {
    const user = this.auth.user();
    return user ? this.reviews().filter((r) => r.customerId === user.id) : [];
  });

  constructor() {
    if (typeof window !== 'undefined') {
      // A review written in another tab shows here without a reload.
      window.addEventListener('storage', (event) => {
        if (event.key === KEY || event.key === null) this.saved.set(read());
      });
    }
  }

  forProduct(productId: string): ProductReview[] {
    return this.reviews().filter((r) => r.productId === productId);
  }

  /** The signed-in customer's review of this product, if they wrote one. */
  myReview(productId: string): ProductReview | undefined {
    return this.mine().find((r) => r.productId === productId);
  }

  /**
   * The product's rating with verified customer reviews counted in: the catalogue's rating stands for its
   * `reviews` earlier ratings, and each customer review adds one more.
   */
  ratingOf(product: Pick<Product, 'id' | 'rating' | 'reviews'>): { rating: number; count: number; verified: number; breakdown: number[] } {
    const own = this.forProduct(product.id);
    const base = Math.max(0, product.reviews || 0);
    const count = base + own.length;
    const sum = (product.rating || 0) * base + own.reduce((total, r) => total + r.rating, 0);
    const breakdown = [5, 4, 3, 2, 1].map((stars) => own.filter((r) => r.rating === stars).length);
    return { rating: count ? Math.round((sum / count) * 10) / 10 : 0, count, verified: own.length, breakdown };
  }

  /** Why this order line can't be reviewed, or null when it can. */
  blocker(order: Order): string | null {
    const user = this.auth.user();
    if (!user) return 'Sign in to review your purchases.';
    if (order.customerId && order.customerId !== user.id) return 'You can only review your own orders.';
    if (orderStatus(order) !== 'Delivered') return 'You can review this product once it is delivered.';
    return null;
  }

  canReview(order: Order): boolean {
    return this.blocker(order) === null;
  }

  /** Checks a draft before saving. Returns every problem, so the form can show them all at once. */
  validate(draft: ReviewDraft): ReviewError[] {
    const errors: ReviewError[] = [];
    if (!Number.isInteger(draft.rating) || draft.rating < 1 || draft.rating > 5) errors.push({ field: 'rating', message: 'Please choose a rating from 1 to 5 stars.' });
    const text = draft.text.trim();
    if (text.length < REVIEW_SETTINGS.minTextLength) errors.push({ field: 'text', message: `Please write at least ${REVIEW_SETTINGS.minTextLength} characters about the product.` });
    else if (text.length > REVIEW_SETTINGS.maxTextLength) errors.push({ field: 'text', message: `Please keep your review under ${REVIEW_SETTINGS.maxTextLength} characters.` });
    if (draft.keep.length + draft.files.length > REVIEW_SETTINGS.maxImages) errors.push({ field: 'images', message: `You can add up to ${REVIEW_SETTINGS.maxImages} photos.` });
    const bad = draft.files.map(photoError).find(Boolean);
    if (bad) errors.push({ field: 'images', message: bad });
    return errors;
  }

  /**
   * Saves the customer's review of one product from a delivered order: a new review, or an edit of the one
   * they wrote before. Photos are saved first; the review only refers to photos that were stored.
   */
  async submit(order: Order, line: CartLine, draft: ReviewDraft): Promise<ProductReview> {
    const blocker = this.blocker(order);
    if (blocker) throw new Error(blocker);
    if (!order.lines.some((l) => l.key === line.key)) throw new Error('This product is not part of the order.');
    const errors = this.validate(draft);
    if (errors.length) throw new Error(errors[0].message);

    const user = this.auth.user()!;
    const productId = line.product.id;
    const existing = this.read().find((r) => r.customerId === user.id && r.productId === productId);
    const reviewId = existing?.id ?? id('RV');
    const keep = existing ? draft.keep.filter((k) => existing.images.some((i) => i.id === k.id)) : [];
    const added = draft.files.map((file) => ({ meta: { id: id('IMG'), name: file.name, type: file.type, size: file.size }, blob: file as Blob }));
    await saveReviewImages(added.map((a) => ({ id: a.meta.id, reviewId, productId, blob: a.blob })));

    const now = new Date().toISOString();
    const review: ProductReview = {
      id: reviewId,
      productId,
      productName: line.product.name,
      orderId: existing?.orderId ?? order.id,
      customerId: user.id,
      customerName: user.name?.trim() || 'Cloute customer',
      rating: draft.rating,
      text: draft.text.trim(),
      createdAt: existing?.createdAt ?? now,
      ...(existing ? { updatedAt: now } : {}),
      status: 'Published',
      images: [...keep, ...added.map((a) => a.meta)],
    };
    const next = [review, ...this.read().filter((r) => r.id !== reviewId)];
    this.saved.set(next);
    writeStorage(KEY, next);

    // Photos the customer removed while editing are no longer needed.
    const removed = existing?.images.filter((i) => !keep.some((k) => k.id === i.id)).map((i) => i.id) ?? [];
    if (removed.length) void deleteReviewImages(removed).catch(() => undefined);
    for (const photo of removed) this.forget(photo);
    return review;
  }

  /** URL of a stored photo, or '' until it has been read. Reading it inside a template loads it. */
  photoUrl(photoId: string): string {
    const url = this.urls()[photoId];
    if (url === undefined) void this.load(photoId);
    return url && url !== 'missing' ? url : '';
  }

  private async load(photoId: string): Promise<void> {
    if (this.loading.has(photoId) || typeof URL === 'undefined') return;
    this.loading.add(photoId);
    try {
      const blob = await readReviewImage(photoId);
      this.urls.update((all) => ({ ...all, [photoId]: blob ? URL.createObjectURL(blob) : 'missing' }));
    } catch {
      this.urls.update((all) => ({ ...all, [photoId]: 'missing' }));
    } finally {
      this.loading.delete(photoId);
    }
  }

  private forget(photoId: string): void {
    const url = this.urls()[photoId];
    if (url && url !== 'missing') URL.revokeObjectURL(url);
    this.urls.update(({ [photoId]: _, ...rest }) => rest);
  }

  /** Latest saved list, with what other tabs wrote. */
  private read(): ProductReview[] {
    const latest = read();
    return latest.length || !this.saved().length ? latest : this.saved();
  }
}
