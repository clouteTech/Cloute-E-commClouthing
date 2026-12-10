import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { ProductService } from '../../../../core/services/product.service';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card.component';

@Component({
  selector: 'app-trending-products',
  imports: [RouterLink, LucideArrowRight, ProductCardComponent],
  templateUrl: './trending-products.component.html',
  host: { class: 'block' },
})
export class TrendingProductsComponent {
  protected readonly products = inject(ProductService);
}
