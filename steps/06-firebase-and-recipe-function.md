# Step: Firebase set-up and the recipe function

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Use Claire's Championes app (~/Desktop/family-honour-app) only as a reference; never change it.

Why: recipes come from Claude through a Firebase Cloud Function, so the Anthropic key stays a Firebase secret and never ships in the app. The Firebase project is `recipe-app-a57cd`.

## 1. Install Firebase in the app (same version as Championes)

```
npx expo install firebase@^10.14.1
```

## 2. Create `src/services/firebase.js` with exactly this code

```js
import { initializeApp } from 'firebase/app';
import { Platform } from 'react-native';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Recipe App's own Firebase project (not secret: every Firebase app ships this).
const firebaseConfig = {
  apiKey: 'AIzaSyBks7DCMmblChksgJEUd4di4nh34I6Rfw8',
  authDomain: 'recipe-app-a57cd.firebaseapp.com',
  projectId: 'recipe-app-a57cd',
  storageBucket: 'recipe-app-a57cd.firebasestorage.app',
  messagingSenderId: '28229927109',
  appId: '1:28229927109:web:b85c6703ec3122e31370ac',
};

export const app = initializeApp(firebaseConfig);

// Same set-up as Championes: remember the sign-in on the phone.
export const auth = Platform.OS === 'web'
  ? getAuth(app)
  : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
```

## 3. Create `firebase.json` in the project root with exactly this content

```json
{
  "functions": [
    {
      "source": "functions",
      "codebase": "default",
      "ignore": ["node_modules", ".git", "firebase-debug.log", "firebase-debug.*.log", "*.local"]
    }
  ]
}
```

## 4. Create `.firebaserc` in the project root with exactly this content

```json
{
  "projects": {
    "default": "recipe-app-a57cd"
  }
}
```

## 5. Create `functions/package.json` with exactly this content

```json
{
  "name": "functions",
  "description": "Recipe App Cloud Functions",
  "scripts": {
    "deploy": "firebase deploy --only functions",
    "logs": "firebase functions:log"
  },
  "engines": {
    "node": "24"
  },
  "main": "index.js",
  "dependencies": {
    "@anthropic-ai/sdk": "^1.14.0",
    "firebase-admin": "^13.6.0",
    "firebase-functions": "^7.0.0",
    "zod": "^4.0.0"
  },
  "private": true
}
```

## 6. Create `functions/index.js` with exactly this code

```js
// Recipe App Cloud Functions.
// suggestRecipes: asks Claude for recipes that fit the macros still to eat this week.
// The Anthropic key is a Firebase secret (ANTHROPIC_API_KEY) and never ships in the app.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { Anthropic } = require('@anthropic-ai/sdk');
const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');
const { z } = require('zod');

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

const Ingredient = z.object({
  item: z.string(),
  quantity: z.number(),
  unit: z.string(),
  aisle: z.string(),
});
const Recipe = z.object({
  name: z.string(),
  meal: z.string(),
  servings: z.number(),
  minutes: z.number(),
  ingredients: z.array(Ingredient),
  steps: z.array(z.string()),
  macrosPerServing: z.object({
    calories: z.number(),
    protein_g: z.number(),
    carbs_g: z.number(),
    fat_g: z.number(),
  }),
});
const RecipeList = z.object({ recipes: z.array(Recipe) });

exports.suggestRecipes = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
    const {
      stillToEat = {},
      daysAhead = 1,
      include = [],
      exclude = [],
      dietaryPreference = 'omnivore',
      count = 5,
    } = request.data || {};

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'medium', format: zodOutputFormat(RecipeList) },
      messages: [{
        role: 'user',
        content:
          `Suggest ${count} different recipes (a mix of breakfast, lunch and dinner) for an endurance athlete in the UK.\n` +
          `Still to eat over the next ${daysAhead} day(s): protein ${stillToEat.protein || 0} g, ` +
          `carbs ${stillToEat.carb || 0} g, fat ${stillToEat.fat || 0} g. Size each serving so a day of meals fits that.\n` +
          `Diet: ${dietaryPreference}.\n` +
          `Try to use these foods: ${include.join(', ') || 'no preference'}.\n` +
          `Never use these foods or anything made from them: ${exclude.join(', ') || 'none'}.\n` +
          'Use metric quantities, realistic macros per serving, a UK supermarket aisle for each ingredient ' +
          '(Fruit & veg, Meat, Dairy, Bakery, Tins & jars, Dried goods, Frozen, Herbs & spices, Other), and short clear steps.',
      }],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      logger.warn('No recipes returned', { stop_reason: response.stop_reason });
      throw new HttpsError('unavailable', 'No recipes came back. Try again.');
    }
    return response.parsed_output; // { recipes: [...] }
  },
);
```

## 7. Install the function's libraries

```
cd functions && npm install && cd ..
```

Make sure `functions/node_modules` is ignored by git (the root .gitignore's `node_modules/` covers it).

## 8. Save to GitHub

Commit all changes with the message "Firebase set-up and recipe function" and push to main.

## 9. Finish

Tell Claire it's done. Do NOT run the secret or deploy commands yourself; Claire will type those.
