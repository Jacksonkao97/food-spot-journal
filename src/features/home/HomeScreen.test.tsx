import { renderRouter, screen } from 'expo-router/testing-library';

import { HomeScreen } from './HomeScreen';

describe('HomeScreen', () => {
  it('renders as the index route with the app title', async () => {
    // HomeScreen sets navigator options, so it needs a router around it.
    await renderRouter({ index: HomeScreen }, { initialUrl: '/' });

    expect(screen).toHavePathname('/');
    expect(screen.getByText(/features coming soon/i)).toBeOnTheScreen();
  });
});
