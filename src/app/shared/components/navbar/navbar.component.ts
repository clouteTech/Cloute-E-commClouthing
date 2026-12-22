import { Component, ElementRef, HostListener, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronDown } from '@lucide/angular';
<<<<<<< HEAD
import { NAV_LINKS } from '../../../core/data/navigation.data';
import { NavigationService } from '../../../core/services/navigation.service';
import { ProductService } from '../../../core/services/product.service';

/** Main links in the header row: Home, Shop, Collections (dropdown), About, Contact. */
=======
import { CATEGORY_LINKS, NAV_LINKS } from '../../../core/data/navigation.data';
import { NavigationService } from '../../../core/services/navigation.service';

/** Main links in the header row: Home, Shop, Categories (dropdown), About, Contact. */
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
<<<<<<< HEAD
  protected readonly collectionsOpen = signal(false);

  protected readonly collections = inject(ProductService).categories;
=======
  protected readonly categoryLinks = CATEGORY_LINKS;
  protected readonly categoriesOpen = signal(false);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

  constructor() {
    // Close the dropdown whenever the route changes.
    effect(() => {
      this.navigation.activePath();
<<<<<<< HEAD
      this.collectionsOpen.set(false);
=======
      this.categoriesOpen.set(false);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    });
  }

  /** True on desktop with a mouse: the dropdown opens on hover there, and only on tap elsewhere. */
  private hoverMenu(): boolean {
    return window.matchMedia('(min-width: 1024px) and (hover: hover)').matches;
  }

  protected hoverOpen(open: boolean): void {
<<<<<<< HEAD
    if (this.hoverMenu()) this.collectionsOpen.set(open);
  }

  protected toggleCollections(): void {
    this.collectionsOpen.set(this.hoverMenu() ? true : !this.collectionsOpen());
  }

  protected close(): void {
    this.collectionsOpen.set(false);
    this.navigation.mobileMenuOpen.set(false);
=======
    if (this.hoverMenu()) this.categoriesOpen.set(open);
  }

  protected toggleCategories(): void {
    this.categoriesOpen.set(this.hoverMenu() ? true : !this.categoriesOpen());
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  }

  protected isActive(path: string): boolean {
    const current = this.navigation.activePath();
    return path === '/' ? current === '/' : current === path;
  }

<<<<<<< HEAD
  protected collectionsActive(): boolean {
    const current = this.navigation.activePath();
    return current.startsWith('/collections') || current === '/new-arrivals';
=======
  protected categoriesActive(): boolean {
    const current = this.navigation.activePath();
    return current.startsWith('/shop/') || current === '/new-arrivals';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
<<<<<<< HEAD
    if (!this.host.nativeElement.contains(event.target as Node)) this.collectionsOpen.set(false);
=======
    if (!this.host.nativeElement.contains(event.target as Node)) this.categoriesOpen.set(false);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
<<<<<<< HEAD
    this.collectionsOpen.set(false);
=======
    this.categoriesOpen.set(false);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  }
}
