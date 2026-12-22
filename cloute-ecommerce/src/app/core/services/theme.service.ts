import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Theme, ThemeId } from '../models/theme.model';

const STORAGE_KEY = 'cloute.theme.v2';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly themeList = signal<readonly Theme[]>([
    { id: 'rose', name: 'Rose Gold', swatch: '#a65d68' },
    { id: 'ocean', name: 'Ocean Teal', swatch: '#004f59' },
    { id: 'forest', name: 'Forest Green', swatch: '#174d3b' },
    { id: 'earth', name: 'Warm Earth Brown', swatch: '#583722' },
  ]);

  readonly selectedTheme = signal<ThemeId>(this.restore());

  readonly currentTheme = computed(
    () => this.themeList().find((theme) => theme.id === this.selectedTheme()) ?? this.themeList()[0],
  );

  constructor() {
    effect(() => {
      const id = this.selectedTheme();
      this.document.documentElement.setAttribute('data-theme', id);
      try {
        localStorage.setItem(STORAGE_KEY, id);
      } catch {
        // Theme still applies when storage is blocked.
      }
    });
  }

  select(id: ThemeId): void {
    this.selectedTheme.set(id);
  }

  private restore(): ThemeId {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'rose' || saved === 'ocean' || saved === 'forest' || saved === 'earth') return saved;
    } catch {
      // Fall through to the default.
    }
    return 'rose';
  }
}
