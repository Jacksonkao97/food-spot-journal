// Reanimated in Jest: animations jump to their end state, so animated components
// render like plain ones. Needs the resolver in `jest.resolver.js`.
require('react-native-reanimated').setUpTests();

// expo-sqlite's key-value store is native: keep it in memory for tests.
jest.mock('expo-sqlite/kv-store', () => {
  const items = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (key: string) => items.get(key) ?? null,
      setItemSync: (key: string, value: string) => void items.set(key, value),
      clearSync: () => items.clear(),
    },
  };
});
