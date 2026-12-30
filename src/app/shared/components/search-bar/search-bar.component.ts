import { Component, ElementRef, HostListener, computed, effect, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LucideSearch, LucideX } from '@lucide/angular';
import { Product } from '../../../core/models/product.model';
import { NavigationService } from '../../../core/services/navigation.service';
import { ProductService } from '../../../core/services/product.service';

/** Suggestions shown under the box; Enter shows every match on the Shop page. */
const SHOWN = 6;

/**
 * Header search over the live catalogue (ProductService.search). Suggestions appear while typing; arrow keys move
 * through them, Enter opens the highlighted product or, with none highlighted, the Shop page filtered by the term.
 */
@Component({
  selector: 'app-search-bar',
  imports: [LucideSearch, LucideX],
  templateUrl: './search-bar.component.html',
  host: { class: 'block' },
})
export class SearchBarComponent {
  protected readonly products = inject(ProductService);
  private readonly navigation = inject(NavigationService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('box');

  /** What is in the box: follows the Shop page's term, so clearing the filters there clears it here. */
  protected readonly query = linkedSignal(() => this.products.searchTerm());
  protected readonly open = signal(false);
  /** Index of the highlighted suggestion, or -1. */
  protected readonly active = signal(-1);

  protected readonly matches = computed(() => this.products.search(this.query()));
  protected readonly shown = computed(() => this.matches().slice(0, SHOWN));
  protected readonly hasQuery = computed(() => this.query().trim().length > 0);

  constructor() {
    // A new page closes the suggestions.
    effect(() => {
      this.navigation.activePath();
      this.open.set(false);
    });
  }

  /** ₹1,234: Intl, not CurrencyPipe, which would add Angular's locale code to the first page load. */
  protected readonly price = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

  protected categoryOf(product: Product): string {
    return this.products.categoryName(product.category);
  }

  protected onInput(value: string): void {
    this.query.set(value);
    this.active.set(-1);
    this.open.set(value.trim().length > 0);
  }

  protected onFocus(): void {
    if (this.hasQuery()) this.open.set(true);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.shown().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!count) return;
      event.preventDefault();
      this.open.set(true);
      // Cycles through the suggestions and back to the box itself (-1).
      const next = this.active() + (event.key === 'ArrowDown' ? 1 : -1);
      this.active.set(next >= count ? -1 : next < -1 ? count - 1 : next);
    } else if (event.key === 'Escape' && this.open()) {
      event.stopPropagation();
      this.open.set(false);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const picked = this.shown()[this.active()];
    if (this.open() && picked) return this.go(picked);
    const term = this.query().trim();
    if (!term) return;
    this.products.searchTerm.set(term);
    this.open.set(false);
    this.input().nativeElement.blur();
    if (!/^\/(shop|new-arrivals|collections\/)/.test(this.navigation.activePath())) void this.router.navigate(['/shop']);
  }

  protected go(product: Product): void {
    this.open.set(false);
    this.active.set(-1);
    this.query.set('');
    void this.router.navigate(['/product', product.id]);
  }

  protected clear(): void {
    this.query.set('');
    this.products.searchTerm.set('');
    this.open.set(false);
    this.active.set(-1);
    this.input().nativeElement.focus();
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
