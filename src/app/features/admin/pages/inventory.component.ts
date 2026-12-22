import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-inventory',
  imports: [PageHeaderComponent, RouterLink, RupeesPipe],
  template: `
    <app-page-header heading="Inventory" subtitle="Stock levels and units sold. Edit a product to change its stock.">
      <input #box type="search" class="field !w-64" placeholder="Filter by product or category" aria-label="Filter products" [value]="term()" (input)="term.set(box.value)" />
    </app-page-header>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[640px]">
        <thead><tr><th>Product</th><th>Category</th><th class="text-right">Price</th><th class="text-right">In stock</th><th class="text-right">Units sold</th><th class="text-right">Actions</th></tr></thead>
        <tbody>
          @for (product of rows(); track product.id) {
            <tr>
              <td><span class="flex items-center gap-3 font-medium"><img [src]="product.image" alt="" class="size-10 rounded-md object-cover object-top" loading="lazy" />{{ product.name }}</span></td>
              <td class="text-muted">{{ product.categoryName }}</td>
              <td class="text-right">{{ product.price | rupees }}</td>
              <td class="text-right" [class.text-red-700]="(product.stock ?? 0) === 0">{{ product.stock ?? 0 }}</td>
              <td class="text-right">{{ product.sold }}</td>
              <td class="text-right"><a class="font-semibold text-primary underline" [routerLink]="['/product', product.id]">View</a></td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="py-8 text-center text-muted">No products match.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class InventoryComponent {
  readonly q = input<string>();
  private readonly data = inject(AdminDataService);
  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    const lines = this.data.orders().flatMap((o) => o.lines);
    return this.data.catalogue.products()
      .map((p) => ({
        ...p,
        categoryName: this.data.catalogue.categoryName(p.category),
<<<<<<< HEAD
        sold: lines.filter((l) => l.product.id === p.id).reduce((sum, l) => sum + l.quantity, 0),
=======
        sold: p.sold ?? lines.filter((l) => l.product.id === p.id).reduce((sum, l) => sum + l.quantity, 0),
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      }))
      .filter((p) => `${p.name} ${p.categoryName}`.toLowerCase().includes(term));
  });
}
