import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideEye, LucidePencil, LucidePlus, LucideStar, LucideTrash2 } from '@lucide/angular';
import { Product } from '../../../core/models/product.model';
import { ProductService, toEdit } from '../../../core/services/product.service';
import { errorMessage } from '../../../core/utils/http-error';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { FlashBannerComponent } from '../components/flash-banner.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { FlashService } from '../data/flash.service';

/** Product Master: the catalogue as a table. Add, view and edit open their own pages (product-form). */
@Component({
  selector: 'app-admin-products',
  imports: [ConfirmDialogComponent, FlashBannerComponent, LucideEye, LucidePencil, LucidePlus, LucideStar, LucideTrash2, PageHeaderComponent, RouterLink, RupeesPipe],
  template: `
    <app-flash-banner [message]="flash()" />
    <app-page-header heading="Product Master" subtitle="Add, view, edit and delete the products customers see. Inactive products show as Out of Stock.">
      <input #box type="search" class="field !w-60" placeholder="Filter products" aria-label="Filter products" data-testid="filter" [value]="term()" (input)="term.set(box.value)" />
      <select #cat class="field !w-auto" aria-label="Filter by category" (change)="category.set(cat.value)">
        <option value="">All categories</option>
        @for (c of catalogue.categories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
      </select>
      <select #stat class="field !w-auto" aria-label="Filter by status" (change)="status.set(stat.value)">
        <option value="">All statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
      @if (access.can('products:create')) { <a class="btn-primary !py-2" routerLink="/admin/products/new" data-testid="add-product"><svg lucidePlus [size]="16"></svg>Add product</a> }
    </app-page-header>

    @if (error(); as problem) {
      <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{{ problem }}</p>
    }
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[1040px]" data-testid="product-table">
        <thead>
          <tr>
            <th>Product</th><th>Category</th><th class="text-right">MRP</th><th class="text-right">Offer Price</th><th class="text-right">Discount</th>
            <th>Rating</th><th class="text-right">Stock</th><th class="text-right">Sold</th><th>Status</th><th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (p of rows(); track p.id) {
            <tr [attr.data-testid]="'row-' + p.id">
              <td><span class="flex items-center gap-3 font-medium"><img [src]="p.image" alt="" class="size-12 rounded-md bg-section object-cover object-top" loading="lazy" />{{ p.name }}</span></td>
              <td class="text-muted">{{ p.categoryName }}</td>
              <td class="text-right"><s class="text-muted">{{ p.originalPrice | rupees }}</s></td>
              <td class="text-right font-semibold">{{ p.price | rupees }}</td>
              <td class="text-right">{{ p.discount }}%</td>
              <td class="whitespace-nowrap"><span class="inline-flex items-center gap-1"><svg lucideStar [size]="14" class="fill-amber-400 text-amber-400"></svg>{{ p.rating }}</span></td>
              <td class="text-right" [class.text-red-700]="(p.stock ?? 0) === 0">{{ p.stock ?? 0 }}</td>
              <td class="text-right">{{ p.sold ?? 0 }}</td>
              <td class="whitespace-nowrap">
                <span class="badge" [class.badge-off]="p.status === 'inactive'" [attr.data-testid]="'status-' + p.id">{{ p.status === 'inactive' ? 'Inactive' : 'Active' }}</span>
                @if (access.can('products:edit')) { <button type="button" class="mt-1 block text-xs font-semibold text-primary underline" [attr.data-testid]="'toggle-' + p.id" [disabled]="busy() === p.id" (click)="toggle(p)">{{ p.status === 'inactive' ? 'Set Active' : 'Set Inactive' }}</button> }
              </td>
              <td class="whitespace-nowrap text-right">
                <a class="icon-btn" [routerLink]="['/admin/products', p.id]" [attr.aria-label]="'View ' + p.name" title="View" [attr.data-testid]="'view-' + p.id"><svg lucideEye [size]="17"></svg></a>
                @if (access.can('products:edit')) { <a class="icon-btn" [routerLink]="['/admin/products', p.id, 'edit']" [attr.aria-label]="'Edit ' + p.name" title="Edit" [attr.data-testid]="'edit-' + p.id"><svg lucidePencil [size]="16"></svg></a> }
                @if (access.can('products:delete')) { <button type="button" class="icon-btn" [attr.aria-label]="'Delete ' + p.name" title="Delete" [attr.data-testid]="'delete-' + p.id" (click)="askDelete(p)"><svg lucideTrash2 [size]="16"></svg></button> }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="11" class="py-8 text-center text-muted">No products match.</td></tr>
          }
        </tbody>
      </table>
    </section>
    <p class="mt-4 text-[13px] text-muted">Showing {{ rows().length }} of {{ catalogue.products().length }} products</p>

    <app-confirm-dialog
      [heading]="'Delete ' + (deleting()?.name ?? 'product') + '?'"
      text="It is removed from the store and from customers' wishlists. Past orders keep their records."
      action="Delete Product"
      (confirmed)="remove()"
    />
  `,
})
export class ProductsComponent {
  protected readonly access = inject(PermissionService);
  readonly q = input<string>();
  protected readonly catalogue = inject(ProductService);

  protected readonly flash = signal(inject(FlashService).take());
  protected readonly error = signal('');
  protected readonly busy = signal<string | null>(null);
  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly category = signal('');
  protected readonly status = signal('');
  protected readonly deleting = signal<Product | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.catalogue.products()
      .map((p) => ({
        ...p,
        categoryName: this.catalogue.categoryName(p.category),
        discount: p.originalPrice > 0 && p.price <= p.originalPrice ? Math.round((1 - p.price / p.originalPrice) * 100) : 0,
      }))
      .filter(
        (p) =>
          `${p.name} ${p.categoryName}`.toLowerCase().includes(term) &&
          (!this.category() || p.category === this.category()) &&
          (!this.status() || (p.status ?? 'active') === this.status()),
      );
  });

  /** Active <-> Inactive straight from the list. Customers see the change immediately. */
  protected async toggle(product: Product): Promise<void> {
    const next = product.status === 'inactive' ? 'active' : 'inactive';
    this.busy.set(product.id);
    this.error.set('');
    try {
      await this.catalogue.save(product.id, { ...toEdit(product), status: next });
      this.flash.set({
        title: `${product.name} is now ${next === 'active' ? 'Active' : 'Inactive'}.`,
        text: next === 'inactive' ? 'Customers see it as Out of Stock.' : 'Customers can buy it again if it has stock.',
      });
    } catch (e) {
      this.flash.set(null);
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(null);
    }
  }

  protected askDelete(product: Product): void {
    this.deleting.set(product);
    this.dialog().open();
  }

  protected async remove(): Promise<void> {
    const product = this.deleting();
    if (!product) return;
    try {
      await this.catalogue.remove(product.id);
      this.error.set('');
      this.flash.set({ title: `${product.name} was deleted.` });
    } catch (e) {
      this.flash.set(null);
      this.error.set(errorMessage(e));
    }
  }
}
