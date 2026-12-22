import { Component, afterNextRender, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountSidebarComponent } from './components/account-sidebar/account-sidebar.component';
import { PersonalInformationComponent } from './components/personal-information/personal-information.component';
import { RecentOrdersComponent } from './components/recent-orders/recent-orders.component';
import { SavedAddressesComponent } from './components/saved-addresses/saved-addresses.component';

export type AccountSection = 'profile' | 'addresses' | 'payment-methods' | 'settings';

@Component({
  selector: 'app-account',
  imports: [RouterLink, AccountSidebarComponent, PersonalInformationComponent, RecentOrdersComponent, SavedAddressesComponent],
  templateUrl: './account.component.html',
})
export class AccountComponent {
  /** Bound from the route's data (withComponentInputBinding). */
  readonly section = input<AccountSection>('profile');

  constructor() {
    afterNextRender(() => {
      if (this.section() === 'addresses') document.getElementById('addresses')?.scrollIntoView({ block: 'start' });
    });
  }
}
