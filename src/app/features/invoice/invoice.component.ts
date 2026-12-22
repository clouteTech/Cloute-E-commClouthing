import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Invoice } from '../../core/models/invoice.model';
<<<<<<< HEAD
import { cityLine, paidPrice, productMeta } from '../../core/utils/invoice-format';
import { AuthService } from '../../core/services/auth.service';
import { InvoiceService } from '../../core/services/invoice.service';
import { ToastService } from '../../core/services/toast.service';
=======
import { AuthService } from '../../core/services/auth.service';
import { InvoiceService } from '../../core/services/invoice.service';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { errorMessage } from '../../core/utils/http-error';
import { formatInr } from '../../core/utils/money';

type View = { state: 'loading' } | { state: 'ready'; invoice: Invoice } | { state: 'error'; message: string };

@Component({
  selector: 'app-invoice',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './invoice.component.html',
})
export class InvoiceComponent {
  private readonly invoices = inject(InvoiceService);
<<<<<<< HEAD
  private readonly toast = inject(ToastService);
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  protected readonly isAdmin = inject(AuthService).user()?.role === 'admin';

  /** From the route: /invoice/:orderId */
  readonly orderId = input.required<string>();

  protected readonly view = signal<View>({ state: 'loading' });
  protected readonly invoice = computed(() => { const v = this.view(); return v.state === 'ready' ? v.invoice : null; });
  protected readonly error = computed(() => { const v = this.view(); return v.state === 'error' ? v.message : null; });
  protected readonly companyAddress = computed(() => {
    const c = this.invoice()?.company;
    return c ? [c.addressLine, c.city, c.state, c.pincode].filter(Boolean).join(', ') : '';
  });
  protected readonly companyContact = computed(() => {
    const c = this.invoice()?.company;
    return c ? [c.email, c.phone].filter(Boolean).join(' | ') : '';
  });
  protected readonly downloading = signal(false);
  protected readonly money = formatInr;
<<<<<<< HEAD
  protected readonly cityLine = cityLine;
  protected readonly productMeta = productMeta;
  protected readonly paidPrice = paidPrice;
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

  constructor() {
    effect(() => {
      const id = this.orderId();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    this.view.set({ state: 'loading' });
    try {
      const invoice = await this.invoices.load(id);
      if (id === this.orderId()) this.view.set({ state: 'ready', invoice });
    } catch (error) {
<<<<<<< HEAD
      if (id !== this.orderId()) return;
      this.view.set({ state: 'error', message: errorMessage(error) });
      this.toast.error(errorMessage(error));
=======
      if (id === this.orderId()) this.view.set({ state: 'error', message: errorMessage(error) });
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    }
  }

  protected async download(): Promise<void> {
    this.downloading.set(true);
    await this.invoices.download(this.orderId());
    this.downloading.set(false);
  }

  protected print(): void {
    window.print();
  }
}
