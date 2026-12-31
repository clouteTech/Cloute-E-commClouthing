import { PermissionService } from '../../../core/accounts/permission.service';
import { CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowDown, LucideArrowLeft, LucideArrowUp, LucidePlus, LucideStar, LucideTrash2, LucideUpload } from '@lucide/angular';
import { CategoryId } from '../../../core/models/category.model';
import { ProductStatus, discountOf } from '../../../core/models/product.model';
import { ProductEdit, ProductService, STANDARD_SIZES, emptyEdit, toEdit } from '../../../core/services/product.service';
import { errorMessage } from '../../../core/utils/http-error';
import { compressImage } from '../../../core/utils/image-upload';
import { FlashService } from '../data/flash.service';
import { CATEGORY_TAX, GST_SLABS } from '../../../core/tax/gst-config';
import { GstError, taxProfile } from '../../../core/tax/gst';

const whole = (control: AbstractControl): ValidationErrors | null =>
  control.value === null || control.value === '' || Number.isInteger(control.value) ? null : { whole: true };
const oneDecimal = (control: AbstractControl): ValidationErrors | null =>
  control.value === null || control.value === '' || Math.abs(control.value * 10 - Math.round(control.value * 10)) < 1e-9 ? null : { decimals: true };
/** The offer price can never be higher than the actual price (MRP). */
const offerNotAboveMrp = (group: AbstractControl): ValidationErrors | null => {
  const { price, originalPrice } = group.getRawValue();
  return typeof price === 'number' && typeof originalPrice === 'number' && price > originalPrice ? { offerAboveMrp: true } : null;
};
const split = (text: string) => [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))];

/** Product Master: Add, Edit and read-only View of one product. */
@Component({
  selector: 'app-product-form',
  imports: [CurrencyPipe, LucideArrowDown, LucideArrowLeft, LucideArrowUp, LucidePlus, LucideStar, LucideTrash2, LucideUpload, ReactiveFormsModule, RouterLink],
  templateUrl: './product-form.component.html',
})
export class ProductFormComponent {
  protected readonly access = inject(PermissionService);
  /** Route parameter. Absent when adding. */
  readonly id = input<string>();
  /** Route data. */
  readonly mode = input.required<'new' | 'edit' | 'view'>();

