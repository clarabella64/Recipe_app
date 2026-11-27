# Step: fix "Component auth has not been registered yet"

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: a known Firebase + Expo issue. Metro's package-exports resolution can load two different copies of Firebase (ESM and CommonJS), so Firebase Auth registers with the wrong one. Turning package exports off for Metro and allowing `.cjs` files fixes it.

## 1. Create `metro.config.js` in the project root with exactly this code

```js
// Metro (the Expo bundler) settings.
// Firebase fix: load one copy of Firebase only, so Auth registers correctly on phones.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('cjs');
config.resolver.unstable_enablePackageExports = false;

module.exports = config;
```

## 2. Save to GitHub

Commit all changes (including the Recipes screen from the last step, if not committed yet) with the message "Fix Firebase Auth on phones" and push to main.

## 3. Finish

Tell Claire it's done, and that she must restart Expo with the cache cleared: bin icon on the Expo terminal, Terminal → New Terminal, `npx expo start --clear`, then scan the QR code again.
