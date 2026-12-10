import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ProductService } from '../../../../core/services/product.service';

@Component({
  selector: 'app-product-categories',
  imports: [RouterLink, LucideDynamicIcon],
  templateUrl: './product-categories.component.html',
  host: { class: 'block' },
})
export class ProductCategoriesComponent {
  protected readonly products = inject(ProductService);
}
