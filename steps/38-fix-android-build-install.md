# Step: fix the Android build ("Install dependencies" failed)

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** in the Mac Terminal app.

Claire pastes into Copilot: "Follow the instructions in steps/38-fix-android-build-install.md exactly."

Why: the build stopped while Expo's cloud builder was installing the app's packages. The most likely reason: the builder uses an older version of `npm` than Claire's Mac, and the older one is stricter. It sees that Firebase would like an old version (1.x) of the phone-storage package `@react-native-async-storage/async-storage`, while the app uses the new one (2.2.0), and it stops with "package.json and package-lock.json are not in sync". On the Mac this didn't show, because the newer `npm` doesn't mind. The fix tells `npm` to give Firebase the same storage package the app uses, so everything agrees on every `npm` version. (I checked this fix on a copy of the app with both old and new `npm`: it installs, the Android app bundles, and all 254 tests pass.)

---

## Part 1 (Copilot): tell npm which storage package to use

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Run every command from the project folder (not the `functions` folder).

### 1a. In `package.json`, add an "overrides" part

Find the last lines of `package.json`. They look like this (the versions may differ slightly):

```json
    "test-renderer": "^1.3.3"
  }
}
```

and replace them with:

```json
    "test-renderer": "^1.3.3"
  },
  "overrides": {
    "@react-native-async-storage/async-storage": "$@react-native-async-storage/async-storage"
  }
}
```

The `$` at the start is on purpose: it means "use the same version as in `dependencies`" (2.2.0). Don't change `dependencies` or `devDependencies`. Don't add a `.npmrc` file and don't use `--legacy-peer-deps` or `--force` (they break the tests).

### 1b. Update the lock file

```bash
npm install
```

### 1c. Check it installs the way Expo's cloud builder does

Run both of these. The second one uses the older `npm` (version 10), like Expo's builder may:

```bash
npm ci --dry-run
npx -y npm@10 ci --dry-run
```

Neither may show an error that says `in sync` or `Missing: @react-native-async-storage`. (Warnings about funding or install scripts are fine.)

### 1d. Check the tests

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (254 tests). No test or code file changes in this step.

### 1e. Commit

`app.json` also has the Expo project link that `eas init` added in step 37 (`"extra": { "eas": { "projectId": … } }` and `"owner"`). Keep it exactly as it is and commit it too:

```bash
git add package.json package-lock.json app.json steps/38-fix-android-build-install.md
git commit -m "Fix EAS install: one async-storage version for every npm"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2 in the Mac Terminal app."

---

## Part 2 (Claire): build again in the Mac Terminal

Open the **Terminal** app on the Mac (not the VS Code terminal) and type:

```bash
cd ~/Recipe_app
eas build -p android --profile preview
```

You're already signed in and linked from step 37, so it should go straight to building. It takes about 10 to 25 minutes. When it finishes, follow **Part 3 of step 37** to install it on your phone.

**If it fails again:** open the build link it shows, tap the red step (it will probably say **Install dependencies** again), scroll to the red lines at the bottom, and copy them into the Claude thread.

## Done when

- ☐ `package.json` has the `"overrides"` part
- ☐ `npm ci --dry-run` and `npx -y npm@10 ci --dry-run` show no "in sync" error
- ☐ `npm run test:regression` passes (254 tests)
- ☐ Committed and pushed, including the `app.json` project link
- ☐ `eas build -p android --profile preview` finishes and the app installs on Claire's phone
