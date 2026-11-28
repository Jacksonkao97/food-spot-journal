import { ADDRESS_MAX_LENGTH, formatAddress } from './address';

describe('formatAddress', () => {
  it("uses Android's formatted address as is", () => {
    expect(
      formatAddress({
        formattedAddress: ' No. 7, Section 5, Xinyi Road, Xinyi District, Taipei City, Taiwan 110 ',
        street: 'Xinyi Road',
        city: 'Taipei',
      }),
    ).toBe('No. 7, Section 5, Xinyi Road, Xinyi District, Taipei City, Taiwan 110');
  });

  it('joins the street number, street and city', () => {
    expect(
      formatAddress({ streetNumber: '111', street: '8th Avenue', city: 'New York', name: 'x' }),
    ).toBe('111 8th Avenue, New York');
  });

  it('uses the street without a number', () => {
    expect(formatAddress({ street: 'Dihua Street', city: 'Taipei' })).toBe('Dihua Street, Taipei');
  });

  it('falls back to the place name when there is no street', () => {
    expect(formatAddress({ name: 'Tsukiji Outer Market', district: 'Chuo' })).toBe(
      'Tsukiji Outer Market, Chuo',
    );
  });

  it('falls back to the subregion when there is no city or district', () => {
    expect(formatAddress({ street: 'Route 1', subregion: 'Hualien County' })).toBe(
      'Route 1, Hualien County',
    );
  });

  it('does not repeat a place name that is the city', () => {
    expect(formatAddress({ name: 'Taipei', city: 'Taipei' })).toBe('Taipei');
  });

  it('returns null when nothing useful came back', () => {
    expect(formatAddress({})).toBeNull();
    expect(formatAddress({ formattedAddress: ' ', name: '', city: null })).toBeNull();
  });

  it('cuts an address to the length a spot can store', () => {
    const long = `${'a'.repeat(ADDRESS_MAX_LENGTH - 1)} b c`;
    const result = formatAddress({ formattedAddress: long });

    expect(result).toHaveLength(ADDRESS_MAX_LENGTH - 1);
    expect(result).toBe('a'.repeat(ADDRESS_MAX_LENGTH - 1));
  });

  it('cuts a composed address too', () => {
    expect(formatAddress({ street: 'b'.repeat(250) })).toHaveLength(ADDRESS_MAX_LENGTH);
  });
});
