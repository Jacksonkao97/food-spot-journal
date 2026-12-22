import type { Coordinates } from '@/lib/geo';

import type { SpotSummary } from './spot.schema';
import { suggestSpots } from './spotSuggestions';

const pin: Coordinates = { lat: 3.117655, lng: 101.677375 };
/** A point `metres` north of the pin. */
const north = (metres: number): Coordinates => ({ lat: pin.lat + metres / 111_195, lng: pin.lng });

const place = (name: string, metres: number) => ({
  id: `${name}@${metres}`,
  name,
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
  return suggestSpots({ location: pin, query, visited, places }).map((s) => s.name);
}

describe('suggestSpots', () => {
  it('offers what is within 100 m, nearest first', () => {
    expect(names('', [place('Far', 120), place('Second', 60), place('First', 10)])).toEqual([
      'First',
      'Second',
    ]);
  });

  it("puts the user's own spots first", () => {
    const suggestions = suggestSpots({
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

  it('offers at most six', () => {
    const many = Array.from({ length: 30 }, (_, i) => place(`Place ${i}`, i));
    expect(names('', many)).toHaveLength(6);
  });

  it('searches further out while typing, ignoring case, accents and apostrophes', () => {
    const places = [place('Nando’s', 300), place('Café Kopi', 20), place('Nandos Far', 1_500)];
    expect(names('nandos', places)).toEqual(['Nando’s']);
    expect(names(' CAFE', places)).toEqual(['Café Kopi']);
    expect(names('pizza', places)).toEqual([]);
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
    });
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
