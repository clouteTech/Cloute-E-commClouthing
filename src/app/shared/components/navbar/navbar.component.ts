import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NAV_LINKS } from '../../../core/data/navigation.data';
import { NavigationService } from '../../../core/services/navigation.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink],
  templateUrl: './navbar.component.html',
  host: { class: 'contents lg:block' },
})
export class NavbarComponent {
  protected readonly navigation = inject(NavigationService);
  protected readonly links = NAV_LINKS;
}
