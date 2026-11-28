/** "1 visit", "3 visits". */
export function formatVisitCount(count: number): string {
  return count === 1 ? '1 visit' : `${count} visits`;
}

/** "4.3 average": one decimal, so averages that differ a little still read differently. */
export function formatAverageRating(average: number): string {
  return `${average.toFixed(1)} average`;
}
