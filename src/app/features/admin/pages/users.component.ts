import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronLeft, LucideChevronRight, LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2 } from '@lucide/angular';
import { AvatarComponent } from '../components/avatar.component';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { FlashBannerComponent } from '../components/flash-banner.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { AdminUser, USER_ROLES } from '../data/admin.model';
import { FlashService } from '../data/flash.service';
import { UserStore } from '../data/user.store';

const PAGE_SIZE = 6;

@Component({
  selector: 'app-admin-users',
  imports: [
    AvatarComponent, ConfirmDialogComponent, DecimalPipe, FlashBannerComponent, LucideChevronLeft, LucideChevronRight,
    LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2, PageHeaderComponent, RouterLink,
  ],
  templateUrl: './users.component.html',
})
export class UsersComponent {
  /** ?q= from the header search. */
  readonly q = input<string>();
  private readonly store = inject(UserStore);

  protected readonly roles = USER_ROLES;
  protected readonly flash = signal(inject(FlashService).take());
  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly role = signal('');
  protected readonly status = signal('');

  protected readonly users = this.store.users;
  protected readonly active = computed(() => this.users().filter((u) => u.active).length);
  protected readonly filtered = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.users().filter(
      (u) =>
        `${u.name} ${u.email}`.toLowerCase().includes(term) &&
        (!this.role() || u.role === this.role()) &&
        (!this.status() || (u.active ? 'Active' : 'Inactive') === this.status()),
    );
  });

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  /** Returns to page 1 whenever a filter changes. */
  protected readonly page = linkedSignal({
    source: () => `${this.term()}|${this.role()}|${this.status()}`,
    computation: () => 1,
  });
  protected readonly current = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly from = computed(() => (this.current() - 1) * PAGE_SIZE);
  protected readonly rows = computed(() => this.filtered().slice(this.from(), this.from() + PAGE_SIZE));
  /** Up to five page numbers around the current one. */
  protected readonly pages = computed(() => {
    const start = Math.max(1, Math.min(this.current() - 2, this.pageCount() - 4));
    return Array.from({ length: Math.min(5, this.pageCount()) }, (_, i) => start + i);
  });

  protected readonly deleting = signal<AdminUser | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected askDelete(user: AdminUser): void {
    this.deleting.set(user);
    this.dialog().open();
  }

  protected remove(): void {
    const user = this.deleting();
    if (!user) return;
    this.store.remove(user.id);
    this.flash.set({ title: `${user.name} was deleted.` });
  }
}
