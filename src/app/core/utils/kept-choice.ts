import { WritableSignal, linkedSignal } from '@angular/core';

/**
 * A customer's choice (size, colour, photo) that survives background catalogue refreshes. It resets to `pick(options)`
 * only when `key` changes (another product is opened) or when the chosen option is no longer offered.
 */
export function keptChoice(
  key: () => string,
  options: () => readonly string[],
  pick: (options: readonly string[]) => string | undefined,
): WritableSignal<string | undefined> {
  return linkedSignal<{ key: string; options: readonly string[] }, string | undefined>({
    source: () => ({ key: key(), options: options() }),
    computation: (source, previous) =>
      previous && previous.source.key === source.key && previous.value !== undefined && source.options.includes(previous.value)
        ? previous.value
        : pick(source.options),
  });
}
