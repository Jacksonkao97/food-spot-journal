import { useRouter } from 'expo-router';
import { Tabs, type TabsScreenOptions } from 'expo-router/js-tabs';

import { AppBar, Icon, type IconName } from '@/ui';

import { TabBar } from './TabBar';

/**
 * The four home tabs, Passport, Map, Journal and You, around the add button that opens the
 * "Add a meal" drawer. A screen adds header buttons with `headerRight` in its own options.
 */
export function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} onAddPress={() => router.push('/capture')} />}
      screenOptions={{
        header: ({ options, route }) => (
          <AppBar
            size="large"
            title={options.title ?? route.name}
            actions={options.headerRight?.({ canGoBack: false })}
          />
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Passport', tabBarIcon: tabIcon('badge') }} />
      <Tabs.Screen
        name="map"
        options={{ title: 'Map', tabBarIcon: tabIcon('map'), headerShown: false }}
      />
      <Tabs.Screen name="journal" options={{ title: 'Journal', tabBarIcon: tabIcon('article') }} />
      <Tabs.Screen name="you" options={{ title: 'You', tabBarIcon: tabIcon('person-outline') }} />
    </Tabs>
  );
}

/** `TabBar` always passes a theme colour string, so the wider `ColorValue` type can be narrowed. */
function tabIcon(name: IconName): TabsScreenOptions['tabBarIcon'] {
  return function TabIcon({ color, size }) {
    return <Icon name={name} color={color as string} size={size} />;
  };
}
