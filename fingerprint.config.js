/**
 * What counts as a native change. A new fingerprint means a new EAS build, so npm scripts and
 * .gitignore are left out: neither ends up in the app. The rest are Expo's defaults ("balanced"
 * preset), listed because setting sourceSkips replaces them.
 *
 * @type {import('expo/fingerprint').Config}
 */
const config = {
  sourceSkips: [
    'PackageJsonAndroidAndIosScriptsIfNotContainRun',
    'ExpoConfigVersions',
    'ExpoConfigRuntimeVersionIfString',
    'EasJson',
    'Easignore',
    'AutolinkingConfigPaths',
    'PackageJsonScriptsAll',
    'GitIgnore',
  ],
};

module.exports = config;
