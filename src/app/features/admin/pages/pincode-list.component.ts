import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDownload, LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2, LucideUpload, LucideWarehouse } from '@lucide/angular';
import { PermissionService } from '../../../core/accounts/permission.service';
import { Availability, LIMITS, ServiceStatus, checkDays, checkDistance } from '../../../core/delivery/pincode-directory';
import { errorMessage } from '../../../core/utils/http-error';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { FlashBannerComponent } from '../components/flash-banner.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { DirectoryStore, ImportResult, PincodeRow } from '../data/directory.store';
import { FlashService } from '../data/flash.service';

const PAGE_SIZE = 25;
const UNASSIGNED = 'unassigned';
export const AVAILABILITY_LABEL: Record<ServiceStatus, string> = { active: 'Active', inactive: 'Inactive', unassigned: 'Not assigned' };

/** Pincode Master: every Indian pincode in one list, with the warehouse, distance, days and availability of each. */
@Component({
  selector: 'app-pincode-list',
  imports: [ConfirmDialogComponent, DecimalPipe, FlashBannerComponent, FormsModule, LucideDownload, LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2, LucideUpload, LucideWarehouse, PageHeaderComponent, RouterLink],
  template: `
    <app-flash-banner [message]="flash()" />
    <app-page-header eyebrow="Masters" [heading]="title()" subtitle="Manage Indian delivery pincodes, warehouse assignments, delivery distances and estimated delivery timelines.">
      <div class="flex flex-wrap gap-2">
        @if (access.can('settings:edit')) {
          <button type="button" class="btn-cancel !rounded-lg" (click)="picker.click()" data-testid="import-json"><svg lucideUpload [size]="16"></svg>Import JSON</button>
          <input #picker type="file" accept=".json,application/json" class="hidden" (change)="importFile(picker)" data-testid="import-file" />
        }
        <button type="button" class="btn-cancel !rounded-lg" [disabled]="!store.loaded()" (click)="download()" data-testid="export-json"><svg lucideDownload [size]="16"></svg>Export JSON</button>
        @if (access.can('settings:edit')) { <a class="btn-primary !rounded-lg" routerLink="/admin/masters/pincodes/new" data-testid="add-pincode"><svg lucidePlus [size]="16"></svg>Add Pincode</a> }
      </div>
    </app-page-header>

    <dl class="admin-card mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Total Pincodes</dt><dd class="text-[26px] font-bold" data-testid="count-total">{{ all().length | number }}</dd></div>
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Delivering (Active)</dt><dd class="text-[26px] font-bold" data-testid="count-active">{{ counts().active | number }}</dd></div>
      <div class="flex flex-col-reverse">
        <dt class="text-[13px] text-muted">Not Delivering (Inactive)<span class="block text-xs">{{ counts().inactive | number }} inactive · {{ counts().unassigned | number }} not assigned</span></dt>
        <dd class="text-[26px] font-bold" data-testid="count-inactive">{{ counts().inactive + counts().unassigned | number }}</dd>
      </div>
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Total Active Warehouses</dt><dd class="text-[26px] font-bold" data-testid="count-warehouses">{{ activeWarehouses() }}</dd></div>
    </dl>

    @if (imported(); as r) {
      <section role="status" class="admin-card mb-4 text-sm" data-testid="import-result">
        <h2 class="admin-card-title mb-2">Import finished</h2>
        <p>{{ r.added | number }} pincodes added · {{ r.updated | number }} delivery settings updated · {{ r.duplicates + r.repeated | number }} duplicates skipped · {{ r.invalid | number }} invalid rows. The Pincode Master now has {{ r.total | number }} pincodes.</p>
        @if (r.problems.length) {
          <ul class="mt-2 list-disc pl-5 text-red-800">@for (p of r.problems; track p) { <li>{{ p }}</li> }</ul>
        }
      </section>
    }

    <section class="admin-card">
      <h2 class="admin-card-title">Delivery pincodes</h2>
      <div class="my-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(10rem,1fr))]">
        <label class="relative">
          <svg lucideSearch [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"></svg>
          <input type="search" class="field !pl-9" placeholder="Search pincode, city, district or post office" aria-label="Search by pincode, city, district or post office" data-testid="search" [ngModel]="term()" (ngModelChange)="term.set($event)" />
        </label>
        <select class="field" aria-label="Filter by state" data-testid="filter-state" [ngModel]="stateFilter()" (ngModelChange)="stateFilter.set($event)">
          <option value="">All states</option>
          @for (s of states(); track s) { <option [value]="s">{{ s }}</option> }
        </select>
        <select class="field" aria-label="Filter by assigned warehouse" data-testid="filter-warehouse" [ngModel]="warehouseFilter()" (ngModelChange)="warehouseFilter.set($event)">
          <option value="">All warehouses</option>
          @for (w of store.warehouses(); track w.id) { <option [value]="w.id">{{ w.name }}</option> }
          <option value="unassigned">Not assigned</option>
        </select>
        <select class="field" aria-label="Filter by availability" data-testid="filter-availability" [ngModel]="availability()" (ngModelChange)="availability.set($event)">
          <option value="">All availability</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="unassigned">Not assigned</option>
        </select>
      </div>

      @if (access.can('settings:edit') && filtered() && rows().length) {
        <div class="mb-3 rounded-lg border border-line bg-[var(--surface-muted,#f6f8f8)] p-3">
          @if (!assigning()) {
            <div class="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span>{{ rows().length | number }} pincodes match these filters.</span>
              <button type="button" class="btn-cancel !py-1.5" (click)="startAssign()" data-testid="bulk-open"><svg lucideWarehouse [size]="15"></svg>Assign warehouse to these {{ rows().length | number }}</button>
            </div>
          } @else {
            <form class="grid gap-3 text-[13px] sm:grid-cols-2 lg:grid-cols-5 lg:items-end" (ngSubmit)="assign()" data-testid="bulk-form">
              <label class="form-label">Warehouse
                <select class="field mt-1" name="bw" [(ngModel)]="bulk.warehouseId" data-testid="bulk-warehouse">
                  <option value="">Choose</option>
                  @for (w of store.warehouses(); track w.id) { <option [value]="w.id" [disabled]="w.status !== 'active'">{{ w.name }}{{ w.status !== 'active' ? ' (inactive)' : '' }}</option> }
                </select>
              </label>
              <label class="form-label">Delivery days
                <input class="field mt-1" type="number" min="1" [max]="limits.maxDays" name="bd" [(ngModel)]="bulk.deliveryDays" data-testid="bulk-days" />
              </label>
              <fieldset class="form-label">Distance (KM)
                <div class="mt-1 flex items-center gap-2">
                  <select class="field !w-auto" name="bm" [(ngModel)]="bulk.distanceMode" data-testid="bulk-distance-mode">
                    <option value="estimate">Estimate each</option>
                    <option value="fixed">Same for all</option>
                  </select>
                  @if (bulk.distanceMode === 'fixed') { <input class="field" type="number" min="0" [max]="limits.maxKm" step="0.1" name="bk" [(ngModel)]="bulk.distanceKm" aria-label="Distance in km" data-testid="bulk-km" /> }
                </div>
              </fieldset>
              <label class="form-label">Availability
                <select class="field mt-1" name="bs" [(ngModel)]="bulk.status" data-testid="bulk-status">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
              <div class="flex gap-2">
                <button type="submit" class="btn-primary !rounded-lg" [disabled]="busy()" data-testid="bulk-apply">{{ busy() ? 'Assigning…' : 'Assign ' + (rows().length | number) }}</button>
                <button type="button" class="btn-cancel" (click)="assigning.set(false)">Cancel</button>
              </div>
              <p class="text-xs text-muted sm:col-span-2 lg:col-span-5">“Estimate each” works out the road distance from the warehouse pincode for every pincode (straight line × 1.3); you can edit any of them afterwards. Only assign pincodes the warehouse can really deliver to.</p>
            </form>
          }
        </div>
      }

      @if (error(); as problem) {
        <p role="alert" class="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="list-error">{{ problem }}</p>
      }
      <div class="overflow-x-auto">
        <table class="admin-table min-w-[1100px]" data-testid="pincode-table">
          <thead>
            <tr><th>Location Name</th><th>Pincode</th><th>City</th><th>District</th><th>State</th><th>Assigned Warehouse</th><th class="text-right">Distance (KM)</th><th class="text-right">Delivery Days</th><th>Availability</th><th class="sticky right-0 bg-section shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.15)]">Actions</th></tr>
          </thead>
          <tbody>
            @for (row of page(); track row.pincode) {
              <tr [attr.data-testid]="'row-' + row.pincode">
                <td class="font-semibold">{{ row.locationName }}</td>
                <td class="whitespace-nowrap">{{ row.pincode }}</td>
                <td>{{ row.city }}</td>
                <td>{{ row.district }}</td>
                <td>{{ row.state || '—' }}</td>
                <td>{{ row.warehouseName ?? '—' }}</td>
                <td class="text-right">{{ row.distanceKm ?? '—' }}</td>
                <td class="text-right">{{ row.deliveryDays ?? '—' }}</td>
                <td><span class="badge" [class.badge-off]="row.availability !== 'active'" data-testid="availability">{{ label[row.availability] }}</span></td>
                <td class="sticky right-0 whitespace-nowrap bg-white shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.15)]">
                  <a class="icon-btn" [routerLink]="['/admin/masters/pincodes', row.pincode]" [attr.aria-label]="'View ' + row.pincode" title="View"><svg lucideEye [size]="17"></svg></a>
                  @if (access.can('settings:edit')) {
                    <a class="icon-btn" [routerLink]="['/admin/masters/pincodes', row.pincode, 'edit']" [attr.aria-label]="'Edit ' + row.pincode" title="Edit" [attr.data-testid]="'edit-' + row.pincode"><svg lucidePencil [size]="16"></svg></a>
                    <button type="button" class="icon-btn" [attr.aria-label]="'Delete ' + row.pincode" title="Delete" [attr.data-testid]="'delete-' + row.pincode" (click)="askDelete(row)"><svg lucideTrash2 [size]="16"></svg></button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="10" class="py-8 text-center text-muted">{{ store.loaded() ? 'No pincodes match.' : 'Loading the Pincode Master…' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
        <p data-testid="showing">Showing {{ page().length }} of {{ rows().length | number }} pincodes</p>
        @if (pages() > 1) {
          <div class="flex items-center gap-2">
            <button type="button" class="btn-cancel !py-1.5" [disabled]="index() === 0" (click)="index.set(index() - 1)">Previous</button>
            <span>Page {{ index() + 1 | number }} of {{ pages() | number }}</span>
            <button type="button" class="btn-cancel !py-1.5" [disabled]="index() >= pages() - 1" (click)="index.set(index() + 1)">Next</button>
          </div>
        }
      </div>
    </section>

    <app-confirm-dialog
      [heading]="'Delete pincode ' + (deleting()?.pincode ?? '') + '?'"
      [text]="'It is removed from the Pincode Master, so customers can no longer order to ' + (deleting()?.pincode ?? 'it') + '. Placed orders keep their delivery details. Importing a file that has it adds it again.'"
      action="Delete Pincode"
      (confirmed)="remove()"
    />
  `,
})
export class PincodeListComponent implements OnInit {
  protected readonly access = inject(PermissionService);
  protected readonly store = inject(DirectoryStore);
  /** Query parameter: show one warehouse's pincodes (from Warehouse Master). */
  readonly warehouse = input<string>();

