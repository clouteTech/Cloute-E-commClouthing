import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { LucideBike, LucideCheck, LucideCircleCheck, LucideMapPin, LucidePackage, LucideShoppingBag, LucideTruck } from '@lucide/angular';
import { orderProgress } from '../../../../core/utils/order-status';

type Step = ReturnType<typeof orderProgress>[number];

/** Six-stage delivery timeline: horizontal from md up, vertical on small screens. */
@Component({
  selector: 'app-order-progress',
  imports: [DatePipe, LucideBike, LucideCheck, LucideCircleCheck, LucideMapPin, LucidePackage, LucideShoppingBag, LucideTruck],
  templateUrl: './order-progress.component.html',
})
export class OrderProgressComponent {
  readonly steps = input.required<Step[]>();

  /** Index of the latest completed stage. */
  protected currentIndex(): number {
    return this.steps().reduce((latest, step, i) => (step.done ? i : latest), -1);
  }
}
