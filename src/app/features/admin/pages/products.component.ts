<<<<<<< HEAD
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { LucideArrowDown, LucideArrowUp, LucidePlus, LucideStar, LucideTrash2, LucideUpload } from '@lucide/angular';
import { ProductEdit, ProductService, emptyEdit, toEdit } from '../../../core/services/product.service';
import { CategoryId } from '../../../core/models/category.model';
import { errorMessage } from '../../../core/utils/http-error';
import { compressImage } from '../../../core/utils/image-upload';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

type TextField = 'name' | 'description' | 'badge' | 'type';
type NumberField = 'price' | 'originalPrice' | 'stock';

/** Admin product manager: a list of the catalogue, and a form to add, edit or delete a product. */
@Component({
  selector: 'app-admin-products',
  imports: [LucideArrowDown, LucideArrowUp, LucidePlus, LucideStar, LucideTrash2, LucideUpload, PageHeaderComponent, RupeesPipe],
  template: `
    @if (!editing()) {
      <app-page-header heading="Products" subtitle="Add, edit and delete the products customers see.">
        <input #box type="search" class="field !w-60" placeholder="Filter products" aria-label="Filter products" [value]="term()" (input)="term.set(box.value)" />
        <button type="button" class="btn-primary !py-2" data-testid="add-product" (click)="startNew()"><svg lucidePlus [size]="16"></svg>Add product</button>
      </app-page-header>
      @if (message(); as note) {
        <p role="status" class="mb-4 rounded-lg px-4 py-3 text-sm" [class]="note.error ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'">{{ note.text }}</p>
      }
      <section class="admin-card overflow-x-auto">
        <table class="admin-table min-w-[760px]" data-testid="product-table">
          <thead><tr><th>Product</th><th>Category</th><th class="text-right">Price</th><th class="text-right">Discount</th><th class="text-right">Stock</th><th class="text-right">Sold</th><th class="text-right">Actions</th></tr></thead>
          <tbody>
            @for (p of rows(); track p.id) {
              <tr>
                <td><span class="flex items-center gap-3 font-medium"><img [src]="p.image" alt="" class="size-12 rounded-md bg-section object-cover object-top" loading="lazy" />{{ p.name }}</span></td>
                <td class="text-muted">{{ p.categoryName }}</td>
                <td class="text-right">{{ p.price | rupees }}</td>
                <td class="text-right">{{ p.discount }}%</td>
                <td class="text-right" [class.text-red-700]="(p.stock ?? 0) === 0">{{ p.stock ?? 0 }}</td>
                <td class="text-right">{{ p.sold }}</td>
                <td class="whitespace-nowrap text-right">
                  <button type="button" class="font-semibold text-primary underline" [attr.data-testid]="'edit-' + p.id" (click)="startEdit(p.id)">Edit</button>
                  <button type="button" class="ml-3 font-semibold text-red-700 underline" [attr.data-testid]="'delete-' + p.id" (click)="remove(p.id, p.name)">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="py-8 text-center text-muted">No products match.</td></tr>
            }
          </tbody>
        </table>
      </section>
    } @else {
      <app-page-header [heading]="editingId() ? 'Edit product' : 'Add product'" subtitle="Everything customers see about the product, plus its price and stock.">
        <button type="button" class="btn-outline !py-2" [disabled]="saving()" (click)="cancel()">Cancel</button>
        <button type="button" class="btn-primary !py-2" data-testid="save-product" [disabled]="saving()" (click)="save()">{{ saving() ? 'Saving…' : 'Save product' }}</button>
      </app-page-header>
      @if (message(); as note) {
        <p role="status" class="mb-4 rounded-lg px-4 py-3 text-sm" [class]="note.error ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'">{{ note.text }}</p>
      }
      <div class="grid items-start gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div class="space-y-5">
          <section class="admin-card space-y-4" aria-labelledby="details-h">
            <h2 id="details-h" class="admin-card-title">Details</h2>
            <label class="block text-sm font-medium">Product name
              <input class="field mt-1" data-testid="f-name" [value]="draft().name" (input)="text('name', $event)" maxlength="120" />
            </label>
            <div class="grid gap-4 sm:grid-cols-2">
              <label class="block text-sm font-medium">Category
                <select class="field mt-1" data-testid="f-category" (change)="setCategory($event)">
                  @for (c of catalogue.categories(); track c.id) { <option [value]="c.id" [selected]="draft().category === c.id">{{ c.name }}</option> }
                </select>
              </label>
              <label class="block text-sm font-medium">Badge
                <input class="field mt-1" [value]="draft().badge" (input)="text('badge', $event)" maxlength="40" placeholder="e.g. Bestseller" />
              </label>
            </div>
            @if (isJewellery()) {
              <label class="block text-sm font-medium">Jewellery type
                <input class="field mt-1" data-testid="f-type" [value]="draft().type" (input)="text('type', $event)" maxlength="40" placeholder="e.g. Necklace set, Earrings, Bangles" />
              </label>
            }
            <label class="block text-sm font-medium">Description
              <textarea class="field mt-1" rows="4" data-testid="f-description" [value]="draft().description" (input)="text('description', $event)" maxlength="1200"></textarea>
            </label>
            <div class="flex flex-wrap gap-6 text-sm font-medium">
              <label class="flex items-center gap-2"><input type="checkbox" [checked]="draft().trending" (change)="flag('trending', $event)" />Show in Featured</label>
              <label class="flex items-center gap-2"><input type="checkbox" [checked]="draft().isNew" (change)="flag('isNew', $event)" />New arrival</label>
            </div>
          </section>

          <section class="admin-card space-y-4" aria-labelledby="price-h">
            <h2 id="price-h" class="admin-card-title">Price and stock</h2>
            <div class="grid gap-4 sm:grid-cols-3">
              <label class="block text-sm font-medium">Selling price (₹)
                <input class="field mt-1" type="number" min="1" step="1" data-testid="f-price" [value]="draft().price" (input)="num('price', $event)" />
              </label>
              <label class="block text-sm font-medium">Original price (₹)
                <input class="field mt-1" type="number" min="1" step="1" data-testid="f-original" [value]="draft().originalPrice" (input)="num('originalPrice', $event)" />
              </label>
              <label class="block text-sm font-medium">Stock (units)
                <input class="field mt-1" type="number" min="0" step="1" data-testid="f-stock" [value]="draft().stock" (input)="num('stock', $event)" />
              </label>
            </div>
            <p class="text-sm text-muted">Customers see <strong class="text-ink">{{ discount() }}% off</strong>. Stock reduces with every order and returns when an order is cancelled.</p>
          </section>

          <section class="admin-card space-y-4" aria-labelledby="opt-h">
            <h2 id="opt-h" class="admin-card-title">Options</h2>
            @if (!isJewellery()) {
              <label class="block text-sm font-medium">Sizes <span class="font-normal text-muted">(comma separated, e.g. XS, S, M, L, XL, XXL or Free Size)</span>
                <input class="field mt-1" data-testid="f-sizes" [value]="sizesText()" (input)="sizesText.set(value($event))" />
              </label>
            } @else {
              <p class="text-sm text-muted">Jewellery has no size options.</p>
            }
            <label class="block text-sm font-medium">Colours <span class="font-normal text-muted">(comma separated)</span>
              <input class="field mt-1" data-testid="f-colors" [value]="colorsText()" (input)="colorsText.set(value($event))" />
            </label>
          </section>

          <section class="admin-card" aria-labelledby="spec-h">
            <div class="mb-3 flex items-center justify-between">
              <h2 id="spec-h" class="admin-card-title">{{ isJewellery() ? 'Material & details' : 'Fabric & details' }}</h2>
              <button type="button" class="btn-light !py-1.5 border border-line" (click)="addSpec()"><svg lucidePlus [size]="14"></svg>Add row</button>
            </div>
            <ul class="space-y-2">
              @for (spec of draft().specs; track $index; let i = $index) {
                <li class="grid grid-cols-[1fr_1.6fr_auto] gap-2">
                  <input class="field" aria-label="Detail name" [value]="spec.label" (input)="spec_(i, 'label', $event)" maxlength="40" />
                  <input class="field" aria-label="Detail value" [value]="spec.value" (input)="spec_(i, 'value', $event)" maxlength="120" />
                  <button type="button" class="grid size-10 place-items-center rounded-full hover:bg-section" aria-label="Remove row" (click)="removeSpec(i)"><svg lucideTrash2 [size]="16"></svg></button>
                </li>
              } @empty {
                <li class="text-sm text-muted">No details yet.</li>
              }
            </ul>
          </section>
        </div>

        <section class="admin-card" aria-labelledby="img-h">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="img-h" class="admin-card-title">Product images</h2>
            <label class="btn-light cursor-pointer !py-1.5 border border-line">
              <svg lucideUpload [size]="14"></svg>Upload
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-testid="f-upload" (change)="upload($event)" />
            </label>
          </div>
          <p class="mb-3 text-xs text-muted">The first image is the main photo. Use real photographs. Uploads are resized automatically.</p>
          <ul class="space-y-3">
            @for (image of draft().gallery; track image.src; let i = $index; let first = $first; let last = $last) {
              <li class="flex items-center gap-3 rounded-xl border border-line p-2">
                <img [src]="image.src" alt="" class="size-16 shrink-0 rounded-lg bg-section object-cover object-top" />
                <div class="min-w-0 flex-1">
                  <input class="field !py-1.5" aria-label="Image caption" [value]="image.label" (input)="caption(i, $event)" maxlength="40" />
                  @if (first) { <p class="mt-1 flex items-center gap-1 text-xs font-semibold text-primary"><svg lucideStar [size]="12" fill="currentColor"></svg>Main image</p> }
                </div>
                <div class="flex flex-col">
                  <button type="button" class="grid size-7 place-items-center rounded hover:bg-section disabled:opacity-30" aria-label="Move up" [disabled]="first" (click)="move(i, -1)"><svg lucideArrowUp [size]="14"></svg></button>
                  <button type="button" class="grid size-7 place-items-center rounded hover:bg-section disabled:opacity-30" aria-label="Move down" [disabled]="last" (click)="move(i, 1)"><svg lucideArrowDown [size]="14"></svg></button>
                </div>
                <button type="button" class="grid size-9 place-items-center rounded-full hover:bg-section" aria-label="Remove image" (click)="removeImage(i)"><svg lucideTrash2 [size]="16"></svg></button>
              </li>
            } @empty {
              <li class="text-sm text-muted">No images yet. Upload at least one.</li>
            }
          </ul>
          <div class="mt-3 flex gap-2">
            <input #url class="field" placeholder="Or paste an image address (https://…)" aria-label="Image address" />
            <button type="button" class="btn-outline !py-2" (click)="addUrl(url)">Add</button>
          </div>
        </section>
      </div>
    }
=======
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
      <a class="btn-primary !py-2" routerLink="/admin/products/new" data-testid="add-product"><svg lucidePlus [size]="16"></svg>Add product</a>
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
                <button type="button" class="mt-1 block text-xs font-semibold text-primary underline" [attr.data-testid]="'toggle-' + p.id" [disabled]="busy() === p.id" (click)="toggle(p)">{{ p.status === 'inactive' ? 'Set Active' : 'Set Inactive' }}</button>
              </td>
              <td class="whitespace-nowrap text-right">
                <a class="icon-btn" [routerLink]="['/admin/products', p.id]" [attr.aria-label]="'View ' + p.name" title="View" [attr.data-testid]="'view-' + p.id"><svg lucideEye [size]="17"></svg></a>
                <a class="icon-btn" [routerLink]="['/admin/products', p.id, 'edit']" [attr.aria-label]="'Edit ' + p.name" title="Edit" [attr.data-testid]="'edit-' + p.id"><svg lucidePencil [size]="16"></svg></a>
                <button type="button" class="icon-btn" [attr.aria-label]="'Delete ' + p.name" title="Delete" [attr.data-testid]="'delete-' + p.id" (click)="askDelete(p)"><svg lucideTrash2 [size]="16"></svg></button>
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
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  `,
})
export class ProductsComponent {
  readonly q = input<string>();
  protected readonly catalogue = inject(ProductService);
<<<<<<< HEAD
  private readonly data = inject(AdminDataService);

  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly draft = signal<ProductEdit>(emptyEdit());
  protected readonly sizesText = signal('');
  protected readonly colorsText = signal('');
  protected readonly saving = signal(false);
  protected readonly message = signal<{ text: string; error: boolean } | null>(null);