  protected readonly catalogue = inject(ProductService);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);

  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly stars = [1, 2, 3, 4, 5];

  // Everything that is not a single value lives in signals.
  protected readonly gallery = signal<{ src: string; label: string }[]>([]);
  protected readonly specs = signal<{ label: string; value: string }[]>([]);
  /**
   * Size-wise stock: one row per size. The admin sets the stock taken in; units sold come from orders and are shown
   * read-only; available = stock - sold. Jewellery has no rows and uses the overall Stock and Sold fields.
   */
  protected readonly sizeRows = signal<{ size: string; stock: number | null; sold: number }[]>([]);
  protected readonly newSize = signal('');
  protected readonly sizeMessage = signal('');
  protected readonly sized = computed(() => !this.isJewellery() && this.sizeRows().length > 0);
  protected readonly sizeTotals = computed(() =>
    this.sizeRows().reduce(
      (t, r) => {
        const stock = Number(r.stock) || 0;
        return { stock: t.stock + stock, sold: t.sold + r.sold, available: t.available + Math.max(0, stock - r.sold) };
      },
      { stock: 0, sold: 0, available: 0 },
    ),
  );
  /** Why a size row cannot be saved, by row; empty when it can. */
  protected readonly sizeErrors = computed(() =>
    this.sizeRows().map((r) => {
      if (r.stock === null || !Number.isInteger(r.stock) || r.stock < 0) return 'Whole number, 0 or more.';
      if (r.stock > 1_000_000) return 'Too large.';
      if (r.stock < r.sold) return `At least ${r.sold} (already sold).`;
      return '';
    }),
  );
  protected readonly sizesText = computed(() => this.sizeRows().map((r) => r.size).join(', '));
  protected readonly colorsText = signal('');

  protected readonly form = new FormGroup(
    {
      name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)] }),
      description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(1200)] }),
      category: new FormControl<CategoryId>('dresses-gowns', { nonNullable: true, validators: [Validators.required] }),
      originalPrice: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(10_000_000), whole]),
      price: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(10_000_000), whole]),
      /** null: the category's default rate for the price. */
      gstRate: new FormControl<number | null>(null),
      hsn: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\s*(\d{4}|\d{6}|\d{8})\s*$/)] }),
      rating: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(5), oneDecimal]),
      stock: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(1_000_000), whole]),
      sold: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(100_000_000), whole]),
      status: new FormControl<ProductStatus>('active', { nonNullable: true, validators: [Validators.required] }),
      badge: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(40)] }),
      type: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(40)] }),
      trending: new FormControl(false, { nonNullable: true }),
      isNew: new FormControl(true, { nonNullable: true }),
    },
    { validators: [offerNotAboveMrp] },
  );
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly isJewellery = computed(() => this.values().category === 'jewellery');
  /** Calculated from the two prices, never typed. */
  protected readonly discount = computed(() => discountOf(Number(this.values().price), Number(this.values().originalPrice)));
  protected readonly rating = computed(() => Number(this.values().rating) || 0);
  protected readonly gstSlabs = GST_SLABS;
  /** The GST rate and HSN code customers are charged at the current offer price, and where they come from. */
  protected readonly gst = computed(() => {
    const v = this.values();
    const category = (v.category ?? 'dresses-gowns') as CategoryId;
    try {
      const profile = taxProfile({ name: v.name, category, gstRate: v.gstRate, hsn: v.hsn }, Number(v.price) || 0);
      const bands = CATEGORY_TAX[category]?.bands ?? [];
      const rule = bands.length > 1 ? bands.map((b) => (b.upTo === null ? `${b.rate}% above` : `${b.rate}% up to ₹${b.upTo.toLocaleString('en-IN')}`)).join(', ') : '';
      return {
        ...profile,
        text: `${profile.rate}%${v.gstRate === null || v.gstRate === undefined ? ' (category default' + (rule ? `: ${rule}` : '') + ')' : ''}`,
        hsnText: `${profile.hsn}${v.hsn?.trim() ? '' : ' (category default)'}`,
        error: '',
      };
    } catch (error) {
      return { rate: null, hsn: '', text: '', hsnText: '', error: error instanceof GstError ? error.message : 'GST could not be worked out.' };
    }
  });
  protected readonly available = computed(
    () => this.values().status === 'active' && (this.sized() ? this.sizeTotals().available : Number(this.values().stock) || 0) > 0,
  );

  private product = computed(() => this.catalogue.getById(this.id() ?? ''));
  protected readonly missing = computed(() => this.mode() !== 'new' && this.catalogue.loaded() && !this.product());
  protected readonly categoryName = computed(() => this.catalogue.categoryName((this.values().category ?? 'dresses-gowns') as CategoryId));
  protected readonly specRows = computed(() => this.specs().filter((s) => s.label.trim() && s.value.trim()));

  private filled = false;

  constructor() {
    // The live product arrives from the API; fill the form once it has (or at once for a new product).
    effect(() => {
      const ready = this.catalogue.loaded();
      const mode = this.mode();
      const product = this.product();
      untracked(() => {
        if (this.filled) return;
        if (mode === 'new') {
          this.filled = true;
          this.fill(emptyEdit());
        } else if (ready && product) {
          this.filled = true;
          this.fill(toEdit(product));
        }
      });
    });
  }

  private fill(edit: ProductEdit): void {
    this.form.reset({ ...edit, gstRate: edit.gstRate ?? null, hsn: edit.hsn ?? '', originalPrice: edit.originalPrice || null, price: edit.price || null, rating: edit.rating || null });
    this.gallery.set(edit.gallery.map((g) => ({ ...g })));
    this.specs.set(edit.specs.map((s) => ({ ...s })));
    this.sizeRows.set(edit.sizes.map((size) => {
      const row = edit.sizeStock.find((r) => r.size === size);
      return { size, stock: row?.stockQuantity ?? 0, sold: row?.soldQuantity ?? 0 };
    }));
    this.syncStockFields();
    this.colorsText.set(edit.colors.join(', '));
  }

  protected show(name: keyof ProductEdit): boolean {
    const control = this.form.get(name as string);
    return !!control && control.invalid && (this.attempted() || control.touched);
  }

  protected categoryChanged(): void {
    if (this.isJewellery()) this.sizeRows.update((rows) => rows.filter((r) => r.sold > 0)); // sold sizes stay, so nothing sold is lost
    this.syncStockFields();
  }

  /** With sizes, the overall Stock and Sold are the totals of the rows, not typed. */
  private syncStockFields(): void {
    const { stock, sold } = this.form.controls;
    if (this.sized()) {
      const t = this.sizeTotals();
      stock.setValue(t.available);
      sold.setValue(t.sold);
      stock.disable({ emitEvent: false });
      sold.disable({ emitEvent: false });
    } else if (this.mode() !== 'view') {
      stock.enable({ emitEvent: false });
      sold.enable({ emitEvent: false });
    }
  }

  protected setSizeStock(i: number, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Number(raw);
    this.sizeRows.update((rows) => rows.map((r, n) => (n === i ? { ...r, stock: value } : r)));
    this.syncStockFields();
  }

  /** Adds one size, or several separated by commas. */
  protected addSize(text = this.newSize()): void {
    const wanted = text.split(',').map((s) => s.trim()).filter(Boolean);
    if (!wanted.length) return void this.sizeMessage.set('Type a size, for example M or Free Size.');
    const taken = new Set(this.sizeRows().map((r) => r.size.toLowerCase()));
    const fresh = wanted.filter((s, i) => !taken.has(s.toLowerCase()) && wanted.findIndex((w) => w.toLowerCase() === s.toLowerCase()) === i);
    if (fresh.some((s) => s.length > 20)) return void this.sizeMessage.set('Keep each size to 20 characters.');
    this.sizeMessage.set(fresh.length ? '' : 'That size is already in the list.');
    this.sizeRows.update((rows) => [...rows, ...fresh.map((size) => ({ size, stock: 0 as number | null, sold: 0 }))]);
    this.newSize.set('');
    this.syncStockFields();
  }

  protected addStandardSizes(): void {
    this.addSize(STANDARD_SIZES.join(','));
  }

  /** A size that has sales cannot be removed: set its stock to what was sold instead. */
  protected removeSize(i: number): void {
    const row = this.sizeRows()[i];
    if (!row || row.sold > 0) return;
    this.sizeRows.update((rows) => rows.filter((_, n) => n !== i));
    this.syncStockFields();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
  protected setRating(stars: number): void {
    if (this.mode() === 'view') return;
    this.form.controls.rating.setValue(stars);
    this.form.controls.rating.markAsTouched();
  }

  protected addSpec(): void {
    this.specs.update((s) => [...s, { label: '', value: '' }]);
  }
  protected removeSpec(i: number): void {
    this.specs.update((s) => s.filter((_, n) => n !== i));
  }
  protected editSpec(i: number, key: 'label' | 'value', event: Event): void {
    this.specs.update((s) => s.map((row, n) => (n === i ? { ...row, [key]: this.value(event) } : row)));
  }
  protected caption(i: number, event: Event): void {
    this.gallery.update((g) => g.map((x, n) => (n === i ? { ...x, label: this.value(event) } : x)));
  }
  protected move(i: number, by: number): void {
    this.gallery.update((g) => {
      const next = [...g];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  }
  protected removeImage(i: number): void {
    this.gallery.update((g) => g.filter((_, n) => n !== i));
  }
  protected async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.addImage(await compressImage(file, 1100, 0.8), file.name.replace(/\.[^.]+$/, '').slice(0, 40));
    } catch {
      this.message.set('That file could not be read as an image.');
    }
  }
  protected addUrl(input: HTMLInputElement): void {
    const src = input.value.trim();
    if (!/^https:\/\/\S+$/.test(src)) return void this.message.set('Enter an image address that starts with https://');
    this.addImage(src, 'Product view');
    input.value = '';
  }
  private addImage(src: string, label: string): void {
    if (this.gallery().length >= 12) return void this.message.set('A product can have up to 12 images.');
    this.message.set('');
    this.gallery.update((g) => [{ src, label: label || 'Product view' }, ...g]); // newest becomes the main image shown on Home and listings
  }

  protected async save(): Promise<void> {
    if (this.mode() === 'view' || this.saving()) return;
    this.attempted.set(true);
    this.message.set('');
    this.form.markAllAsTouched();
    if (!this.isJewellery() && this.sizeErrors().some(Boolean)) {
      this.message.set('Check the stock of each size: a whole number, and not less than what has been sold.');
      return;
    }
    if (this.form.invalid || !this.gallery().length) {
      this.message.set(!this.gallery().length && this.form.valid ? 'Add at least one product image.' : 'Please correct the highlighted fields.');
      return;
    }
    if (this.gst().error) {
      this.message.set(`${this.gst().error} Choose a GST rate and enter the HSN code in Tax (GST).`);
      return;
    }
    const v = this.form.getRawValue();
    const jewellery = v.category === 'jewellery';
    const edit: ProductEdit = {
      name: v.name.trim(),
      description: v.description.trim(),
      category: v.category,
      originalPrice: Number(v.originalPrice),
      price: Number(v.price),
      gstRate: v.gstRate ?? null,
      hsn: v.hsn.trim(),
      rating: Number(v.rating),
      stock: this.sized() ? this.sizeTotals().available : Number(v.stock),
      sold: this.sized() ? this.sizeTotals().sold : Number(v.sold),
      sizeStock: jewellery ? [] : this.sizeRows().map((r) => ({ size: r.size, stockQuantity: Number(r.stock), soldQuantity: r.sold })),
      status: v.status,
      badge: v.badge.trim(),
      type: jewellery ? v.type.trim() : '',
      trending: v.trending,
      isNew: v.isNew,
      sizes: jewellery ? [] : this.sizeRows().map((r) => r.size),
      colors: split(this.colorsText()),
      specs: this.specRows().map((s) => ({ label: s.label.trim(), value: s.value.trim() })),
      gallery: this.gallery(),
    };
    this.saving.set(true);
    try {
      const saved = this.mode() === 'edit' && this.id() ? await this.catalogue.save(this.id()!, edit) : await this.catalogue.create(edit);
      if (saved.rating !== edit.rating || (saved.status ?? 'active') !== edit.status) {
        this.message.set('The server did not keep your changes. Restart the server (server folder) so it runs the latest version, then save again.');
        return;
      }
      this.flash.set({
        title: this.mode() === 'edit' ? `${edit.name} was saved.` : `${edit.name} was added to the store.`,
        text: edit.status === 'inactive' ? 'It is Inactive, so customers see it as Out of Stock.' : 'Customers see the changes immediately.',
      });
      await this.router.navigate(['/admin/products']);
    } catch (error) {
      this.message.set(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}
