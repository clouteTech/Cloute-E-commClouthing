import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideCreditCard, LucideHeart, LucideLogOut, LucideMapPin, LucideSettings, LucideShoppingBag, LucideTruck, LucideUndo2, LucideUser, LucideLayoutDashboard,
} from '@lucide/angular';
import { CustomerService } from '../../../../core/services/customer.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ReturnService } from '../../../../core/services/return.service';

@Component({
  selector: 'app-account-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideCreditCard, LucideHeart, LucideLogOut, LucideMapPin, LucideSettings, LucideShoppingBag, LucideTruck, LucideUndo2, LucideUser, LucideLayoutDashboard],
  templateUrl: './account-sidebar.component.html',
})
export class AccountSidebarComponent {
  protected readonly customer = inject(CustomerService).customer;
  protected readonly returns = inject(ReturnService);
  private readonly auth = inject(AuthService);

  protected readonly isAdmin = () => this.auth.user()?.role === 'admin';

  protected readonly initial = () => this.customer().name.trim().charAt(0).toUpperCase() || '?';

  protected logout(): void {
    void this.auth.logout();
  }
}
