import { Component, ElementRef, HostListener, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronDown } from '@lucide/angular';
import { NAV_LINKS } from '../../../core/data/navigation.data';
import { NavigationService } from '../../../core/services/navigation.service';
import { ProductService } from '../../../core/services/product.service';

/** Main links in the header row: Home, Shop, Collections (dropdown), About, Contact. */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, LucideChevronDown],
  templateUrl: './navbar.component.html',
  host: { class: 'contents lg:block' },
})
export class NavbarComponent {
  protected readonly navigation = inject(NavigationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly links = NAV_LINKS;
  protected readonly collectionsOpen = signal(false);

  protected readonly collections = inject(ProductService).categories;

  constructor() {
    // Close the dropdown whenever the route changes.
    effect(() => {
      this.navigation.activePath();
      this.collectionsOpen.set(false);
    });
  }

  /** True on desktop with a mouse: the dropdown opens on hover there, and only on tap elsewhere. */
  private hoverMenu(): boolean {
    return window.matchMedia('(min-width: 1024px) and (hover: hover)').matches;
  }

  protected hoverOpen(open: boolean): void {
    if (this.hoverMenu()) this.collectionsOpen.set(open);
  }

  protected toggleCollections(): void {
    this.collectionsOpen.set(this.hoverMenu() ? true : !this.collectionsOpen());
  }

  protected close(): void {
    this.collectionsOpen.set(false);
    this.navigation.mobileMenuOpen.set(false);
  }

  protected isActive(path: string): boolean {
    const current = this.navigation.activePath();
    return path === '/' ? current === '/' : current === path;
  }

  protected collectionsActive(): boolean {
    const current = this.navigation.activePath();
    return current.startsWith('/collections') || current === '/new-arrivals';
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.collectionsOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.collectionsOpen.set(false);
  }
}
