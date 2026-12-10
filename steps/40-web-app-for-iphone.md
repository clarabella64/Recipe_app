# Step: make Recipe App a web app (for your husband's iPhone)

This step has four parts. **Part 1 is for the AI assistant (Copilot). Parts 2, 3 and 4 are for Claire**, in the Mac Terminal app, in Chrome on the Mac, and on the iPhone.

Claire pastes into Copilot: "Follow the instructions in steps/40-web-app-for-iphone.md exactly." Copilot does Part 1 and then stops. Claire does Parts 2, 3 and 4.

Why: an iPhone app needs a paid Apple membership. A **web app** doesn't. The same app runs as a website on Firebase (the Firebase project we already use, free), and on the iPhone you tap **Share → Add to Home Screen**. It then gets its own icon and opens full screen, like an app. When Claire changes the app, she runs one command and his phone gets the new version next time he opens it.

(The old `steps/40-iphone-testflight.md` is no longer needed. Copilot deletes it in Part 1. The small `app.json` change from it can stay.)

## Good to know (already checked)

- The app already builds as a website (`npx expo export -p web` works) and opens on the This week screen.
- **Fuelin lets a website talk to it** (checked from Chrome: sign-in and Fuelin data calls are allowed from a web page).
- Firebase (recipes, coach, method) works on the web as it is.
- Two things don't work on the web yet, and Part 1 fixes them:
  1. The phone's secure storage doesn't exist in a browser. The app uses the browser's own storage instead (on the web only).
  2. Fuelin sign-in. On the web the whole page goes to Fuelin and comes back, and the GitHub Pages sign-in page (`docs/oauth/index.html`) is allowed to send people back to the Recipe App website.
- The website address will be **https://recipe-app-a57cd.web.app**.
- Each person signs in to their own Fuelin account. Your husband needs his own Fuelin login (or you sign in on his phone).

---

## Part 1 (Copilot): make the app work as a website

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Run every command from the project folder (not the `functions` folder).

### 1a. Add the web packages

```bash
npx expo install react-dom react-native-web @expo/metro-runtime
```

It adds `react-dom`, `react-native-web` and `@expo/metro-runtime` to `package.json` (versions chosen by Expo). Don't add them to `plugins`.

### 1b. Create `src/services/storage.js`

Create this new file with exactly this:

```js
// Small key/value store for sign-in details.
// On phones it uses the phone's secure storage. On the web (where secure storage doesn't exist)
// it uses the browser's own storage for this website.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const onWeb = Platform.OS === 'web';

export async function getItem(key) {
  if (onWeb) return window.localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

export async function setItem(key, value) {
  if (onWeb) return window.localStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key) {
  if (onWeb) return window.localStorage.removeItem(key);
  return SecureStore.deleteItemAsync(key);
}
```

### 1c. Replace `src/services/fuelinAuth.js`

Replace the whole file with exactly this. (What changed: it uses `storage.js` instead of `expo-secure-store`; on the web, `signIn()` sends the whole page to Fuelin, and the new `finishWebSignIn()` finishes signing in when the page comes back. Phones work exactly as before.)

