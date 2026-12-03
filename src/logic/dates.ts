export const DAY_MS = 24 * 60 * 60 * 1000;

/** Local calendar date key, e.g. "2026-12-03". */
export function dateKey(time: number | Date): string {
  const d = new Date(time);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Parses a date key as local midnight. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

/** The key of the day `delta` days away from `key` (handles DST safely). */
export function addDays(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return dateKey(d);
}

/** Key of the Monday of the week containing `key`. */
export function weekStartKey(key: string): string {
  const d = parseDateKey(key);
  const fromMonday = (d.getDay() + 6) % 7;
  return addDays(key, -fromMonday);
}
