import { Component, inject } from '@angular/core';
import { ProductService } from '../../core/services/product.service';
import { CategoryCardComponent } from '../../shared/components/category-card/category-card.component';

@Component({
  selector: 'app-categories-page',
  imports: [CategoryCardComponent],
  templateUrl: './categories-page.component.html',
})
export class CategoriesPageComponent {
  protected readonly categories = inject(ProductService).categories;
}
