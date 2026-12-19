import { dayKey } from './timeline';

export type CalendarCell = { key: string; date: Date } | null;

/** The first day of the month `date` falls in, at local midnight. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** The first day of the month `months` away from `date`'s. */
export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

/**
 * The cells of a month calendar, weeks starting on Monday: `null` pads the first week
 * up to the 1st and the last week out to Sunday, so the result splits into rows of seven.
 */
export function monthGrid(month: Date): CalendarCell[] {
  const first = startOfMonth(month);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const cells: CalendarCell[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) {
    const date = new Date(first.getFullYear(), first.getMonth(), day);
    cells.push({ key: dayKey(date), date });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** Splits cells into weeks of seven. */
export function weeks<T>(cells: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** Monday-first one-letter weekday names in the phone's locale ("M", "T", …). */
export function weekdayInitials(locale?: string): string[] {
  // 5 January 2026 is a Monday.
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 5 + i).toLocaleDateString(locale, { weekday: 'narrow' }),
  );
}

/** Whether `date` is in the same local month as `month`. */
export function isSameMonth(date: Date, month: Date): boolean {
  return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
}
