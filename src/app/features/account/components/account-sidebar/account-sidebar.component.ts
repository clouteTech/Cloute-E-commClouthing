import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideCreditCard, LucideHeart, LucideLogOut, LucideMapPin, LucideSettings, LucideShoppingBag, LucideTruck, LucideUser,
} from '@lucide/angular';
import { CustomerService } from '../../../../core/services/customer.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-account-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideCreditCard, LucideHeart, LucideLogOut, LucideMapPin, LucideSettings, LucideShoppingBag, LucideTruck, LucideUser],
  templateUrl: './account-sidebar.component.html',
})
export class AccountSidebarComponent {
  protected readonly customer = inject(CustomerService).customer;
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly initial = () => this.customer().name.trim().charAt(0).toUpperCase() || '?';

  /** There is no sign-in yet, so there is no session to end: go home and say so. */
  protected logout(): void {
    this.toast.info('Sign-in is not connected yet, so there is no session to end.');
    void this.router.navigateByUrl('/');
  }
}
