import type { Coordinates } from '@/lib/geo';

import type { SpotSummary } from './spot.schema';
import { suggestSpots } from './spotSuggestions';

const pin: Coordinates = { lat: 3.117655, lng: 101.677375 };
/** A point `metres` north of the pin. */
const north = (metres: number): Coordinates => ({ lat: pin.lat + metres / 111_195, lng: pin.lng });

const place = (name: string, metres: number, suggested = true) => ({
  id: `${name}@${metres}`,
  name,
  suggested,
  ...north(metres),
});
const spot = (name: string, metres: number): SpotSummary => ({
  id: `visited-${name}`,
  name,
  address: null,
  ...north(metres),
  createdAt: new Date(0),
  updatedAt: new Date(0),
  visitCount: 1,
  averageRating: 4,
  lastVisitedAt: new Date(0),
});

function names(
  query: string,
  places: ReturnType<typeof place>[],
  visited: SpotSummary[] = [],
): string[] {
  return suggestSpots({ location: pin, query, visited, places }).suggestions.map((s) => s.name);
}

describe('suggestSpots', () => {
  it('offers food places within 1 km, nearest first', () => {
    const places = [
      place('Too far', 1_100),
      place('Far', 800),
      place('Second', 60),
      place('First', 10),
      place('Bank', 5, false),
    ];
    expect(names('', places)).toEqual(['First', 'Second', 'Far']);
  });

  it("puts the user's own spots first", () => {
    const { suggestions } = suggestSpots({
      location: pin,
      query: '',
      visited: [spot('My Ramen', 80), spot('Elsewhere', 400)],
      places: [place('Nearer', 5)],
    });
    expect(suggestions.map(({ name, spotId }) => [name, spotId])).toEqual([
      ['My Ramen', 'visited-My Ramen'],
      ['Nearer', null],
    ]);
  });

  it('offers at most 24', () => {
    const many = Array.from({ length: 30 }, (_, i) => place(`Place ${i}`, i));
    expect(names('', many)).toHaveLength(24);
  });

  it('searches further out while typing, ignoring case, accents and apostrophes', () => {
    const places = [place('Nando’s', 1_500), place('Café Kopi', 20), place('Nandos Far', 21_000)];
    expect(names('nandos', places)).toEqual(['Nando’s']);
    expect(names(' CAFE', places)).toEqual(['Café Kopi']);
  });

  it('finds any place by its name, food first', () => {
    const places = [place('Sunway Hotel', 5, false), place('Sunway Kopi', 90)];
    expect(names('sunway', places)).toEqual(['Sunway Kopi', 'Sunway Hotel']);
  });

  it('offers what is nearby when nothing fits, and says so', () => {
    const places = [place('Nando’s', 30), place('Bank', 5, false)];
    const result = suggestSpots({ location: pin, query: 'pizza', visited: [], places });
    expect(result.noMatch).toBe(true);
    expect(result.suggestions.map(({ name }) => name)).toEqual(['Nando’s']);
  });

  it('prefers names with a word that starts with what was typed', () => {
    const places = [place('Nasushi', 5), place('Oh Sushi', 50), place('Sushi Zanmai', 90)];
    expect(names('sushi', places)).toEqual(['Oh Sushi', 'Sushi Zanmai', 'Nasushi']);
  });

  it('offers a chain once, at its nearest branch', () => {
    const [only, ...rest] = suggestSpots({
      location: pin,
      query: 'starbucks',
      visited: [],
      places: [place('Starbucks', 500), place('STARBUCKS', 40)],
    }).suggestions;
    expect(only?.distanceM).toBeCloseTo(40, 0);
    expect(rest).toEqual([]);
  });

  it('hides a place the user already has as a spot, but not another branch', () => {
    const visited = [spot('Starbucks', 700)];
    expect(names('starbucks', [place('Starbucks', 720)], visited)).toEqual(['Starbucks']);
    expect(names('starbucks', [place('Starbucks', 40)], visited)).toEqual([
      'Starbucks',
      'Starbucks',
    ]);
  });
});
