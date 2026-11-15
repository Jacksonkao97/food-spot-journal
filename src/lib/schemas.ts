import { z } from 'zod';

/** Shared field schemas reused by the Spot and Entry domain schemas. */

export const idSchema = z.uuid();

export const latitudeSchema = z.number().min(-90).max(90);
export const longitudeSchema = z.number().min(-180).max(180);

export const coordinatesSchema = z.object({
  lat: latitudeSchema,
  lng: longitudeSchema,
});

/** Trims, and turns an empty or whitespace-only string into `null`. */
export const optionalTextSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullish()
    .transform((value) => (value ? value : null));
