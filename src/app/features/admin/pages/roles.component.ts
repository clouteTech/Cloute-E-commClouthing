import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideEye, LucideKeyRound, LucidePencil, LucidePlus, LucideSearch, LucideTrash2 } from '@lucide/angular';
import { Account, CUSTOMER_ROLE, Role } from '../../../core/accounts/account.model';
import { STRONG_PASSWORD } from '../../../core/accounts/password';
import { PermissionService } from '../../../core/accounts/permission.service';
import { RoleManagementService } from '../../../core/accounts/role-management.service';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { ToastService } from '../../../core/services/toast.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { StatusPillComponent } from '../components/status-pill.component';

@Component({
  selector: 'app-admin-roles',
  imports: [
    ConfirmDialogComponent, DatePipe, LucideEye, LucideKeyRound, LucidePencil, LucidePlus, LucideSearch, LucideTrash2,
    ModalComponent, PageHeaderComponent, RouterLink, StatusPillComponent,
  ],
  templateUrl: './roles.component.html',
})
export class RolesComponent {
  /** ?tab=admins */
  readonly tab = input<string>();
  private readonly roleService = inject(RoleManagementService);
  private readonly users = inject(UserManagementService);
  private readonly toast = inject(ToastService);
  protected readonly permissions = inject(PermissionService);

  protected readonly view = linkedSignal(() => (this.tab() === 'admins' ? 'admins' : 'roles'));
  protected readonly term = signal('');
  protected readonly status = signal('');

  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.roleService
      .roles()
      .filter((r) => `${r.name} ${r.id}`.toLowerCase().includes(term) && (!this.status() || r.status === this.status()))
      .map((r) => ({ ...r, users: this.roleService.userCount(r.id) }));
  });
  protected readonly admins = computed(() =>
    this.users.accounts().filter((a) => a.accountType === 'admin').map((a) => ({ ...a, roleName: this.users.roleName(a) })),
  );
  protected readonly assignable = computed(() => this.roleService.roles().filter((r) => r.id !== CUSTOMER_ROLE && r.status === 'Active'));

  protected readonly deleting = signal<Role | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);
  protected readonly resetting = signal<Account | null>(null);
  protected readonly resetError = signal('');

  protected canEdit(role: Role): boolean {
    return this.roleService.canEdit(role);
  }

  protected canDelete(role: Role): boolean {
    return this.roleService.canDelete(role);
  }

  protected canEditAccount(a: Account): boolean {
    return this.permissions.can('admins.manage') && this.users.canEdit(a);
  }

  protected askDelete(role: Role): void {
    this.deleting.set(role);
    this.dialog().open();
  }

  protected remove(): void {
    const role = this.deleting();
    if (!role) return;
    try {
      this.roleService.remove(role.id);
      this.toast.success(`Role "${role.name}" deleted.`);
    } catch (error) {
      this.toast.error((error as Error).message);
    }
  }

  protected async changeRole(account: Account, select: HTMLSelectElement): Promise<void> {
    try {
      await this.users.save({ ...account, roleId: select.value }, account.id);
      this.toast.success(`Role changed for ${account.name}.`);
    } catch (error) {
      select.value = account.roleId;
      this.toast.error((error as Error).message);
    }
  }

  protected async toggleStatus(account: Account): Promise<void> {
    const status = account.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await this.users.setStatus(account.id, status);
      this.toast.success(`${account.name} is now ${status}.`);
    } catch (error) {
      this.toast.error((error as Error).message);
    }
  }

  protected async resetPassword(event: Event, password: string, confirm: string): Promise<void> {
    event.preventDefault();
    const account = this.resetting();
    if (!account) return;
    if (!STRONG_PASSWORD.test(password)) return this.resetError.set('Use at least 8 characters, with a number and a symbol.');
    if (password !== confirm) return this.resetError.set('Passwords do not match.');
    try {
      await this.users.resetPassword(account.id, password);
      this.resetting.set(null);
      this.toast.success(`Password reset for ${account.name}.`);
    } catch (error) {
      this.resetError.set((error as Error).message);
    }
  }
}
