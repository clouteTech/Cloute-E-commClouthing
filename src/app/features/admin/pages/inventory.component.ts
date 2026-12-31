import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideCheck, LucideChevronDown, LucideLayoutGrid } from '@lucide/angular';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

/** How a stock count is labelled and coloured, in the list and on the details page. */
export function stockLevel(stock: number): { label: string; badge: string } {
  if (stock <= 0) return { label: 'Out of stock', badge: 'bg-red-50 text-red-700' };
  if (stock <= 10) return { label: 'Low stock', badge: 'bg-amber-50 text-amber-800' };
  return { label: 'In stock', badge: 'bg-green-50 text-green-800' };
}

@Component({
  selector: 'app-admin-inventory',
  host: { '(document:click)': 'outside($event)' },
  imports: [LucideCheck, LucideChevronDown, LucideLayoutGrid, PageHeaderComponent, RouterLink, RupeesPipe],
  template: `
    <app-page-header heading="Inventory" subtitle="Stock levels and units sold. Open a product to see its stock details and orders.">
      <div #picker class="relative w-full min-w-[15rem] sm:w-72" (focusout)="leave($event)">
        <button
          #trigger
          type="button"
          class="field flex !w-full items-center gap-3 !py-2 text-left"
          [class.!border-primary]="!!category()"
          aria-haspopup="listbox"
          [attr.aria-expanded]="open()"
          aria-controls="inventory-category-list"
          [attr.aria-activedescendant]="open() ? 'inventory-category-' + active() : null"
          aria-label="Filter by category"
          data-testid="inventory-category"
          (click)="toggle()"
          (keydown)="key($event)"
        >
          @if (selected(); as c) {
            <img [src]="c.image" alt="" class="size-8 shrink-0 rounded-md object-cover object-top" />
            <span class="min-w-0 flex-1 truncate font-semibold" data-testid="inventory-category-label">{{ c.name }}</span>
          } @else {
            <span class="grid size-8 shrink-0 place-items-center rounded-md bg-section text-muted"><svg lucideLayoutGrid [size]="16"></svg></span>
            <span class="min-w-0 flex-1 truncate" [class.font-semibold]="category() === ''" [class.text-muted]="category() === null" data-testid="inventory-category-label">{{ category() === '' ? 'All Categories' : 'Select Category' }}</span>
          }
          <svg lucideChevronDown [size]="16" class="shrink-0 text-muted transition-transform" [class.rotate-180]="open()"></svg>
        </button>
        @if (open()) {
          <ul
            id="inventory-category-list"
            role="listbox"
            aria-label="Categories"
            tabindex="-1"
            class="absolute left-0 z-30 mt-1 max-h-[70dvh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-xl sm:left-auto sm:right-0 sm:w-80"
            data-testid="inventory-category-list"
          >
            @for (option of options(); track option.value; let i = $index) {
              <li
                role="option"
                [id]="'inventory-category-' + i"
                [attr.aria-selected]="option.value === currentValue()"
                class="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm"
                [class]="i === active() ? 'bg-section' : ''"
                [class.font-semibold]="option.value === currentValue()"
                data-testid="inventory-category-option"
                [attr.data-value]="option.value"
                (mouseenter)="active.set(i)"
                (mousedown)="$event.preventDefault()"
                (click)="pickOption(option.value)"
              >
                @if (option.image) {
                  <img [src]="option.image" [alt]="option.name" class="size-10 shrink-0 rounded-md object-cover object-top" loading="lazy" />
                } @else {
                  <span class="grid size-10 shrink-0 place-items-center rounded-md bg-section text-muted"><svg lucideLayoutGrid [size]="18"></svg></span>
                }
                <span class="min-w-0 flex-1 truncate">{{ option.name }}</span>
                <span class="shrink-0 rounded-full bg-section px-2 py-0.5 text-xs text-muted">{{ option.count }}</span>
                @if (option.value === currentValue()) { <svg lucideCheck [size]="16" class="shrink-0 text-primary"></svg> }
              </li>
            }
          </ul>
        }
      </div>
    </app-page-header>
    <p class="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted" data-testid="inventory-showing" aria-live="polite">
      Showing <strong class="text-ink">{{ rows().length }}</strong> {{ rows().length === 1 ? 'product' : 'products' }} in
      <strong class="text-ink">{{ categoryLabel() }}</strong>
      @if (term()) {
        <span class="inline-flex items-center gap-1 rounded-full bg-section px-2.5 py-0.5 text-xs text-ink" data-testid="inventory-term">matching “{{ term() }}”
          <button type="button" class="font-bold text-muted hover:text-ink" aria-label="Clear product search" (click)="term.set('')">×</button>
        </span>
      }
    </p>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[820px]">
        <thead><tr><th>Product</th><th>Category</th><th class="text-right">Price</th><th class="text-right">In stock</th><th>Stock status</th><th>Size-wise available</th><th class="text-right">Units sold</th><th class="text-right">Actions</th></tr></thead>
        <tbody>
          @for (product of rows(); track product.id) {
            <tr>
              <td><span class="flex items-center gap-3 font-medium"><img [src]="product.image" alt="" class="size-10 rounded-md object-cover object-top" loading="lazy" />{{ product.name }}</span></td>
              <td class="text-muted">{{ product.categoryName }}</td>
              <td class="text-right">{{ product.price | rupees }}</td>
              <td class="text-right" [class.text-red-700]="(product.stock ?? 0) === 0">{{ product.stock ?? 0 }}</td>
              <td><span class="inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" [class]="product.level.badge">{{ product.level.label }}</span></td>
              <td data-testid="inventory-sizes">
                @if (product.sizeStock?.length) {
                  <span class="flex max-w-72 flex-wrap gap-1">
                    @for (row of product.sizeStock; track row.size) {
                      <span class="whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold" [class]="row.availableQuantity > 0 ? 'bg-section text-ink' : 'bg-red-50 text-red-700'" [attr.title]="row.size + ': ' + row.availableQuantity + ' available of ' + row.stockQuantity + ', ' + row.soldQuantity + ' sold'">{{ row.size }} {{ row.availableQuantity }}</span>
                    }
                  </span>
                } @else { <span class="text-xs text-muted">No sizes</span> }
              </td>
              <td class="text-right">{{ product.sold }}</td>
              <!-- The admin inventory details page, not the storefront product page. -->
              <td class="text-right"><a class="font-semibold text-primary underline" [routerLink]="['/admin/inventory', product.id]" [attr.data-testid]="'inventory-view-' + product.id">View</a></td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="py-8 text-center text-muted">No products match.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class InventoryComponent {
  /** ?category=<id> from Category Management or a bookmarked selection; 'all' for All Categories. */
  readonly categoryParam = input<string>(undefined, { alias: 'category' });
  /** ?q= from the admin search bar (a product name) or older links (a category name). */
  readonly q = input<string>();
  private readonly data = inject(AdminDataService);
  private readonly router = inject(Router);

  /** Categories from Category Management, each once. */
  protected readonly categories = computed(() => {
    const seen = new Set<string>();
    return this.data.catalogue.categories().filter((c) => !seen.has(c.id) && !!seen.add(c.id));
  });
  private readonly byName = (name: string | undefined) =>
    name ? this.categories().find((c) => c.name.toLowerCase() === name.trim().toLowerCase())?.id : undefined;

  /** The chosen category id; '' for All Categories; null before anything is chosen (all products are shown). */
  protected readonly category = linkedSignal<string | null>(() => {
    const id = this.categoryParam();
    if (id === 'all') return '';
    if (id && this.categories().some((c) => c.id === id)) return id;
    return this.byName(this.q()) ?? null;
  });
  /** A product name searched for in the admin search bar; cleared with its chip. */
  protected readonly term = linkedSignal(() => (this.byName(this.q()) ? '' : (this.q() ?? '').trim()));
  protected readonly categoryLabel = computed(() => {
    const id = this.category();
    return id ? this.data.catalogue.categoryName(id as never) : 'All Categories';
  });

  protected readonly rows = computed(() => {
    const category = this.category();
    const term = this.term().toLowerCase();
    const lines = this.data.orders().flatMap((o) => o.lines);
    return this.data.catalogue.products()
      .filter((p) => !category || p.category === category)
      .filter((p) => !term || p.name.toLowerCase().includes(term))
      .map((p) => ({
        ...p,
        categoryName: this.data.catalogue.categoryName(p.category),
        sold: p.sold ?? lines.filter((l) => l.product.id === p.id).reduce((sum, l) => sum + l.quantity, 0),
        level: stockLevel(p.stock ?? 0),
      }));
  });

  protected readonly selected = computed(() => this.categories().find((c) => c.id === this.category()));
  /** The dropdown's choices: All Categories, then every category with its photo and number of products. */
  protected readonly options = computed(() => {
    const products = this.data.catalogue.products();
    return [
      { value: 'all', name: 'All Categories', image: '', count: products.length },
      ...this.categories().map((c) => ({ value: c.id as string, name: c.name, image: c.image, count: products.filter((p) => p.category === c.id).length })),
    ];
  });
  protected readonly currentValue = computed(() => (this.category() === '' ? 'all' : (this.category() ?? '')));
  protected readonly open = signal(false);
  /** Highlighted option while the list is open (arrow keys or the mouse). */
  protected readonly active = signal(0);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly picker = viewChild.required<ElementRef<HTMLElement>>('picker');

  /** A click anywhere outside the dropdown closes it (some browsers do not focus a clicked button). */
  protected outside(event: MouseEvent): void {
    if (this.open() && !this.picker().nativeElement.contains(event.target as Node)) this.close();
  }

  protected toggle(): void {
    if (this.open()) return this.close();
    this.active.set(Math.max(0, this.options().findIndex((o) => o.value === this.currentValue())));
    this.open.set(true);
  }

  private close(): void {
    this.open.set(false);
  }

  protected pickOption(value: string): void {
    this.choose(value);
    this.close();
    this.trigger().nativeElement.focus();
  }

  /** Arrow keys move, Enter or Space chooses, Escape closes; Home and End jump to the ends. */
  protected key(event: KeyboardEvent): void {
    const last = this.options().length - 1;
    if (!this.open()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        this.toggle();
      }
      return;
    }
    const moves: Record<string, () => number> = {
      ArrowDown: () => Math.min(last, this.active() + 1),
      ArrowUp: () => Math.max(0, this.active() - 1),
      Home: () => 0,
      End: () => last,
    };
    if (moves[event.key]) {
      event.preventDefault();
      this.active.set(moves[event.key]());
      document.getElementById('inventory-category-' + this.active())?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.pickOption(this.options()[this.active()].value);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      this.close();
    }
  }

  /** Closes the list when focus leaves the dropdown (a click elsewhere on the page). */
  protected leave(event: FocusEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) this.close();
  }

  /** Filters the table at once and keeps the choice in the address, so a refresh or Back shows the same list. */
  protected choose(value: string): void {
    const id = value === 'all' ? '' : value;
    this.category.set(id);
    this.term.set('');
    void this.router.navigate([], { queryParams: { category: id || 'all', q: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
