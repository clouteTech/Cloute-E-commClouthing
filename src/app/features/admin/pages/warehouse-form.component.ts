import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { PermissionService } from '../../../core/accounts/permission.service';
import { GST_STATES } from '../../../core/tax/gst-states';
import { errorMessage } from '../../../core/utils/http-error';
import { PINCODE_PATTERN } from '../../../core/utils/validators';
import { DirectoryStore } from '../data/directory.store';
import { FlashService } from '../data/flash.service';

/** Add, Edit and read-only View of one warehouse. */
@Component({
  selector: 'app-warehouse-form',
  imports: [LucideArrowLeft, ReactiveFormsModule, RouterLink],
  template: `
    <a class="btn-cancel mb-4" routerLink="/admin/masters/warehouses"><svg lucideArrowLeft [size]="15"></svg>Back to Warehouse Master</a>

    @if (missing()) {
      <p class="admin-card">This warehouse does not exist.</p>
    } @else {
      <h1 class="text-[26px] font-bold">{{ mode() === 'view' ? (current()?.name ?? 'Warehouse') : mode() === 'edit' ? 'Edit Warehouse' : 'Add Warehouse' }}</h1>
      <p class="mb-4 text-sm text-muted">{{ mode() === 'view' ? 'Warehouse details and the pincodes it serves.' : 'Orders for the pincodes assigned to this warehouse are dispatched from it.' }}</p>

      @if (message(); as note) {
        <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="form-error">{{ note }}</p>
      }
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4" novalidate>
        <section class="admin-card">
          <h2 class="admin-card-title mb-4">Warehouse details</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="form-label">Warehouse Name *
              <input class="field mt-1" formControlName="name" maxlength="60" autocomplete="off" data-testid="w-name" />
              @if (show('name')) { <span class="field-error block">Enter the warehouse name.</span> }
            </label>
            @if (current(); as w) {
              <label class="form-label">Warehouse ID
                <input class="field mt-1" [value]="w.id" disabled />
              </label>
            }
            <label class="form-label">City *
              <input class="field mt-1" formControlName="city" maxlength="60" autocomplete="off" data-testid="w-city" />
              @if (show('city')) { <span class="field-error block">Enter the city.</span> }
            </label>
            <label class="form-label">State *
              <select class="field mt-1" formControlName="state" data-testid="w-state">
                <option value="">Choose a state</option>
                @for (s of states; track s.code) { <option [value]="s.name">{{ s.name }}</option> }
              </select>
              @if (show('state')) { <span class="field-error block">Choose the state.</span> }
            </label>
            <label class="form-label">Country
              <input class="field mt-1" value="India" disabled />
            </label>
            <label class="form-label">Warehouse Pincode *
              <input class="field mt-1" formControlName="pincode" inputmode="numeric" maxlength="6" autocomplete="off" data-testid="w-pincode" />
              @if (show('pincode')) { <span class="field-error block">Enter the 6-digit pincode where the warehouse is.</span> }
              <span class="mt-1 block text-xs font-normal text-muted">Used to estimate distances to customer pincodes.</span>
            </label>
          </div>
          <fieldset class="mt-4">
            <legend class="form-label">Warehouse Status</legend>
            <div class="mt-1 flex gap-5 text-[13px]">
              <label class="flex items-center gap-2"><input type="radio" class="accent-(--primary)" formControlName="status" value="active" data-testid="w-active" />Active</label>
              <label class="flex items-center gap-2"><input type="radio" class="accent-(--primary)" formControlName="status" value="inactive" data-testid="w-inactive" />Inactive</label>
            </div>
            <p class="mt-1 text-xs text-muted">An inactive warehouse stops delivery to every pincode assigned to it.</p>
          </fieldset>
        </section>

        @if (current(); as w) {
          <section class="admin-card">
            <h2 class="admin-card-title mb-2">Pincodes served</h2>
            <p class="text-sm" data-testid="w-served">{{ served().active }} delivering of {{ served().total }} assigned.</p>
            <a class="btn-cancel mt-3" [routerLink]="'/admin/masters/pincodes'" [queryParams]="{ warehouse: w.id }">View its pincodes</a>
          </section>
        }

        @if (mode() !== 'view') {
          <div class="flex gap-3">
            <button type="submit" class="btn-primary !rounded-lg" [disabled]="saving()" data-testid="save-warehouse">{{ saving() ? 'Saving…' : mode() === 'edit' ? 'Save Changes' : 'Save Warehouse' }}</button>
            <a class="btn-cancel" routerLink="/admin/masters/warehouses">Cancel</a>
          </div>
        } @else if (access.can('settings:edit')) {
          <a class="btn-primary !rounded-lg" [routerLink]="['/admin/masters/warehouses', id(), 'edit']">Edit Warehouse</a>
        }
      </form>
    }
  `,
})
export class WarehouseFormComponent implements OnInit {
  protected readonly access = inject(PermissionService);
  /** Route parameter; absent when adding. */
  readonly id = input<string>();
  /** Route data. */
  readonly mode = input.required<'new' | 'edit' | 'view'>();

  private readonly store = inject(DirectoryStore);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);
  protected readonly states = GST_STATES;
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly current = computed(() => this.store.warehouse(this.id()));
  protected readonly missing = computed(() => this.mode() !== 'new' && this.store.loaded() && !this.current());
  protected readonly served = computed(() => this.store.assigned().get(this.id() ?? '') ?? { total: 0, active: 0 });

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    state: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    pincode: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PINCODE_PATTERN)] }),
    status: new FormControl<'active' | 'inactive'>('active', { nonNullable: true }),
  });

  async ngOnInit(): Promise<void> {
    try {
      await this.store.load();
    } catch (e) {
      this.message.set(errorMessage(e));
    }
    const w = this.current();
    if (w) this.form.patchValue({ name: w.name, city: w.city, state: w.state, pincode: w.pincode, status: w.status });
    if (this.mode() === 'view') this.form.disable();
  }

  protected show(name: 'name' | 'city' | 'state' | 'pincode'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (this.attempted() || control.touched);
  }

  protected async save(): Promise<void> {
    if (this.mode() === 'view' || this.saving()) return;
    this.attempted.set(true);
    this.message.set('');
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    this.saving.set(true);
    try {
      const saved = await this.store.saveWarehouse(this.mode() === 'edit' ? this.id() : undefined, {
        name: raw.name.trim(), city: raw.city.trim(), state: raw.state, pincode: raw.pincode.trim(), status: raw.status,
      });
      this.flash.set({ title: this.mode() === 'edit' ? `${saved.name} was updated.` : `${saved.name} was added.` });
      await this.router.navigate(['/admin/masters/warehouses']);
    } catch (e) {
      this.message.set(errorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }
}
