import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideStar } from '@lucide/angular';
import { Product, discountPercent, isAvailable } from '../../../core/models/product.model';
import { keptChoice } from '../../../core/utils/kept-choice';
import { CartService, quantityLimit } from '../../../core/services/cart.service';
import { SIZE_OUT_OF_STOCK, availableFor } from '../../../core/inventory/size-stock';
import { ReviewService } from '../../../core/services/review.service';
import { QuantitySelectorComponent } from '../quantity-selector/quantity-selector.component';

/** Quick View dialog: pick a size, colour and quantity and add to the cart without leaving the list. */
@Component({
  selector: 'app-quick-view',
  imports: [CurrencyPipe, RouterLink, LucideStar, QuantitySelectorComponent],
  template: `
    <dialog #dialog class="m-auto w-[min(94vw,820px)] rounded-2xl bg-card p-0 text-ink backdrop:bg-black/60" [attr.aria-label]="'Quick view: ' + product().name" (close)="opened.set(false)">
      @if (opened()) {
        @let item = product();
        <div class="grid max-h-[90vh] gap-0 overflow-y-auto sm:grid-cols-2">
          <div class="bg-section"><img [src]="item.image" [alt]="item.name" class="aspect-[4/5] size-full object-cover object-top" /></div>
          <div class="p-5 sm:p-6">
            <form method="dialog" class="flex justify-end"><button type="submit" class="btn-light !py-1.5" data-testid="quick-close">Close ✕</button></form>
            <h2 class="mt-1 font-display text-2xl font-bold">{{ item.name }}</h2>
            @let score = rating();
            @if (score.count > 0) {
              <p class="mt-2 flex items-center gap-1 text-sm text-muted"><svg lucideStar [size]="14" class="fill-amber-400 text-amber-400"></svg>{{ score.rating }} ({{ score.count }} {{ score.count === 1 ? 'review' : 'reviews' }})</p>
            }
            <p class="mt-3 flex flex-wrap items-center gap-2">
              <span class="text-2xl font-bold">{{ item.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
              <s class="text-muted">{{ item.originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</s>
              <span class="rounded-full bg-section px-2.5 py-1 text-xs font-bold text-primary">{{ discount() }}% OFF</span>
            </p>
            <p class="mt-3 text-sm leading-6 text-muted">{{ item.description }}</p>

            @if (item.details?.colors?.length; as count) {
              <fieldset class="mt-4">
                <legend class="mb-2 text-sm font-semibold">Colour: <span class="text-primary">{{ color() }}</span></legend>
                <div class="flex flex-wrap gap-2">
                  @for (option of item.details?.colors; track option) {
                    <button type="button" class="rounded-full border-2 bg-section px-3 py-1.5 text-sm" [class]="color() === option ? 'border-primary text-primary' : 'border-transparent'" [attr.aria-pressed]="color() === option" (click)="color.set(option)">{{ option }}</button>
                  }
                </div>
              </fieldset>
            }
            @if (item.details?.sizes?.length) {
              <fieldset class="mt-4">
                <legend class="mb-2 text-sm font-semibold">Size: <span class="text-primary">{{ size() ?? 'Select a size' }}</span></legend>
                <div class="flex flex-wrap gap-2">
                  @for (option of item.details?.sizes; track option) {
                    @let gone = sizeGone(option);
                    <button type="button" class="min-w-12 rounded-full border-2 px-3 py-2 text-sm font-medium" [class]="gone ? 'cursor-not-allowed border-dashed border-line bg-card text-muted/70 line-through' : 'bg-section ' + (size() === option ? 'border-primary text-primary' : sizeError() ? 'border-red-300' : 'border-transparent')" [attr.aria-pressed]="size() === option" [attr.aria-disabled]="gone || null" [attr.aria-label]="gone ? option + ', out of stock' : null" [attr.title]="gone ? 'Out of stock' : null" (click)="choose(option)">{{ option }}</button>
                  }
                </div>
                @if (sizeNotice()) { <p class="field-error mt-2" role="alert" data-testid="quick-size-out">{{ sizeNotice() }}</p> }
                @else if (sizeError()) { <p class="field-error mt-2" role="alert" data-testid="quick-size-error">Please select a size.</p> }
              </fieldset>
            }
            <div class="mt-4 flex items-center gap-4">
              <span class="text-sm font-semibold">Quantity</span>
              <app-quantity-selector [value]="quantity()" [label]="item.name" [max]="maxQuantity()" (valueChange)="quantity.set($event)" />
            </div>
            <div class="mt-5 grid gap-2 sm:grid-cols-2">
              <button type="button" class="btn-primary !py-3 disabled:opacity-50" data-testid="quick-add" [disabled]="soldOut()" (click)="add()">{{ soldOut() ? 'Out of Stock' : 'Add to Cart' }}</button>
              <a [routerLink]="['/product', item.id]" class="btn-outline !py-3" (click)="close()">View full details</a>
            </div>
          </div>
        </div>
      }
    </dialog>
  `,
})
export class QuickViewComponent {
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly product = input.required<Product>();
  private readonly reviewStore = inject(ReviewService);
  protected readonly rating = computed(() => this.reviewStore.ratingOf(this.product()));

  protected readonly opened = signal(false);
  protected readonly discount = computed(() => discountPercent(this.product()));
  protected readonly soldOut = computed(() => !isAvailable(this.product()));
  protected readonly maxQuantity = computed(() => Math.max(1, quantityLimit(this.product(), this.size())));
  protected readonly sizeNotice = signal('');
  // Kept while the catalogue refreshes in the background; reset only for another product.
  protected readonly color = keptChoice(() => this.product().id, () => this.product().details?.colors ?? [], (colors) => colors[0]);
  protected readonly size = keptChoice(() => this.product().id, () => this.product().details?.sizes ?? [], (sizes) => (sizes.length === 1 ? sizes[0] : undefined));
  protected readonly quantity = linkedSignal(() => Math.min(1, this.maxQuantity()));
  protected readonly sizeError = signal(false);

  protected sizeGone(size: string): boolean {
    return !!this.product().sizeStock?.length && availableFor(this.product(), size) <= 0;
  }

  protected choose(option: string): void {
    if (this.sizeGone(option)) return void this.sizeNotice.set(SIZE_OUT_OF_STOCK);
    this.sizeNotice.set('');
    this.size.set(option);
    this.sizeError.set(false);
  }

  open(): void {
    this.opened.set(true);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected add(): void {
    const product = this.product();
    if (this.soldOut()) return;
    if (product.details?.sizes?.length && !this.size()) {
      this.sizeError.set(true);
      return;
    }
    const key = this.cart.add(product, Math.min(this.quantity(), this.maxQuantity()), { size: this.size(), color: this.color() });
    if (!key) return;
    this.close();
    void this.router.navigate(['/added-to-cart'], { queryParams: { item: key } });
  }
}
