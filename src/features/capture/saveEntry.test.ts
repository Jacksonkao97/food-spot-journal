import { createTestRepositories, type TestRepositories } from '@/data/testing';

import { saveEntryWithPhoto, type EntryToSave } from './saveEntry';

const location = { lat: 25.033964, lng: 121.564468 };
const stored = { localPath: 'photos/stored.jpg', width: 1600, height: 1200 };

const newSpotEntry: EntryToSave = {
  spot: { type: 'new', spot: { name: 'Ichiran', address: null, ...location } },
  dishName: 'Tonkotsu ramen',
  rating: 5,
  notes: null,
  visitedAt: new Date('2026-11-20T10:42:10Z'),
  ...location,
};

let repos: TestRepositories;
const storePhoto = jest.fn();
const deletePhoto = jest.fn();

beforeEach(() => {
  repos = createTestRepositories();
  storePhoto.mockReset().mockResolvedValue(stored);
  deletePhoto.mockReset().mockReturnValue(true);
});

afterEach(() => repos.close());

describe('saveEntryWithPhoto', () => {
  it('stores the photo, then saves the spot, entry and photo row', async () => {
    const saved = await saveEntryWithPhoto(
      { entries: repos.entries, storePhoto, deletePhoto },
      'file:///cache/meal.jpg',
      newSpotEntry,
    );

    expect(storePhoto).toHaveBeenCalledWith('file:///cache/meal.jpg');
    expect(saved).toMatchObject({
      dishName: 'Tonkotsu ramen',
      spot: { name: 'Ichiran' },
      photo: { ...stored, sortOrder: 0 },
    });
    expect(repos.spots.list()).toHaveLength(1);
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('deletes the stored photo again when the database write fails', async () => {
    const missingSpot: EntryToSave = {
      ...newSpotEntry,
      spot: { type: 'existing', spotId: '00000000-0000-4000-8000-000000000000' },
    };

    await expect(
      saveEntryWithPhoto(
        { entries: repos.entries, storePhoto, deletePhoto },
        'file:///cache/meal.jpg',
        missingSpot,
      ),
    ).rejects.toThrow(/Spot/);
    expect(deletePhoto).toHaveBeenCalledWith(stored.localPath);
    expect(repos.entries.listTimeline()).toEqual([]);
  });

  it('saves nothing when the photo cannot be stored', async () => {
    storePhoto.mockRejectedValue(new Error('disk full'));

    await expect(
      saveEntryWithPhoto(
        { entries: repos.entries, storePhoto, deletePhoto },
        'file:///cache/meal.jpg',
        newSpotEntry,
      ),
    ).rejects.toThrow('disk full');
    expect(repos.spots.list()).toEqual([]);
    expect(deletePhoto).not.toHaveBeenCalled();
  });
});
