import { render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { TextField } from './TextField';

describe('TextField', () => {
  it('names the input after its label and passes typing through', async () => {
    const user = userEvent.setup();
    const onChangeText = jest.fn();
    await render(<TextField label="Dish" onChangeText={onChangeText} />);

    await user.type(screen.getByLabelText('Dish'), 'Ramen');

    expect(onChangeText).toHaveBeenLastCalledWith('Ramen');
  });

  it('shows the hint, or the error in its place', async () => {
    const { rerender } = await render(<TextField label="Address" hint="Optional" />);

    expect(screen.getByText('Optional')).toBeOnTheScreen();

    await rerender(<TextField label="Address" hint="Optional" error="Too long" />);

    expect(screen.getByText('Too long')).toBeOnTheScreen();
    expect(screen.queryByText('Optional')).not.toBeOnTheScreen();
  });

  it('is off while something covers it', async () => {
    const field = (pending: boolean) => (
      <TextField
        label="Name"
        placeholder="e.g. Ichiran"
        pending={pending ? <Text>Finding…</Text> : null}
      />
    );
    const { rerender } = await render(field(true));

    expect(screen.getByLabelText('Name')).toBeDisabled();
    expect(screen.getByText('Finding…')).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText('e.g. Ichiran')).not.toBeOnTheScreen();

    await rerender(field(false));
    expect(screen.getByLabelText('Name')).toBeEnabled();
    expect(screen.getByPlaceholderText('e.g. Ichiran')).toBeOnTheScreen();
  });
});
