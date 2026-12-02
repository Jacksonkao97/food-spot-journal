import { z } from 'zod';

import { ADDRESS_MAX_LENGTH } from '@/lib/address';
import { coordinatesSchema } from '@/lib/schemas';

import { spotSchema, type Spot, type SpotUpdate } from './spot.schema';

/** The edit spot form: what an input can hold for each field. */
export const spotFormSchema = z.object({
  name: spotSchema.shape.name,
  address: z.string().trim().max(ADDRESS_MAX_LENGTH, 'Keep the address shorter'),
  location: coordinatesSchema,
});

export type SpotFormValues = z.input<typeof spotFormSchema>;
export type SpotFormOutput = z.output<typeof spotFormSchema>;

export function spotToForm(spot: Spot): SpotFormValues {
  return {
    name: spot.name,
    address: spot.address ?? '',
    location: { lat: spot.lat, lng: spot.lng },
  };
}

/** Moving a spot moves only its pin: each visit keeps the location it was logged at. */
export function toSpotUpdate({ name, address, location }: SpotFormOutput): SpotUpdate {
  return { name, address, lat: location.lat, lng: location.lng };
}
