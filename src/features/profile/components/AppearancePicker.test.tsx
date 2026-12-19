import { act, render, screen, userEvent } from '@testing-library/react-native';

import { useAppearanceStore } from '@/theme';

import { AppearancePicker } from './AppearancePicker';

describe('AppearancePicker', () => {
  afterEach(async () => await act(() => useAppearanceStore.getState().setPreference('system')));

  it('starts on System', async () => {
    await render(<AppearancePicker />);

    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
  });

  it('switches the app to the picked appearance', async () => {
    const user = userEvent.setup();
    await render(<AppearancePicker />);

    await user.press(screen.getByRole('radio', { name: 'Light' }));

    expect(useAppearanceStore.getState().preference).toBe('light');
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'System' })).not.toBeChecked();
  });
});
