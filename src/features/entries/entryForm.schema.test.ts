import { randomUUID } from 'node:crypto';

import {
  emptyEntryForm,
  entryFormSchema,
  entryToForm,
  toEntryUpdate,
  toNewEntry,
  type EntryFormValues,
} from './entryForm.schema';

const location = { lat: 25.033964, lng: 121.564468 };
const valid: EntryFormValues = {
  ...emptyEntryForm,
  location,
  spotName: '  Ichiran Shibuya ',
  spotAddress: ' 1-22-7 Jinnan ',
  dishName: ' Tonkotsu ramen ',
  rating: 4,
  notes: '  ',
};

/** Field name → first message, for a failed parse. */
function errors(values: EntryFormValues): Record<string, string> {
  const result = entryFormSchema.safeParse(values);
  if (result.success) return {};
  const byField: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join('.') || 'form';
    byField[field] ??= issue.message;
  }
  return byField;
}

describe('entryFormSchema', () => {
  it('reports every missing field of an empty form at once', () => {
    expect(errors(emptyEntryForm)).toEqual({
      location: 'Place a pin where you ate',
      spotName: 'Give the spot a name',
      dishName: 'Name the dish',
      rating: 'Pick a rating',
    });
  });

  it('only needs a spot name for a new spot', () => {
    expect(errors({ ...valid, spotName: '   ' })).toEqual({ spotName: 'Give the spot a name' });
    expect(errors({ ...valid, spotId: randomUUID(), spotName: '' })).toEqual({});
  });

  it('limits the length of text fields', () => {
    expect(
      errors({
        ...valid,
        spotName: 'a'.repeat(101),
        spotAddress: 'a'.repeat(201),
        dishName: 'a'.repeat(101),
        notes: 'a'.repeat(2001),
      }),
    ).toEqual({
      spotName: expect.any(String),
      spotAddress: 'Keep the address shorter',
      dishName: expect.any(String),
      notes: 'Keep notes under 2000 characters',
    });
  });

  it('trims text and keeps the location', () => {
    expect(entryFormSchema.parse(valid)).toEqual({
      location,
      spotId: null,
      spotName: '  Ichiran Shibuya ',
      spotAddress: '1-22-7 Jinnan',
      dishName: 'Tonkotsu ramen',
      rating: 4,
      notes: '',
    });
  });
});

describe('toNewEntry', () => {
  const visitedAt = new Date('2026-11-20T10:42:10Z');

  it('creates a new spot where the meal was eaten', () => {
    expect(toNewEntry(entryFormSchema.parse(valid), { visitedAt })).toEqual({
      spot: {
        type: 'new',
        spot: { name: '  Ichiran Shibuya ', address: '1-22-7 Jinnan', ...location },
      },
      dishName: 'Tonkotsu ramen',
      rating: 4,
      notes: '',
      visitedAt,
      ...location,
    });
  });

  it('adds the visit to the chosen spot', () => {
    const spotId = randomUUID();

    expect(toNewEntry(entryFormSchema.parse({ ...valid, spotId }), { visitedAt }).spot).toEqual({
      type: 'existing',
      spotId,
    });
  });
});

describe('editing', () => {
  const spotId = randomUUID();
  const entry = {
    id: randomUUID(),
    spotId,
    dishName: 'Shoyu ramen',
    rating: 3,
    notes: null,
    visitedAt: new Date('2026-11-20T12:00:00Z'),
    ...location,
    createdAt: new Date('2026-11-20T12:00:00Z'),
    updatedAt: new Date('2026-11-20T12:00:00Z'),
  };

  it('starts the form from the saved entry', () => {
    expect(entryToForm(entry)).toEqual({
      location,
      spotId,
      spotName: '',
      spotAddress: '',
      dishName: 'Shoyu ramen',
      rating: 3,
      notes: '',
    });
  });

  it('turns an unchanged form into a patch that keeps the spot and visit time', () => {
    const patch = toEntryUpdate(entryFormSchema.parse(entryToForm(entry)));

    expect(patch).toEqual({
      spot: { type: 'existing', spotId },
      dishName: 'Shoyu ramen',
      rating: 3,
      notes: '',
      ...location,
    });
    expect(patch).not.toHaveProperty('visitedAt');
  });

  it('moves the meal to a new spot at its pin', () => {
    const moved = { lat: 25.04, lng: 121.57 };
    const patch = toEntryUpdate(
      entryFormSchema.parse({
        ...entryToForm(entry),
        location: moved,
        spotId: null,
        spotName: 'Next Door',
      }),
    );

    expect(patch).toMatchObject({
      spot: { type: 'new', spot: { name: 'Next Door', address: '', ...moved } },
      ...moved,
    });
  });
});
