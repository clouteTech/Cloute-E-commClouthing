import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { LucideCheck, LucideCircleCheck, LucideMapPin, LucidePackage, LucideShoppingBag, LucideTruck } from '@lucide/angular';
import { orderProgress } from '../../../../core/utils/order-status';

type Step = ReturnType<typeof orderProgress>[number];

/** Five-stage delivery timeline (Pending to Delivered): completed stages have green checkmarks, the current one is highlighted; horizontal from md up, vertical on small screens. */
@Component({
  selector: 'app-order-progress',
  imports: [DatePipe, LucideCheck, LucideCircleCheck, LucideMapPin, LucidePackage, LucideShoppingBag, LucideTruck],
  templateUrl: './order-progress.component.html',
})
export class OrderProgressComponent {
  readonly steps = input.required<Step[]>();
  /** The order was cancelled: no stage is current any more. */
  readonly cancelled = input(false);

  /** Index of the latest completed stage. */
  protected currentIndex(): number {
    if (this.cancelled()) return -1;
    return this.steps().reduce((latest, step, i) => (step.done ? i : latest), -1);
  }
}
