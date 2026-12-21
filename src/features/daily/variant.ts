/**
 * One variant of a daily page section. Before hydration (`known` is null) every
 * variant is rendered with a `when-*` class, and CSS shows the one picked by
 * the inline script in src/components/DailyPrepaint.astro. Once the value is
 * known, only the matching variant renders, without the class.
 */
export function variant<T extends string>(
  known: T | null,
  which: T,
): { show: boolean; className: string } {
  return {
    show: known === null || known === which,
    className: known === null ? `when-${which}` : '',
  };
}

/** Joins class names, skipping empty ones. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
