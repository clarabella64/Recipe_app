// Metro (the Expo bundler) settings.
// Firebase fix: load one copy of Firebase only, so Auth registers correctly on phones.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('cjs');
config.resolver.unstable_enablePackageExports = false;

module.exports = config;
