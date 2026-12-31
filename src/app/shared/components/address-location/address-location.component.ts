import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn } from '@angular/forms';
import { MasterCity, PincodeLocation, PincodeMaster } from '../../../core/data/pincode-master';
import { PINCODE_MESSAGES } from '../../../core/delivery/pincode-directory';
import { PincodeDirectoryService } from '../../../core/services/pincode-directory.service';
import { findState } from '../../../core/tax/gst-states';
import { PINCODE_PATTERN } from '../../../core/utils/validators';

/** The part of an address form this component manages. */
export type LocationControls = { city: FormControl<string>; state: FormControl<string>; pincode: FormControl<string> };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * City, State and Pincode of a delivery address, kept consistent with the Pincode Master:
 * - City is chosen from suggestions (partial names work); State follows the city and cannot be typed.
 * - Pincode must exist in the master and belong to that city and state. A pincode entered first fills City and State.
 * Used by checkout and by My Account > Saved addresses, so both validate the same way.
 */
@Component({
  selector: 'app-address-location',
  imports: [ReactiveFormsModule],
  templateUrl: './address-location.component.html',
  host: { class: 'grid gap-3 sm:grid-cols-3' },
})
export class AddressLocationComponent implements OnInit {
  readonly group = input.required<FormGroup<LocationControls> | FormGroup>();
  /** Shows every error, touched or not (after a submit attempt). */
  readonly showAll = input(false);
  /** Prefix of the data-testid attributes. */
  readonly testPrefix = input('address-');

  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(PincodeDirectoryService);
  /** True while the pincode is only being re-validated after a city change. */
  private rechecking = false;
  protected readonly master = signal<PincodeMaster | null>(null);
  protected readonly failed = signal(false);
  protected readonly cityText = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected readonly suggestions = computed<MasterCity[]>(() => this.master()?.searchCities(this.cityText()) ?? []);
  protected readonly listId = `city-list-${Math.random().toString(36).slice(2, 8)}`;

  protected get controls(): LocationControls {
    return this.group().controls as unknown as LocationControls;
  }

  ngOnInit(): void {
    const { city, state, pincode } = this.controls;
    city.addValidators(this.cityValidator);
    state.addValidators(this.stateValidator);
    pincode.addValidators(this.pincodeValidator);
    this.cityText.set(city.value);
    // Apply the new checks now, with events, so the form's state (and anything derived from it) is current.
    for (const control of [city, state, pincode]) control.updateValueAndValidity();

    const subs = [
      city.valueChanges.subscribe((value) => {
        this.cityText.set(value);
        this.followCity(value); // may change the state, which re-checks the rest
        this.recheck();
      }),
      // City and pincode are valid only together with the state, so a new state re-checks both.
      state.valueChanges.subscribe(() => this.recheck()),
      pincode.valueChanges.subscribe(() => this.rechecking || this.fillFromPincode()),
    ];
    this.destroyRef.onDestroy(() => subs.forEach((s) => s.unsubscribe()));

    this.directory
      .load()
      .then((master) => {
        this.master.set(master);
        this.fillFromPincode();
        this.revalidate();
      })
      .catch((error: unknown) => {
        console.error(error);
        this.failed.set(true);
        this.revalidate();
      });
  }

