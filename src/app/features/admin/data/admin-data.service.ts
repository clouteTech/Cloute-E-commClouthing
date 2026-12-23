import { PermissionService } from '../../../core/accounts/permission.service';
import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { AdminOrdersStore } from './admin-orders.store';
import { ProductService } from '../../../core/services/product.service';
import { AnalyticsStore } from '../analytics/analytics.store';
import { UserStore } from './user.store';

/** Everything the admin pages read. Swap the sources here when the APIs exist. */
@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly analytics = inject(AnalyticsStore);
  private readonly orderStore = inject(AdminOrdersStore);
  private readonly auth = inject(AuthService);
  private readonly permissions = inject(PermissionService);
  readonly catalogue = inject(ProductService);
  readonly users = inject(UserStore).users;

  /** The signed-in administrator. */
  readonly profile = computed(() => ({
    name: this.auth.user()?.name || 'Admin',
    firstName: this.auth.firstName() || 'Admin',
    role: this.permissions.roleName(),
  }));

  readonly useSampleOrders = this.analytics.sample;
  /** Saved records the console cannot display, for example from an older version of the app. */
  readonly skippedOrders = computed(() => this.orderStore.orders().length - this.analytics.savedOrders().length);

  /** Orders in the selected date range, newest first. */
  readonly orders = this.analytics.orders;
}
