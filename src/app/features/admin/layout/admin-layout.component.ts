import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideChartColumn, LucideClipboardList, LucideCreditCard, LucideDynamicIcon, LucideLayoutDashboard, LucideLayoutGrid,
<<<<<<< HEAD
  LucideHouse, LucideLogOut, LucidePackage, LucideSlidersHorizontal, LucideUndo2, LucideUsers, LucideUsersRound,
=======
  LucideBuilding2, LucideChevronDown, LucideHouse, LucideLogOut, LucideMapPin, LucidePackage, LucideSlidersHorizontal, LucideUndo2, LucideUsers, LucideUsersRound,
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
} from '@lucide/angular';
import { filter, map } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { AdminReturnsStore } from '../data/admin-returns.store';
import { AdminTopbarComponent } from './admin-topbar.component';

@Component({
  selector: 'app-admin-layout',
<<<<<<< HEAD
  imports: [AdminTopbarComponent, LucideDynamicIcon, LucideLogOut, RouterLink, RouterLinkActive, RouterOutlet],
=======
  imports: [AdminTopbarComponent, LucideChevronDown, LucideDynamicIcon, LucideLogOut, RouterLink, RouterLinkActive, RouterOutlet],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  templateUrl: './admin-layout.component.html',
  host: { class: 'block min-h-dvh bg-page text-ink', '(keydown.escape)': 'menuOpen.set(false)' },
})
export class AdminLayoutComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly menuOpen = signal(false);
  protected readonly pending = inject(AdminReturnsStore).summary;

  protected readonly links = [
    { path: '/admin', label: 'Dashboard', icon: LucideLayoutDashboard },
    { path: '/admin/users', label: 'User management', icon: LucideUsers },
    { path: '/admin/roles', label: 'Role management', icon: LucideUsers },
    { path: '/admin/orders', label: 'Orders', icon: LucideClipboardList },
    { path: '/admin/returns', label: 'Returns & Refunds', icon: LucideUndo2 },
    { path: '/admin/products', label: 'Products', icon: LucidePackage },
    { path: '/admin/inventory', label: 'Inventory', icon: LucideHouse },
    { path: '/admin/customers', label: 'Customers', icon: LucideUsersRound },
    { path: '/admin/payments', label: 'Payments', icon: LucideCreditCard },
<<<<<<< HEAD
    { path: '/admin/collections', label: 'Collections', icon: LucideLayoutGrid },
=======
    { path: '/admin/categories', label: 'Categories', icon: LucideLayoutGrid },
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    { path: '/admin/reports', label: 'Reports', icon: LucideChartColumn },
    { path: '/admin/settings', label: 'Settings', icon: LucideSlidersHorizontal },
  ];

<<<<<<< HEAD
=======
  /** The Masters menu: a main item with two pages under it. */
  protected readonly masters = {
    label: 'Masters',
    icon: LucideMapPin,
    children: [
      { path: '/admin/masters/bangalore', label: 'Bangalore Master', icon: LucideBuilding2 },
      { path: '/admin/masters/chennai', label: 'Chennai Master', icon: LucideBuilding2 },
    ],
  };
  /** Closed by hand; always open while one of its pages is showing. */
  private readonly mastersToggled = signal(false);

>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** Dashboard stays highlighted on both of its views. */
<<<<<<< HEAD
=======
  protected readonly onMasters = computed(() => this.url().startsWith('/admin/masters'));
  protected readonly mastersOpen = computed(() => this.onMasters() || this.mastersToggled());
  protected toggleMasters(): void {
    this.mastersToggled.update((open) => !open);
  }

>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  protected readonly onDashboard = computed(() => /^\/admin(\/graph)?\/?([?#]|$)/.test(this.url()));

  constructor() {
    void inject(AdminOrdersStore).reload();

    // Close the mobile drawer after every navigation.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected logout(): void {
    void this.auth.logout();
  }
}
