import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideCrown, LucideDynamicIcon, LucideGem, LucideHeart, LucideIconData, LucidePackage, LucidePalette, LucidePencil, LucidePlus,
  LucideShirt, LucideShoppingBag, LucideSnowflake, LucideSparkles, LucideStar, LucideTrash2, LucideUpload, LucideWandSparkles,
} from '@lucide/angular';
import { PermissionService } from '../../../core/accounts/permission.service';
import { Category, CategoryEdit } from '../../../core/models/category.model';
import { ToastService } from '../../../core/services/toast.service';
import { errorMessage } from '../../../core/utils/http-error';
import { compressImage } from '../../../core/utils/image-upload';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { AdminDataService } from '../data/admin-data.service';

/**
 * Icons an administrator can give a category. Only icons the store already uses elsewhere: every icon the app
 * imports, even on this lazily loaded page, is added to the bundle every customer downloads first.
 */
const ICONS: readonly LucideIconData[] = [
  LucideCrown.icon, LucideSparkles.icon, LucideWandSparkles.icon, LucideSnowflake.icon, LucideShirt.icon, LucideGem.icon,
  LucideShoppingBag.icon, LucidePackage.icon, LucideHeart.icon, LucideStar.icon, LucidePalette.icon,
];

type Editing = { mode: 'new' } | { mode: 'edit'; category: Category };