```js
// Fuelin sign-in (OAuth with PKCE). Keeps the tokens in the phone's secure storage (the browser's storage on the web)
// and refreshes them when needed.
import { Platform } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as storage from './storage';
import * as Linking from 'expo-linking';
import * as Crypto from 'expo-crypto';

// Closes the sign-in browser window if it opened the app (needed on web).
WebBrowser.maybeCompleteAuthSession();

const FUELIN = 'https://mcp.fuelin.com';
export const MCP_URL = `${FUELIN}/mcp`;

// Fuelin's sign-in addresses.
const discovery = {
  authorizationEndpoint: `${FUELIN}/oauth/authorize`,
  tokenEndpoint: `${FUELIN}/api/oauth/token`,
  revocationEndpoint: `${FUELIN}/api/oauth/revoke`,
};

// Fuelin only accepts https return addresses. This small page (docs/oauth/index.html,
// published with GitHub Pages) passes Fuelin's answer straight back into the app.
const REDIRECT_URI = 'https://clarabella64.github.io/Recipe_app/oauth/';

const onWeb = Platform.OS === 'web';

// Where the app itself listens. In Expo Go: exp://<your Mac>:8081/--/oauth. In a real build: reciperapp://oauth
// On the web: the website's own front page, for example https://recipe-app-a57cd.web.app/
const appReturnUrl = () => (onWeb ? `${window.location.origin}/` : Linking.createURL('oauth'));

// Fuelin lets apps register themselves (no secret). Done once, then remembered.
async function getClientId() {
  const saved = await storage.getItem('fuelin_client');
  if (saved) {
    const s = JSON.parse(saved);
    if (s.redirectUri === REDIRECT_URI) return s.clientId;
  }
  const res = await fetch(`${FUELIN}/api/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Recipe App',
      redirect_uris: [REDIRECT_URI],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
  });
  if (!res.ok) throw new Error(`Fuelin app registration failed: ${res.status} ${await res.text()}`);
  const { client_id } = await res.json();
  await storage.setItem('fuelin_client', JSON.stringify({ redirectUri: REDIRECT_URI, clientId: client_id }));
  return client_id;
}

// Saves the tokens securely, keeping the old refresh token if Fuelin didn't send a new one.
async function saveTokens(tokenResponse, oldRefresh) {
  const cfg = tokenResponse.getRequestConfig();
  if (!cfg.refreshToken && oldRefresh) cfg.refreshToken = oldRefresh;
  await storage.setItem('fuelin_tokens', JSON.stringify(cfg));
}

// Opens Fuelin's login page, checks the answer belongs to this sign-in (state), and swaps the code for tokens.
export async function signIn() {
  const clientId = await getClientId();
  const returnUrl = appReturnUrl();
  const state = JSON.stringify({ r: returnUrl, n: Crypto.randomUUID() });

  const request = new AuthSession.AuthRequest({
    clientId,
    redirectUri: REDIRECT_URI,
    usePKCE: true,
    scopes: [],
    state,
    extraParams: { resource: MCP_URL },
  });
  const authUrl = await request.makeAuthUrlAsync(discovery);

  // On the web the whole page goes to Fuelin and comes back (pop-up windows don't work well on iPhones).
  // We remember what we need, and finishWebSignIn() completes it when the page comes back.
  if (onWeb) {
    await storage.setItem('fuelin_pending', JSON.stringify({ state, codeVerifier: request.codeVerifier }));
    window.location.assign(authUrl);
    return new Promise(() => {}); // the page is leaving, so this never finishes
  }

  // Opens Fuelin's login page and waits until the bounce page sends us back to returnUrl.
  const result = await WebBrowser.openAuthSessionAsync(authUrl, returnUrl);
  if (result.type !== 'success') throw new Error(`Sign-in ${result.type}`);

  const { queryParams } = Linking.parse(result.url);
  if (queryParams.error) throw new Error(`Fuelin said: ${queryParams.error_description || queryParams.error}`);
  if (queryParams.state !== state) throw new Error('Sign-in check failed (state did not match). Please try again.');

  await swapCodeForTokens(clientId, queryParams.code, request.codeVerifier);
}

// Swaps Fuelin's one-time code for tokens and saves them.
async function swapCodeForTokens(clientId, code, codeVerifier) {
  const tokens = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code,
      redirectUri: REDIRECT_URI,
      extraParams: { code_verifier: codeVerifier, resource: MCP_URL },
    },
    discovery,
  );
  await saveTokens(tokens);
}

// Web only: when Fuelin sends the page back here (?code=...&state=...), finish signing in. Runs once per page load.
let webReturn = null;
export function finishWebSignIn() {
  if (!onWeb) return Promise.resolve();
  if (!webReturn) {
    webReturn = (async () => {
      const params = new URLSearchParams(window.location.search);
      if (!params.get('code') && !params.get('error')) return;
      window.history.replaceState(null, '', window.location.pathname); // tidy the address bar
      const pending = JSON.parse((await storage.getItem('fuelin_pending')) || 'null');
      await storage.deleteItem('fuelin_pending');
      if (params.get('error')) throw new Error(`Fuelin said: ${params.get('error_description') || params.get('error')}`);
      if (!pending || params.get('state') !== pending.state) throw new Error('Sign-in check failed (state did not match). Please try again.');
      await swapCodeForTokens(await getClientId(), params.get('code'), pending.codeVerifier);
    })().catch((e) => console.warn('Fuelin sign-in did not finish:', e.message));
  }
  return webReturn;
}

