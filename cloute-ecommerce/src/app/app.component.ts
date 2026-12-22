import { Component, DOCUMENT, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AnnouncementBarComponent } from './shared/components/announcement-bar/announcement-bar.component';
import { FooterComponent } from './shared/components/footer/footer.component';
import { HeaderComponent } from './shared/components/header/header.component';
import { ToastComponent } from './shared/components/toast/toast.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AnnouncementBarComponent, HeaderComponent, FooterComponent, ToastComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  host: { '[class.admin]': 'isAdmin()' },
})
export class AppComponent {
  /** The admin console has its own sidebar and header, so the storefront chrome is hidden there. */
  protected readonly isAdmin = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => isAdminUrl(event.urlAfterRedirects)),
    ),
    { initialValue: isAdminUrl(inject(DOCUMENT).location.pathname) },
  );
}

function isAdminUrl(url: string): boolean {
  return /^\/admin(?=$|[/?#])/.test(url);
}
