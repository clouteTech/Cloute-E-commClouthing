import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Product } from '../models/product.model';
import { errorMessage } from '../utils/http-error';
import { AuthService } from './auth.service';
import { ProductService } from './product.service';
import { ToastService } from './toast.service';

/** The signed-in user's wishlist. Saved on the server against their user id; nothing is kept in the browser. */
@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly catalogue = inject(ProductService);
  private readonly toast = inject(ToastService);
  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  readonly ids = signal<readonly string[]>([]);

  readonly products = computed(() =>
    this.ids().flatMap((id) => this.catalogue.getById(id) ?? []),
  );
  readonly count = computed(() => this.products().length);

  constructor() {
    effect(() => {
      const id = this.userId();
      untracked(() => {
        this.ids.set([]);
        if (id) void this.apply(firstValueFrom(this.http.get<string[]>('/api/wishlist')));
      });
    });
  }

  has(id: string): boolean {
    return this.ids().includes(id);
  }

  async toggle(product: Product): Promise<void> {
    if (!this.userId()) {
      this.toast.info('Log in to save items to your wishlist');
      await this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const saved = this.has(product.id);
    const url = `/api/wishlist/${product.id}`;
    const ok = await this.apply(firstValueFrom(saved ? this.http.delete<string[]>(url) : this.http.put<string[]>(url, {})));
    if (ok) this.toast.success(`${product.name} ${saved ? 'removed from' : 'added to'} wishlist`);
  }

  /** Silent removal, used when an item moves to the cart. */
  async remove(id: string): Promise<void> {
    await this.apply(firstValueFrom(this.http.delete<string[]>(`/api/wishlist/${id}`)));
  }

  /** Stores the list the server returns, unless the user has changed since the request was sent. */
  private async apply(request: Promise<string[]>): Promise<boolean> {
    const owner = this.userId();
    try {
      const ids = await request;
      if (owner !== this.userId()) return false;
      this.ids.set(ids);
      return true;
    } catch (error) {
      if (owner === this.userId()) this.toast.error(errorMessage(error));
      return false;
    }
  }
}