// Forgets the Fuelin tokens on this phone.
export async function signOut() {
  await storage.deleteItem('fuelin_tokens');
}

// Returns a working Fuelin access token, refreshing it first if it has expired. null if not signed in.
export async function getAccessToken() {
  await finishWebSignIn();
  const raw = await storage.getItem('fuelin_tokens');
  if (!raw) return null;
  const t = JSON.parse(raw);
  if (!AuthSession.TokenResponse.isTokenFresh(t) && t.refreshToken) {
    const clientId = await getClientId();
    const fresh = await AuthSession.refreshAsync({ clientId, refreshToken: t.refreshToken }, discovery);
    await saveTokens(fresh, t.refreshToken);
    return fresh.accessToken;
  }
  return t.accessToken;
}
```

Don't change `src/services/fuelinAuth.test.js`. Its tests must still pass unchanged.

### 1d. Create `src/services/fuelinAuthWeb.test.js`

New tests for the web sign-in. Create this file with exactly this:

```js
// Unit tests for Fuelin sign-in on the web version (src/services/fuelinAuth.js and src/services/storage.js),
// where the whole page goes to Fuelin and comes back with ?code=...&state=...

// Pretend to be a web browser.
jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));
jest.mock('expo-secure-store', () => ({}));
jest.mock('expo-auth-session', () => ({
  AuthRequest: jest.fn().mockImplementation((cfg) => ({
    ...cfg,
    codeVerifier: 'verifier',
    makeAuthUrlAsync: jest.fn(async () => 'https://mcp.fuelin.com/oauth/authorize?x=1'),
  })),
  exchangeCodeAsync: jest.fn(),
  refreshAsync: jest.fn(),
  TokenResponse: { isTokenFresh: jest.fn(() => true) },
}));
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn(), openAuthSessionAsync: jest.fn() }));
jest.mock('expo-linking', () => ({ createURL: jest.fn(), parse: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => 'uuid-1') }));

const REDIRECT = 'https://clarabella64.github.io/Recipe_app/oauth/';
const ORIGIN = 'https://recipe-app-a57cd.web.app';
const STATE = JSON.stringify({ r: `${ORIGIN}/`, n: 'uuid-1' });

let store;
function fakeBrowser(search = '') {
  store = new Map();
  global.window = {
    location: { origin: ORIGIN, pathname: '/', search, assign: jest.fn() },
    history: { replaceState: jest.fn() },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  };
  store.set('fuelin_client', JSON.stringify({ redirectUri: REDIRECT, clientId: 'client-1' }));
}

// Loads a fresh copy of the sign-in code, so "runs once per page load" starts again.
function load() {
  let mod;
  let AuthSession;
  jest.isolateModules(() => {
    mod = require('./fuelinAuth');
    AuthSession = require('expo-auth-session');
  });
  return { mod, AuthSession };
}

afterEach(() => { delete global.window; jest.clearAllMocks(); });

test('signIn saves what it needs, then sends the whole page to Fuelin with the website as the return address', async () => {
  fakeBrowser();
  const { mod, AuthSession } = load();
  mod.signIn(); // never finishes: the page leaves
  await new Promise((r) => setTimeout(r, 0));
  expect(window.location.assign).toHaveBeenCalledWith('https://mcp.fuelin.com/oauth/authorize?x=1');
  expect(AuthSession.AuthRequest.mock.calls[0][0].state).toBe(STATE);
  expect(JSON.parse(store.get('fuelin_pending'))).toEqual({ state: STATE, codeVerifier: 'verifier' });
});

