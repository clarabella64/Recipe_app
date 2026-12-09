// Metro (the Expo bundler) settings.
// Firebase fix: load one copy of Firebase only, so Auth registers correctly on phones.
// React Native 0.88 (SDK 58) needs "package exports" switched on, so we switch
// them off only for Firebase's own packages.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('cjs');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'firebase' || moduleName.startsWith('firebase/') || moduleName.startsWith('@firebase/')) {
    return context.resolveRequest({ ...context, unstable_enablePackageExports: false }, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
