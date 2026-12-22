import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type MasterCity = 'bangalore' | 'chennai';
export type AvailabilityStatus = 'active' | 'inactive';

export interface DeliveryLocation {
  id: number;
  city: 'Bangalore' | 'Chennai';
  locationName: string;
  pincode: string;
  distanceKm: number;
  deliveryDays: number;
  status: AvailabilityStatus;
  updatedAt: string;
}

/** What the administrator fills in. The city comes from the master being edited. */
export type LocationDraft = Pick<DeliveryLocation, 'locationName' | 'pincode' | 'distanceKm' | 'deliveryDays' | 'status'>;

export interface MasterInfo {
  city: 'Bangalore' | 'Chennai';
  title: string;
  /** Pincodes this master accepts; the server checks the same rule. */
  pincode: RegExp;
  pincodeHint: string;
}

/** Keep the pincode rules in step with server/src/routes/masters.js. */
export const MASTERS: Record<MasterCity, MasterInfo> = {
  bangalore: { city: 'Bangalore', title: 'Bangalore Master', pincode: /^56[0-2]\d{3}$/, pincodeHint: 'A Bangalore pincode starts with 560, 561 or 562.' },
  chennai: { city: 'Chennai', title: 'Chennai Master', pincode: /^60[0-3]\d{3}$/, pincodeHint: 'A Chennai pincode starts with 600, 601, 602 or 603.' },
};

export const isMasterCity = (value: unknown): value is MasterCity => value === 'bangalore' || value === 'chennai';

/** The Bangalore and Chennai delivery masters, read from and saved to the API. */
@Injectable({ providedIn: 'root' })
export class MasterStore {
  private readonly http = inject(HttpClient);
  private readonly data = { bangalore: signal<readonly DeliveryLocation[]>([]), chennai: signal<readonly DeliveryLocation[]>([]) };
  private readonly ready = { bangalore: signal(false), chennai: signal(false) };

  locations(city: MasterCity) {
    return this.data[city].asReadonly();
  }

  loaded(city: MasterCity) {
    return this.ready[city].asReadonly();
  }

  /** Reads the master from the server. Throws on failure; `loaded` stays false then. */
  async load(city: MasterCity): Promise<void> {
    this.data[city].set(await firstValueFrom(this.http.get<DeliveryLocation[]>(`/api/admin/masters/${city}`)));
    this.ready[city].set(true);
  }

  getById(city: MasterCity, id: string | number | undefined): DeliveryLocation | undefined {
    return this.data[city]().find((l) => String(l.id) === String(id));
  }

  async create(city: MasterCity, draft: LocationDraft): Promise<DeliveryLocation> {
    const saved = await firstValueFrom(this.http.post<DeliveryLocation>(`/api/admin/masters/${city}`, draft));
    this.data[city].update((list) => [...list, saved].sort(byPincode));
    return saved;
  }

  async update(city: MasterCity, id: number, draft: LocationDraft): Promise<DeliveryLocation> {
    const saved = await firstValueFrom(this.http.put<DeliveryLocation>(`/api/admin/masters/${city}/${id}`, draft));
    this.data[city].update((list) => list.map((l) => (l.id === id ? saved : l)).sort(byPincode));
    return saved;
  }

  async remove(city: MasterCity, id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/masters/${city}/${id}`));
    this.data[city].update((list) => list.filter((l) => l.id !== id));
  }
}

const byPincode = (a: DeliveryLocation, b: DeliveryLocation) => a.pincode.localeCompare(b.pincode);
