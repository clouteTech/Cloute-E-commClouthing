import { Component, ElementRef, HostListener, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronDown } from '@lucide/angular';
import { CATEGORY_LINKS, NAV_LINKS } from '../../../core/data/navigation.data';
import { NavigationService } from '../../../core/services/navigation.service';

/** Main links in the header row: Home, Shop, Categories (dropdown), About, Contact. */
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
  protected readonly categoryLinks = CATEGORY_LINKS;
  protected readonly categoriesOpen = signal(false);

  constructor() {
    // Close the dropdown whenever the route changes.
    effect(() => {
      this.navigation.activePath();
      this.categoriesOpen.set(false);
    });
  }

  /** True on desktop with a mouse: the dropdown opens on hover there, and only on tap elsewhere. */
  private hoverMenu(): boolean {
    return window.matchMedia('(min-width: 1024px) and (hover: hover)').matches;
  }

  protected hoverOpen(open: boolean): void {
    if (this.hoverMenu()) this.categoriesOpen.set(open);
  }

  protected toggleCategories(): void {
    this.categoriesOpen.set(this.hoverMenu() ? true : !this.categoriesOpen());
  }

  protected isActive(path: string): boolean {
    const current = this.navigation.activePath();
    return path === '/' ? current === '/' : current === path;
  }

  protected categoriesActive(): boolean {
    const current = this.navigation.activePath();
    return current.startsWith('/shop/') || current === '/new-arrivals';
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.categoriesOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.categoriesOpen.set(false);
  }
}
