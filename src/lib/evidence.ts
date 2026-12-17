/**
 * Replay rules for dated evidence.
 *
 * A visitor sees only items whose `available_from` date is on or before the
 * selected replay date. Rewinding hides later items everywhere they appear:
 * lists, tooltips, charts, summaries and the printed brief all read from the
 * same filtered list.
 */
export interface Dated {
  available_from: string;
}

export function visibleAt<T extends Dated>(items: T[], date: string): T[] {
  return items.filter((e) => e.available_from <= date);
}

/** Distinct evidence dates, oldest first. These are the replay stops. */
export function replayDates<T extends Dated>(items: T[]): string[] {
  return [...new Set(items.map((e) => e.available_from))].sort();
}

/** Snap any requested date to the latest replay stop on or before it (or the first stop). */
export function snapDate<T extends Dated>(items: T[], requested: string | null): string | null {
  const stops = replayDates(items);
  if (!stops.length) return null;
  if (!requested) return stops[0];
  const earlier = stops.filter((d) => d <= requested);
  return earlier.length ? earlier[earlier.length - 1] : stops[0];
}

/** Items that will appear at a later replay stop (counted, never shown). */
export function hiddenCount<T extends Dated>(items: T[], date: string): number {
  return items.filter((e) => e.available_from > date).length;
}
