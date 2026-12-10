# Step: the app icon and splash screen

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: the app still has Expo's plain starter icon. This gives it its own icon (a white bowl of tomato, orange slice, blueberries and a leaf on herb green) and a splash screen (the same bowl in green on the warm off-white page colour), so it looks like a real app on the home screen.

The new pictures are already made. They are in the folder `steps/36-pictures/`. You only copy them and change two settings files. Do not draw, resize or edit any picture.

## 1. Copy the new pictures over the old ones

Run this in the terminal, from the project folder:

```bash
cp steps/36-pictures/icon.png steps/36-pictures/android-icon-foreground.png steps/36-pictures/android-icon-background.png steps/36-pictures/android-icon-monochrome.png steps/36-pictures/splash-icon.png steps/36-pictures/favicon.png assets/
```

This replaces six files in `assets/` that have the same names. Don't rename them.

## 2. Add the splash screen package

Run this in the terminal, from the project folder:

```bash
npx expo install expo-splash-screen
```

It adds `"expo-splash-screen": "~58.0.15"` (or a close 58.x version) to `package.json`. It may also add `"expo-splash-screen"` to the `plugins` list in `app.json`. That's fine: part 3 replaces the list.

## 3. In `app.json`

### 3a. The Android icon background colour

Find this:

```json
        "backgroundColor": "#E6F4FE",
```

and replace it with:

```json
        "backgroundColor": "#2E7D5B",
```

### 3b. The plugins list

Find the whole `"plugins": [ ... ]` list (it ends just before the last two closing `}`) and replace it with:

```json
    "plugins": [
      "expo-web-browser",
      "expo-secure-store",
      [
        "expo-splash-screen",
        {
          "image": "./assets/splash-icon.png",
          "imageWidth": 200,
          "resizeMode": "contain",
          "backgroundColor": "#F7F5F0"
        }
      ]
    ]
```

`"expo-splash-screen"` must appear only once in `app.json`. Keep everything else in `app.json` as it is.

## 4. Check

Run:

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (254 tests). No test or code file changes in this step.

## What Claire will see

- In **Expo Go** nothing much changes. Expo Go always shows its own splash and the Expo Go icon, so the new icon and splash only appear once the app is built as a real app (EAS build, the next step).
- To look at the pictures now, open `steps/36-pictures/preview.png` in VS Code.

## Done when

- ☐ Six pictures copied into `assets/`
- ☐ `expo-splash-screen` is in `package.json`
- ☐ `app.json` has the green Android icon background and the splash screen settings
- ☐ `npm run test:regression` passes
