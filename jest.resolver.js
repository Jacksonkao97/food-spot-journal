// Jest resolver: the jest-expo (React Native) resolver, with Reanimated's on top so
// Reanimated and Worklets load their web builds instead of the native ones, which
// need native code Jest doesn't have.
const reactNativeResolver = require(require('jest-expo/jest-preset').resolver);
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

/** @type {import('jest-resolve').SyncResolver} */
module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (path, inner) =>
      reactNativeResolver(path, { ...inner, defaultResolver: options.defaultResolver }),
  });
