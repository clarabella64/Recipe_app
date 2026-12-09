# Step: upgrade the app to Expo SDK 58

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Expo released SDK 58, and the new Expo Go app on phones only opens SDK 58 projects. This app is on SDK 57, so Expo Go shows a blue "Something went wrong" screen. This step moves the app to SDK 58. The app's own code needs no changes.

## 1. Stop Expo

If an Expo server is running in any terminal, press Ctrl+C there first.

## 2. Upgrade Expo and every Expo package

Run, from the project folder (not the `functions` folder):

```bash
npx expo install expo@^58.0.0 --fix
```

Wait until it finishes. It updates `package.json` and `package-lock.json`.

## 3. Check the setup

```bash
npx expo-doctor@latest
```

If it lists packages to fix, run `npx expo install --fix` and then run `npx expo-doctor@latest` again. Ignore a warning that only talks about `ios` or `android` folders.

## 4. Check the tests and lint still pass

```bash
npm test
npx expo lint
```

`npm test` should end with `Tests: 15 passed`. Lint should show no errors.

## 5. Start the app

```bash
npx expo start -c
```

Claire closes Expo Go on her phone completely, opens it again, and scans the QR code. The app should open on the This week tab.

## 6. Commit

```bash
git add package.json package-lock.json steps/14-upgrade-to-sdk-58.md
git commit -m "Upgrade to Expo SDK 58"
git push
```

Tell Claire: "The app is on SDK 58 now. Try the Coach tab."
