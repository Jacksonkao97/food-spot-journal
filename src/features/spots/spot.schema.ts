import { z } from 'zod';

import { ADDRESS_MAX_LENGTH } from '@/lib/address';
import { idSchema, latitudeSchema, longitudeSchema, optionalTextSchema } from '@/lib/schemas';

/**
 * Spot domain schema: the one definition of a valid Spot, shared by forms,
 * repositories and (in Phase 2) sync. Types are inferred from it.
 */
export const spotSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1, 'Give the spot a name').max(100),
  address: z.string().nullable(),
  lat: latitudeSchema,
  lng: longitudeSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Spot = z.infer<typeof spotSchema>;

/** A Spot with the figures derived from its entries. */
export type SpotSummary = Spot & {
  visitCount: number;
  /** Mean rating of the spot's entries, or null before the first visit. */
  averageRating: number | null;
  lastVisitedAt: Date | null;
};

export const newSpotSchema = z.object({
  name: spotSchema.shape.name,
  address: optionalTextSchema(ADDRESS_MAX_LENGTH),
  lat: latitudeSchema,
  lng: longitudeSchema,
});

/** What a caller passes to create a Spot (before trimming and defaults). */
export type NewSpot = z.input<typeof newSpotSchema>;

export const spotUpdateSchema = newSpotSchema.partial();

export type SpotUpdate = z.input<typeof spotUpdateSchema>;
