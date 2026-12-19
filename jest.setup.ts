// Reanimated in Jest: animations jump to their end state, so animated components
// render like plain ones. Needs the resolver in `jest.resolver.js`.
require('react-native-reanimated').setUpTests();