  /** City field: must be a city of the master (in the chosen state when one is set). */
  private readonly cityValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const name = String(control.value ?? '').trim();
    if (!name) return { required: true };
    const master = this.master();
    if (!master) return this.failed() ? { unavailable: true } : { loading: true };
    const matches = master.citiesNamed(name);
    if (!matches.length) return { unknownCity: true };
    const state = this.controls.state.value;
    return state && !matches.some((c) => same(c.state, state)) ? { unknownCity: true } : null;
  };

  /** State: set from the city or pincode, and must be a state of India. */
  private readonly stateValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').trim();
    if (!value) return { required: true };
    return findState(value) ? null : { state: true };
  };

  /** Pincode: six digits, listed in the master, and in the chosen city and state. */
  private readonly pincodeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const code = String(control.value ?? '').trim();
    if (!code) return { required: true };
    if (!PINCODE_PATTERN.test(code)) return { pattern: true };
    const master = this.master();
    if (!master) return this.failed() ? { unavailable: true } : { loading: true };
    const place = master.lookup(code);
    if (!place || !place.state) return { unavailable: true };
    const { city, state } = this.controls;
    if (city.value.trim() && (!same(place.district, city.value) || (state.value && !same(place.state, state.value)))) {
      return { mismatch: `${place.district}, ${place.state}` };
    }
    return null;
  };

  protected error(key: keyof LocationControls): string | null {
    const control = this.controls[key];
    // Not while typing: after leaving the field, after a submit attempt, or once a full pincode is entered.
    const full = key === 'pincode' && control.dirty && control.value.length === 6;
    if (control.valid || !(this.showAll() || control.touched || full)) return null;
    const e = control.errors ?? {};
    if (e['required']) return { city: 'City is required. Choose it from the list.', state: 'State is filled in when you choose a city.', pincode: 'Pincode is required.' }[key];
    if (e['loading']) return null;
    if (key === 'city') return e['unavailable'] ? 'Cities could not be loaded. Please try again.' : 'Choose your city from the suggestions.';
    if (key === 'state') return 'Choose a city to fill in the state.';
    if (e['pattern']) return PINCODE_MESSAGES.format;
    if (e['mismatch']) return `This pincode is in ${e['mismatch']}. Choose that city or change the pincode.`;
    return PINCODE_MESSAGES.notServiceable;
  }

  protected typedCity(event: Event): void {
    this.open.set(true);
    this.active.set(0);
    this.cityText.set((event.target as HTMLInputElement).value);
  }

  /** Digits only in the pincode field. */
  protected typedPincode(event: Event): void {
    const field = event.target as HTMLInputElement;
    const digits = field.value.replace(/\D/g, '').slice(0, 6);
    if (field.value !== digits) {
      field.value = digits;
      this.controls.pincode.setValue(digits);
    }
  }

  protected choose(city: MasterCity): void {
    const { city: cityControl, state } = this.controls;
    state.setValue(findState(city.state)?.name ?? city.state);
    cityControl.setValue(city.name);
    cityControl.markAsDirty();
    cityControl.markAsTouched();
    this.open.set(false);
  }

  protected keydown(event: KeyboardEvent): void {
    const list = this.suggestions();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) return this.open.set(true);
      if (list.length) this.active.update((i) => (i + (event.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length);
    } else if (event.key === 'Enter' && this.open() && list.length) {
      event.preventDefault();
      this.choose(list[Math.min(this.active(), list.length - 1)]);
    } else if (event.key === 'Escape') {
      this.open.set(false);
    }
  }

  protected blurCity(): void {
    // Let a click on a suggestion land first.
    setTimeout(() => this.open.set(false), 150);
  }

  /** Typing a city name: the state follows when the name is found in exactly one state; otherwise it is cleared. */
  private followCity(value: string): void {
    const master = this.master();
    const state = this.controls.state;
    if (!master) return;
    const matches = master.citiesNamed(value);
    if (matches.some((c) => same(c.state, state.value))) return;
    const next = matches.length === 1 ? (findState(matches[0].state)?.name ?? matches[0].state) : '';
    if (next !== state.value) state.setValue(next);
  }

  /**
   * A known pincode fills an empty City and State. It also corrects a saved address whose city is not a city of the
   * master (e.g. "Bengaluru" saved before the master existed) to the master's district and state.
   */
  private fillFromPincode(): void {
    const master = this.master();
    const { city, state, pincode } = this.controls;
    const place: PincodeLocation | null = master?.lookup(pincode.value) ?? null;
    if (!master || !place?.state) return;
    const known = master.citiesNamed(city.value).some((c) => !state.value || same(c.state, state.value));
    if (city.value.trim() && known) return;
    state.setValue(findState(place.state)?.name ?? place.state);
    city.setValue(place.district);
  }

  /**
   * Re-validates City, State and Pincode against each other. The pincode is re-checked with events, so a pincode that
   * just became valid (or invalid) is acted on, e.g. quoted at checkout; it is never used here to fill the city back in
   * (a form reset clears City before Pincode).
   */
  private recheck(): void {
    const { city, state, pincode } = this.controls;
    city.updateValueAndValidity({ emitEvent: false });
    state.updateValueAndValidity({ emitEvent: false });
    if (this.rechecking) return;
    this.rechecking = true;
    try {
      pincode.updateValueAndValidity();
    } finally {
      this.rechecking = false;
    }
  }

  private revalidate(): void {
    const { city, state, pincode } = this.controls;
    for (const control of [city, state]) control.updateValueAndValidity({ emitEvent: false });
    // With events, so a form that quotes delivery when the pincode turns valid does so now.
    pincode.updateValueAndValidity();
  }
}
