import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { PageHeaderComponent } from '../components/page-header.component';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-categories',
  imports: [LucideDynamicIcon, PageHeaderComponent, RouterLink],
  template: `
<<<<<<< HEAD
    <app-page-header heading="Collection Management" subtitle="The six store collections and the products in each. The collection list is fixed." />
=======
    <app-page-header heading="Category Management" subtitle="The six store categories and the products in each. The category list is fixed." />
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      @for (category of categories(); track category.id) {
        <a class="admin-card flex items-center gap-4 hover:border-primary" routerLink="/admin/inventory" [queryParams]="{ q: category.name }">
          <svg [lucideIcon]="category.icon" [size]="28" class="shrink-0 text-primary"></svg>
          <span>
            <span class="block font-semibold">{{ category.name }}</span>
            <span class="text-[13px] text-muted">{{ category.count }} {{ category.count === 1 ? 'product' : 'products' }}</span>
          </span>
        </a>
      }
    </div>
  `,
})
export class CategoriesComponent {
  private readonly catalogue = inject(AdminDataService).catalogue;
  protected readonly categories = computed(() =>
    this.catalogue.categories().map((c) => ({
      ...c,
      count: this.catalogue.products().filter((p) => p.category === c.id).length,
    })),
  );
}
