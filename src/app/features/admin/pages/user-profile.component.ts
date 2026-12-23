import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { UserDetailsComponent } from '../components/user-details.component';

@Component({
  selector: 'app-user-profile',
  imports: [LucideArrowLeft, RouterLink, UserDetailsComponent],
  templateUrl: './user-profile.component.html',
})
export class UserProfileComponent {
  readonly id = input.required<string>();
  private readonly users = inject(UserManagementService);
  protected readonly editable = computed(() => {
    const account = this.users.getById(this.id());
    return !!account && this.users.canEdit(account);
  });
}
