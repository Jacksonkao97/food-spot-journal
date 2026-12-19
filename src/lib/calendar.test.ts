import {
  addMonths,
  isSameMonth,
  monthGrid,
  startOfMonth,
  weekdayInitials,
  weeks,
} from './calendar';

describe('monthGrid', () => {
  it('pads December 2026 so it starts on Tuesday and ends on a full week', () => {
    const cells = monthGrid(new Date(2026, 11, 18));

    expect(cells[0]).toBeNull();
    expect(cells[1]?.key).toBe('2026-12-01');
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells.length % 7).toBe(0);
    expect(weeks(cells)).toHaveLength(5);
  });

  it('needs no padding when the 1st is a Monday', () => {
    expect(monthGrid(new Date(2026, 5, 10))[0]?.key).toBe('2026-06-01');
  });
});

describe('month helpers', () => {
  it('moves across years', () => {
    expect(addMonths(new Date(2026, 11, 18), 1)).toEqual(new Date(2027, 0, 1));
    expect(addMonths(new Date(2026, 0, 31), -1)).toEqual(new Date(2025, 11, 1));
  });

  it('compares months', () => {
    expect(isSameMonth(new Date(2026, 11, 31, 23), startOfMonth(new Date(2026, 11, 2)))).toBe(true);
    expect(isSameMonth(new Date(2027, 11, 1), new Date(2026, 11, 1))).toBe(false);
  });

  it('names seven weekdays, Monday first', () => {
    expect(weekdayInitials('en-US')).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });
});
