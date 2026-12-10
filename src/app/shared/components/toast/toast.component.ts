import { Component, inject } from '@angular/core';
import { LucideCircleCheck, LucideInfo, LucideX } from '@lucide/angular';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  imports: [LucideCircleCheck, LucideInfo, LucideX],
  templateUrl: './toast.component.html',
})
export class ToastComponent {
  protected readonly toast = inject(ToastService);
}
