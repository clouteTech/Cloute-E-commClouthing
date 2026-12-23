import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { Role, isDefaultRole } from '../../../core/accounts/account.model';
import { RoleManagementService } from '../../../core/accounts/role-management.service';
import { ToastService } from '../../../core/services/toast.service';
import { PermissionMatrixComponent } from '../components/permission-matrix.component';

/** Create, edit and view a role. */
@Component({
  selector: 'app-role-form',
  imports: [LucideArrowLeft, PermissionMatrixComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './role-form.component.html',
})
export class RoleFormComponent implements OnInit {
  /** Route parameter. Absent when adding. */
  readonly id = input<string>();
  /** Route data. */
  readonly mode = input.required<'new' | 'edit' | 'view'>();

  private readonly roles = inject(RoleManagementService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly role = computed<Role | undefined>(() => this.roles.getById(this.id()));
  protected readonly missing = computed(() => this.mode() !== 'new' && !this.role());
  protected readonly readonly = computed(() => this.mode() === 'view' || (this.mode() === 'edit' && !!this.role() && !this.roles.canEdit(this.role()!)));
  protected readonly editable = computed(() => !!this.role() && this.roles.canEdit(this.role()!));
  protected readonly permissions = signal<string[]>([]);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: [''],
    description: [''],
    status: ['Active' as Role['status']],
  });

  ngOnInit(): void {
    const role = this.role();
    if (!role) return;
    this.form.patchValue(role);
    this.permissions.set([...role.permissions]);
    if (this.readonly()) this.form.disable();
    else if (isDefaultRole(role.id)) this.form.controls.name.disable();
  }

  protected save(): void {
    if (this.readonly()) return;
    this.error.set('');
    try {
      const saved = this.roles.save({ ...this.form.getRawValue(), permissions: this.permissions() }, this.id());
      this.toast.success(`Role "${saved.name}" saved.`);
      void this.router.navigate(['/admin/roles']);
    } catch (error) {
      this.error.set((error as Error).message);
      this.toast.error(this.error());
    }
  }
}
