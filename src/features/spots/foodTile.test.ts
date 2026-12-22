import { distanceM } from '@/lib/geo';

import { readFoodTile, tilesAround } from './foodTile';
import { encodeTile, tilePlace } from './testing/foodTiles';

const midValley = { lat: 3.117655, lng: 101.677375 };
const midValleyTile = { x: 12819, y: 8050 };

describe('tilesAround', () => {
  it('needs one tile in the middle of it', () => {
    expect(tilesAround(midValley, 100)).toEqual([midValleyTile]);
  });

  it('adds the neighbours near an edge or a corner', () => {
    const [corner] = readFoodTile(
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

describe('readFoodTile', () => {
  const names = (...places: Parameters<typeof encodeTile>[0]) =>
    readFoodTile(encodeTile(places), midValleyTile).map(({ name }) => name);

  it('reads the name and position of food places', () => {
    const [place] = readFoodTile(encodeTile([tilePlace('南记 Nam Kee')]), midValleyTile);
    expect(place).toMatchObject({ id: 'id-南记 Nam Kee', name: '南记 Nam Kee' });
    // The middle of the tile the mall is in.
    expect(distanceM(place!, midValley)).toBeLessThan(1_800);
    expect(tilesAround(place!, 0)).toEqual([midValleyTile]);
  });

  it('leaves out places that are not about food', () => {
    const shop = '{"hierarchy":["shopping","clothing_store"]}';
    const tricky = '{"hierarchy":["services_and_business","food_and_drink_supplier"]}';
    expect(
      names(
        tilePlace('Uniqlo', { taxonomy: shop }),
        tilePlace('Supplier', { taxonomy: tricky }),
        tilePlace('Nando’s'),
      ),
    ).toEqual(['Nando’s']);
  });

  it('leaves out places that are closed, doubtful or have no name', () => {
    expect(
      names(
        tilePlace('Closed', { operating_status: 'permanently_closed' }),
        tilePlace('Doubtful', { confidence: 0.2 }),
        tilePlace('Blank', { '@name': ' ' }),
        tilePlace('Open', { operating_status: 'open' }),
      ),
    ).toEqual(['Open']);
  });

  it('finds nothing in an empty tile', () => {
    expect(readFoodTile(new Uint8Array(), midValleyTile)).toEqual([]);
  });
});
