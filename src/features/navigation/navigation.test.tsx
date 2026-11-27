import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { CaptureLayout } from '@/features/capture/CaptureLayout';
import { CaptureReviewScreen } from '@/features/capture/CaptureReviewScreen';
import { CaptureScreen } from '@/features/capture/CaptureScreen';
import { EditEntryScreen } from '@/features/entries/EditEntryScreen';
import { EntryDetailScreen } from '@/features/entries/EntryDetailScreen';
import { JournalScreen } from '@/features/journal/JournalScreen';
import { MapScreen } from '@/features/map/MapScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { SpotDetailScreen } from '@/features/spots/SpotDetailScreen';

import { RootStack } from './RootStack';
import { TabsLayout } from './TabsLayout';

/** Mirrors src/app, minus the providers in RootLayout that need a real database. */
const routes = {
  _layout: RootStack,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': MapScreen,
  '(tabs)/journal': JournalScreen,
  'capture/_layout': CaptureLayout,
  'capture/index': CaptureScreen,
  'capture/review': CaptureReviewScreen,
  'spot/[id]': SpotDetailScreen,
  'entry/[id]/index': EntryDetailScreen,
  'entry/[id]/edit': EditEntryScreen,
  settings: SettingsScreen,
};

async function renderApp(initialUrl = '/') {
  await renderRouter(routes, { initialUrl });
  return userEvent.setup();
}

describe('navigation shell', () => {
  it('opens on the Map tab', async () => {
    await renderApp();

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('heading', { name: 'Your food map' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Map' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Journal' })).not.toBeSelected();
  });

  it('switches to the Journal tab', async () => {
    const user = await renderApp();

    await user.press(screen.getByRole('tab', { name: 'Journal' }));

    expect(screen).toHavePathname('/journal');
    expect(screen.getByRole('heading', { name: 'Your journal' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Journal' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Map' })).not.toBeSelected();
  });

  it('opens the capture flow from the capture button and closes it again', async () => {
    const user = await renderApp('/journal');

    await user.press(screen.getByRole('button', { name: 'Capture a meal' }));

    expect(screen).toHavePathname('/capture');

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(screen).toHavePathname('/journal');
  });

  it('opens settings from the header', async () => {
    const user = await renderApp();

    await user.press(screen.getByRole('button', { name: 'Settings' }));

    expect(screen).toHavePathname('/settings');
    expect(screen.getByText('Nothing to configure yet.')).toBeOnTheScreen();
  });

  it.each([
    ['/spot/spot-1', 'Spot details coming soon', /Spot spot-1/],
    ['/entry/entry-1', 'Entry details coming soon', /Entry entry-1/],
    ['/entry/entry-1/edit', 'Editing coming soon', /entry entry-1/],
  ])('renders the %s placeholder with its id', async (url, heading, message) => {
    await renderApp(url);

    expect(screen).toHavePathname(url);
    expect(screen.getByRole('heading', { name: heading })).toBeOnTheScreen();
    expect(screen.getByText(message)).toBeOnTheScreen();
  });
});
