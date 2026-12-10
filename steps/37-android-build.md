# Step: build the real Android app (an APK to install on Claire's phone)

This step has four parts. **Parts 1 and 4 are for the AI assistant (Copilot). Parts 2 and 3 are for Claire**, in the Mac Terminal app and on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/37-android-build.md exactly." Copilot does Part 1 and then stops. Claire does Parts 2 and 3. Afterwards she pastes: "Do Part 4 of steps/37-android-build.md."

Why: until now the app has only run inside Expo Go. This step builds a real Android app file (an "APK") in Expo's cloud, so the app gets its own icon on the phone, its own splash screen, and works without the Mac running.

## Good to know (no changes needed)

- **Fuelin sign-in already works in a real build.** Inside Expo Go the app's address is `exp://…`. In the real app it is `reciperapp://oauth` (the `scheme` in `app.json`). The sign-in page on GitHub Pages (`docs/oauth/index.html`) already sends people back to `reciperapp://` addresses, so nothing changes there.
- **Firebase already works in a real build.** The Firebase settings are in `src/services/firebase.js`. They are not secret, so they can stay there.
- **No `.env` values are needed.** The app does not use any `EXPO_PUBLIC_…` values, and the Anthropic key stays in Firebase (Cloud Function secret), never in the app. So there is nothing to add to EAS environment variables. Never commit a `.env` file.
- Claire signs in to Fuelin once more in the new app. It is a separate app from Expo Go, so it has its own sign-in. Expo Go keeps working too.

---

## Part 1 (Copilot): get the project ready for EAS

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Run every command from the project folder (not the `functions` folder).

### 1a. Add one small package

```bash
npx expo install expo-system-ui
```

It adds `"expo-system-ui": "~58.0.7"` (or a close 58.x version) to `package.json`. It lets the real app use the light look set in `app.json` (`"userInterfaceStyle": "light"`). Don't add it to `plugins`.

### 1b. In `app.json`, remove the old splash settings

Find this block and delete it completely (the splash screen now comes from the `expo-splash-screen` plugin added in step 36, and `assets/splash.png` no longer exists):

```json
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#2E7D5B"
    },
```

Keep everything else in `app.json` as it is, including the `"plugins"` list with `expo-splash-screen`.

### 1c. Create `eas.json`

Create a new file `eas.json` in the project folder (next to `app.json`) with exactly this:

```json
{
  "cli": {
    "version": ">= 16.0.0",
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {}
  }
}
```

The `preview` profile makes an APK file that installs straight onto a phone. `production` is for the app stores later.

### 1d. Tidy the package lock file

Expo's cloud builder installs packages strictly from `package-lock.json`, and the lock file is slightly out of date. Run:

```bash
npm install
npm ci --dry-run
```

`npm ci --dry-run` must **not** show an error that says `package.json and package-lock.json ... are in sync`. If it does, run `npm install` once more and check again.

### 1e. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (254 tests). No test or code file changes in this step.

### 1f. Commit

```bash
git add app.json eas.json package.json package-lock.json steps/37-android-build.md
git commit -m "Get ready for EAS Android build"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2 in the Mac Terminal app."

---

## Part 2 (Claire): build the app in the Mac Terminal

Open the **Terminal** app on the Mac (not the VS Code terminal). Type each line, press Enter, and wait for it to finish before the next one.

1. Go to the app folder:

   ```bash
   cd ~/Recipe_app
   ```

2. Install Expo's build tool (only needed once):

   ```bash
   npm install -g eas-cli
   ```

   If it says `EACCES` or `permission denied`, skip it, and in every line below type `npx eas-cli@latest` instead of `eas`.

3. Sign in to Expo. Use the same Expo account as the Championes app:

   ```bash
   eas login
   ```

   Type your Expo username (or email) and password when it asks. `eas whoami` shows who you're signed in as.

4. Link this app to your Expo account (only needed once):

   ```bash
   eas init
   ```

   When it asks **"Would you like to create a project for @…/recipe-app?"**, press **Y** then Enter. It adds a project number to `app.json`. That's expected.

5. Start the Android build:

   ```bash
   eas build -p android --profile preview
   ```

   It may ask a few questions. Answer like this:
   - **"Generate a new Android Keystore?"** → **Y**. (Expo keeps this key safe for you. It is how Android knows later versions come from you.)
   - If it asks about the Android application id, choose **com.armstrong.recipeapp**.
   - If it asks to commit or about uncommitted changes, choose **Yes / continue**.

   Then it uploads the app and builds it in Expo's cloud. This usually takes **10 to 25 minutes** (on the free plan you may wait in a queue first). You can close the lid only after it says the build has started; the build keeps going in the cloud and also shows at https://expo.dev under your account → recipe-app → Builds.

6. When it finishes, the Terminal shows a **link** and a **QR code**. Keep this Terminal window open for Part 3.

If the build fails, copy the red error lines (or the link to the build page) and paste them into Copilot or the Claude thread.

---

## Part 3 (Claire): install the app on the Android phone

1. On the phone, open the **Camera** and point it at the QR code in the Terminal. Tap the link that pops up. (Or open the build link from expo.dev on the phone.)
2. On the Expo page, tap **Install**. The phone downloads `recipe-app….apk`.
3. Tap the downloaded file (or the "Download complete" message) to open it.
4. If Android says **"For your security, your phone is not allowed to install unknown apps from this source"**: tap **Settings**, switch on **Allow from this source**, then go back and tap **Install**.
5. If **Google Play Protect** warns that it doesn't recognise the app: tap **More details** → **Install anyway**. (It warns because the app isn't from the Play Store. It is your own app.)
6. Tap **Open**. You should see the green splash screen with the bowl, then the app. The home screen now has the **Recipe App** icon with the bowl on green.
7. Sign in to Fuelin again (this is a new app, so it asks once). Check: This week loads, Recipes makes recipes, the Coach answers.

To update the app later: run Part 2 step 5 again and install the new APK over the old one. Your sign-in and saved things stay.

---

## Part 4 (Copilot): save the Expo project link

After Claire has run `eas init`, `app.json` has a new `"extra": { "eas": { "projectId": "…" } }` part (and maybe an `"owner"` line). Keep it exactly as it is. Run:

```bash
npm run test:regression
git add app.json
git commit -m "Link the app to its Expo project"
git push
```

If `git status` shows nothing to commit, that's fine: it means `eas build` already saved it.

## Done when

- ☐ `expo-system-ui` is in `package.json`, `eas.json` exists, the old `"splash"` block is gone from `app.json`
- ☐ `npm ci --dry-run` shows no "in sync" error, and `npm run test:regression` passes (254 tests)
- ☐ Claire ran `eas login`, `eas init` and `eas build -p android --profile preview`, and the build finished
- ☐ The app is installed on Claire's Android phone with the bowl icon and splash screen, and Fuelin sign-in works
- ☐ The `app.json` project link is committed and pushed
