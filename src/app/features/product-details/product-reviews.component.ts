import { DatePipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { LucideBadgeCheck, LucideChevronLeft, LucideChevronRight, LucideStar, LucideX } from '@lucide/angular';
import { Product } from '../../core/models/product.model';
import { ProductReview } from '../../core/models/review.model';
import { ReviewService } from '../../core/services/review.service';

/**
 * Reviews of one product: the average and count (catalogue ratings plus verified customer reviews), each
 * customer review with its photos, and a large preview of a photo. Only this product's reviews are shown.
 */
@Component({
  selector: 'app-product-reviews',
  imports: [DatePipe, LucideBadgeCheck, LucideChevronLeft, LucideChevronRight, LucideStar, LucideX],
  template: `
    @let summary = rating();
    @if (summary.count > 0) {
      <p class="mt-3 flex items-center gap-3 text-2xl font-bold text-primary" data-testid="reviews-rating">{{ summary.rating }} / 5
        <span class="flex text-amber-500" aria-hidden="true">@for (star of stars; track star) { <svg lucideStar [size]="20" [attr.fill]="star <= summary.rating + 0.25 ? 'currentColor' : 'none'"></svg> }</span>
      </p>
      <p class="text-sm text-muted" data-testid="reviews-count">
        {{ countText() }}
      </p>
    } @else {
      <p class="mt-3 text-sm text-muted" data-testid="reviews-empty">No reviews yet. Customers can rate this product from My Orders once their order is delivered.</p>
    }

    @if (list().length) {
      <ul class="mt-5 divide-y divide-line" data-testid="review-list">
        @for (review of list(); track review.id) {
          <li class="py-4 first:pt-0" data-testid="review-item">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="flex text-amber-500" [attr.aria-label]="review.rating + ' out of 5 stars'">@for (star of stars; track star) { <svg lucideStar [size]="15" [attr.fill]="star <= review.rating ? 'currentColor' : 'none'"></svg> }</span>
              <span class="text-sm font-semibold" data-testid="review-author">{{ review.customerName }}</span>
              <span class="inline-flex items-center gap-1 text-xs font-medium text-green-700"><svg lucideBadgeCheck [size]="14"></svg>Verified purchase</span>
              <span class="text-xs text-muted" data-testid="review-date">{{ review.createdAt | date: 'd MMM y' }}@if (review.updatedAt) { · edited }</span>
            </div>
            <p class="mt-2 whitespace-pre-line text-sm leading-6" data-testid="review-text">{{ review.text }}</p>
            @if (review.images.length) {
              <ul class="mt-3 flex flex-wrap gap-2">
                @for (image of review.images; track image.id; let i = $index) {
                  <li>
                    <button type="button" class="block overflow-hidden rounded-lg border border-line bg-card focus-visible:outline-2 focus-visible:outline-primary" [attr.aria-label]="'View photo ' + (i + 1) + ' of ' + review.images.length + ' from ' + review.customerName" data-testid="review-thumb" (click)="open(review, i)">
                      <img [src]="url(image.id)" [alt]="'Customer photo of ' + review.productName" class="size-20 object-cover sm:size-24" loading="lazy" />
                    </button>
                  </li>
                }
              </ul>
            }
          </li>
        }
      </ul>
    } @else if (details()?.sampleReviews?.length) {
      @for (review of details()?.sampleReviews; track review.author) {
        <blockquote class="mt-3 text-sm">“{{ review.quote }}”<footer class="mt-1 text-xs text-muted">{{ review.author }} · Sample review</footer></blockquote>
      }
    }

    <dialog #viewer class="m-auto w-[min(92vw,56rem)] rounded-2xl bg-card p-0 text-ink backdrop:bg-black/70" aria-label="Customer photo" data-testid="review-viewer" (close)="viewing.set(null)" (click)="$event.target === viewer && viewer.close()">
      @if (viewing(); as v) {
        <div class="relative">
          <img [src]="url(v.review.images[v.index].id)" [alt]="'Customer photo of ' + v.review.productName" class="max-h-[80dvh] w-full bg-section object-contain" data-testid="review-viewer-image" />
          <button type="button" class="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-black/60 text-white" aria-label="Close" (click)="viewer.close()"><svg lucideX [size]="18"></svg></button>
          @if (v.review.images.length > 1) {
            <button type="button" class="absolute left-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white" aria-label="Previous photo" (click)="step(-1)"><svg lucideChevronLeft [size]="20"></svg></button>
            <button type="button" class="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white" aria-label="Next photo" (click)="step(1)"><svg lucideChevronRight [size]="20"></svg></button>
          }
        </div>
        <p class="px-4 py-3 text-sm text-muted">{{ v.review.customerName }} · Photo {{ v.index + 1 }} of {{ v.review.images.length }}</p>
      }
    </dialog>
  `,
  host: { '(keydown.arrowleft)': 'viewing() && step(-1)', '(keydown.arrowright)': 'viewing() && step(1)' },
})
export class ProductReviewsComponent {
  private readonly reviews = inject(ReviewService);
  private readonly viewer = viewChild.required<ElementRef<HTMLDialogElement>>('viewer');

  readonly product = input.required<Product>();

  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly details = computed(() => this.product().details);
  protected readonly list = computed(() => this.reviews.forProduct(this.product().id));
  protected readonly rating = computed(() => this.reviews.ratingOf(this.product()));
  protected readonly countText = computed(() => {
    const { count, verified } = this.rating();
    const base = `Based on ${count} ${count === 1 ? 'rating' : 'ratings'}`;
    return verified ? `${base}, including ${verified} verified ${verified === 1 ? 'buyer review' : 'buyer reviews'}` : base;
  });
  protected readonly viewing = signal<{ review: ProductReview; index: number } | null>(null);

  protected url(id: string): string {
    return this.reviews.photoUrl(id);
  }

  protected open(review: ProductReview, index: number): void {
    this.viewing.set({ review, index });
    this.viewer().nativeElement.showModal();
  }

  protected step(by: number): void {
    this.viewing.update((v) => (v ? { ...v, index: (v.index + by + v.review.images.length) % v.review.images.length } : v));
  }
}