  protected readonly isJewellery = computed(() => this.draft().category === 'jewellery');
  protected readonly discount = computed(() => {
    const { price, originalPrice } = this.draft();
    return originalPrice > 0 && price > 0 && price <= originalPrice ? Math.round((1 - price / originalPrice) * 100) : 0;
  });
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    const lines = this.data.orders().flatMap((o) => o.lines);
=======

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
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    return this.catalogue.products()
      .map((p) => ({
        ...p,
        categoryName: this.catalogue.categoryName(p.category),
<<<<<<< HEAD
        discount: p.originalPrice > 0 ? Math.round((1 - p.price / p.originalPrice) * 100) : 0,
        sold: lines.filter((l) => l.product.id === p.id).reduce((s, l) => s + l.quantity, 0),
      }))
      .filter((p) => `${p.name} ${p.categoryName}`.toLowerCase().includes(term));
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
  protected text(field: TextField, event: Event): void {
    this.draft.update((d) => ({ ...d, [field]: this.value(event) }));
  }
  protected num(field: NumberField, event: Event): void {
    const raw = this.value(event);
    this.draft.update((d) => ({ ...d, [field]: raw === '' ? Number.NaN : Number(raw) }));
  }
  protected flag(field: 'trending' | 'isNew', event: Event): void {
    this.draft.update((d) => ({ ...d, [field]: (event.target as HTMLInputElement).checked }));
  }
  protected setCategory(event: Event): void {
    this.draft.update((d) => ({ ...d, category: this.value(event) as CategoryId }));
    if (this.isJewellery()) this.sizesText.set('');
  }
  protected addSpec(): void {
    this.draft.update((d) => ({ ...d, specs: [...d.specs, { label: '', value: '' }] }));
  }
  protected removeSpec(i: number): void {
    this.draft.update((d) => ({ ...d, specs: d.specs.filter((_, n) => n !== i) }));
  }
  protected spec_(i: number, key: 'label' | 'value', event: Event): void {
    this.draft.update((d) => ({ ...d, specs: d.specs.map((s, n) => (n === i ? { ...s, [key]: this.value(event) } : s)) }));
  }
  protected caption(i: number, event: Event): void {
    this.draft.update((d) => ({ ...d, gallery: d.gallery.map((g, n) => (n === i ? { ...g, label: this.value(event) } : g)) }));
  }
  protected move(i: number, by: number): void {
    this.draft.update((d) => {
      const gallery = [...d.gallery];
      [gallery[i], gallery[i + by]] = [gallery[i + by], gallery[i]];
      return { ...d, gallery };
    });
  }
  protected removeImage(i: number): void {
    this.draft.update((d) => ({ ...d, gallery: d.gallery.filter((_, n) => n !== i) }));
  }