  protected readonly label = AVAILABILITY_LABEL;
  protected readonly limits = LIMITS;
  protected readonly flash = signal(inject(FlashService).take());
  protected readonly error = signal('');
  protected readonly imported = signal<ImportResult | null>(null);
  protected readonly busy = signal(false);

  protected readonly all = this.store.rows;
  protected readonly counts = computed(() => {
    const c = { active: 0, inactive: 0, unassigned: 0 };
    for (const r of this.all()) c[r.availability]++;
    return c;
  });
  protected readonly activeWarehouses = computed(() => this.store.warehouses().filter((w) => w.status === 'active').length);
  protected readonly states = computed(() => [...new Set(this.all().map((r) => r.state).filter(Boolean))].sort());

  protected readonly term = signal('');
  protected readonly stateFilter = signal('');
  protected readonly warehouseFilter = linkedSignal(() => this.warehouse() ?? '');
  /** The Bangalore and Chennai menu items open this page filtered to that warehouse. */
  protected readonly title = computed(() =>
    ({ 'WH-BLR': 'Bangalore Warehouse · Pincodes', 'WH-CHN': 'Chennai Warehouse · Pincodes' } as Record<string, string>)[this.warehouseFilter()] ?? 'Pincode Master',
  );
  protected readonly availability = signal('');
  protected readonly filtered = computed(() => !!(this.term().trim() || this.stateFilter() || this.warehouseFilter() || this.availability()));
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    const state = this.stateFilter();
    const warehouse = this.warehouseFilter();
    const availability = this.availability();
    return this.all().filter(
      (r) =>
        (!term || r.search.includes(term)) &&
        (!state || r.state === state) &&
        (!warehouse || (warehouse === UNASSIGNED ? !r.warehouseId : r.warehouseId === warehouse)) &&
        (!availability || r.availability === availability),
    );
  });
  // Back to the first page whenever the filters change.
  protected readonly index = linkedSignal<unknown, number>({ source: () => [this.term(), this.stateFilter(), this.warehouseFilter(), this.availability()], computation: () => 0 });
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected readonly page = computed(() => {
    const index = Math.min(this.index(), this.pages() - 1);
    return this.rows().slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
  });

  protected readonly assigning = signal(false);
  protected bulk = { warehouseId: '', deliveryDays: null as number | null, distanceMode: 'estimate' as 'estimate' | 'fixed', distanceKm: null as number | null, status: 'active' as Availability };

  protected readonly deleting = signal<PincodeRow | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  async ngOnInit(): Promise<void> {
    try {
      await this.store.load();
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected startAssign(): void {
    this.bulk = { warehouseId: this.warehouseFilter() !== UNASSIGNED ? this.warehouseFilter() : '', deliveryDays: null, distanceMode: 'estimate', distanceKm: null, status: 'active' };
    this.assigning.set(true);
  }

  protected async assign(): Promise<void> {
    const b = this.bulk;
    const problem = !b.warehouseId ? 'Choose a warehouse.' : checkDays(b.deliveryDays) ?? (b.distanceMode === 'fixed' ? checkDistance(b.distanceKm) : null);
    if (problem) return this.error.set(problem);
    const codes = this.rows().map((r) => r.pincode);
    this.busy.set(true);
    try {
      const result = await this.store.assign({
        pincodes: codes, warehouseId: b.warehouseId, deliveryDays: Number(b.deliveryDays), status: b.status,
        distance: b.distanceMode === 'fixed' ? Number(b.distanceKm) : 'estimate',
      });
      this.error.set('');
      this.assigning.set(false);
      const name = this.store.warehouse(b.warehouseId)?.name ?? b.warehouseId;
      this.flash.set({
        title: `${result.assigned.toLocaleString('en-IN')} pincodes assigned to ${name}.`,
        text: result.skipped.length ? `${result.skipped.length} skipped because their distance could not be estimated: ${result.skipped.slice(0, 8).join(', ')}${result.skipped.length > 8 ? '…' : ''}. Assign them with a fixed distance.` : undefined,
      });
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // the same file can be chosen again
    if (!file) return;
    this.imported.set(null);
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      return this.error.set(`${file.name} is not valid JSON.`);
    }
    this.busy.set(true);
    try {
      this.imported.set(await this.store.import(data));
      this.error.set('');
    } catch (e) {
      this.error.set(`${file.name} was not imported: ${errorMessage(e)}`);
    } finally {
      this.busy.set(false);
    }
  }

  protected download(): void {
    const blob = new Blob([this.store.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, download: `pincode-master-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected askDelete(row: PincodeRow): void {
    this.deleting.set(row);
    this.dialog().open();
  }

  protected async remove(): Promise<void> {
    const row = this.deleting();
    if (!row) return;
    try {
      await this.store.removePincode(row.pincode);
      this.error.set('');
      this.flash.set({ title: `Pincode ${row.pincode} was deleted.` });
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
