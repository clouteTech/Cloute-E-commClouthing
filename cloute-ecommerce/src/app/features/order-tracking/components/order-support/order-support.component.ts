import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeadset } from '@lucide/angular';
import { Order } from '../../../../core/models/order.model';
import { ReturnService } from '../../../../core/services/return.service';
import { daysLeftText, returnWindow, trackLabel } from '../../../../core/utils/return-status';

@Component({
  selector: 'app-order-support',
  imports: [DatePipe, RouterLink, LucideHeadset],
  templateUrl: './order-support.component.html',
})
export class OrderSupportComponent {
  readonly order = input.required<Order>();
  private readonly returns = inject(ReturnService);

  protected readonly requests = computed(() => this.returns.forOrder(this.order().id));
  protected readonly window = computed(() => returnWindow(this.order()));
  protected readonly requestable = computed(() => this.order().lines.some((l) => !this.requests().some((r) => r.lineKey === l.key)));
  protected readonly trackLabel = trackLabel;
  protected readonly daysLeftText = daysLeftText;
}
