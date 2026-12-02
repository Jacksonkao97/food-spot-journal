import { act, render as rtlRender, screen, userEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SNACKBAR_DURATION_MS, SnackbarHost } from './SnackbarHost';
import { showSnackbar, useSnackbarStore } from './snackbarStore';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const render = (ui: React.ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={metrics}>{children}</SafeAreaProvider>
    ),
  });

beforeEach(() => {
  jest.useFakeTimers();
  useSnackbarStore.setState({ current: null });
});

afterEach(() => jest.useRealTimers());

it('shows nothing until a snackbar is shown', async () => {
  await render(<SnackbarHost />);

  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

it('shows the message and hides it after a while', async () => {
  await render(<SnackbarHost />);

  await act(() => showSnackbar({ message: 'Meal deleted' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Meal deleted');

  await act(() => jest.advanceTimersByTime(SNACKBAR_DURATION_MS));
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

it('runs the action once and hides', async () => {
  const onPress = jest.fn();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await render(<SnackbarHost />);
  await act(() => showSnackbar({ message: 'Meal deleted', action: { label: 'Undo', onPress } }));

  await user.press(screen.getByRole('button', { name: 'Undo' }));

  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

it('gives a newer snackbar its full time', async () => {
  await render(<SnackbarHost />);
  await act(() => showSnackbar({ message: 'First' }));
  await act(() => jest.advanceTimersByTime(SNACKBAR_DURATION_MS - 1000));

  await act(() => showSnackbar({ message: 'Second' }));
  await act(() => jest.advanceTimersByTime(SNACKBAR_DURATION_MS - 1000));

  expect(screen.getByRole('alert')).toHaveTextContent('Second');
});

it('ignores a stale hide for a replaced snackbar', () => {
  showSnackbar({ message: 'First' });
  const first = useSnackbarStore.getState().current!.id;
  showSnackbar({ message: 'Second' });

  useSnackbarStore.getState().hide(first);

  expect(useSnackbarStore.getState().current?.message).toBe('Second');
});
