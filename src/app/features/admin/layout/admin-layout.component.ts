import { ADMIN_PAGES, PermissionService } from '../../../core/accounts/permission.service';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideChartColumn, LucideClipboardList, LucideCreditCard, LucideDynamicIcon, LucideLayoutDashboard, LucideLayoutGrid,
  LucideBuilding2, LucideChevronDown, LucideHouse, LucideLogOut, LucideMapPin, LucideMapPinned, LucidePackage, LucideSlidersHorizontal, LucideUndo2, LucideUsers, LucideUsersRound,
} from '@lucide/angular';
import { filter, map } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { AdminReturnsStore } from '../data/admin-returns.store';
import { AdminTopbarComponent } from './admin-topbar.component';

@Component({
  selector: 'app-admin-layout',
  imports: [AdminTopbarComponent, LucideChevronDown, LucideDynamicIcon, LucideLogOut, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.component.html',
  host: { class: 'block min-h-dvh bg-page text-ink', '(keydown.escape)': 'menuOpen.set(false)' },
})
export class AdminLayoutComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly menuOpen = signal(false);
  protected readonly pending = inject(AdminReturnsStore).summary;

  private readonly permissions = inject(PermissionService);
  private readonly allLinks = [
    { path: '/admin', label: 'Dashboard', icon: LucideLayoutDashboard },
    { path: '/admin/users', label: 'User management', icon: LucideUsers },
    { path: '/admin/roles', label: 'Role management', icon: LucideUsers },
    { path: '/admin/orders', label: 'Orders', icon: LucideClipboardList },
    { path: '/admin/returns', label: 'Returns & Refunds', icon: LucideUndo2 },
    { path: '/admin/products', label: 'Products', icon: LucidePackage },
    { path: '/admin/inventory', label: 'Inventory', icon: LucideHouse },
    { path: '/admin/customers', label: 'Customers', icon: LucideUsersRound },
    { path: '/admin/payments', label: 'Payments', icon: LucideCreditCard },
    { path: '/admin/categories', label: 'Categories', icon: LucideLayoutGrid },
    { path: '/admin/reports', label: 'Reports', icon: LucideChartColumn },
    { path: '/admin/settings', label: 'Settings', icon: LucideSlidersHorizontal },
  ];
  /** Only the menus the role may open. */
  protected readonly links = computed(() =>
    this.allLinks.filter((link) => this.permissions.can(ADMIN_PAGES.find(([path]) => path === link.path)![1])),
  );
  protected readonly showMasters = computed(() => this.permissions.can('settings:view'));

  /** The Masters menu: a main item with two pages under it. */
  /** Each sub-item is active only on its own page and warehouse filter. */
  protected readonly exactMatch = { paths: 'exact', queryParams: 'exact', fragment: 'ignored', matrixParams: 'ignored' } as const;
  protected readonly masters = {
    label: 'Masters',
    icon: LucideMapPin,
    children: [
      { path: '/admin/masters/warehouses', label: 'Warehouse Master', icon: LucideBuilding2, query: null },
      { path: '/admin/masters/pincodes', label: 'Bangalore Warehouse', icon: LucideMapPinned, query: { warehouse: 'WH-BLR' } },
      { path: '/admin/masters/pincodes', label: 'Chennai Warehouse', icon: LucideMapPinned, query: { warehouse: 'WH-CHN' } },
      { path: '/admin/masters/pincodes', label: 'Pincode Master', icon: LucideMapPinned, query: null },
    ],
  };
  /** Closed by hand; always open while one of its pages is showing. */
  private readonly mastersToggled = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** Dashboard stays highlighted on both of its views. */
  protected readonly onMasters = computed(() => this.url().startsWith('/admin/masters'));
  protected readonly mastersOpen = computed(() => this.onMasters() || this.mastersToggled());
  protected toggleMasters(): void {
    this.mastersToggled.update((open) => !open);
  }

  protected readonly onDashboard = computed(() => /^\/admin(\/graph)?\/?([?#]|$)/.test(this.url()));

  constructor() {
    // A role or status changed while the page is open: leave a page that is no longer allowed.
    effect(() => {
      const links = this.links();
      untracked(() => {
        if (!this.auth.user()) return; // signing out has its own redirect
        const url = this.router.url.split('?')[0];
        const page = [...ADMIN_PAGES].reverse().find(([path]) => url === path || (path !== '/admin' && url.startsWith(`${path}/`)));
        if (page && !this.permissions.can(page[1]) && links) void this.router.navigateByUrl(this.permissions.home());
      });
    });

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
