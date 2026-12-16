import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideChartColumn, LucideClipboardList, LucideCreditCard, LucideDynamicIcon, LucideLayoutDashboard, LucideLayoutGrid,
  LucideLogOut, LucideSettings, LucideShieldCheck, LucideUsers, LucideWarehouse,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { AdminDataService } from '../data/admin-data.service';
import { AdminTopbarComponent } from './admin-topbar.component';

@Component({
  selector: 'app-admin-layout',
  imports: [AdminTopbarComponent, LucideDynamicIcon, LucideLogOut, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.component.html',
  host: { class: 'block min-h-dvh bg-page text-ink', '(keydown.escape)': 'menuOpen.set(false)' },
})
export class AdminLayoutComponent {
  protected readonly data = inject(AdminDataService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly menuOpen = signal(false);

  protected readonly links = [
    { path: '/admin', label: 'Dashboard', icon: LucideLayoutDashboard },
    { path: '/admin/users', label: 'User Management', icon: LucideUsers },
    { path: '/admin/roles', label: 'Role Management', icon: LucideShieldCheck },
    { path: '/admin/categories', label: 'Category Management', icon: LucideLayoutGrid },
    { path: '/admin/orders', label: 'Order Management', icon: LucideClipboardList },
    { path: '/admin/payments', label: 'Payment Management', icon: LucideCreditCard },
    { path: '/admin/inventory', label: 'Inventory', icon: LucideWarehouse },
    { path: '/admin/reports', label: 'Reports', icon: LucideChartColumn },
    { path: '/admin/settings', label: 'Settings', icon: LucideSettings },
  ];

  constructor() {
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
