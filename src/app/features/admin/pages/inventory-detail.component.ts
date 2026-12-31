import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { PermissionService } from '../../../core/accounts/permission.service';
import { isRevenue } from '../analytics/order.utils';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { StatCardComponent } from '../components/stat-card.component';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { AdminDataService } from '../data/admin-data.service';
import { stockLevel } from './inventory.component';
import { sizeTotals } from '../../../core/inventory/size-stock';

/** /admin/inventory/:id: stock, sales and recent orders of one product. */
@Component({
  selector: 'app-admin-inventory-detail',
  imports: [DatePipe, LucideArrowLeft, PageHeaderComponent, RouterLink, RupeesPipe, StatCardComponent],
  template: `
    <a class="back-link" routerLink="/admin/inventory"><svg lucideArrowLeft [size]="15"></svg>Back to Inventory</a>
    @if (product(); as p) {
      <app-page-header eyebrow="Inventory" [heading]="p.name" [subtitle]="'Product ID ' + p.id + ' · ' + categoryName()">
        @if (access.can('products:edit')) {
          <a class="btn-primary !rounded-lg !py-2" [routerLink]="['/admin/products', p.id, 'edit']" data-testid="edit-stock">Update stock</a>
        }
      </app-page-header>

      <div class="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="inventory-stats">
        <app-stat-card label="In stock" [value]="stock() + ' units'" [note]="level().label" />
        <app-stat-card label="Units sold" [value]="sold() + ''" [note]="orderRows().length + ' orders in the store'" />
        <app-stat-card label="Stock value" [value]="(stock() * p.price | rupees)" [note]="'At ' + (p.price | rupees) + ' each'" />
        <app-stat-card label="Sales revenue" [value]="(revenue() | rupees)" note="From delivered and open orders" />
      </div>

      @if (p.sizeStock?.length) {
        <section class="admin-card mb-5 overflow-x-auto" aria-labelledby="size-stock-h" data-testid="inventory-size-stock">
          <h2 id="size-stock-h" class="mb-3 text-lg font-bold">Size-wise stock</h2>
          <table class="admin-table min-w-[480px]">
            <thead><tr><th>Size</th><th class="text-right">Stock Quantity</th><th class="text-right">Sold Quantity</th><th class="text-right">Available Stock</th><th>Status</th></tr></thead>
            <tbody>
              @for (row of p.sizeStock; track row.size) {
                <tr [attr.data-size]="row.size">
                  <td class="font-semibold">{{ row.size }}</td>
                  <td class="text-right">{{ row.stockQuantity }}</td>
                  <td class="text-right">{{ row.soldQuantity }}</td>
                  <td class="text-right font-semibold" [class.text-red-700]="row.availableQuantity === 0" data-testid="inventory-size-available">{{ row.availableQuantity }}</td>
                  <td><span class="inline-block rounded-md px-2 py-1 text-xs font-semibold" [class]="sizeLevel(row.availableQuantity).badge">{{ sizeLevel(row.availableQuantity).label }}</span></td>
                </tr>
              }
            </tbody>
            <tfoot><tr class="font-semibold"><td>Total</td><td class="text-right">{{ totals().stock }}</td><td class="text-right">{{ totals().sold }}</td><td class="text-right">{{ totals().available }}</td><td></td></tr></tfoot>
          </table>
        </section>
      }

      <div class="grid items-start gap-5 lg:grid-cols-[320px_1fr]">
        <section class="admin-card">
          <img [src]="p.image" [alt]="p.name" class="mb-4 aspect-[4/5] w-full rounded-xl bg-section object-cover object-top" />
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt class="text-muted">Status</dt>
            <dd><span class="inline-block rounded-md px-2 py-1 text-xs font-semibold" [class]="level().badge">{{ level().label }}</span></dd>
            <dt class="text-muted">Listing</dt><dd>{{ p.status === 'inactive' ? 'Inactive (hidden from sale)' : 'Active' }}</dd>
            <dt class="text-muted">Category</dt><dd>{{ categoryName() }}</dd>
            <dt class="text-muted">Price</dt><dd>{{ p.price | rupees }} <s class="text-muted">{{ p.originalPrice | rupees }}</s></dd>
            @if (p.details?.sizes?.length) { <dt class="text-muted">Sizes</dt><dd>{{ p.details!.sizes!.join(', ') }}</dd> }
            @if (p.details?.colors?.length) { <dt class="text-muted">Colours</dt><dd>{{ p.details!.colors!.join(', ') }}</dd> }
          </dl>
        </section>

        <section class="admin-card overflow-x-auto">
          <h2 class="mb-3 text-lg font-bold">Orders with this product</h2>
          <table class="admin-table min-w-[520px]">
            <thead><tr><th>Order ID</th><th>Date</th><th>Customer</th><th>Size</th><th class="text-right">Quantity</th><th class="text-right">Amount</th></tr></thead>
            <tbody>
              @for (row of orderRows().slice(0, 20); track row.id) {
                <tr>
                  <td class="font-medium">{{ row.id }}</td>
                  <td class="text-muted">{{ row.placedAt | date: 'dd MMM yyyy' }}</td>
                  <td>{{ row.customer }}</td>
                  <td>{{ row.sizes || '—' }}</td>
                  <td class="text-right">{{ row.quantity }}</td>
                  <td class="text-right">{{ row.total | rupees }}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="py-8 text-center text-muted">No orders include this product yet.</td></tr>
              }
            </tbody>
          </table>
        </section>
      </div>
    } @else {
      <p class="admin-card mt-4" data-testid="inventory-missing">{{ catalogue.loaded() ? 'This product does not exist or was removed.' : 'Loading…' }}</p>
    }
  `,
})
export class InventoryDetailComponent {
  /** Route parameter. */
  readonly id = input.required<string>();
  protected readonly access = inject(PermissionService);
  protected readonly catalogue = inject(AdminDataService).catalogue;
  private readonly orders = inject(AdminOrdersStore).orders;

  protected readonly product = computed(() => this.catalogue.getById(this.id()));
  protected readonly categoryName = computed(() => (this.product() ? this.catalogue.categoryName(this.product()!.category) : ''));
  protected readonly stock = computed(() => this.product()?.stock ?? 0);
  protected readonly level = computed(() => stockLevel(this.stock()));
  protected readonly totals = computed(() => sizeTotals(this.product()?.sizeStock ?? []));
  protected readonly sizeLevel = stockLevel;

  protected readonly orderRows = computed(() =>
    this.orders().flatMap((order) => {
      const lines = order.lines.filter((l) => l.product.id === this.id());
      if (!lines.length) return [];
      const quantity = lines.reduce((sum, l) => sum + l.quantity, 0);
      const total = lines.reduce((sum, l) => sum + l.total, 0);
      const sizes = lines.map((l) => (l.size ? `${l.size} × ${l.quantity}` : '')).filter(Boolean).join(', ');
      return [{ id: order.id, placedAt: order.placedAt, customer: order.address.name, sizes, quantity, total, counts: isRevenue(order) }];
    }),
  );
  protected readonly sold = computed(() => this.product()?.sold ?? this.orderRows().filter((r) => r.counts).reduce((sum, r) => sum + r.quantity, 0));
  protected readonly revenue = computed(() => this.orderRows().filter((r) => r.counts).reduce((sum, r) => sum + r.total, 0));
}
