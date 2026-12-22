import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { EMAIL_PATTERN } from '../../../core/utils/validators';
import { USER_ROLES, UserRole } from '../data/admin.model';
import { FlashService } from '../data/flash.service';
import { UserStore } from '../data/user.store';

const required = [Validators.required, Validators.pattern(/\S/)];
const PASSWORD_PATTERN = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const ROLE_HELP: Record<UserRole, { summary: string; choice: string }> = {
  Admin: { summary: 'Full access to the admin console, settings and all user permissions.', choice: 'Admins can manage everything in the console.' },
  Manager: { summary: 'Manage catalog, orders and customers without changing admin settings.', choice: 'Managers can manage products, orders and customer accounts.' },
  Customer: { summary: 'Shop, place orders and manage a personal account.', choice: 'Customers can browse products, place orders and manage their profile.' },
};

/** Add New User and Edit User. */
@Component({
  selector: 'app-user-form',
  imports: [LucideArrowLeft, ReactiveFormsModule, RouterLink],
  templateUrl: './user-form.component.html',
})
export class UserFormComponent implements OnInit {
  /** Route parameter. Absent when adding. */
  readonly id = input<string>();

  private readonly store = inject(UserStore);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);

  protected readonly roles = USER_ROLES;
  protected readonly help = ROLE_HELP;
  protected readonly editing = computed(() => !!this.id());
  protected readonly missing = computed(() => this.editing() && !this.store.getById(this.id()));
  protected readonly attempted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', required],
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    mobile: ['', [Validators.required, Validators.pattern(/^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/)]],
    password: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
    confirm: ['', Validators.required],
    role: ['Customer' as UserRole],
    status: ['Active'],
  });

  ngOnInit(): void {
    const user = this.store.getById(this.id());
    if (!user) return;
    this.form.patchValue({ ...user, status: user.active ? 'Active' : 'Inactive' });
    this.form.controls.password.disable();
    this.form.controls.confirm.disable();
  }

  protected invalid(name: 'name' | 'email' | 'mobile' | 'password'): boolean {
    return this.attempted() && this.form.controls[name].invalid;
  }

  protected duplicateEmail(): boolean {
    return this.attempted() && this.store.emailTaken(this.form.controls.email.value, this.id());
  }

  protected mismatch(): boolean {
    const { password, confirm } = this.form.getRawValue();
    return !this.editing() && this.attempted() && password !== confirm;
  }

  protected save(): void {
    this.attempted.set(true);
    if (this.form.invalid || this.duplicateEmail() || this.mismatch()) return;
    // The password is checked above and deliberately not kept: there is no sign-in service yet.
    const { name, email, mobile, role, status } = this.form.getRawValue();
    const draft = { name: name.trim(), email: email.trim(), mobile: mobile.trim(), role, active: status === 'Active' };
    const id = this.id();
    if (id) this.store.update(id, draft);
    else this.store.add(draft);
    this.flash.set({ title: `${draft.name} was ${id ? 'updated' : 'added'} successfully.` });
    void this.router.navigate(['/admin/users']);
  }
}
