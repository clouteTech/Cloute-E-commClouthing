import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { OrderService } from '../../../../core/services/order.service';
import { orderStatus, statusBadgeClass } from '../../../../core/utils/order-status';

const SHOWN = 3;

@Component({
  selector: 'app-recent-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink, LucideArrowRight],
  templateUrl: './recent-orders.component.html',
})
export class RecentOrdersComponent {
  private readonly service = inject(OrderService);
  protected readonly loaded = this.service.loaded;
  protected readonly recent = computed(() => this.service.orders().slice(0, SHOWN));
  protected readonly status = orderStatus;
  protected readonly badge = statusBadgeClass;

  constructor() {
    void this.service.reload(); // the latest orders whenever My Account opens
  }
}
