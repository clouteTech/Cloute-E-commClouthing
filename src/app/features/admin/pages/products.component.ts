import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalyticsStore } from '../analytics/analytics.store';
import { DataSourceToggleComponent } from '../components/data-source-toggle.component';
import { DateRangePickerComponent } from '../components/date-range-picker.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-products',
  imports: [DataSourceToggleComponent, DateRangePickerComponent, PageHeaderComponent, RouterLink, RupeesPipe],
  template: `
    <app-page-header heading="Products" subtitle="Best sellers in the date range, and the store catalogue.">
      <input #box type="search" class="field !w-64" placeholder="Filter products" aria-label="Filter products" [value]="term()" (input)="term.set(box.value)" />
      <app-data-source-toggle />
      <app-date-range-picker />
    </app-page-header>

    <section class="admin-card overflow-x-auto">
      <h2 class="admin-card-title mb-3">Best sellers · {{ store.label() }}</h2>
      <table class="admin-table min-w-[420px]">
        <thead><tr><th>Rank</th><th>Product</th><th class="text-right">Units sold</th><th class="text-right">Revenue</th></tr></thead>
        <tbody>
          @for (row of sellers(); track row.name) {
            <tr><td>{{ row.rank }}</td><td class="font-medium">{{ row.name }}</td><td class="text-right">{{ row.units }}</td><td class="text-right">{{ row.revenue | rupees }}</td></tr>
          } @empty {
            <tr><td colspan="4" class="py-6 text-center text-muted">No sales match.</td></tr>
          }
        </tbody>
      </table>
    </section>

    <h2 class="admin-card-title mb-3 mt-5">Catalogue</h2>
    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      @for (product of catalogue(); track product.id) {
        <a class="admin-card !p-3 hover:border-primary" [routerLink]="['/product', product.id]">
          <img [src]="product.image" alt="" class="h-28 w-full rounded-md object-contain" loading="lazy" />
          <span class="mt-2 block text-[13px] font-semibold">{{ product.name }}</span>
          <span class="block text-[13px] text-muted">{{ product.price | rupees }}</span>
        </a>
      } @empty {
        <p class="col-span-full text-[13px] text-muted">No catalogue products match.</p>
      }
    </div>
  `,
})
export class ProductsComponent {
  readonly q = input<string>();
  private readonly data = inject(AdminDataService);
  protected readonly store = inject(AnalyticsStore);
  protected readonly term = linkedSignal(() => this.q() ?? '');
  private readonly matches = (name: string) => name.toLowerCase().includes(this.term().trim().toLowerCase());

  protected readonly sellers = computed(() =>
    this.store.topProducts().map((p, i) => ({ ...p, rank: i + 1 })).filter((p) => this.matches(p.name)),
  );
  protected readonly catalogue = computed(() => this.data.catalogue.products().filter((p) => this.matches(p.name)));
}
