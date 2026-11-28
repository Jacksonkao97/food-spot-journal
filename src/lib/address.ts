/** Longest address a Spot can hold (`newSpotSchema`). */
export const ADDRESS_MAX_LENGTH = 200;

/**
 * The fields of a reverse geocoding result that an address is built from.
 * Matches expo-location's `LocationGeocodedAddress` without importing it, so
 * this module stays free of native code.
 */
export type GeocodedAddress = {
  /** Android only: the platform's own one-line address. */
  formattedAddress?: string | null;
  name?: string | null;
  streetNumber?: string | null;
  street?: string | null;
  district?: string | null;
  city?: string | null;
  subregion?: string | null;
};

/**
 * A short one-line address for a new Spot, such as "111 8th Avenue, New York",
 * or `null` when the result has nothing useful. Android's `formattedAddress`
 * is used as is; otherwise the street (or the place name) and the city are joined.
 */
export function formatAddress(address: GeocodedAddress): string | null {
  const formatted = clean(address.formattedAddress);
  if (formatted) return truncate(formatted);

  const street = clean(address.street);
  const streetLine = street
    ? [clean(address.streetNumber), street].filter(Boolean).join(' ')
    : clean(address.name);
  const locality = clean(address.city) ?? clean(address.district) ?? clean(address.subregion);

  const parts = [streetLine, locality].filter((part): part is string => part !== null);
  // iOS sometimes repeats the city as the place name.
  const unique = parts.filter((part, i) => parts.indexOf(part) === i);
  return unique.length > 0 ? truncate(unique.join(', ')) : null;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function truncate(value: string): string {
  return value.length > ADDRESS_MAX_LENGTH ? value.slice(0, ADDRESS_MAX_LENGTH).trimEnd() : value;
}
