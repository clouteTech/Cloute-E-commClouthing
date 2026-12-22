import { Component, inject, signal } from '@angular/core';
import { LucidePlus } from '@lucide/angular';
import { Address } from '../../../../core/models/order.model';
import { OrderService } from '../../../../core/services/order.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { AddressFormComponent } from '../address-form/address-form.component';

@Component({
  selector: 'app-saved-addresses',
  imports: [AddressFormComponent, ConfirmDialogComponent, LucidePlus],
  templateUrl: './saved-addresses.component.html',
})
export class SavedAddressesComponent {
  private readonly orders = inject(OrderService);
  private readonly toast = inject(ToastService);

  protected readonly addresses = this.orders.addresses;
  /** An address being edited, 'new' for the add form, or null when the form is closed. */
  protected readonly editing = signal<Address | 'new' | null>(null);
  protected readonly deleting = signal<Address | null>(null);

  protected editTarget(): Address | null {
    const value = this.editing();
    return value === 'new' ? null : value;
  }

  constructor() {
    void this.orders.reload();
  }

  protected async save(address: Address): Promise<void> {
    const isNew = !this.addresses().some((a) => a.id === address.id);
    if (!(await this.orders.saveAddress(address))) return; // the form stays open
    this.editing.set(null);
    this.toast.success(isNew ? 'Address added' : 'Address updated');
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deleting();
    if (!target) return;
    if (!this.addresses().some((a) => a.id === target.id)) {
      this.toast.error('That address no longer exists');
    } else if (await this.orders.deleteAddress(target.id)) {
      this.toast.success('Address deleted');
    }
    this.deleting.set(null);
  }
}
