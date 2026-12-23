import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { errorMessage } from '../../../core/utils/http-error';
import { FlashService } from '../data/flash.service';
import { LocationDraft, MASTERS, MasterCity, MasterStore, isMasterCity } from '../data/master.store';

/** At most one decimal place, as the server requires. */
const oneDecimal = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  return value === null || value === '' || Math.abs(value * 10 - Math.round(value * 10)) < 1e-9 ? null : { decimals: true };
};
const wholeNumber = (control: AbstractControl): ValidationErrors | null =>
  control.value === null || control.value === '' || Number.isInteger(control.value) ? null : { whole: true };

/** Add, Edit and read-only View of one delivery location, for either city master. */
@Component({
  selector: 'app-master-form',
  imports: [LucideArrowLeft, ReactiveFormsModule, RouterLink],
  template: `
    <a class="btn-cancel mb-4" [routerLink]="['/admin/masters', city()]"><svg lucideArrowLeft [size]="15"></svg>Back to {{ info().title }}</a>

    @if (missing()) {
      <p class="admin-card">This pincode no longer exists in the {{ info().city }} master.</p>
    } @else {
      <h1 class="text-[26px] font-bold">{{ mode() === 'view' ? 'View Pincode' : mode() === 'edit' ? 'Edit Pincode' : 'Add Pincode' }}</h1>
      <p class="mb-4 text-sm text-muted">{{ info().title }}: {{ mode() === 'view' ? 'delivery details for this pincode.' : 'customers get their delivery date from these values.' }}</p>

      @if (message(); as note) {
        <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="form-error">{{ note }}</p>
      }
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4" novalidate>
        <section class="admin-card">
          <h2 class="admin-card-title mb-4">Delivery location</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="form-label">Location Name *
              <input class="field mt-1" formControlName="locationName" autocomplete="off" maxlength="80" data-testid="f-location" />
              @if (show('locationName')) { <span class="field-error block">Enter the location name.</span> }
            </label>
            <label class="form-label">Pincode *
              <input class="field mt-1" formControlName="pincode" inputmode="numeric" maxlength="6" autocomplete="off" data-testid="f-pincode" />
              @if (show('pincode')) {
                <span class="field-error block">{{ form.controls.pincode.hasError('required') ? 'Enter the pincode.' : 'Enter a valid 6-digit pincode. ' + info().pincodeHint }}</span>
              } @else if (attempted() && duplicate()) {
                <span class="field-error block">Pincode {{ form.controls.pincode.value }} already exists in the {{ duplicate() }} master.</span>
              }
            </label>
            <label class="form-label">City
              <input class="field mt-1" [value]="info().city" disabled data-testid="f-city" />
            </label>
            <label class="form-label">Distance (KM) *
              <input class="field mt-1" type="number" min="0" max="2500" step="0.1" formControlName="distanceKm" data-testid="f-distance" />
              @if (show('distanceKm')) { <span class="field-error block">Enter a distance from 0 to 2500 km (one decimal at most).</span> }
            </label>
            <label class="form-label">Estimated Delivery Days *
              <input class="field mt-1" type="number" min="1" max="30" step="1" formControlName="deliveryDays" data-testid="f-days" />
              @if (show('deliveryDays')) { <span class="field-error block">Enter whole days from 1 to 30.</span> }
              <span class="mt-1 block text-xs font-normal text-muted">Customers see today + these days as the expected delivery date.</span>
            </label>
          </div>
          <fieldset class="mt-4">
            <legend class="form-label">Delivery Availability</legend>
            <div class="mt-1 flex gap-5 text-[13px]">
              <label class="flex items-center gap-2"><input type="radio" class="accent-(--primary)" formControlName="status" value="active" data-testid="f-status-active" />Active</label>
              <label class="flex items-center gap-2"><input type="radio" class="accent-(--primary)" formControlName="status" value="inactive" data-testid="f-status-inactive" />Inactive</label>
            </div>
            <p class="mt-1 text-xs text-muted">Inactive pincodes show “Delivery Not Available” to customers.</p>
          </fieldset>
        </section>

        @if (mode() !== 'view') {
          <div class="flex gap-3">
            <button type="submit" class="btn-primary !rounded-lg" [disabled]="saving()" data-testid="save-location">{{ saving() ? 'Saving…' : mode() === 'edit' ? 'Save Changes' : 'Save Pincode' }}</button>
            <a class="btn-cancel" [routerLink]="['/admin/masters', city()]">Cancel</a>
          </div>
        } @else {
          @if (access.can('settings:edit')) { <a class="btn-primary !rounded-lg" [routerLink]="['/admin/masters', city(), id(), 'edit']">Edit Pincode</a> }
        }
      </form>
    }
  `,
})
export class MasterFormComponent implements OnInit {
  protected readonly access = inject(PermissionService);
  /** Route data: bangalore or chennai. */
  readonly city = input.required<MasterCity>();
  /** Route parameter. Absent when adding. */
  readonly id = input<string>();
  /** Route data. */
  readonly mode = input.required<'new' | 'edit' | 'view'>();

