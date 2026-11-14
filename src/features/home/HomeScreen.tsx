import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Placeholder home screen proving the route → feature wiring works.
 * Replaced by the Map and Journal tabs in issue #8.
 */
export function HomeScreen() {
  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Food Spot Journal' }} />
      <Text style={styles.title}>Food Spot Journal</Text>
      <Text style={styles.subtitle}>Scaffold is running. Features coming soon.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 16,
    opacity: 0.7,
    textAlign: 'center',
  },
});
