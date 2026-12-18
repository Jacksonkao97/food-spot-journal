import type { EntryWithDetails } from '@/features/entries/entry.schema';

/** What the spot page sums up from its visits (newest first, as `listBySpot` returns them). */
export type SpotHighlights = {
  /** Visits with a photo. */
  photoCount: number;
  /** The newest visit's photo path, for the hero image. */
  heroPhotoPath: string | null;
  /** The best-rated dish; the newer visit wins a tie. */
  favoriteDish: string | null;
  /** The newest visit that has notes. */
  latestNotes: { dishName: string; notes: string } | null;
};

export function spotHighlights(visits: EntryWithDetails[]): SpotHighlights {
  let favorite: EntryWithDetails | null = null;
  for (const visit of visits) {
    if (!favorite || visit.rating > favorite.rating) favorite = visit;
  }
  const withNotes = visits.find((visit) => visit.notes?.trim());

  return {
    photoCount: visits.filter((visit) => visit.photo).length,
    heroPhotoPath: visits.find((visit) => visit.photo)?.photo?.localPath ?? null,
    favoriteDish: favorite?.dishName ?? null,
    latestNotes: withNotes?.notes
      ? { dishName: withNotes.dishName, notes: withNotes.notes.trim() }
      : null,
  };
}
