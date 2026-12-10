# Step: a quick Fuelin check (temporary)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: the next steps add three things from Claire's nutrition agent: logging a recipe to Fuelin, trends charts, and saved and recent meals. Before building them, Claude needs to see exactly what Fuelin's tools for these ask for and send back. This step adds a temporary **Check** tab that shows that, with a **Share** button so Claire can send it to Claude. It is removed again at the end, and nothing is committed.

Safety: this check only **reads**. It looks at the *description* of `log_food` and `undo_last_log` but never runs them, so nothing in Fuelin changes.

## 1. Make a new file `src/screens/CheckScreen.js` with exactly this code

```js
// TEMPORARY screen: shows what Fuelin's tools ask for and send back, so the next steps can be written. Read-only.
import React, { useState } from 'react';
import { ScrollView, Share, StyleSheet, Text } from 'react-native';
import { callTool, listTools } from '../services/fuelin';
import { AppButton } from '../components/ui';
import { spacing, type } from '../theme';

// Tools we only look at. These change Fuelin, so they are never run here.
const LOOK_ONLY = ['log_food', 'undo_last_log'];
// Tools we look at and also run once, with no inputs. These only read.
const READ = ['get_saved_meals', 'get_recent_foods', 'get_bodyweight_trend', 'get_wellbeing_trend', 'get_nutrition_trends'];

export default function CheckScreen() {
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    let text = '';
    try {
      const tools = await listTools();
      for (const name of [...LOOK_ONLY, ...READ]) {
        const t = tools.find((x) => x.name === name);
        text += `=== ${name} ===\nDESCRIPTION: ${t ? t.description : 'not found'}\n`;
        text += `INPUTS: ${JSON.stringify(t && t.inputSchema)}\n`;
        if (READ.includes(name)) {
          try {
            const r = await callTool(name, {});
            text += `ANSWER: ${r.text.slice(0, 2500)}\n`;
          } catch (e) {
            text += `ANSWER ERROR: ${e.message}\n`;
          }
        }
        text += '\n';
      }
    } catch (e) {
      text += 'ERROR: ' + e.message;
    }
    setOut(text);
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <AppButton title="Check Fuelin" onPress={run} busy={busy} />
      {!!out && <AppButton variant="secondary" title="Share" onPress={() => Share.share({ message: out })} />}
      <Text selectable style={styles.out}>{out}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  out: { ...type.small, fontFamily: 'monospace' },
});
```

## 2. In `App.js`, add the Check tab

### 2a. Find this:

```js
import CoachScreen from './src/screens/CoachScreen';
```

and replace it with:

```js
import CoachScreen from './src/screens/CoachScreen';
import CheckScreen from './src/screens/CheckScreen';
```

### 2b. Find this:

```js
        <Tab.Screen name="Coach" component={CoachScreen} options={{ tabBarIcon: icon('💬') }} />
```

and replace it with:

```js
        <Tab.Screen name="Coach" component={CoachScreen} options={{ tabBarIcon: icon('💬') }} />
        <Tab.Screen name="Check" component={CheckScreen} options={{ tabBarIcon: icon('🔎') }} />
```

## 3. Finish

Don't commit. Tell Claire, in simple words:

1. In the Mac Terminal app, in the Recipe_app folder, run `npx expo start` and open the app on the phone as usual.
2. Make sure you're signed in to Fuelin on the **This week** tab.
3. Open the new **Check** tab (🔎) and tap **Check Fuelin**. Wait until text appears.
4. Tap **Share**, choose **Copy**, and paste it into the Claude thread.
5. Then come back here and say "done", and the AI assistant will take the Check tab out again.

## 4. When Claire says "done"

Put things back exactly as they were before this step: delete `src/screens/CheckScreen.js`, and undo the two `App.js` changes (or run `git checkout App.js`). Then run `git status` and check that it shows nothing changed.
