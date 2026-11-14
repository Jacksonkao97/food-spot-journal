import { render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';

import { RatingStars, starFills } from './RatingStars';

describe('starFills', () => {
  it.each([
    [0, ['empty', 'empty', 'empty', 'empty', 'empty']],
    [3, ['full', 'full', 'full', 'empty', 'empty']],
    [3.5, ['full', 'full', 'full', 'half', 'empty']],
    [5, ['full', 'full', 'full', 'full', 'full']],
  ])('draws %p as %p', (value, expected) => {
    expect(starFills(value)).toEqual(expected);
  });

  it('rounds to the nearest half star', () => {
    expect(starFills(3.7)).toEqual(starFills(3.5));
    expect(starFills(3.8)).toEqual(starFills(4));
    expect(starFills(4.2)).toEqual(starFills(4));
  });

  it('clamps out-of-range and invalid values', () => {
    expect(starFills(-1)).toEqual(starFills(0));
    expect(starFills(9)).toEqual(starFills(5));
    expect(starFills(Number.NaN)).toEqual(starFills(0));
  });
});

describe('RatingStars', () => {
  describe('display mode', () => {
    it('announces the rating as one image', async () => {
      await render(<RatingStars value={3.5} />);

      expect(screen.getByRole('img', { name: 'Rated 3.5 out of 5' })).toBeOnTheScreen();
    });

    it('has no pressable stars', async () => {
      await render(<RatingStars value={4} />);

      expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    });
  });

  describe('picker mode', () => {
    function ControlledPicker({ onChange }: { onChange: (value: number) => void }) {
      const [value, setValue] = useState(2);
      return (
        <RatingStars
          value={value}
          aria-label="Your rating"
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      );
    }

    it('renders five labelled stars with the current value checked', async () => {
      await render(<RatingStars value={2} onChange={jest.fn()} aria-label="Your rating" />);

      expect(screen.getByLabelText('Your rating')).toHaveProp('role', 'radiogroup');
      expect(screen.getAllByRole('radio')).toHaveLength(5);
      expect(screen.getByRole('radio', { name: '1 star' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: '2 stars' })).toBeChecked();
    });

    it('reports the pressed star and moves the selection', async () => {
      const user = userEvent.setup();
      const onChange = jest.fn();
      await render(<ControlledPicker onChange={onChange} />);

      await user.press(screen.getByRole('radio', { name: '4 stars' }));

      expect(onChange).toHaveBeenCalledWith(4);
      expect(screen.getByRole('radio', { name: '4 stars' })).toBeChecked();
      expect(screen.getByRole('radio', { name: '2 stars' })).not.toBeChecked();
    });
  });
});
