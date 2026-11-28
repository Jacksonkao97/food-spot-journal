import { isPhotoPath, photoPathFor } from './photoPath';

const id = '0b6c2a3e-7f1d-4c8e-9a51-3d2f6b7c8e90';

describe('photoPathFor', () => {
  it('puts the photo in the photos folder, named by its id', () => {
    expect(photoPathFor(id)).toBe(`photos/${id}.jpg`);
  });

  it.each(['', '../escape', 'a/b', 'name.jpg', 'with space'])('rejects the id %j', (bad) => {
    expect(() => photoPathFor(bad)).toThrow("can't be used as a file name");
  });
});

describe('isPhotoPath', () => {
  it('accepts paths written by photoPathFor', () => {
    expect(isPhotoPath(photoPathFor(id))).toBe(true);
  });

  it.each([
    '',
    'photos/',
    `${id}.jpg`,
    `/photos/${id}.jpg`,
    `photos/../${id}.jpg`,
    `photos/${id}.png`,
    `photos/sub/${id}.jpg`,
    `file:///data/photos/${id}.jpg`,
  ])('rejects %j', (path) => {
    expect(isPhotoPath(path)).toBe(false);
  });
});
