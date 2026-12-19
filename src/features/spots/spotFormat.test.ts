import { formatSinceLastVisit, formatVisitCount, visitTier } from './spotFormat';

describe('formatSinceLastVisit', () => {
  const now = new Date(2026, 11, 19, 20, 0);

  it('counts calendar days, not 24-hour periods', () => {
    expect(formatSinceLastVisit(new Date(2026, 11, 19, 8, 0), now)).toBe('Today');
    expect(formatSinceLastVisit(new Date(2026, 11, 18, 23, 30), now)).toBe('1d');
    expect(formatSinceLastVisit(new Date(2026, 11, 2), now)).toBe('17d');
  });

  it('switches to weeks, then months', () => {
    expect(formatSinceLastVisit(new Date(2026, 10, 1), now)).toBe('6w');
    expect(formatSinceLastVisit(new Date(2026, 5, 1), now)).toBe('6mo');
  });
});

describe('visitTier', () => {
  it('makes a spot a regular from the third visit', () => {
    expect(visitTier(1)).toBe('First visit');
    expect(visitTier(2)).toBe('Returning');
    expect(visitTier(3)).toBe('Regular');
  });
});

describe('formatVisitCount', () => {
  it('uses the singular for one visit', () => {
    expect(formatVisitCount(1)).toBe('1 visit');
    expect(formatVisitCount(4)).toBe('4 visits');
  });
});
