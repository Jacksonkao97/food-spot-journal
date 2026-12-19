/** "1 visit", "3 visits". */
export function formatVisitCount(count: number): string {
  return count === 1 ? '1 visit' : `${count} visits`;
}

/** "Today", "1d", "12d", "5w", "3mo": how long since the last visit, for the stat card. */
export function formatSinceLastVisit(last: Date, now = new Date()): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(last)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days < 28) return `${days}d`;
  if (days < 90) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}

/** What the visit count says about you and the spot: "First visit", "Returning", "Regular". */
export function visitTier(visitCount: number): string {
  if (visitCount >= 3) return 'Regular';
  if (visitCount === 2) return 'Returning';
  return 'First visit';
}
