import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2 } from '@lucide/angular';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { FlashBannerComponent } from '../components/flash-banner.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { AccessRole } from '../data/admin.model';
import { FlashService } from '../data/flash.service';
import { RoleStore } from '../data/role.store';
import { UserStore } from '../data/user.store';

@Component({
  selector: 'app-admin-roles',
  imports: [
    ConfirmDialogComponent, FlashBannerComponent, LucideEye, LucidePencil, LucidePlus, LucideSearch, LucideTrash2,
    PageHeaderComponent, RouterLink,
  ],
  templateUrl: './roles.component.html',
})
export class RolesComponent {
  private readonly store = inject(RoleStore);
  private readonly users = inject(UserStore);

  protected readonly flash = signal(inject(FlashService).take());
  protected readonly term = signal('');
  protected readonly status = signal('');
  protected readonly roles = this.store.roles;

  protected readonly activeCount = computed(() => this.roles().filter((r) => r.active).length);
  protected readonly assigned = computed(() => new Set(this.roles().flatMap((r) => r.userIds)).size);
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.roles()
      .filter(
        (r) =>
          `${r.name} ${r.id}`.toLowerCase().includes(term) &&
          (!this.status() || (r.active ? 'Active' : 'Inactive') === this.status()),
      )
      .map((r) => ({ ...r, members: this.memberNames(r) }));
  });

  protected readonly deleting = signal<AccessRole | null>(null);
  protected readonly deleteText = computed(() => {
    const role = this.deleting();
    const members = role ? this.memberNames(role) : '';
    return `${members ? `This role is assigned to ${members}. ` : ''}Deleting it removes the role and its saved permissions.`;
  });
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected askDelete(role: AccessRole): void {
    this.deleting.set(role);
    this.dialog().open();
  }

  protected remove(): void {
    const role = this.deleting();
    if (!role) return;
    this.store.remove(role.id);
    this.flash.set({ title: `${role.name} was deleted.` });
  }

  private memberNames(role: AccessRole): string {
    return role.userIds.map((id) => this.users.getById(id)?.name).filter(Boolean).join(', ');
  }
}
