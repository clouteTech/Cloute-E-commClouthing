import { Component, inject } from '@angular/core';
import { ProductService } from '../../../../core/services/product.service';
import { CategoryCardComponent } from '../../../../shared/components/category-card/category-card.component';

@Component({
  selector: 'app-product-categories',
  imports: [CategoryCardComponent],
  templateUrl: './product-categories.component.html',
  host: { class: 'block' },
})
export class ProductCategoriesComponent {
  protected readonly products = inject(ProductService);
}
