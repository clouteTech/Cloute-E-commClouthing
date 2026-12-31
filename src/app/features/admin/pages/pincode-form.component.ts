import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideRuler } from '@lucide/angular';
import { PermissionService } from '../../../core/accounts/permission.service';
import { LIMITS, checkDays, checkDistance, cityOf, expectedDate, locationLabel } from '../../../core/delivery/pincode-directory';
import { GST_STATES, findState } from '../../../core/tax/gst-states';
import { errorMessage } from '../../../core/utils/http-error';
import { PINCODE_PATTERN } from '../../../core/utils/validators';
import { DirectoryStore } from '../data/directory.store';
import { FlashService } from '../data/flash.service';
import { AVAILABILITY_LABEL } from './pincode-list.component';

/** Add, Edit and read-only View of one pincode of the Pincode Master: its place and its delivery settings. */
@Component({
  selector: 'app-pincode-form',
  imports: [DatePipe, LucideArrowLeft, LucideRuler, ReactiveFormsModule, RouterLink],
  template: `
    <a class="btn-cancel mb-4" routerLink="/admin/masters/pincodes"><svg lucideArrowLeft [size]="15"></svg>Back to Pincode Master</a>

    @if (missing()) {
      <p class="admin-card">Pincode {{ code() }} is not in the Pincode Master.</p>
    } @else {
      <h1 class="text-[26px] font-bold">{{ mode() === 'view' ? 'Pincode ' + code() : mode() === 'edit' ? 'Edit Pincode ' + code() : 'Add Pincode' }}</h1>
      <p class="mb-4 text-sm text-muted">{{ mode() === 'view' ? 'Location and delivery settings of this pincode.' : 'Customers get their delivery date from these settings. Placed orders keep the details they were placed with.' }}</p>

      @if (message(); as note) {
        <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="form-error">{{ note }}</p>
      }
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4" novalidate>
        <section class="admin-card">
          <h2 class="admin-card-title mb-4">Location</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="form-label">Pincode *
              <input class="field mt-1" formControlName="pincode" inputmode="numeric" maxlength="6" autocomplete="off" data-testid="f-pincode" (input)="typedPincode()" />
              @if (show('pincode')) {
                <span class="field-error block" data-testid="f-pincode-error">{{ form.controls.pincode.hasError('required') ? 'Enter the pincode.' : form.controls.pincode.hasError('duplicate') ? 'Pincode ' + form.controls.pincode.value + ' already exists in the Pincode Master. Edit it instead.' : 'Enter a valid 6-digit Indian pincode.' }}</span>
              }
            </label>
            <label class="form-label">Location Name (Post Office / Area)
              <input class="field mt-1" formControlName="locationName" maxlength="80" autocomplete="off" [placeholder]="defaultName()" data-testid="f-location" />
            </label>
            <label class="form-label">City
              <input class="field mt-1" formControlName="city" maxlength="80" autocomplete="off" [placeholder]="form.controls.district.value || 'Same as district'" data-testid="f-city" />
            </label>
            <label class="form-label">District *
              <input class="field mt-1" formControlName="district" maxlength="80" autocomplete="off" data-testid="f-district" />
              @if (show('district')) { <span class="field-error block">Enter the district.</span> }
            </label>
            <label class="form-label">State *
              <select class="field mt-1" formControlName="state" data-testid="f-state">
                <option value="">Choose a state</option>
                @for (s of states; track s.code) { <option [value]="s.name">{{ s.name }}</option> }
              </select>
              @if (show('state')) { <span class="field-error block">Choose the state.</span> }
            </label>
            <label class="form-label">Country
              <input class="field mt-1" value="India" disabled />
            </label>
          </div>
        </section>

        <section class="admin-card">
          <h2 class="admin-card-title mb-4">Delivery</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="form-label">Assigned Warehouse
              <select class="field mt-1" formControlName="warehouseId" data-testid="f-warehouse">
                <option value="">Not assigned (not serviceable)</option>
                @for (w of store.warehouses(); track w.id) { <option [value]="w.id">{{ w.name }}{{ w.status !== 'active' ? ' (inactive)' : '' }}</option> }
              </select>
            </label>
            @if (assigned()) {
              <label class="form-label">Distance from Warehouse (KM) *
                <span class="mt-1 flex gap-2">
                  <input class="field" type="number" min="0" [max]="limits.maxKm" step="0.1" formControlName="distanceKm" data-testid="f-distance" />
                  @if (mode() !== 'view') {
                    <button type="button" class="btn-cancel !px-3 whitespace-nowrap" [disabled]="estimating()" (click)="estimate()" data-testid="f-estimate"><svg lucideRuler [size]="15"></svg>{{ estimating() ? 'Estimating…' : 'Estimate' }}</button>
                  }
                </span>
                @if (show('distanceKm')) { <span class="field-error block">{{ form.controls.distanceKm.errors?.['problem'] }}</span> }
              </label>
              <label class="form-label">Estimated Delivery Days *
                <input class="field mt-1" type="number" min="1" [max]="limits.maxDays" step="1" formControlName="deliveryDays" data-testid="f-days" />
                @if (show('deliveryDays')) { <span class="field-error block">{{ form.controls.deliveryDays.errors?.['problem'] }}</span> }
                @if (preview(); as date) { <span class="mt-1 block text-xs font-normal text-muted" data-testid="f-preview">A customer ordering today is told: delivery by {{ date | date: 'EEE, d MMM yyyy' }}.</span> }
              </label>
              <fieldset>
                <legend class="form-label">Delivery Availability</legend>
                <div class="mt-1 flex gap-5 text-[13px]">
                  <label class="flex items-center gap-2"><input type="radio" class="accent-(--primary)" formControlName="status" value="active" data-testid="f-status-active" />Active</label>
                  <label class="flex items-center gap-2"><input type="radio" class="accent-(--primary)" formControlName="status" value="inactive" data-testid="f-status-inactive" />Inactive</label>
                </div>
                <p class="mt-1 text-xs text-muted">Inactive pincodes tell customers “Sorry, delivery is currently unavailable for this pincode.”</p>
              </fieldset>
            } @else {
              <p class="self-end text-[13px] text-muted">Without a warehouse, customers are told “Please enter a valid serviceable Indian pincode.”</p>
            }
          </div>
          @if (mode() === 'view') {
            <p class="mt-4 text-[13px]">Customers see: <span class="badge" [class.badge-off]="service()?.status !== 'active'" data-testid="f-effective">{{ label[service()?.status ?? 'unassigned'] }}</span>
              @if (service()?.status === 'inactive' && service()?.warehouse?.status === 'inactive') { <span class="text-muted"> because {{ service()?.warehouse?.name }} is inactive.</span> }
            </p>
          }
        </section>

        @if (mode() !== 'view') {
          <div class="flex gap-3">
            <button type="submit" class="btn-primary !rounded-lg" [disabled]="saving()" data-testid="save-pincode">{{ saving() ? 'Saving…' : mode() === 'edit' ? 'Save Changes' : 'Save Pincode' }}</button>
            <a class="btn-cancel" routerLink="/admin/masters/pincodes">Cancel</a>
          </div>
        } @else if (access.can('settings:edit')) {
          <a class="btn-primary !rounded-lg" [routerLink]="['/admin/masters/pincodes', code(), 'edit']">Edit Pincode</a>
        }
      </form>
    }
  `,
})
export class PincodeFormComponent implements OnInit {
  protected readonly access = inject(PermissionService);
  /** Route parameter; absent when adding. */
  readonly code = input<string>();
  /** Route data. */
  readonly mode = input.required<'new' | 'edit' | 'view'>();

