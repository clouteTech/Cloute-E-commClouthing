import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PincodeMaster, loadPincodeMaster } from '../../../core/data/pincode-master';
import { Availability, DirectoryState, ServiceStatus, Service, Warehouse, cityOf, exportFile, locationLabel, serviceOf } from '../../../core/delivery/pincode-directory';

/** One row of the Pincode Master table. */
export interface PincodeRow {
  pincode: string;
  locationName: string;
  city: string;
  district: string;
  state: string;
  country: string;
  warehouseId?: string;
  warehouseName?: string;
  distanceKm?: number;
  deliveryDays?: number;
  /** Effective availability: inactive also when its warehouse is inactive. */
  availability: ServiceStatus;
  /** Lower-case pincode, city, district and location name, for searching. */
  search: string;
}

export type WarehouseDraft = Omit<Warehouse, 'id' | 'updatedAt' | 'country'>;

/** What the pincode form sends. Without a warehouse, distance, days and availability are not used. */
export interface PincodeDraft {
  pincode: string;
  locationName: string;
  city: string;
  district: string;
  state: string;
  warehouseId: string;
  distanceKm: number | null;
  deliveryDays: number | null;
  status: Availability;
}

export interface ImportResult {
  added: number;
  updated: number;
  duplicates: number;
  repeated: number;
  invalid: number;
  problems: string[];
  total: number;
}

/** Warehouse Master and Pincode Master: one store, read from and saved to the API. */
@Injectable({ providedIn: 'root' })
export class DirectoryStore {
  private readonly http = inject(HttpClient);
  private readonly base = signal<PincodeMaster | null>(null);
  readonly state = signal<DirectoryState | null>(null);
  readonly loaded = computed(() => !!this.base() && !!this.state());

  /** The file with administrators' changes applied. */
  readonly master = computed(() => {
    const base = this.base();
    const state = this.state();
    return base && state ? base.withOverlay(state) : null;
  });
  readonly warehouses = computed(() => this.state()?.warehouses ?? []);

  readonly rows = computed<PincodeRow[]>(() => {
    const master = this.master();
    const state = this.state();
    if (!master || !state) return [];
    const rows = master.codes().map((code) => toRow(serviceOf(master, state, code)!));
    // Pincodes with a warehouse first (the ones administrators work with), each group in pincode order.
    return [...rows.filter((r) => r.warehouseId), ...rows.filter((r) => !r.warehouseId)];
  });

  /** Pincodes per warehouse: all assigned, and those delivering. */
  readonly assigned = computed(() => {
    const counts = new Map<string, { total: number; active: number }>();
    for (const row of this.rows()) {
      if (!row.warehouseId) continue;
      const c = counts.get(row.warehouseId) ?? { total: 0, active: 0 };
      c.total++;
      if (row.availability === 'active') c.active++;
      counts.set(row.warehouseId, c);
    }
    return counts;
  });

  /** Reads the pincode file and the saved settings. Throws on failure. */
  async load(): Promise<void> {
    const [base, state] = await Promise.all([loadPincodeMaster(), this.fetchState()]);
    this.base.set(base);
    this.state.set(state);
  }

  private fetchState(): Promise<DirectoryState> {
    return firstValueFrom(this.http.get<DirectoryState>('/api/admin/pincodes'));
  }

  private async refresh(): Promise<void> {
    this.state.set(await this.fetchState());
  }

  warehouse(id: string | undefined): Warehouse | undefined {
    return this.warehouses().find((w) => w.id === id);
  }

  service(code: string | undefined): Service | null {
    const master = this.master();
    const state = this.state();
    return master && state && code ? serviceOf(master, state, code) : null;
  }

  async saveWarehouse(id: string | undefined, draft: WarehouseDraft): Promise<Warehouse> {
    const request = id ? this.http.put<Warehouse>(`/api/admin/warehouses/${encodeURIComponent(id)}`, draft) : this.http.post<Warehouse>('/api/admin/warehouses', draft);
    const saved = await firstValueFrom(request);
    await this.refresh();
    return saved;
  }

  async setWarehouseStatus(warehouse: Warehouse, status: Availability): Promise<void> {
    const { id, updatedAt: _u, country: _c, ...rest } = warehouse;
    await this.saveWarehouse(id, { ...rest, status });
  }

  async savePincode(existing: string | undefined, draft: PincodeDraft): Promise<void> {
    const request = existing ? this.http.put(`/api/admin/pincodes/${existing}`, draft) : this.http.post('/api/admin/pincodes', draft);
    await firstValueFrom(request);
    await this.refresh();
  }

  async removePincode(code: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/pincodes/${code}`));
    await this.refresh();
  }

  /** Assigns many pincodes to one warehouse. `distance` is a number of km, or 'estimate' to work it out per pincode. */
  async assign(body: { pincodes: string[]; warehouseId: string; deliveryDays: number; status: Availability; distance: number | 'estimate' }): Promise<{ assigned: number; skipped: string[] }> {
    const result = await firstValueFrom(this.http.post<{ assigned: number; skipped: string[] }>('/api/admin/pincodes/assign', body));
    await this.refresh();
    return result;
  }

  async import(data: unknown): Promise<ImportResult> {
    const result = await firstValueFrom(this.http.post<ImportResult>('/api/admin/pincodes/import', { data }));
    await this.refresh();
    return result;
  }

  estimate(warehouseId: string, pincode: string): Promise<{ distanceKm: number; deliveryDays: number }> {
    return firstValueFrom(this.http.get<{ distanceKm: number; deliveryDays: number }>('/api/admin/pincodes/estimate', { params: { warehouseId, pincode } }));
  }

  /** The current master as a JSON file (Export JSON); it can be imported again. */
  exportJson(): string {
    const master = this.master();
    const state = this.state();
    if (!master || !state) throw new Error('The Pincode Master is not loaded yet.');
    return JSON.stringify(exportFile(master, state));
  }
}

function toRow(service: Service): PincodeRow {
  const { place, delivery, warehouse } = service;
  const locationName = locationLabel(place);
  const city = cityOf(place);
  return {
    pincode: place.pincode,
    locationName,
    city,
    district: place.district,
    state: place.state,
    country: place.country,
    ...(delivery && warehouse ? { warehouseId: warehouse.id, warehouseName: warehouse.name, distanceKm: delivery.distanceKm, deliveryDays: delivery.deliveryDays } : {}),
    availability: service.status,
    search: `${place.pincode} ${city} ${place.district} ${locationName}`.toLowerCase(),
  };
}