test('coming back with a code and the right state swaps it for tokens and tidies the address bar', async () => {
  fakeBrowser(`?code=the-code&state=${encodeURIComponent(STATE)}`);
  store.set('fuelin_pending', JSON.stringify({ state: STATE, codeVerifier: 'verifier' }));
  const { mod, AuthSession } = load();
  AuthSession.exchangeCodeAsync.mockResolvedValue({ getRequestConfig: () => ({ accessToken: 'a1', refreshToken: 'r1' }) });

  expect(await mod.getAccessToken()).toBe('a1');
  expect(AuthSession.exchangeCodeAsync.mock.calls[0][0]).toMatchObject({
    clientId: 'client-1', code: 'the-code', redirectUri: REDIRECT, extraParams: { code_verifier: 'verifier' },
  });
  expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/');
  expect(store.has('fuelin_pending')).toBe(false);
  await mod.getAccessToken();
  expect(AuthSession.exchangeCodeAsync).toHaveBeenCalledTimes(1); // only once per page load
});

test('a state that does not match is refused and the user stays signed out', async () => {
  fakeBrowser('?code=the-code&state=forged');
  store.set('fuelin_pending', JSON.stringify({ state: STATE, codeVerifier: 'verifier' }));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { mod, AuthSession } = load();
  expect(await mod.getAccessToken()).toBeNull();
  expect(AuthSession.exchangeCodeAsync).not.toHaveBeenCalled();
  expect(warn.mock.calls[0][1]).toMatch(/state did not match/);
  warn.mockRestore();
});

test('Fuelin saying no is shown as a warning and the user stays signed out', async () => {
  fakeBrowser('?error=access_denied');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { mod } = load();
  expect(await mod.getAccessToken()).toBeNull();
  expect(warn.mock.calls[0][1]).toBe('Fuelin said: access_denied');
  warn.mockRestore();
});

