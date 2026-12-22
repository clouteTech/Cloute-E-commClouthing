import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { Product } from '../../../../core/models/product.model';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card.component';

/** A titled row of product cards with a View All link (Featured Products, New Arrivals). */
@Component({
  selector: 'app-product-showcase',
  imports: [RouterLink, LucideArrowRight, ProductCardComponent],
  host: { class: 'block' },
  template: `
    <section [attr.aria-label]="title()">
      <div class="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 class="section-title sm:!text-[32px]">{{ title() }}</h2>
          <p class="text-sm text-muted">{{ subtitle() }}</p>
        </div>
        <a [routerLink]="link()" class="btn-primary shrink-0 px-6 py-3.5">View All <svg lucideArrowRight [size]="16"></svg></a>
      </div>
      <ul class="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4 xl:grid-cols-6">
        @for (product of products(); track product.id) {
          <li><app-product-card [product]="product" /></li>
        } @empty {
          <li class="col-span-full rounded-xl bg-section p-8 text-center text-sm text-muted">Nothing here yet.</li>
        }
      </ul>
    </section>
  `,
})
export class ProductShowcaseComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly link = input('/shop');
  readonly products = input.required<readonly Product[]>();
}
