import { useRouter } from 'expo-router';
import { Tabs, type TabsScreenOptions } from 'expo-router/js-tabs';

import { AppBar, HeaderActions, Icon, IconButton, type IconName } from '@/ui';

import { SavedButton } from './components/SavedButton';
import { TabBar } from './TabBar';

/** The three home tabs, Journal, Map and Explore, with the floating "Add Visit" button. */
export function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} onCapturePress={() => router.push('/capture')} />}
      screenOptions={{
        header: ({ options, route }) => (
          <AppBar
            size="large"
            title={options.title ?? route.name}
            actions={
              <HeaderActions>
                {/* The Journal is your own log, so it has no Saved shortcut. */}
                {route.name === 'index' ? null : <SavedButton />}
                <IconButton
                  icon="settings"
                  aria-label="Settings"
                  variant="outlined"
                  onPress={() => router.push('/settings')}
                />
              </HeaderActions>
            }
          />
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Journal',
          tabBarIcon: tabIcon('menu-book'),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          tabBarIcon: tabIcon('map'),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          tabBarIcon: tabIcon('explore'),
        }}
      />
    </Tabs>
  );
}

/** `TabBar` always passes a theme colour string, so the wider `ColorValue` type can be narrowed. */
function tabIcon(name: IconName): TabsScreenOptions['tabBarIcon'] {
  return function TabIcon({ color, size }) {
    return <Icon name={name} color={color as string} size={size} />;
  };
}
