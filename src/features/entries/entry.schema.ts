import { z } from 'zod';

import { newSpotSchema } from '@/features/spots/spot.schema';
import { idSchema, latitudeSchema, longitudeSchema, optionalTextSchema } from '@/lib/schemas';

/** Whole stars, 1 to 5. */
export const ratingSchema = z
  .number()
  .int('Pick a whole number of stars')
  .min(1, 'Pick a rating')
  .max(5);

export const entryPhotoSchema = z.object({
  id: idSchema,
  entryId: idSchema,
  /** Relative to the app's document directory. */
  localPath: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sortOrder: z.number().int().nonnegative(),
  remoteUrl: z.string().nullable(),
});

export type EntryPhoto = z.infer<typeof entryPhotoSchema>;

export const entrySchema = z.object({
  id: idSchema,
  spotId: idSchema,
  /** Optional: empty when the user didn't name it. Show it with `dishLabel`. */
  dishName: z.string().trim().max(100, 'Keep the dish name shorter'),
  rating: ratingSchema,
  notes: z.string().nullable(),
  visitedAt: z.date(),
  lat: latitudeSchema,
  lng: longitudeSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Entry = z.infer<typeof entrySchema>;

/** An Entry with what the timeline and detail screens show alongside it. */
export type EntryWithDetails = Entry & {
  spot: { id: string; name: string };
  /** First photo; v1 stores exactly one. */
  photo: EntryPhoto | null;
};

const newPhotoSchema = entryPhotoSchema.pick({ localPath: true, width: true, height: true });

/** Save to an existing spot, or create the spot in the same transaction. */
export const entrySpotTargetSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('existing'), spotId: idSchema }),
  z.object({ type: z.literal('new'), spot: newSpotSchema }),
]);

export const newEntrySchema = z.object({
  spot: entrySpotTargetSchema,
  dishName: entrySchema.shape.dishName,
  rating: ratingSchema,
  notes: optionalTextSchema(2000),
  visitedAt: z.date(),
  lat: latitudeSchema,
  lng: longitudeSchema,
  photo: newPhotoSchema,
});

export type NewEntry = z.input<typeof newEntrySchema>;

export type EntrySpotTarget = z.input<typeof entrySpotTargetSchema>;

export const entryUpdateSchema = z
  .object({
    /** Moves the entry to another logged spot, or to a new spot created in the same transaction. */
    spot: entrySpotTargetSchema,
    dishName: entrySchema.shape.dishName,
    rating: ratingSchema,
    notes: optionalTextSchema(2000),
    visitedAt: z.date(),
    lat: latitudeSchema,
    lng: longitudeSchema,
  })
  .partial();

export type EntryUpdate = z.input<typeof entryUpdateSchema>;
