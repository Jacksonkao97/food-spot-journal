/** Anything with a visit time, so the grouping stays independent of the entry type. */
type Visited = { visitedAt: Date };

/** One day of the Journal timeline, shaped for `SectionList`. */
export type TimelineDay<T extends Visited> = {
  /** The local calendar day, `YYYY-MM-DD`. Stable across renders, so it works as a React key. */
  key: string;
  /** "Today", "Yesterday", "Wednesday, 25 November" or, for an earlier year, with the year. */
  title: string;
  data: T[];
};

/** The local calendar day of a date as `YYYY-MM-DD`. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The calendar days from `date` to `now`; 0 is today, 1 yesterday. Ignores DST hour shifts. */
function daysAgo(date: Date, now: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / msPerDay);
}

/**
 * The heading for a day in the timeline, in the phone's locale unless `locale` is given:
 * "Today", "Yesterday", "Wednesday, 25 November", and the year added for earlier years.
 */
export function formatDayTitle(date: Date, now: Date, locale?: string): string {
  const ago = daysAgo(date, now);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return date.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

/**
 * Groups entries into one section per local calendar day. Days come newest first
 * and each day's entries keep their input order, which is newest first from the repository.
 */
export function groupByDay<T extends Visited>(
  entries: readonly T[],
  now: Date,
  locale?: string,
): TimelineDay<T>[] {
  const days = new Map<string, TimelineDay<T>>();
  for (const entry of entries) {
    const key = dayKey(entry.visitedAt);
    let day = days.get(key);
    if (!day) {
      day = { key, title: formatDayTitle(entry.visitedAt, now, locale), data: [] };
      days.set(key, day);
    }
    day.data.push(entry);
  }
  // Keys sort like dates, so this also holds if the input isn't sorted.
  return [...days.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
}

/** "7:42 pm", in the phone's locale unless `locale` is given. */
export function formatVisitTime(date: Date, locale?: string): string {
  return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

/** "Fri, 20 Nov 2026", in the phone's locale unless `locale` is given. */
export function formatVisitDate(date: Date, locale?: string): string {
  return date.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** "Friday, 20 November 2026 at 7:42 pm", in the phone's locale unless `locale` is given. */
export function formatVisitDateTime(date: Date, locale?: string): string {
  return date.toLocaleString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
