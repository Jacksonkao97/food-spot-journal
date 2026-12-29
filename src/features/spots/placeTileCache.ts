import { Directory, File, Paths } from 'expo-file-system';

import { fetchPlaceTile } from './overturePlaces';
import type { OpenPlace, TileId } from './placeTile';

/** Change the name when `OpenPlace` changes. Android and iOS empty the cache when space is low. */
const FOLDER = 'open-places-1';

/** The data gets a new release every month. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

type SavedTile = { savedAt: number; places: OpenPlace[] };

/**
 * The named places in one map tile, kept on the phone so that a tile is downloaded once a month
 * at most. Rejects when it isn't on the phone and can't be downloaded either.
 */
export async function loadPlaceTile(tile: TileId): Promise<OpenPlace[]> {
  const saved = await readSaved(tile);
  const age = saved ? Date.now() - saved.savedAt : Infinity;
  if (saved && age >= 0 && age < MAX_AGE_MS) return saved.places;
  try {
    const places = await fetchPlaceTile(tile);
    void save(tile, { savedAt: Date.now(), places });
    return places;
  } catch (error) {
    // Last month's places are better than none.
    if (saved) return saved.places;
    throw error;
  }
}

const folder = () => new Directory(Paths.cache, FOLDER);
const fileFor = ({ x, y }: TileId) => new File(folder(), `${x}-${y}.json`);

async function readSaved(tile: TileId): Promise<SavedTile | null> {
  try {
    const file = fileFor(tile);
    if (!file.exists) return null;
    const saved = JSON.parse(await file.text()) as SavedTile;
    return Array.isArray(saved.places) ? saved : null;
  } catch {
    return null;
  }
}

async function save(tile: TileId, saved: SavedTile): Promise<void> {
  try {
    folder().create({ intermediates: true, idempotent: true });
    await fileFor(tile).write(JSON.stringify(saved));
  } catch {
    // It is downloaded again next time.
  }
}
