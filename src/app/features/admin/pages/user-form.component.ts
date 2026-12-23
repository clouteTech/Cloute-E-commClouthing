import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { ACCOUNT_STATUSES, AccountStatus, AccountType, CUSTOMER_ROLE, splitName } from '../../../core/accounts/account.model';
import { PermissionService } from '../../../core/accounts/permission.service';
import { RoleManagementService } from '../../../core/accounts/role-management.service';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { ToastService } from '../../../core/services/toast.service';
import { MOBILE_PATTERN } from '../../../core/utils/validators';
import { MobileInputDirective } from '../../../shared/directives/mobile-input.directive';

/** Add and edit, for User Management and (with `adminOnly`) Role Management's Admin Accounts. */
@Component({
  selector: 'app-user-form',
  imports: [LucideArrowLeft, ReactiveFormsModule, RouterLink, MobileInputDirective],
  templateUrl: './user-form.component.html',
})
export class UserFormComponent implements OnInit {
  /** Route parameter. Absent when adding. */
  readonly id = input<string>();
  /** Route data. */
  readonly adminOnly = input<boolean>();

  private readonly users = inject(UserManagementService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly permissions = inject(PermissionService);
  private readonly roleList = inject(RoleManagementService).roles;
  protected readonly statuses = ACCOUNT_STATUSES;

  protected readonly editing = computed(() => !!this.id());
  protected readonly account = computed(() => this.users.getById(this.id()));
  protected readonly blocked = computed(() => this.editing() && (!this.account() || !this.users.canEdit(this.account()!)));
  protected readonly adminRoles = computed(() =>
    this.roleList().filter((r) => r.id !== CUSTOMER_ROLE && (r.status === 'Active' || r.id === this.account()?.roleId)),
  );
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: [''], firstName: [''], lastName: [''], email: [''], mobile: ['', Validators.pattern(MOBILE_PATTERN)], password: [''], confirm: [''],
    accountType: ['customer' as AccountType], roleId: [''], status: ['Active' as AccountStatus],
  });
  private readonly values = toSignal(this.form.valueChanges);
  protected readonly isAdminAccount = computed(() => (this.values(), this.form.getRawValue().accountType === 'admin'));
  protected readonly back = computed(() => (this.adminOnly() ? '/admin/roles' : '/admin/users'));
  protected readonly backParams = computed(() => (this.adminOnly() ? { tab: 'admins' } : {}));

  ngOnInit(): void {
    const account = this.account();
    if (account) this.form.patchValue({ ...account, name: account.name, roleId: account.accountType === 'admin' ? account.roleId : '' });
    else if (this.adminOnly()) this.form.patchValue({ accountType: 'admin' });
  }

  protected async save(): Promise<void> {
    const v = this.form.getRawValue();
    this.error.set('');
    if (this.form.controls.mobile.invalid) return this.fail('Enter a valid 10-digit mobile number.');
    const names = this.adminOnly() ? splitName(v.name || `${v.firstName} ${v.lastName}`) : v;
    if (!this.editing()) {
      if (!this.adminOnly() && (!v.firstName.trim() || !v.lastName.trim())) return this.fail('Enter the first and last name.');
      if (v.password !== v.confirm) return this.fail('Passwords do not match.');
    }
    this.saving.set(true);
    try {
      const saved = await this.users.save(
        { firstName: names.firstName, lastName: names.lastName, email: v.email, mobile: v.mobile, accountType: v.accountType, roleId: v.roleId, status: v.status, password: v.password },
        this.id(),
      );
      this.toast.success(`${saved.name} was ${this.editing() ? 'updated' : 'created'}.`);
      await this.router.navigate([this.back()], { queryParams: this.backParams() });
    } catch (error) {
      this.fail((error as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  private fail(message: string): void {
    this.error.set(message);
    this.toast.error(message);
  }
}
