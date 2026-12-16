import { Component, inject } from '@angular/core';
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
}
