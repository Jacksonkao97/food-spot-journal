import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { RootErrorBoundary } from './RootErrorBoundary';

let broken = true;

function Home() {
  if (broken) throw new Error('Cannot read properties of undefined');
  return <Text>Home</Text>;
}

beforeEach(() => {
  broken = true;
  // React logs caught render errors; they're expected here.
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

async function renderBrokenApp() {
  await renderRouter(
    { _layout: { default: () => <Stack />, ErrorBoundary: RootErrorBoundary }, index: Home },
    { initialUrl: '/' },
  );
  return userEvent.setup();
}

it('replaces a crashed screen with a way to try again', async () => {
  const user = await renderBrokenApp();

  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeOnTheScreen();
  expect(screen.queryByText(/Cannot read properties/)).not.toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: 'Show details' }));
  expect(screen.getByText('Cannot read properties of undefined')).toBeOnTheScreen();

  broken = false;
  await user.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('Home')).toBeOnTheScreen();
});
