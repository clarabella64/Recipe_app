This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## This project

- JavaScript (no TypeScript), Expo SDK 58, runs in Expo Go. See [README.md](README.md), [architecture.md](architecture.md), [prd.md](prd.md), [testing.md](testing.md).
- Changes are usually given as step files in `steps/`. Follow them exactly and change nothing else; flag anything that looks wrong instead of silently "fixing" it.
- Claire runs the app and deploys Cloud Functions herself (`firebase deploy --only functions:<name>`). Don't deploy unless asked.
- Fuelin is read-only, with one exception: the app may call `log_food` and `undo_last_log` (in `src/services/fuelinLog.js`) only after Claire taps "Yes, log it" or "Undo" in the "Log this to Fuelin?" box. Never call or enable any other Fuelin tool that changes data, and the coach stays read-only.
- Every change keeps the regression pack green: `npm run test:regression` (lint + unit + functional + Cloud Function tests). New logic gets unit tests, new user-visible behaviour gets a functional test in `tests/functional/`, and every bug fix gets a regression test.
- Keep comments short and in plain English: a header comment per file, and one per exported function or component.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npm test                    # all tests (unit, functional, Cloud Functions)
npm run test:regression     # lint + all tests with coverage: the regression pack
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run the regression pack before declaring any task done.

## Navigation & Routing

- This project uses **React Navigation** bottom tabs, set up in `App.js`, with screens in `src/screens/`. It does not use Expo Router; don't migrate to it unless asked.
- Docs: https://reactnavigation.org/docs/bottom-tab-navigator

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
