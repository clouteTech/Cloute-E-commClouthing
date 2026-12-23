import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronLeft, LucideChevronRight, LucideEye, LucidePencil, LucidePlus, LucideRotateCcw, LucideSearch, LucideTrash2 } from '@lucide/angular';
import { Account, ACCOUNT_STATUSES } from '../../../core/accounts/account.model';
import { PermissionService } from '../../../core/accounts/permission.service';
import { RoleManagementService } from '../../../core/accounts/role-management.service';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { ToastService } from '../../../core/services/toast.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { AvatarComponent } from '../components/avatar.component';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { StatusPillComponent } from '../components/status-pill.component';
import { UserDetailsComponent } from '../components/user-details.component';

const PAGE_SIZE = 10;
type SortKey = 'id' | 'name' | 'email' | 'type' | 'role' | 'createdAt' | 'lastLoginAt' | 'status';
const COLUMNS: { label: string; key?: SortKey }[] = [
  { label: 'User ID', key: 'id' }, { label: 'Profile' }, { label: 'Full Name', key: 'name' }, { label: 'Email', key: 'email' }, { label: 'Mobile' },
  { label: 'Account Type', key: 'type' }, { label: 'Role', key: 'role' }, { label: 'Registered', key: 'createdAt' }, { label: 'Last Login', key: 'lastLoginAt' },
  { label: 'Status', key: 'status' }, { label: 'Actions' },
];
const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA');

@Component({
  selector: 'app-admin-users',
  imports: [
    AvatarComponent, ConfirmDialogComponent, DatePipe, LucideChevronLeft, LucideChevronRight, LucideEye, LucidePencil, LucidePlus, LucideRotateCcw,
    LucideSearch, LucideTrash2, ModalComponent, PageHeaderComponent, RouterLink, StatusPillComponent, UserDetailsComponent,
  ],
  templateUrl: './users.component.html',
})
export class UsersComponent {
  /** ?q= from the header search. */
  readonly q = input<string>();
  private readonly users = inject(UserManagementService);
  private readonly toast = inject(ToastService);
  protected readonly permissions = inject(PermissionService);
  protected readonly roles = inject(RoleManagementService).roles;
  protected readonly statuses = ACCOUNT_STATUSES;
  protected readonly columns = COLUMNS;

  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly type = signal('');
  protected readonly role = signal('');
  protected readonly status = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly sort = signal<{ key: SortKey; dir: 1 | -1 }>({ key: 'createdAt', dir: -1 });
  protected readonly viewing = signal<string | null>(null);

  protected readonly accounts = this.users.accounts;
  protected readonly count = computed(() => {
    const all = this.accounts();
    return { total: all.length, active: all.filter((a) => a.status === 'Active').length, admins: all.filter((a) => a.accountType === 'admin').length };
  });

  protected readonly filtered = computed(() => {
    const term = this.term().trim().toLowerCase();
    const { key, dir } = this.sort();
    const source = this.status() === 'Deleted' ? this.users.all().filter((a) => a.deletedAt) : this.accounts();
    return source
      .map((a) => ({ ...a, roleName: this.users.roleName(a) }))
      .filter(
        (a) =>
          (!term || [a.id, a.name, a.email, a.mobile].some((v) => v.toLowerCase().includes(term))) &&
          (!this.type() || a.accountType === this.type()) &&
          (!this.role() || a.roleId === this.role()) &&
          (!this.status() || this.status() === 'Deleted' || a.status === this.status()) &&
          (!this.from() || day(a.createdAt) >= this.from()) &&
          (!this.to() || day(a.createdAt) <= this.to()),
      )
      .sort((a, b) => dir * value(a, key).localeCompare(value(b, key), undefined, { numeric: true }));
  });

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  /** Returns to page 1 whenever a filter changes. */
  protected readonly page = linkedSignal({
    source: () => [this.term(), this.type(), this.role(), this.status(), this.from(), this.to()].join('|'),
    computation: () => 1,
  });
  protected readonly current = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly start = computed(() => (this.current() - 1) * PAGE_SIZE);
  protected readonly rows = computed(() => this.filtered().slice(this.start(), this.start() + PAGE_SIZE));

  protected readonly deleting = signal<Account | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected sortBy(key: SortKey): void {
    this.sort.update((s) => ({ key, dir: s.key === key && s.dir === 1 ? -1 : 1 }));
  }

  protected canEdit(a: Account): boolean {
    return this.users.canEdit(a);
  }

  protected canDelete(a: Account): boolean {
    return this.users.canDelete(a);
  }

  protected askDelete(account: Account): void {
    this.deleting.set(account);
    this.dialog().open();
  }

  protected remove(): void {
    const account = this.deleting();
    if (account) this.attempt(() => this.users.remove(account.id), `${account.name} was deleted.`);
  }

  protected restore(account: Account): void {
    this.attempt(() => this.users.restore(account.id), `${account.name} was restored.`);
  }

  private attempt(action: () => void, done: string): void {
    try {
      action();
      this.toast.success(done);
    } catch (error) {
      this.toast.error((error as Error).message);
    }
  }
}

function value(a: Account & { roleName: string }, key: SortKey): string {
  return key === 'type' ? a.accountType : key === 'role' ? a.roleName : (a[key] ?? '');
}
