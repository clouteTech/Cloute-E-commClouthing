import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, tap } from 'rxjs';

/** Active navigation item and mobile menu visibility. */
@Injectable({ providedIn: 'root' })
export class NavigationService {
  private readonly router = inject(Router);

  readonly mobileMenuOpen = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      tap(() => this.mobileMenuOpen.set(false)),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Path without query string or fragment, e.g. "/shop". */
  readonly activePath = computed(() => this.url().split(/[?#]/)[0] || '/');

  toggleMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }
}
