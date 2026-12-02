import { z } from 'zod';

import { spotSchema } from '@/features/spots/spot.schema';
import { ADDRESS_MAX_LENGTH } from '@/lib/address';
import type { Coordinates } from '@/lib/geo';
import { coordinatesSchema, idSchema } from '@/lib/schemas';

import {
  entrySchema,
  ratingSchema,
  type Entry,
  type EntryUpdate,
  type NewEntry,
} from './entry.schema';

export const NOTES_MAX_LENGTH = 2000;

/**
 * The entry details form. Every field is a plain value an input can hold;
 * `toNewEntry` turns the parsed result into what the repository saves.
 */
export const entryFormSchema = z
  .object({
    /** Where the meal was eaten. `null` until a location is known or a pin is placed. */
    location: coordinatesSchema.nullable(),
    /** A nearby spot to add this visit to, or `null` for a new spot. */
    spotId: idSchema.nullable(),
    /** Only used, and only required, for a new spot. */
    spotName: z.string(),
    spotAddress: z.string().trim().max(ADDRESS_MAX_LENGTH, 'Keep the address shorter'),
    dishName: entrySchema.shape.dishName,
    /** 0 means no stars picked yet. */
    rating: ratingSchema,
    notes: z.string().trim().max(NOTES_MAX_LENGTH, 'Keep notes under 2000 characters'),
  })
  // Checked here rather than on the fields, so these errors show up together
  // with the others instead of after them.
  .superRefine((values, ctx) => {
    if (values.location === null) {
      ctx.addIssue({ code: 'custom', path: ['location'], message: 'Place a pin where you ate' });
    }
    if (values.spotId !== null) return;
    const name = spotSchema.shape.name.safeParse(values.spotName);
    if (!name.success) {
      for (const issue of name.error.issues) {
        ctx.addIssue({ code: 'custom', path: ['spotName'], message: issue.message });
      }
    }
  })
  // Only reached when the checks above passed, so the location is set.
  .transform(({ location, ...values }) => ({ ...values, location: location! }));

/** What the inputs hold. */
export type EntryFormValues = z.input<typeof entryFormSchema>;
/** What a valid form parses to. */
export type EntryFormOutput = z.output<typeof entryFormSchema>;

export const emptyEntryForm: EntryFormValues = {
  location: null,
  spotId: null,
  spotName: '',
  spotAddress: '',
  dishName: '',
  rating: 0,
  notes: '',
};

/**
 * Turns a valid form into the repository's input, minus the photo (saving
 * stores it first): the visit goes to the chosen spot, or to a new spot placed
 * where the meal was eaten.
 */
export function toNewEntry(
  values: EntryFormOutput,
  { visitedAt }: { visitedAt: Date },
): Omit<NewEntry, 'photo'> {
  const { location, spotId, spotName, spotAddress, dishName, rating, notes } = values;
  const coords: Coordinates = { lat: location.lat, lng: location.lng };
  return {
    spot:
      spotId !== null
        ? { type: 'existing', spotId }
        : { type: 'new', spot: { name: spotName, address: spotAddress, ...coords } },
    dishName,
    rating,
    notes,
    visitedAt,
    ...coords,
  };
}

/** The form's starting values for editing a saved entry. */
export function entryToForm(entry: Entry): EntryFormValues {
  return {
    location: { lat: entry.lat, lng: entry.lng },
    spotId: entry.spotId,
    spotName: '',
    spotAddress: '',
    dishName: entry.dishName,
    rating: entry.rating,
    notes: entry.notes ?? '',
  };
}

/**
 * Turns a valid edit form into the repository's patch. Picking "New spot"
 * creates the spot where the meal's pin is, in the same write.
 */
export function toEntryUpdate(values: EntryFormOutput): EntryUpdate {
  const { spot, dishName, rating, notes, lat, lng } = toNewEntry(values, {
    // The edit form doesn't change when the visit was; the patch leaves it out.
    visitedAt: new Date(0),
  });
  return { spot, dishName, rating, notes, lat, lng };
}
