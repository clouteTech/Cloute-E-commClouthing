import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideArrowRight } from '@lucide/angular';
import { PermissionMatrixComponent } from '../components/permission-matrix.component';
import { FlashService } from '../data/flash.service';
import { RoleStore } from '../data/role.store';
import { UserStore } from '../data/user.store';

/** Add New Role (two steps), Edit Role and the read-only role view (one page). */
@Component({
  selector: 'app-role-form',
  imports: [LucideArrowLeft, LucideArrowRight, PermissionMatrixComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './role-form.component.html',
})
export class RoleFormComponent implements OnInit {
  /** Route parameter. Absent when adding. */
  readonly id = input<string>();
  /** Route data. */
  readonly mode = input.required<'new' | 'edit' | 'view'>();

  private readonly store = inject(RoleStore);
  private readonly users = inject(UserStore);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);

  protected readonly step = signal<1 | 2>(1);
  protected readonly attempted = signal(false);
  protected readonly userIds = signal<string[]>([]);
  protected readonly permissions = signal<string[]>([]);
  protected readonly missing = computed(() => this.mode() !== 'new' && !this.store.getById(this.id()));

  protected readonly showDetails = computed(() => this.mode() !== 'new' || this.step() === 1);
  protected readonly showPermissions = computed(() => this.mode() !== 'new' || this.step() === 2);

  /** Active staff, plus anyone already on the role. */
  protected readonly people = computed(() =>
    this.users.users().filter((u) => (u.role !== 'Customer' && u.active) || this.userIds().includes(u.id)),
  );
  protected readonly memberNames = computed(() =>
    this.userIds().map((id) => this.users.getById(id)?.name).filter(Boolean).join(', '),
  );

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    description: [''],
    status: ['Active'],
  });
  protected readonly values = toSignal(this.form.valueChanges);

  ngOnInit(): void {
    const role = this.store.getById(this.id());
    if (!role) return;
    this.form.patchValue({ name: role.name, description: role.description, status: role.active ? 'Active' : 'Inactive' });
    this.userIds.set([...role.userIds]);
    this.permissions.set([...role.permissions]);
    if (this.mode() === 'view') this.form.disable();
  }

  protected toggleUser(id: string): void {
    this.userIds.update((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  protected duplicateName(): boolean {
    const wanted = this.form.getRawValue().name.trim().toLowerCase();
    return this.store.roles().some((r) => r.id !== this.id() && r.name.toLowerCase() === wanted);
  }

  private detailsValid(): boolean {
    this.attempted.set(true);
    return this.form.valid && !this.duplicateName() && this.userIds().length > 0;
  }

  protected submit(): void {
    if (this.mode() === 'view' || !this.detailsValid()) return;
    if (this.mode() === 'new' && this.step() === 1) {
      this.step.set(2);
      return;
    }
    const { name, description, status } = this.form.getRawValue();
    const draft = {
      name: name.trim(),
      description: description.trim(),
      active: status === 'Active',
      userIds: this.userIds(),
      permissions: this.permissions(),
    };
    const id = this.id();
    if (id) this.store.update(id, draft);
    else this.store.add(draft);
    this.flash.set({ title: 'Role saved successfully', text: `${draft.name} is now assigned to ${this.memberNames()}.` });
    void this.router.navigate(['/admin/roles']);
  }
}
