import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { LucidePencil } from '@lucide/angular';
import { Customer } from '../../../../core/models/customer.model';
import { CustomerService } from '../../../../core/services/customer.service';
import { errorMessage } from '../../../../core/utils/http-error';
import { ToastService } from '../../../../core/services/toast.service';
import { EditProfileComponent } from '../edit-profile/edit-profile.component';

@Component({
  selector: 'app-personal-information',
  imports: [DatePipe, EditProfileComponent, LucidePencil],
  templateUrl: './personal-information.component.html',
})
export class PersonalInformationComponent {
  private readonly service = inject(CustomerService);
  private readonly toast = inject(ToastService);

  protected readonly customer = this.service.customer;
  protected readonly editing = signal(false);

  protected async save(changes: Partial<Customer>): Promise<void> {
    try {
      await this.service.update(changes);
      this.editing.set(false);
      this.toast.success('Profile updated');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }
}
