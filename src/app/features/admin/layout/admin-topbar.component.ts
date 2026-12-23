import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, ElementRef, computed, inject, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { LucideBell, LucideLogOut, LucideMenu, LucideSearch, LucideSettings } from '@lucide/angular';
import { AnalyticsStore } from '../analytics/analytics.store';
import { AvatarComponent } from '../components/avatar.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';
import { AdminReturnsStore } from '../data/admin-returns.store';
import { AppNotification } from '../../../core/models/return.model';

interface SearchHit {
  type: 'Order' | 'Product' | 'Customer' | 'User';
  text: string;
  path: string;
  query: string;
}

@Component({
  selector: 'app-admin-topbar',
  imports: [
    AvatarComponent, LucideBell, LucideLogOut, LucideMenu, LucideSearch, LucideSettings,
    DatePipe, RouterLink, RupeesPipe,
  ],
  templateUrl: './admin-topbar.component.html',
  host: {
    class: 'sticky top-0 z-20 block border-b border-line bg-card text-ink',
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'close()',
  },
})
export class AdminTopbarComponent {
  readonly menu = output<void>();
  readonly logout = output<void>();

  protected readonly data = inject(AdminDataService);
  private readonly permissions = inject(PermissionService);
  private readonly analytics = inject(AnalyticsStore);
  protected readonly latest = this.analytics.latestOrders;
  protected readonly returns = inject(AdminReturnsStore);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly term = signal('');
  protected readonly panel = signal<'search' | 'notifications' | 'profile' | null>(null);

  protected readonly hits = computed<SearchHit[]>(() => {
    const term = this.term().trim().toLowerCase();
    if (!term) return [];
    const match = (text: string) => text.toLowerCase().includes(term);
    const all = this.data.orders();
    const orders = all
      .filter((o) => match(`#${o.id} ${o.address.name}`))
      .slice(0, 4)
      .map((o): SearchHit => ({ type: 'Order', text: `${o.id} · ${o.address.name}`, path: '/admin/orders', query: o.id }));
    const catalogue = this.data.catalogue.products()
      .filter((p) => match(p.name))
      .map((p): SearchHit => ({ type: 'Product', text: p.name, path: '/admin/inventory', query: p.name }));
    const sellers = this.analytics.topProducts()
      .filter((p) => match(p.name) && !catalogue.some((hit) => hit.query === p.name))
      .map((p): SearchHit => ({ type: 'Product', text: p.name, path: '/admin/products', query: p.name }));
    const products = [...sellers, ...catalogue].slice(0, 4);
    const customers = [...new Set(all.map((o) => o.address.name))]
      .filter(match)
      .slice(0, 4)
      .map((name): SearchHit => ({ type: 'Customer', text: name, path: '/admin/customers', query: name }));
    const users = this.data.users()
      .filter((u) => match(`${u.name} ${u.email}`))
      .slice(0, 4)
      .map((u): SearchHit => ({ type: 'User', text: u.name, path: '/admin/users', query: u.email }));
    const may: Record<SearchHit['type'], boolean> = {
      Order: this.permissions.can('orders:view'), Product: this.permissions.can('inventory:view'),
      Customer: this.permissions.can('users:view'), User: this.permissions.can('users:view'),
    };
    return [...orders, ...products, ...customers, ...users].filter((hit) => may[hit.type]);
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

  protected openNotification(n: AppNotification): void {
    void this.returns.markRead(n.id);
    this.close();
    if (n.requestId) void this.router.navigate(['/admin/returns', n.requestId]);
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
