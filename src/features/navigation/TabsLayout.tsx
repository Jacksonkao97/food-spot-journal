import { useRouter } from 'expo-router';
import { Tabs, type TabsScreenOptions } from 'expo-router/js-tabs';

import { Icon, IconButton, type IconName } from '@/ui';

import { TabBar } from './TabBar';

/** The two home tabs, Map and Journal, with the capture button between them. */
export function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} onCapturePress={() => router.push('/capture')} />}
      screenOptions={{
        headerRight: () => (
          <IconButton
            icon="settings"
            aria-label="Settings"
            onPress={() => router.push('/settings')}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Map',
          tabBarIcon: tabIcon('map'),
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: 'Journal',
          tabBarIcon: tabIcon('menu-book'),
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
