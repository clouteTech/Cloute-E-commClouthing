import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../../core/services/product.service';

/** Row of arch-shaped category icons, each with a real photograph and the category name. Works as category navigation. */
@Component({
  selector: 'app-category-strip',
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
<<<<<<< HEAD
    <nav aria-label="Shop by collection">
      <ul class="flex gap-4 overflow-x-auto px-2 pb-3 pt-2 sm:gap-6 lg:justify-between lg:overflow-visible">
        @for (item of items(); track item.id) {
          <li class="shrink-0">
            <a [routerLink]="['/collections', item.id]" class="group flex w-[112px] flex-col items-center gap-3 sm:w-[140px] lg:w-[160px]" [attr.data-testid]="'strip-' + item.id" [attr.aria-current]="active() === item.id ? 'page' : null">
=======
    <nav aria-label="Shop by category">
      <ul class="flex gap-4 overflow-x-auto px-2 pb-3 pt-2 sm:gap-6 lg:justify-between lg:overflow-visible">
        @for (item of items(); track item.id) {
          <li class="shrink-0">
            <a [routerLink]="['/shop', item.id]" class="group flex w-[112px] flex-col items-center gap-3 sm:w-[140px] lg:w-[160px]" [attr.data-testid]="'strip-' + item.id" [attr.aria-current]="active() === item.id ? 'page' : null">
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
              <span class="block aspect-square w-full overflow-hidden rounded-full border-4 bg-section shadow-[0_6px_18px_rgba(31,26,28,0.15)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_12px_26px_rgba(31,26,28,0.22)]"
                [class]="active() === item.id ? 'border-primary' : 'border-white'">
                <img [src]="item.image" [alt]="item.name" loading="lazy" width="160" height="160" class="size-full rounded-full object-cover transition duration-500 group-hover:scale-110" [style.object-position]="item.id === 'jewellery' ? 'center' : 'center 15%'" />
              </span>
              <span class="text-center text-[13px] font-medium leading-tight sm:text-sm" [class.text-primary]="active() === item.id" [class.font-bold]="active() === item.id">{{ item.navLabel }}</span>
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class CategoryStripComponent {
  private readonly catalogue = inject(ProductService);
  /** The category id to highlight. */
  readonly active = input<string | undefined>();
  protected readonly items = computed(() => this.catalogue.categories());
}