test('a normal page load (no code) does nothing, and signing out clears the browser storage', async () => {
  fakeBrowser();
  store.set('fuelin_tokens', JSON.stringify({ accessToken: 'a1' }));
  const { mod } = load();
  expect(await mod.getAccessToken()).toBe('a1');
  expect(window.history.replaceState).not.toHaveBeenCalled();
  await mod.signOut();
  expect(store.has('fuelin_tokens')).toBe(false);
});
```

### 1e. Let the sign-in page send people back to the website

In `docs/oauth/index.html`, find these two lines:

```js
  // Only ever send codes back to the app, never to a website.
  if (target && /^(exp|exps|reciperapp):\/\//.test(target)) {
```

Replace them with exactly these three lines:

```js
  // Only ever send codes back to the app: the phone app, or the Recipe App website (and its test copy on the Mac).
  var webApp = ['https://recipe-app-a57cd.web.app/', 'https://recipe-app-a57cd.firebaseapp.com/', 'http://localhost:8081/'];
  if (target && (/^(exp|exps|reciperapp):\/\//.test(target) || webApp.indexOf(target) !== -1)) {
```

Don't change anything else in that file.

### 1f. Home-screen icon and settings (the `public` folder)

1. Create a folder called `public` in the project folder (next to `app.json`).
2. Copy these three pictures from `steps/40-pictures/` into `public/` (same names): `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`.
3. Create `public/manifest.json` with exactly this:

```json
{
  "name": "Recipe App",
  "short_name": "Recipe App",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#F7F5F0",
  "theme_color": "#F7F5F0",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

4. Create `public/index.html` with exactly this (Expo uses it as the website's page; the `%...%` bits are filled in by Expo, leave them as they are):

```html
<!doctype html>
<html lang="%LANG_ISO_CODE%">
  <head>
    <meta charset="utf-8" />
    <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
    <title>%WEB_TITLE%</title>
    <!-- Lets the website be added to an iPhone or Android home screen and open full screen, like an app. -->
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Recipe App" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="theme-color" content="#F7F5F0" />
    <!-- The `react-native-web` recommended style reset: https://necolas.github.io/react-native-web/docs/setup/#root-element -->
    <style id="expo-reset">
      /* These styles make the body full-height */
      html,
      body {
        height: 100%;
      }
      /* These styles disable body scrolling if you are using <ScrollView> */
      body {
        overflow: hidden;
        background-color: #F7F5F0;
      }
      /* These styles make the root element full-height */
      #root {
        display: flex;
        height: 100%;
        flex: 1;
      }
    </style>
  </head>

  <body>
    <noscript> You need to enable JavaScript to run this app. </noscript>
    <!-- The root element for your Expo app. -->
    <div id="root"></div>
  </body>
</html>
```

### 1g. Tell Firebase to host the website

Replace the whole of `firebase.json` with exactly this (the `functions` part is the same as before; `hosting` is new):

```json
{
  "functions": [
    {
      "source": "functions",
      "codebase": "default",
      "ignore": [
        "node_modules",
        ".git",
        "firebase-debug.log",
        "firebase-debug.*.log",
        "*.local"
      ]
    }
  ],
  "hosting": {
    "public": "dist",
    "ignore": [
      "firebase.json",
      "**/.*",
      "**/node_modules/**"
    ],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ],
    "headers": [
      {
        "source": "**",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "no-cache"
          }
        ]
      }
    ]
  }
}
```

### 1h. Add a deploy command and ignore Firebase's cache folder

In `package.json`, in `"scripts"`, add this line (after `"test:regression"`; mind the commas):

```json
    "web:deploy": "expo export -p web && firebase deploy --only hosting"
```

At the end of `.gitignore`, add this line (`dist/` is already there):

```
.firebase/
```

### 1i. Delete the old iPhone step

```bash
git rm steps/40-iphone-testflight.md
```

### 1j. Check and save

```bash
npm run lint
npm test
npx expo export -p web
```

All three must pass. `npm test` has 5 new tests. The export must end with `Exported: dist`, and `dist` must contain `manifest.json` and `apple-touch-icon.png`. Then:

```bash
git add -A
git commit -m "Web app: browser storage, web Fuelin sign-in, home-screen icon, Firebase Hosting"
git push
```

Make sure no `.env` file and no `dist` folder is committed.

Then stop and tell Claire: "Part 1 is done. Wait 2 minutes (GitHub Pages updates the sign-in page), then do Part 2."

---

## Part 2 (Claire): try the website on the Mac first

Open the **Terminal** app on the Mac (not the VS Code terminal). If an old Expo server is still running in a Terminal window, press **Control + C** there first.

```bash
cd ~/Recipe_app
npx expo start --web
```

Chrome (or Safari) opens **http://localhost:8081** with the app.

1. On **This week**, tap **Sign in to Fuelin**. The whole page goes to Fuelin. Sign in.
2. It comes back to the app and shows your week. (It can take a few seconds.)
3. Try **Recipes** and **Coach** once.

✅ If that all works, press **Control + C** in Terminal and go to Part 3.

❌ If something shows an error, take a screenshot and send it to Claude, and leave Terminal open.

---

## Part 3 (Claire, Mac Terminal): put the website online

Still in Terminal:

```bash
cd ~/Recipe_app
npm run web:deploy
```

It builds the website and uploads it to Firebase. At the end it says **Deploy complete!** and shows **Hosting URL: https://recipe-app-a57cd.web.app**.

- If it says you are not logged in, type `firebase login` and then run `npm run web:deploy` again.
- If it says something about a Hosting **site** not existing: open the Firebase console for **recipe-app-a57cd**, click **Hosting** on the left, click **Get started**, click **Next** until it finishes (you don't need to run the commands it shows), then run `npm run web:deploy` again.

Open **https://recipe-app-a57cd.web.app** on the Mac to check it works.

---

## Part 4 (on the iPhone): add it to the home screen

On your husband's iPhone:

1. Open **Safari** (it must be Safari, not Chrome) and go to **recipe-app-a57cd.web.app**
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**. Make sure **Open as Web App** is on (if it shows that switch). Tap **Add**.
4. Close Safari. Open **Recipe App** from the new icon on the home screen.
5. On **This week**, tap **Sign in to Fuelin** and sign in with **his** Fuelin account.

Always open it from the home-screen icon (not from Safari), so it stays signed in.

## Next time (new versions)

When there are changes, Claire just runs:

```bash
cd ~/Recipe_app
npm run web:deploy
```

His phone gets the new version the next time he opens the app (if it still looks old, close it fully by swiping it away and open it again).
