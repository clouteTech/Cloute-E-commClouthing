import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ProductService } from '../../core/services/product.service';

@Component({
  selector: 'app-categories-page',
  imports: [RouterLink, LucideDynamicIcon],
  templateUrl: './categories-page.component.html',
})
export class CategoriesPageComponent {
  private readonly catalogue = inject(ProductService);

  protected readonly categories = computed(() =>
    this.catalogue.categories().map((category) => ({
      ...category,
      count: this.catalogue.products().filter((p) => p.category === category.id).length,
    })),
  );
}
