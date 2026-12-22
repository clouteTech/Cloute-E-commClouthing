import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { discountPercent } from '../../../../core/models/product.model';
import { ProductService } from '../../../../core/services/product.service';

/** Special offers: the best current discounts, with real photographs. */
@Component({
  selector: 'app-promotional-banners',
  imports: [RouterLink, LucideArrowRight],
  templateUrl: './promotional-banners.component.html',
  host: { class: 'block' },
})
export class PromotionalBannersComponent {
  private readonly catalogue = inject(ProductService);
  protected readonly bestDiscount = computed(() => Math.max(0, ...this.catalogue.products().map(discountPercent)));
}