  protected readonly store = inject(DirectoryStore);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);
  protected readonly states = GST_STATES;
  protected readonly limits = LIMITS;
  protected readonly label = AVAILABILITY_LABEL;
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly estimating = signal(false);
  protected readonly message = signal('');
  protected readonly service = computed(() => this.store.service(this.code()));
  protected readonly missing = computed(() => this.mode() !== 'new' && this.store.loaded() && !this.service());

  /** Only while delivery settings apply (a warehouse is chosen). */
  private readonly whenAssigned = (check: (v: unknown) => string | null) => (c: AbstractControl): ValidationErrors | null => {
    if (!this.form?.controls.warehouseId.value) return null;
    const problem = check(c.value);
    return problem ? { problem } : null;
  };
  /** New pincodes only: not one the master already has. */
  private readonly notListed = (c: AbstractControl): ValidationErrors | null =>
    this.form && this.mode() === 'new' && this.store.master()?.lookup(String(c.value ?? '').trim()) ? { duplicate: true } : null;

  protected readonly form = new FormGroup({
    pincode: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PINCODE_PATTERN), this.notListed] }),
    locationName: new FormControl('', { nonNullable: true }),
    city: new FormControl('', { nonNullable: true }),
    district: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    state: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    warehouseId: new FormControl('', { nonNullable: true }),
    distanceKm: new FormControl<number | null>(null, [this.whenAssigned(checkDistance)]),
    deliveryDays: new FormControl<number | null>(null, [this.whenAssigned(checkDays)]),
    status: new FormControl<'active' | 'inactive'>('active', { nonNullable: true }),
  });
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly assigned = computed(() => !!this.values().warehouseId);
  protected readonly defaultName = computed(() => `${this.values().district || 'District'} ${this.values().pincode || 'pincode'}`);
  protected readonly preview = computed(() => {
    const days = this.values().deliveryDays;
    return this.assigned() && !checkDays(days) ? expectedDate(Number(days)) : null;
  });

  constructor() {
    this.form.controls.warehouseId.valueChanges.subscribe(() => {
      this.form.controls.distanceKm.updateValueAndValidity();
      this.form.controls.deliveryDays.updateValueAndValidity();
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.store.load();
    } catch (e) {
      this.message.set(errorMessage(e));
    }
    const service = this.service();
    if (service) {
      const { place, delivery } = service;
      this.form.patchValue({
        pincode: place.pincode,
        locationName: locationLabel(place) === `${place.district} ${place.pincode}` ? '' : locationLabel(place),
        city: cityOf(place) === place.district ? '' : cityOf(place),
        district: place.district,
        state: findState(place.state)?.name ?? place.state,
        warehouseId: delivery?.warehouseId ?? '',
        distanceKm: delivery?.distanceKm ?? null,
        deliveryDays: delivery?.deliveryDays ?? null,
        status: delivery?.status ?? 'active',
      });
      this.form.controls.pincode.disable();
    }
    if (this.mode() === 'view') this.form.disable();
  }

  /** A pincode of the India Post file that was deleted: its place is filled in again. */
  protected typedPincode(): void {
    const code = this.form.controls.pincode.value.trim();
    const original = PINCODE_PATTERN.test(code) && !this.store.master()?.lookup(code) ? this.store.master()?.original(code) : null;
    if (original) this.form.patchValue({ district: original.district, state: findState(original.state)?.name ?? original.state });
  }

  protected show(name: 'pincode' | 'district' | 'state' | 'distanceKm' | 'deliveryDays'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (this.attempted() || control.touched || (name === 'pincode' && String(control.value ?? '').length === 6));
  }

  protected async estimate(): Promise<void> {
    const { warehouseId, pincode } = this.form.getRawValue();
    if (!PINCODE_PATTERN.test(pincode)) return this.message.set('Enter the pincode first.');
    this.estimating.set(true);
    try {
      const { distanceKm, deliveryDays } = await this.store.estimate(warehouseId, pincode);
      this.form.patchValue({ distanceKm, ...(this.form.controls.deliveryDays.value ? {} : { deliveryDays }) });
      this.message.set('');
    } catch (e) {
      this.message.set(errorMessage(e));
    } finally {
      this.estimating.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (this.mode() === 'view' || this.saving()) return;
    this.attempted.set(true);
    this.message.set('');
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const code = raw.pincode.trim();
    this.saving.set(true);
    try {
      await this.store.savePincode(this.mode() === 'edit' ? this.code() : undefined, {
        pincode: code,
        locationName: raw.locationName.trim(),
        city: raw.city.trim(),
        district: raw.district.trim(),
        state: raw.state,
        warehouseId: raw.warehouseId,
        distanceKm: raw.warehouseId ? Number(raw.distanceKm) : null,
        deliveryDays: raw.warehouseId ? Number(raw.deliveryDays) : null,
        status: raw.status,
      });
      this.flash.set({ title: this.mode() === 'edit' ? `Pincode ${code} was updated.` : `Pincode ${code} was added to the Pincode Master.` });
      await this.router.navigate(['/admin/masters/pincodes']);
    } catch (e) {
      this.message.set(errorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }
}
