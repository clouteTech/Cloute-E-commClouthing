import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart, LucideMenu, LucideShoppingCart, LucideUser, LucideX } from '@lucide/angular';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { NavigationService } from '../../../core/services/navigation.service';
import { WishlistService } from '../../../core/services/wishlist.service';
import { NavbarComponent } from '../navbar/navbar.component';
import { SearchBarComponent } from '../search-bar/search-bar.component';
import { ThemeSwitcherComponent } from '../theme-switcher/theme-switcher.component';

@Component({
  selector: 'app-header',
  imports: [
    RouterLink, NavbarComponent, SearchBarComponent, ThemeSwitcherComponent,
    LucideHeart, LucideMenu, LucideShoppingCart, LucideUser, LucideX,
  ],
  templateUrl: './header.component.html',
  host: { class: 'sticky top-0 z-40 block' },
})
export class HeaderComponent {
  protected readonly navigation = inject(NavigationService);
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly wishlist = inject(WishlistService);
  protected readonly menuOpen = signal(false);

  protected isActive(path: string): boolean {
    const current = this.navigation.activePath();
    return current === path || current.startsWith(`${path}/`);
  }

  /** Profile is highlighted on the account pages, or on login while signed out. */
  protected profileActive(): boolean {
    return this.isActive(this.auth.user() ? '/account' : '/login') || (!this.auth.user() && this.isActive('/register'));
  }

  protected logout(): void {
    this.menuOpen.set(false);
    void this.auth.logout();
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!(event.target as Element).closest('[data-account-menu]')) this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.menuOpen.set(false);
  }
}
