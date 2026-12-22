import { Component, inject } from '@angular/core';
import { ProductService } from '../../core/services/product.service';
import { CategoryCardComponent } from '../../shared/components/category-card/category-card.component';

@Component({
  selector: 'app-collections-page',
  imports: [CategoryCardComponent],
  templateUrl: './collections-page.component.html',
})
export class CollectionsPageComponent {
  protected readonly catalogue = inject(ProductService);
}
