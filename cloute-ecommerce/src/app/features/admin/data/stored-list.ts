import { WritableSignal, effect, signal } from '@angular/core';
import { readStorage, writeStorage } from '../../../core/utils/storage';

/** A list kept in localStorage. Seeds it on first use and drops records that are not valid. */
export function storedList<T>(key: string, seed: T[], isValid: (item: T) => boolean): WritableSignal<readonly T[]> {
  const saved = readStorage(key);
  const list = signal<readonly T[]>(Array.isArray(saved) ? (saved as T[]).filter(isValid) : seed);
  effect(() => writeStorage(key, list()));
  return list;
}

/** "USR-1248" -> "USR-1249". */
export function nextId(prefix: string, ids: readonly string[], pad = 0): string {
  const highest = ids.reduce((max, id) => Math.max(max, Number(id.slice(prefix.length + 1)) || 0), 0);
  return `${prefix}-${String(highest + 1).padStart(pad, '0')}`;
}
