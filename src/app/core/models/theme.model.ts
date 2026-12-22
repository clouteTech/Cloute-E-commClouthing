export type ThemeId = 'rose' | 'ocean' | 'forest' | 'earth';

export interface Theme {
  id: ThemeId;
  name: string;
  /** Preview colour shown in the theme selector. Real theme colours live in src/themes.css. */
  swatch: string;
}
