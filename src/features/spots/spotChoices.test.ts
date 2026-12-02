import type { SpotSummary } from './spot.schema';
import { spotChoices } from './spotChoices';

function summary(id: string, lat: number, lng: number): SpotSummary {
  const at = new Date('2026-11-14T12:00:00Z');
  return {
    id,
    name: id,
    address: null,
    lat,
    lng,
    createdAt: at,
    updatedAt: at,
    visitCount: 1,
    averageRating: 4,
    lastVisitedAt: at,
  };
}

const meal = { lat: 35.661777, lng: 139.704051 };
const near = { ...summary('near', 35.661957, 139.704051), distanceM: 20 };
const target = summary('target', 35.689487, 139.691706);

describe('spotChoices', () => {
  it('offers the nearby spots as they are without a target spot', () => {
    expect(spotChoices([near], null, meal)).toEqual([near]);
  });

  it("doesn't repeat a target spot that is already nearby", () => {
    expect(spotChoices([near], summary('near', near.lat, near.lng), meal)).toEqual([near]);
  });

  it('puts a target spot that is not nearby first, with its distance', () => {
    const [first, ...rest] = spotChoices([near], target, meal);

    expect(first).toMatchObject({ id: 'target' });
    expect(first?.distanceM).toBeGreaterThan(3000);
    expect(first?.distanceM).toBeLessThan(3500);
    expect(rest).toEqual([near]);
  });

  it('leaves the distance out when the meal has no location', () => {
    expect(spotChoices([], target, null)).toEqual([{ ...target, distanceM: null }]);
  });
});
