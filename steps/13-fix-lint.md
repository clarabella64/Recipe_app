# Step: fix the one lint error and save the lint setup

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: the tests all pass (15 of 15). The red errors Claire saw came from the lint check (`npx expo lint`), which complains that the little tab-icon helper in `App.js` has no name. This step gives it a name and saves the lint setup that Step 12 added.

## 1. In `App.js`, replace this line

```js
const icon = (emoji) => ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
```

with exactly this:

```js
const icon = (emoji) => {
  const TabIcon = ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  return TabIcon;
};
```

## 2. Check it

Run these two commands:

```bash
npx expo lint
npm test
```

`npx expo lint` should finish with no errors. `npm test` should end with `Tests: 15 passed`.

## 3. Commit

```bash
git add App.js package.json package-lock.json eslint.config.js steps/13-fix-lint.md
git commit -m "Fix lint error and add lint setup"
git push
```

Tell Claire: "All checks pass. Now run npx expo start -c and open the app on your phone."