  private readonly store = inject(MasterStore);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);

  protected readonly info = computed(() => MASTERS[isMasterCity(this.city()) ? this.city() : 'bangalore']);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  private readonly loadedList = signal(false);
  protected readonly missing = computed(() => this.mode() !== 'new' && this.loadedList() && !this.store.getById(this.city(), this.id()));

  /** Set from the route in ngOnInit: a required input cannot be read while the form is being built. */
  private pincodePattern: RegExp | null = null;

  protected readonly form = new FormGroup({
    locationName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)] }),
    pincode: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, (c: AbstractControl) => (!this.pincodePattern || this.pincodePattern.test(String(c.value ?? '').trim()) ? null : { pincode: true })],
    }),
    distanceKm: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(2500), oneDecimal]),
    deliveryDays: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(30), wholeNumber]),
    status: new FormControl<'active' | 'inactive'>('active', { nonNullable: true }),
  });
  private readonly values = toSignal(this.form.valueChanges);

  /** Name of the other master when the typed pincode is already listed (this one is ignored when editing). */
  protected readonly duplicate = computed(() => {
    const code = String(this.values()?.pincode ?? this.form.controls.pincode.value ?? '').trim();
    for (const key of ['bangalore', 'chennai'] as const) {
      const hit = this.store.locations(key)().find((l) => l.pincode === code && !(key === this.city() && String(l.id) === this.id()));
      if (hit) return MASTERS[key].city;
    }
    return '';
  });

  async ngOnInit(): Promise<void> {
    this.pincodePattern = this.info().pincode;
    this.form.controls.pincode.updateValueAndValidity();
    try {
      // Both masters are read so a duplicate pincode is caught before saving; the server checks again.
      await Promise.all([this.store.load('bangalore'), this.store.load('chennai')]);
    } catch (e) {
      this.message.set(errorMessage(e));
    }
    this.loadedList.set(true);
    const row = this.store.getById(this.city(), this.id());
    if (row) {
      this.form.patchValue({ locationName: row.locationName, pincode: row.pincode, distanceKm: row.distanceKm, deliveryDays: row.deliveryDays, status: row.status });
      if (this.mode() === 'view') this.form.disable();
    }
  }

  protected show(name: 'locationName' | 'pincode' | 'distanceKm' | 'deliveryDays'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (this.attempted() || control.touched);
  }

  protected async save(): Promise<void> {
    if (this.mode() === 'view' || this.saving()) return;
    this.attempted.set(true);
    this.message.set('');
    if (this.form.invalid || this.duplicate()) return;
    const raw = this.form.getRawValue();
    const draft: LocationDraft = {
      locationName: raw.locationName.trim(),
      pincode: raw.pincode.trim(),
      distanceKm: Number(raw.distanceKm),
      deliveryDays: Number(raw.deliveryDays),
      status: raw.status,
    };
    this.saving.set(true);
    try {
      const row = this.store.getById(this.city(), this.id());
      if (this.mode() === 'edit' && row) await this.store.update(this.city(), row.id, draft);
      else await this.store.create(this.city(), draft);
      this.flash.set({ title: this.mode() === 'edit' ? `Pincode ${draft.pincode} was updated.` : `Pincode ${draft.pincode} was added to the ${this.info().city} master.` });
      await this.router.navigate(['/admin/masters', this.city()]);
    } catch (e) {
      this.message.set(errorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }
}
