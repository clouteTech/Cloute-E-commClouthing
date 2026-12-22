import { Component, ElementRef, inject, signal } from '@angular/core';
import { LucideCheck, LucidePalette } from '@lucide/angular';
import { ThemeId } from '../../../core/models/theme.model';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-theme-switcher',
  imports: [LucideCheck, LucidePalette],
  templateUrl: './theme-switcher.component.html',
  host: {
    class: 'relative block',
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'open.set(false)',
  },
})
export class ThemeSwitcherComponent {
  protected readonly themes = inject(ThemeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly open = signal(false);

  protected choose(id: ThemeId): void {
    this.themes.select(id);
    this.open.set(false);
  }

  protected onDocumentClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
