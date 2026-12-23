import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, inject } from '@angular/core';
import { LucideCheck } from '@lucide/angular';
import { ThemeId } from '../../../core/models/theme.model';
import { ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../components/page-header.component';

/** Preview circles only: primary, active menu, header. The live values are in src/themes.css. */
const PREVIEW: Record<ThemeId, string[]> = {
  rose: ['#a65d68', '#c9a24b', '#ffffff'],
  ocean: ['#004f59', '#168b8b', '#064f55'],
  forest: ['#174d3b', '#4f8a6e', '#deeee4'],
  earth: ['#583722', '#a77b55', '#e8d5b7'],
};

@Component({
  selector: 'app-admin-settings',
  imports: [LucideCheck, PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Preferences" heading="Settings" subtitle="Appearance of the admin console and store on this device." />
    <section class="admin-card">
      <h2 class="admin-card-title">Colour theme</h2>
      <div class="mt-3 grid gap-3 sm:grid-cols-3">
        @for (theme of themes.themeList(); track theme.id) {
          <button
            type="button"
            class="rounded-xl border-2 p-4 text-left transition"
            [class]="theme.id === themes.selectedTheme() ? 'border-primary bg-section' : 'border-line hover:border-secondary'"
            [attr.aria-pressed]="theme.id === themes.selectedTheme()"
            [disabled]="!access.can('settings:edit')"
            (click)="choose(theme.id, theme.name)"
          >
            <span class="flex gap-2">
              @for (colour of preview[theme.id]; track colour) {
                <span class="size-7 rounded-full ring-1 ring-black/10" [style.background]="colour"></span>
              }
            </span>
            <span class="mt-3 flex items-center justify-between gap-2 text-sm font-semibold">
              {{ theme.name }}
              @if (theme.id === themes.selectedTheme()) { <svg lucideCheck [size]="18" class="text-primary"></svg> }
            </span>
          </button>
        }
      </div>
    </section>
  `,
})
export class SettingsComponent {
  protected readonly access = inject(PermissionService);
  protected readonly themes = inject(ThemeService);
  private readonly toast = inject(ToastService);
  protected readonly preview = PREVIEW;

  protected choose(id: ThemeId, name: string): void {
    this.themes.select(id);
    this.toast.success(`${name} theme applied.`);
  }
}
