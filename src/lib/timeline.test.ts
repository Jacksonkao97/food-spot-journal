import {
  dayKey,
  formatDayTitle,
  formatVisitDate,
  formatVisitDateTime,
  formatVisitTime,
  groupByDay,
} from './timeline';

// Local-time constructors, so the tests pass in any time zone.
const now = new Date(2026, 10, 28, 15, 30); // Saturday 28 November 2026, 3:30 pm
const at = (month: number, day: number, hour = 12, year = 2026) =>
  new Date(year, month - 1, day, hour);

describe('dayKey', () => {
  it('is the local calendar day, zero-padded', () => {
    expect(dayKey(at(3, 7, 0))).toBe('2026-03-07');
    expect(dayKey(at(12, 31, 23))).toBe('2026-12-31');
  });
});

describe('formatDayTitle', () => {
  it('says Today for any time today', () => {
    expect(formatDayTitle(at(11, 28, 0), now, 'en-GB')).toBe('Today');
    expect(formatDayTitle(at(11, 28, 23), now, 'en-GB')).toBe('Today');
  });

  it('says Yesterday for the day before, even late at night', () => {
    expect(formatDayTitle(at(11, 27, 23), now, 'en-GB')).toBe('Yesterday');
    expect(formatDayTitle(at(11, 27, 0), now, 'en-GB')).toBe('Yesterday');
  });

  // Punctuation varies between ICU versions, so these match the words only.
  it('spells out older days of this year in the given locale, without the year', () => {
    expect(formatDayTitle(at(11, 25), now, 'en-GB')).toMatch(/^Wednesday,? 25 November$/);
    expect(formatDayTitle(at(11, 25), now, 'en-US')).toMatch(/^Wednesday, November 25$/);
  });

  it('adds the year for earlier years', () => {
    expect(formatDayTitle(at(12, 31, 12, 2025), now, 'en-GB')).toMatch(
      /^Wednesday,? 31 December 2025$/,
    );
  });
});

describe('groupByDay', () => {
  type Item = { id: string; visitedAt: Date };
  const item = (id: string, visitedAt: Date): Item => ({ id, visitedAt });

  it('returns no days for no entries', () => {
    expect(groupByDay([], now)).toEqual([]);
  });

  it('puts entries from the same day in one section, keeping their order', () => {
    const dinner = item('dinner', at(11, 28, 19));
    const lunch = item('lunch', at(11, 28, 12));
    const lateSnack = item('late snack', at(11, 27, 23));
    const breakfast = item('breakfast', at(11, 25, 8));

    expect(groupByDay([dinner, lunch, lateSnack, breakfast], now, 'en-GB')).toEqual([
      { key: '2026-11-28', title: 'Today', data: [dinner, lunch] },
      { key: '2026-11-27', title: 'Yesterday', data: [lateSnack] },
      { key: '2026-11-25', title: formatDayTitle(at(11, 25), now, 'en-GB'), data: [breakfast] },
    ]);
  });

  it('orders days newest first even when the input is not sorted', () => {
    const old = item('old', at(1, 2));
    const recent = item('recent', at(11, 28));

    expect(groupByDay([old, recent], now).map((d) => d.key)).toEqual(['2026-11-28', '2026-01-02']);
  });
});

// Punctuation and spacing vary between ICU versions, so these match the parts only.
describe('visit date formats', () => {
  const visit = new Date(2026, 10, 20, 19, 42);

  it('formats the time', () => {
    expect(formatVisitTime(visit, 'en-GB')).toBe('19:42');
    expect(formatVisitTime(visit, 'en-US')).toMatch(/^7:42\sPM$/);
  });

  it('formats a short date with the year', () => {
    expect(formatVisitDate(visit, 'en-GB')).toMatch(/^Fri,? 20 Nov 2026$/);
  });

  it('spells out the date and time', () => {
    expect(formatVisitDateTime(visit, 'en-GB')).toMatch(/^Friday,? 20 November 2026(,| at) 19:42$/);
  });
});
