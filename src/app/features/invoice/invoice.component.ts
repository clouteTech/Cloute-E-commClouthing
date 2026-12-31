import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Invoice } from '../../core/models/invoice.model';
import {
  TAX_LABEL, cityLine, columnRate, hasGst, isIntraState, paidPrice, percent, productMeta, sellerGstin, taxColumns, taxSummaryRows,
} from '../../core/utils/invoice-format';
import { findState, stateWithCode } from '../../core/tax/gst-states';
import { AuthService } from '../../core/services/auth.service';
import { InvoiceService } from '../../core/services/invoice.service';
import { ToastService } from '../../core/services/toast.service';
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
  private readonly toast = inject(ToastService);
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
    return c ? [c.website, c.email, c.phone].filter(Boolean).join(' | ') : '';
  });
  protected readonly downloading = signal(false);
  protected readonly money = formatInr;
  protected readonly cityLine = cityLine;
  protected readonly productMeta = productMeta;
  protected readonly paidPrice = paidPrice;
  protected readonly hasGst = hasGst;
  protected readonly isIntraState = isIntraState;
  protected readonly taxColumns = taxColumns;
  protected readonly taxSummaryRows = taxSummaryRows;
  protected readonly taxLabel = TAX_LABEL;
  protected readonly percent = percent;
  protected readonly columnRate = columnRate;
  protected readonly sellerGstin = sellerGstin;
  /** "Karnataka (29)" */
  protected readonly sellerState = computed(() => {
    const state = this.invoice()?.company.state ?? '';
    const found = findState(state);
    return found ? stateWithCode(found) : state || 'Not configured';
  });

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
      if (id !== this.orderId()) return;
      this.view.set({ state: 'error', message: errorMessage(error) });
      this.toast.error(errorMessage(error));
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
