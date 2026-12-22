import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { AvatarComponent } from '../components/avatar.component';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { AdminUser } from '../data/admin.model';
import { FlashService } from '../data/flash.service';
import { UserStore } from '../data/user.store';

@Component({
  selector: 'app-user-profile',
  imports: [AvatarComponent, ConfirmDialogComponent, DatePipe, LucideArrowLeft, RouterLink],
  templateUrl: './user-profile.component.html',
})
export class UserProfileComponent {
  readonly id = input.required<string>();

  private readonly store = inject(UserStore);
  private readonly router = inject(Router);
  private readonly flash = inject(FlashService);

  protected readonly user = computed(() => this.store.getById(this.id()));
  private readonly dialog = viewChild(ConfirmDialogComponent);

  protected askDelete(): void {
    this.dialog()?.open();
  }

  protected remove(user: AdminUser): void {
    this.flash.set({ title: `${user.name} was deleted.` });
    void this.router.navigate(['/admin/users']).then(() => this.store.remove(user.id));
  }
}
