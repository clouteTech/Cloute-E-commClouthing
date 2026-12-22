<<<<<<< HEAD
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
=======
import { HttpClient } from '@angular/common/http';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Invoice, InvoiceSummary } from '../models/invoice.model';
import { errorMessage } from '../utils/http-error';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

/** Invoices are issued and stored by the server; this only fetches them. The server checks who may see which. */
@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly isAdmin = computed(() => this.auth.user()?.role === 'admin');

  /** Administrators only: which orders have an invoice, by order id. */
  readonly issued = signal<ReadonlyMap<string, InvoiceSummary>>(new Map());

  constructor() {
    effect(() => {
      this.auth.user();
      untracked(() => this.issued.set(new Map()));
    });
  }

  /** The invoice for an order. Administrators may open any order's; customers only their own. */
  load(orderId: string): Promise<Invoice> {
    const url = this.isAdmin() ? `/api/admin/orders/${orderId}/invoice` : `/api/orders/${orderId}/invoice`;
    return firstValueFrom(this.http.get<Invoice>(url)).then((invoice) => {
      if (this.isAdmin()) this.remember(invoice);
      return invoice;
    });
  }

  /** Refreshes the administrator's list of issued invoices. */
  async loadIssued(): Promise<void> {
    if (!this.isAdmin()) return;
    const owner = this.auth.user()?.id;
    try {
      const list = await firstValueFrom(this.http.get<InvoiceSummary[]>('/api/admin/invoices'));
      if (owner === this.auth.user()?.id) this.issued.set(new Map(list.map((i) => [i.orderId, i])));
    } catch (error) {
      if (owner === this.auth.user()?.id) this.toast.error(errorMessage(error));
    }
  }

  /** Fetches the invoice and saves it as a PDF. Returns false after showing the reason if it fails. */
  async download(orderId: string): Promise<boolean> {
    try {
      const invoice = await this.load(orderId);
      const { downloadInvoicePdf } = await import('../utils/invoice-pdf'); // the PDF library loads only when needed
      await downloadInvoicePdf(invoice);
<<<<<<< HEAD
      this.toast.success(`Invoice ${invoice.invoiceNumber} downloaded`);
      return true;
    } catch (error) {
      this.toast.error(error instanceof HttpErrorResponse ? errorMessage(error) : 'Could not create the PDF. Please try again.');
=======
      return true;
    } catch (error) {
      this.toast.error(errorMessage(error));
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      return false;
    }
  }

  private remember(invoice: Invoice): void {
    const entry: InvoiceSummary = { orderId: invoice.orderId, invoiceNumber: invoice.invoiceNumber, generatedAt: invoice.generatedAt, status: invoice.status };
    this.issued.update((map) => new Map(map).set(entry.orderId, entry));
  }
}
