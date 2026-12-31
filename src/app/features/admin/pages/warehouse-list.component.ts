import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideEye, LucidePencil, LucidePlus, LucidePower } from '@lucide/angular';
import { PermissionService } from '../../../core/accounts/permission.service';
import { Warehouse } from '../../../core/delivery/pincode-directory';
import { errorMessage } from '../../../core/utils/http-error';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { FlashBannerComponent } from '../components/flash-banner.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { DirectoryStore } from '../data/directory.store';
import { FlashService } from '../data/flash.service';

/** Warehouse Master: where orders are dispatched from. Customer pincodes are assigned to them in Pincode Master. */
@Component({
  selector: 'app-warehouse-list',
  imports: [ConfirmDialogComponent, FlashBannerComponent, LucideEye, LucidePencil, LucidePlus, LucidePower, PageHeaderComponent, RouterLink],
  template: `
    <app-flash-banner [message]="flash()" />
    <app-page-header eyebrow="Masters" heading="Warehouse Master" subtitle="Warehouses that dispatch customer orders. Delivery pincodes are assigned to them in Pincode Master.">
      @if (access.can('settings:edit')) { <a class="btn-primary !rounded-lg" routerLink="/admin/masters/warehouses/new" data-testid="add-warehouse"><svg lucidePlus [size]="16"></svg>Add Warehouse</a> }
    </app-page-header>

    <dl class="admin-card mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Total warehouses</dt><dd class="text-[26px] font-bold" data-testid="wh-total">{{ store.warehouses().length }}</dd></div>
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Active warehouses</dt><dd class="text-[26px] font-bold" data-testid="wh-active">{{ activeCount() }}</dd></div>
      <div class="flex flex-col-reverse"><dt class="text-[13px] text-muted">Pincodes assigned</dt><dd class="text-[26px] font-bold">{{ assignedTotal() }}</dd></div>
    </dl>

    <section class="admin-card">
      <h2 class="admin-card-title mb-3">Warehouses</h2>
      @if (error(); as problem) {
        <p role="alert" class="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{{ problem }}</p>
      }
      <div class="overflow-x-auto">
        <table class="admin-table min-w-[760px]" data-testid="warehouse-table">
          <thead><tr><th>Warehouse Name</th><th>City</th><th>State</th><th>Pincode</th><th class="text-right">Pincodes served</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            @for (w of store.warehouses(); track w.id) {
              <tr [attr.data-testid]="'warehouse-' + w.id">
                <td><span class="font-semibold">{{ w.name }}</span><span class="block text-xs text-muted">{{ w.id }}</span></td>
                <td>{{ w.city }}</td>
                <td>{{ w.state }}</td>
                <td>{{ w.pincode }}</td>
                <td class="text-right">
                  <a class="underline-offset-2 hover:underline" [routerLink]="'/admin/masters/pincodes'" [queryParams]="{ warehouse: w.id }">{{ served(w.id).active }} of {{ served(w.id).total }}</a>
                </td>
                <td><span class="badge" [class.badge-off]="w.status !== 'active'" data-testid="wh-status">{{ w.status === 'active' ? 'Active' : 'Inactive' }}</span></td>
                <td class="whitespace-nowrap">
                  <a class="icon-btn" [routerLink]="['/admin/masters/warehouses', w.id]" [attr.aria-label]="'View ' + w.name" title="View"><svg lucideEye [size]="17"></svg></a>
                  @if (access.can('settings:edit')) {
                    <a class="icon-btn" [routerLink]="['/admin/masters/warehouses', w.id, 'edit']" [attr.aria-label]="'Edit ' + w.name" title="Edit" [attr.data-testid]="'wh-edit-' + w.id"><svg lucidePencil [size]="16"></svg></a>
                    <button type="button" class="icon-btn" [attr.aria-label]="(w.status === 'active' ? 'Deactivate ' : 'Activate ') + w.name" [title]="w.status === 'active' ? 'Deactivate' : 'Activate'" [attr.data-testid]="'wh-toggle-' + w.id" (click)="toggle(w)"><svg lucidePower [size]="16"></svg></button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="py-8 text-center text-muted">{{ store.loaded() ? 'No warehouses yet.' : 'Loading…' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <p class="mt-3 text-xs text-muted">“Pincodes served” counts pincodes delivering now out of all pincodes assigned. An inactive warehouse stops delivery to all its pincodes; placed orders keep their warehouse.</p>
    </section>

    <app-confirm-dialog
      [heading]="'Deactivate ' + (pending()?.name ?? '') + '?'"
      [text]="served(pending()?.id ?? '').active + ' pincodes assigned to it will stop delivering until it is activated again or they are assigned to another warehouse. Placed orders are not changed.'"
      action="Deactivate"
      note="You can activate it again at any time."
      (confirmed)="apply()"
    />
  `,
})
export class WarehouseListComponent implements OnInit {
  protected readonly access = inject(PermissionService);
  protected readonly store = inject(DirectoryStore);
  protected readonly flash = signal(inject(FlashService).take());
  protected readonly error = signal('');
  protected readonly activeCount = computed(() => this.store.warehouses().filter((w) => w.status === 'active').length);
  protected readonly assignedTotal = computed(() => [...this.store.assigned().values()].reduce((sum, c) => sum + c.total, 0));
  protected readonly pending = signal<Warehouse | null>(null);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  async ngOnInit(): Promise<void> {
    try {
      await this.store.load();
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected served(id: string) {
    return this.store.assigned().get(id) ?? { total: 0, active: 0 };
  }

  protected toggle(w: Warehouse): void {
    if (w.status === 'active') {
      this.pending.set(w);
      this.dialog().open();
    } else void this.setStatus(w, 'active');
  }

  protected apply(): void {
    const w = this.pending();
    if (w) void this.setStatus(w, 'inactive');
  }

  private async setStatus(w: Warehouse, status: 'active' | 'inactive'): Promise<void> {
    try {
      await this.store.setWarehouseStatus(w, status);
      this.error.set('');
      this.flash.set({ title: `${w.name} is now ${status === 'active' ? 'active' : 'inactive'}.` });
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