@Component({
  selector: 'app-admin-categories',
  imports: [
    ConfirmDialogComponent, LucideDynamicIcon, LucidePencil, LucidePlus, LucideTrash2, LucideUpload, ModalComponent, PageHeaderComponent,
    ReactiveFormsModule, RouterLink,
  ],
  template: `
    <app-page-header heading="Category Management" subtitle="The store's categories and the products in each. Customers see changes at once.">
      @if (access.can('categories:create')) {
        <button type="button" class="btn-primary !rounded-lg" data-testid="add-category" (click)="openNew()"><svg lucidePlus [size]="16"></svg>Add Category</button>
      }
    </app-page-header>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      @for (category of categories(); track category.id) {
        <div class="admin-card flex items-center gap-3 hover:border-primary" [attr.data-category]="category.id">
          <a class="flex min-w-0 flex-1 items-center gap-4" routerLink="/admin/inventory" [queryParams]="{ category: category.id }">
            <svg [lucideIcon]="category.icon" [size]="28" class="shrink-0 text-primary"></svg>
            <span class="min-w-0">
              <span class="block font-semibold leading-snug">{{ category.name }}</span>
              <span class="text-[13px] text-muted" data-testid="category-count">{{ category.count }} {{ category.count === 1 ? 'product' : 'products' }}</span>
            </span>
          </a>
          @if (access.can('categories:edit')) {
            <button type="button" class="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-section hover:text-primary" [attr.aria-label]="'Edit ' + category.name" data-testid="edit-category" (click)="openEdit(category)">
              <svg lucidePencil [size]="16"></svg>
            </button>
          }
          @if (access.can('categories:delete')) {
            <button type="button" class="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-red-50 hover:text-red-700" [attr.aria-label]="'Delete ' + category.name" data-testid="delete-category" (click)="askDelete(category, confirm)">
              <svg lucideTrash2 [size]="16"></svg>
            </button>
          }
        </div>
      } @empty {
        <p class="admin-card text-sm text-muted sm:col-span-2 xl:col-span-4">No categories yet. Add one to start listing products.</p>
      }
    </div>

    <app-confirm-dialog #confirm
      [heading]="'Delete ' + (deleting()?.name ?? 'category') + '?'"
      text="It is removed from the store menus and the shop. It has no products, so nothing else changes."
      action="Delete Category"
      (confirmed)="remove()" />

    @if (editing(); as e) {
      <app-modal [heading]="e.mode === 'new' ? 'Add Category' : 'Edit ' + e.category.name" (closed)="close()">
        <form class="grid gap-3 text-sm" [formGroup]="form" novalidate (ngSubmit)="save()" data-testid="category-form">
          <label class="font-semibold">Category Name *
            <input class="field mt-1" formControlName="name" maxlength="60" data-testid="c-name" />
            @if (show('name')) { <span class="field-error block" data-testid="e-c-name">Enter the category name.</span> }
          </label>
          <label class="font-semibold">Menu Label
            <input class="field mt-1" formControlName="navLabel" maxlength="30" placeholder="Same as the name" data-testid="c-nav" />
            <span class="mt-1 block text-xs font-normal text-muted">The shorter name used in the menus. Leave blank to use the name.</span>
          </label>
          <label class="font-semibold">Description
            <textarea class="field mt-1 min-h-20" formControlName="description" maxlength="200" data-testid="c-description"></textarea>
          </label>
          <label class="font-semibold">Subcategories
            <input class="field mt-1" formControlName="subcategories" placeholder="For example: Tops, Skirts, Other" data-testid="c-subcategories" />
            <span class="mt-1 block text-xs font-normal text-muted">Separate with commas. Leave blank for "Other".</span>
          </label>

          <fieldset>
            <legend class="font-semibold">Icon *</legend>
            <div class="mt-1 grid grid-cols-6 gap-2" role="radiogroup" aria-label="Category icon" data-testid="c-icons">
              @for (icon of icons; track icon.name) {
                <button type="button" role="radio" class="grid h-10 place-items-center rounded-lg border" [attr.aria-checked]="icon.name === iconName()" [attr.aria-label]="icon.name"
                  [class]="icon.name === iconName() ? 'border-primary bg-primary/10 text-primary' : 'border-line text-muted hover:text-primary'" (click)="icon$.set(icon)">
                  <svg [lucideIcon]="icon" [size]="20"></svg>
                </button>
              }
            </div>
          </fieldset>

          <div>
            <p class="font-semibold">Category Image *</p>
            <div class="mt-1 flex items-center gap-3">
              @if (image()) {
                <img [src]="image()" alt="Category image" class="size-20 shrink-0 rounded-full bg-section object-cover object-top" data-testid="c-image-preview" />
              } @else {
                <span class="grid size-20 shrink-0 place-items-center rounded-full bg-section text-xs text-muted">No image</span>
              }
              <div class="grid min-w-0 flex-1 gap-2">
                <label class="btn-outline !rounded-lg !py-2 cursor-pointer justify-center"><svg lucideUpload [size]="16"></svg>Upload image
                  <input type="file" accept="image/*" class="sr-only" data-testid="c-image-file" (change)="upload($event)" />
                </label>
                <input #url class="field" placeholder="or paste an https:// image address" data-testid="c-image-url" (change)="useUrl(url.value)" />
              </div>
            </div>
            @if (attempted() && !image()) { <span class="field-error mt-1 block" data-testid="e-c-image">Add a category image.</span> }
          </div>

          @if (e.mode === 'new') {
            <p class="rounded-lg bg-section p-3 text-xs text-muted">Products in a new category need their own GST rate and HSN code, set in Products.</p>
          }
          @if (message()) { <p class="field-error" role="alert" data-testid="c-message">{{ message() }}</p> }
          <div class="mt-2 flex justify-end gap-3">
            <button type="button" class="btn-cancel" (click)="close()">Cancel</button>
            <button type="submit" class="btn-primary !rounded-lg disabled:opacity-60" [disabled]="saving()" data-testid="c-save">{{ saving() ? 'Saving…' : e.mode === 'new' ? 'Add Category' : 'Save Changes' }}</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class CategoriesComponent {
  protected readonly access = inject(PermissionService);
  private readonly catalogue = inject(AdminDataService).catalogue;
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected readonly categories = computed(() =>
    this.catalogue.categories().map((c) => ({
      ...c,
      count: this.catalogue.products().filter((p) => p.category === c.id).length,
    })),
  );

  protected readonly editing = signal<Editing | null>(null);
  protected readonly deleting = signal<Category | null>(null);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly image = signal('');
  protected readonly icon$ = signal<LucideIconData>(ICONS[0]);
  protected readonly iconName = computed(() => this.icon$().name);

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/[a-zA-Z0-9]/), Validators.maxLength(60)] }),
    navLabel: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(30)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    subcategories: new FormControl('', { nonNullable: true }),
  });

  protected openNew(): void {
    this.reset();
    this.form.reset();
    this.icon$.set(ICONS[0]);
    this.image.set('');
    this.editing.set({ mode: 'new' });
  }

  protected openEdit(category: Category): void {
    this.reset();
    this.form.reset({
      name: category.name,
      navLabel: category.navLabel === category.name ? '' : category.navLabel,
      description: category.description,
      subcategories: category.subcategories.join(', '),
    });
    this.icon$.set(ICONS.find((i) => i.name === category.icon.name) ?? category.icon);
    this.image.set(category.image);
    this.editing.set({ mode: 'edit', category });
  }

  protected close(): void {
    if (!this.saving()) this.editing.set(null);
  }

  protected show(name: 'name'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (this.attempted() || control.touched);
  }

  protected async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.image.set(await compressImage(file, 600, 0.8));
      this.message.set('');
    } catch {
      this.message.set('That file could not be read as an image.');
    }
  }

  protected useUrl(value: string): void {
    const src = value.trim();
    if (!src) return;
    if (!/^https:\/\/\S+$/.test(src)) return void this.message.set('Enter an image address that starts with https://');
    this.image.set(src);
    this.message.set('');
  }

  protected async save(): Promise<void> {
    const editing = this.editing();
    if (!editing || this.saving()) return;
    this.attempted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || !this.image()) {
      this.message.set('Please correct the highlighted fields.');
      return;
    }
    const v = this.form.getRawValue();
    const edit: CategoryEdit = {
      name: v.name.trim(),
      navLabel: v.navLabel.trim() || v.name.trim(),
      description: v.description.trim(),
      subcategories: v.subcategories.split(',').map((s) => s.trim()).filter(Boolean),
      image: this.image(),
      icon: this.icon$(),
    };
    this.saving.set(true);
    this.message.set('');
    try {
      const saved = editing.mode === 'new' ? await this.catalogue.createCategory(edit) : await this.catalogue.saveCategory(editing.category.id, edit);
      this.toast.success(editing.mode === 'new' ? `${saved.name} was added.` : `${saved.name} was saved.`);
      this.saving.set(false);
      this.editing.set(null);
    } catch (error) {
      this.message.set(errorMessage(error));
      this.saving.set(false);
    }
  }

  /** A category with products cannot be deleted: say so instead of asking. */
  protected askDelete(category: Category & { count: number }, dialog: ConfirmDialogComponent): void {
    if (category.count) {
      this.toast.error(`${category.name} has ${category.count} ${category.count === 1 ? 'product' : 'products'}. Move or delete ${category.count === 1 ? 'it' : 'them'} in Products first.`);
      return;
    }
    this.deleting.set(category);
    dialog.open();
  }

  protected async remove(): Promise<void> {
    const category = this.deleting();
    if (!category) return;
    try {
      await this.catalogue.removeCategory(category.id);
      this.toast.success(`${category.name} was deleted.`);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.deleting.set(null);
    }
  }

  private reset(): void {
    this.attempted.set(false);
    this.saving.set(false);
    this.message.set('');
  }
}
