import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, OnInit, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2 } from '@lucide/angular';
import { errorMessage } from '../../../core/utils/http-error';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { FlashBannerComponent } from '../components/flash-banner.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { DeliveryLocation, MASTERS, MasterCity, MasterStore } from '../data/master.store';
import { FlashService } from '../data/flash.service';

const PAGE_SIZE = 25;

/** Bangalore Master and Chennai Master: the list of delivery pincodes of one city. The route says which. */
@Component({
  selector: 'app-master-list',
  imports: [ConfirmDialogComponent, FlashBannerComponent, LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2, PageHeaderComponent, RouterLink],
  template: `
    <app-flash-banner [message]="flash()" />
    <app-page-header eyebrow="Masters" [heading]="info().title" [subtitle]="'Pincodes ' + info().city + ' delivers to, with distance and delivery days. Customers see dates calculated from these.'">
      @if (access.can('settings:edit')) { <a class="btn-primary !rounded-lg" [routerLink]="['/admin/masters', city(), 'new']" data-testid="add-location"><svg lucidePlus [size]="16"></svg>Add Pincode</a> }
    </app-page-header>

    <dl class="admin-card mb-4 grid grid-cols-3 gap-3">
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Total pincodes</dt><dd class="text-[26px] font-bold" data-testid="count-total">{{ locations().length }}</dd></div>
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Delivering (Active)</dt><dd class="text-[26px] font-bold" data-testid="count-active">{{ activeCount() }}</dd></div>
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Not delivering (Inactive)</dt><dd class="text-[26px] font-bold">{{ locations().length - activeCount() }}</dd></div>
    </dl>

    <section class="admin-card">
      <h2 class="admin-card-title">{{ info().city }} delivery locations</h2>
      <div class="my-3 flex flex-wrap gap-3">
        <label class="relative min-w-[14rem] grow">
          <svg lucideSearch [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"></svg>
          <input #search type="search" class="field !pl-9" placeholder="Search by location or pincode" aria-label="Search by location or pincode" data-testid="search" (input)="term.set(search.value)" />
        </label>
        <select #statusFilter class="field !w-auto" aria-label="Filter by availability" (change)="status.set(statusFilter.value)">
          <option value="">All availability</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      @if (error(); as problem) {
        <p role="alert" class="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{{ problem }}</p>
      }
      <div class="overflow-x-auto">
        <table class="admin-table min-w-[820px]" data-testid="master-table">
          <thead><tr><th>Location Name</th><th>Pincode</th><th>City</th><th class="text-right">Distance (KM)</th><th class="text-right">Delivery Days</th><th>Delivery Availability</th><th>Actions</th></tr></thead>
          <tbody>
            @for (row of page(); track row.id) {
              <tr>
                <td class="font-semibold">{{ row.locationName }}</td>
                <td class="whitespace-nowrap">{{ row.pincode }}</td>
                <td>{{ row.city }}</td>
                <td class="text-right">{{ row.distanceKm }}</td>
                <td class="text-right">{{ row.deliveryDays }}</td>
                <td><span class="badge" [class.badge-off]="row.status !== 'active'">{{ row.status === 'active' ? 'Active' : 'Inactive' }}</span></td>
                <td class="whitespace-nowrap">
                  <a class="icon-btn" [routerLink]="['/admin/masters', city(), row.id]" [attr.aria-label]="'View ' + row.pincode" title="View"><svg lucideEye [size]="17"></svg></a>
                  @if (access.can('settings:edit')) { <a class="icon-btn" [routerLink]="['/admin/masters', city(), row.id, 'edit']" [attr.aria-label]="'Edit ' + row.pincode" title="Edit" [attr.data-testid]="'edit-' + row.pincode"><svg lucidePencil [size]="16"></svg></a> }
                  @if (access.can('settings:edit')) { <button type="button" class="icon-btn" [attr.aria-label]="'Delete ' + row.pincode" title="Delete" [attr.data-testid]="'delete-' + row.pincode" (click)="askDelete(row)"><svg lucideTrash2 [size]="16"></svg></button> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="py-8 text-center text-muted">{{ loaded() ? 'No pincodes match.' : 'Loading…' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
        <p>Showing {{ page().length }} of {{ rows().length }} pincodes</p>
        @if (pages() > 1) {
          <div class="flex items-center gap-2">
            <button type="button" class="btn-cancel !py-1.5" [disabled]="index() === 0" (click)="index.set(index() - 1)">Previous</button>
            <span>Page {{ index() + 1 }} of {{ pages() }}</span>
            <button type="button" class="btn-cancel !py-1.5" [disabled]="index() >= pages() - 1" (click)="index.set(index() + 1)">Next</button>
          </div>
        }
      </div>
    </section>

    <app-confirm-dialog
      [heading]="'Delete pincode ' + (deleting()?.pincode ?? '') + '?'"
      [text]="'Customers will no longer get a delivery date for ' + (deleting()?.pincode ?? 'this pincode') + ' and it will show Delivery Not Available. Placed orders are not changed.'"
      action="Delete Pincode"
      (confirmed)="remove()"
    />
  `,
})
export class MasterListComponent implements OnInit {
  protected readonly access = inject(PermissionService);
  /** Route data: bangalore or chennai. */
  readonly city = input.required<MasterCity>();

  private readonly store = inject(MasterStore);
  protected readonly flash = signal(inject(FlashService).take());
  protected readonly error = signal('');
  protected readonly info = computed(() => MASTERS[this.city()]);
  protected readonly locations = computed(() => this.store.locations(this.city())());
  protected readonly loaded = computed(() => this.store.loaded(this.city())());
  protected readonly activeCount = computed(() => this.locations().filter((l) => l.status === 'active').length);

  protected readonly term = signal('');
  protected readonly status = signal('');
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.locations().filter((l) => `${l.locationName} ${l.pincode}`.toLowerCase().includes(term) && (!this.status() || l.status === this.status()));
  });
  // Back to the first page whenever the filters change.
  protected readonly index = linkedSignal<unknown, number>({ source: () => [this.rows().length, this.term(), this.status(), this.city()], computation: () => 0 });
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected readonly page = computed(() => this.rows().slice(this.index() * PAGE_SIZE, (this.index() + 1) * PAGE_SIZE));

  protected readonly deleting = signal<DeliveryLocation | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  async ngOnInit(): Promise<void> {
    try {
      await this.store.load(this.city());
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected askDelete(row: DeliveryLocation): void {
    this.deleting.set(row);
    this.dialog().open();
  }

  protected async remove(): Promise<void> {
    const row = this.deleting();
    if (!row) return;
    try {
      await this.store.remove(this.city(), row.id);
      this.error.set('');
      this.flash.set({ title: `Pincode ${row.pincode} was deleted.` });
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
