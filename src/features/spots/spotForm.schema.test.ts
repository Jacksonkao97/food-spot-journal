import { randomUUID } from 'node:crypto';

import { spotFormSchema, spotToForm, toSpotUpdate } from './spotForm.schema';

const spot = {
  id: randomUUID(),
  name: 'Din Tai Fung',
  address: null,
  lat: 25.033,
  lng: 121.5654,
  createdAt: new Date('2026-11-20T12:00:00Z'),
  updatedAt: new Date('2026-11-20T12:00:00Z'),
};

it('starts from the saved spot', () => {
  expect(spotToForm(spot)).toEqual({
    name: 'Din Tai Fung',
    address: '',
    location: { lat: 25.033, lng: 121.5654 },
  });
});

it('trims the fields into a patch with the new pin', () => {
  const values = spotFormSchema.parse({
    name: '  Din Tai Fung Xinyi ',
    address: ' 194 Xinyi Rd ',
    location: { lat: 25.034, lng: 121.566 },
  });

  expect(toSpotUpdate(values)).toEqual({
    name: 'Din Tai Fung Xinyi',
    address: '194 Xinyi Rd',
    lat: 25.034,
    lng: 121.566,
  });
});

it('needs a name and keeps the address short', () => {
  const result = spotFormSchema.safeParse({
    ...spotToForm(spot),
    name: '  ',
    address: 'x'.repeat(1000),
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
    ['name', 'Give the spot a name'],
    ['address', 'Keep the address shorter'],
  ]);
});
