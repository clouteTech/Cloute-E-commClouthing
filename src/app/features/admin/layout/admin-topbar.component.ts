import { Component, ElementRef, computed, inject, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideBell, LucideChevronDown, LucideLogOut, LucideMenu, LucideSearch, LucideSettings } from '@lucide/angular';
import { ThemeSwitcherComponent } from '../../../shared/components/theme-switcher/theme-switcher.component';
import { AvatarComponent } from '../components/avatar.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

interface SearchHit {
  type: 'Order' | 'Product' | 'User';
  text: string;
  path: string;
  query: string;
}

@Component({
  selector: 'app-admin-topbar',
  imports: [
    AvatarComponent, LucideBell, LucideChevronDown, LucideLogOut, LucideMenu, LucideSearch, LucideSettings,
    RouterLink, RupeesPipe, ThemeSwitcherComponent,
  ],
  templateUrl: './admin-topbar.component.html',
  host: {
    class: 'sticky top-0 z-20 block border-b border-header-line bg-header text-on-header',
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'close()',
  },
})
export class AdminTopbarComponent {
  readonly menu = output<void>();
  readonly logout = output<void>();

  protected readonly data = inject(AdminDataService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly term = signal('');
  protected readonly panel = signal<'search' | 'notifications' | 'profile' | null>(null);

  protected readonly hits = computed<SearchHit[]>(() => {
    const term = this.term().trim().toLowerCase();
    if (!term) return [];
    const match = (text: string) => text.toLowerCase().includes(term);
    const orders = this.data.orders()
      .filter((o) => match(`${o.id} ${o.address.name}`))
      .slice(0, 4)
      .map((o): SearchHit => ({ type: 'Order', text: `${o.id} · ${o.address.name}`, path: '/admin/orders', query: o.id }));
    const products = this.data.catalogue.products()
      .filter((p) => match(p.name))
      .slice(0, 4)
      .map((p): SearchHit => ({ type: 'Product', text: p.name, path: '/admin/inventory', query: p.name }));
    const users = this.data.users()
      .filter((u) => match(`${u.name} ${u.email}`))
      .slice(0, 4)
      .map((u): SearchHit => ({ type: 'User', text: u.name, path: '/admin/users', query: u.email }));
    return [...orders, ...products, ...users];
  });

  protected search(value: string): void {
    this.term.set(value);
    this.panel.set(value.trim() ? 'search' : null);
  }

  protected open(hit: SearchHit): void {
    this.router.navigate([hit.path], { queryParams: { q: hit.query } });
    this.term.set('');
    this.close();
  }

  protected openFirst(): void {
    const [first] = this.hits();
    if (first) this.open(first);
  }

  protected toggle(panel: 'notifications' | 'profile'): void {
    this.panel.set(this.panel() === panel ? null : panel);
  }

  protected close(): void {
    this.panel.set(null);
  }

  protected onDocumentClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }
}