  protected async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.addImage(await compressImage(file, 1100, 0.8), file.name.replace(/\.[^.]+$/, '').slice(0, 40));
    } catch {
      this.message.set({ text: 'That file could not be read as an image.', error: true });
    }
  }
  protected addUrl(input: HTMLInputElement): void {
    const src = input.value.trim();
    if (!/^https:\/\/\S+$/.test(src)) return void this.message.set({ text: 'Enter an image address that starts with https://', error: true });
    this.addImage(src, 'Product view');
    input.value = '';
  }
  private addImage(src: string, label: string): void {
    if (this.draft().gallery.length >= 12) return void this.message.set({ text: 'A product can have up to 12 images.', error: true });
    this.message.set(null);
    this.draft.update((d) => ({ ...d, gallery: [...d.gallery, { src, label: label || 'Product view' }] }));
  }

  protected startNew(): void {
    this.open(null, emptyEdit());
  }
  protected startEdit(id: string): void {
    const product = this.catalogue.getById(id);
    if (product) this.open(id, toEdit(product));
  }
  private open(id: string | null, edit: ProductEdit): void {
    this.editingId.set(id);
    this.draft.set(edit);
    this.sizesText.set(edit.sizes.join(', '));
    this.colorsText.set(edit.colors.join(', '));
    this.message.set(null);
    this.editing.set(true);
  }
  protected cancel(): void {
    this.message.set(null);
    this.editing.set(false);
  }

  protected async save(): Promise<void> {
    const d = this.draft();
    const edit: ProductEdit = {
      ...d,
      type: this.isJewellery() ? d.type.trim() : '',
      sizes: this.isJewellery() ? [] : split(this.sizesText()),
      colors: split(this.colorsText()),
      specs: d.specs.filter((s) => s.label.trim() && s.value.trim()),
    };
    const problem = validate(edit);
    if (problem) return void this.message.set({ text: problem, error: true });
    this.saving.set(true);
    try {
      const id = this.editingId();
      if (id) await this.catalogue.save(id, edit);
      else await this.catalogue.create(edit);
      this.editing.set(false);
      this.message.set({ text: id ? 'Product saved. Customers see the changes immediately.' : 'Product added to the store.', error: false });
    } catch (error) {
      this.message.set({ text: errorMessage(error), error: true });
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(id: string, name: string): Promise<void> {
    if (!confirm(`Delete “${name}”? It is removed from the store and from customers' wishlists. Past orders keep their records.`)) return;
    try {
      await this.catalogue.remove(id);
      this.message.set({ text: `“${name}” deleted.`, error: false });
    } catch (error) {
      this.message.set({ text: errorMessage(error), error: true });
    }
  }
}

const split = (text: string) => [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))];

function validate(e: ProductEdit): string | null {
  if (!e.name.trim()) return 'Enter the product name.';
  if (!e.description.trim()) return 'Enter a description.';
  if (!Number.isInteger(e.price) || e.price < 1) return 'Enter a selling price of at least ₹1 (whole rupees).';
  if (!Number.isInteger(e.originalPrice) || e.originalPrice < e.price) return 'The original price must be a whole number that is not lower than the selling price.';
  if (!Number.isInteger(e.stock) || e.stock < 0) return 'Enter the stock as a whole number, 0 or more.';
  if (!e.gallery.length) return 'Add at least one product image.';
  return null;
}
=======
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
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
