import { distanceM } from '@/lib/geo';

import { readPlaceTile, tilesAround } from './placeTile';
import { encodeTile, tilePlace } from './testing/placeTiles';

const midValley = { lat: 3.117655, lng: 101.677375 };
const midValleyTile = { x: 12819, y: 8050 };

describe('tilesAround', () => {
  it('needs one tile in the middle of it', () => {
    expect(tilesAround(midValley, 100)).toEqual([midValleyTile]);
  });

  it('adds the neighbours near an edge or a corner', () => {
    const [corner] = readPlaceTile(
      encodeTile([{ ...tilePlace('Corner'), x: 10, y: 10 }]),
      midValleyTile,
    );
    expect(tilesAround(corner!, 100)).toEqual([
      { x: 12818, y: 8049 },
      { x: 12819, y: 8049 },
      { x: 12818, y: 8050 },
      { x: 12819, y: 8050 },
    ]);
  });

  it('wraps around the date line and stops at the poles', () => {
    expect(tilesAround({ lat: 0.01, lng: 179.9999 }, 100).map(({ x }) => x)).toEqual([16383, 0]);
    expect(tilesAround({ lat: 85.0511, lng: 0.01 }, 100).every(({ y }) => y >= 0)).toBe(true);
  });
});

describe('readPlaceTile', () => {
  const names = (...places: Parameters<typeof encodeTile>[0]) =>
    readPlaceTile(encodeTile(places), midValleyTile).map(({ name }) => name);

  it('reads the name and position of places', () => {
    const [place] = readPlaceTile(encodeTile([tilePlace('南记 Nam Kee')]), midValleyTile);
    expect(place).toMatchObject({ id: 'id-南记 Nam Kee', name: '南记 Nam Kee' });
    // The middle of the tile the mall is in.
    expect(distanceM(place!, midValley)).toBeLessThan(1_800);
    expect(tilesAround(place!, 0)).toEqual([midValleyTile]);
  });

  it('suggests only places that sell food and most likely exist', () => {
    const kind = (...hierarchy: string[]) => ({ taxonomy: JSON.stringify({ hierarchy }) });
    const places = readPlaceTile(
      encodeTile([
        tilePlace('Nando’s'),
        tilePlace('7-Eleven', kind('shopping', 'convenience_store')),
        tilePlace('GNC', kind('shopping', 'food_and_beverage_store', 'health_food_store')),
        tilePlace('Uniqlo', kind('shopping', 'clothing_store')),
        tilePlace('Supplier', kind('services_and_business', 'food_and_drink_supplier')),
        tilePlace('Unknown kind', kind()),
        tilePlace('Doubtful', { confidence: 0.3 }),
      ]),
      midValleyTile,
    );
    expect(places.map(({ name, suggested }) => [name, suggested])).toEqual([
      ['Nando’s', true],
      ['7-Eleven', true],
      ['GNC', false],
      ['Uniqlo', false],
      ['Supplier', false],
      ['Unknown kind', false],
      ['Doubtful', false],
    ]);
  });

  it('leaves out places that are closed, most likely wrong or have no name', () => {
    expect(
      names(
        tilePlace('Closed', { operating_status: 'permanently_closed' }),
        tilePlace('Wrong', { confidence: 0.1 }),
        tilePlace('Blank', { '@name': ' ' }),
        tilePlace('Open', { operating_status: 'open' }),
      ),
    ).toEqual(['Open']);
  });

  it('finds nothing in an empty tile', () => {
    expect(readPlaceTile(new Uint8Array(), midValleyTile)).toEqual([]);
  });
});
