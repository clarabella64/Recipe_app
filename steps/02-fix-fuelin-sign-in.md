# Step: fix Fuelin sign-in

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Fuelin only accepts https return addresses, so sign-in goes back via a small web page published with GitHub Pages, which hands the answer to the app.

## 1. Create `docs/oauth/index.html` with exactly this content

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Recipe App sign-in</title>
<style>
  body { font-family: -apple-system, system-ui, sans-serif; padding: 32px 16px; text-align: center; background: #fff; color: #222; }
  a { display: inline-block; margin-top: 16px; padding: 14px 24px; background: #2e7d32; color: #fff; border-radius: 10px; text-decoration: none; font-size: 18px; }
</style>
</head>
<body>
<p id="msg">Finishing sign-in…</p>
<a id="back" href="#" hidden>Back to Recipe App</a>
<script>
  // Fuelin sends the sign-in answer here (?code=...&state=...).
  // The app put its own return address inside "state"; pass the answer straight back to it.
  var params = new URLSearchParams(location.search);
  var target = null;
  try { target = JSON.parse(params.get('state') || '{}').r; } catch (e) {}
  // Only ever send codes back to the app, never to a website.
  if (target && /^(exp|exps|reciperapp):\/\//.test(target)) {
    var url = target + (target.indexOf('?') === -1 ? '?' : '&') + location.search.slice(1);
    var back = document.getElementById('back');
    back.href = url;
    back.hidden = false;
    document.getElementById('msg').textContent = 'Signed in. Returning to Recipe App…';
    location.replace(url);
  } else {
    document.getElementById('msg').textContent = 'Sign-in finished. You can close this page and go back to Recipe App.';
  }
</script>
</body>
</html>
```

## 2. Replace everything in `src/services/fuelinAuth.js` with exactly this code

```js
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as SecureStore from 'expo-secure-store';
import * as Linking from 'expo-linking';
import * as Crypto from 'expo-crypto';

WebBrowser.maybeCompleteAuthSession();

const FUELIN = 'https://mcp.fuelin.com';
export const MCP_URL = `${FUELIN}/mcp`;

const discovery = {
  authorizationEndpoint: `${FUELIN}/oauth/authorize`,
  tokenEndpoint: `${FUELIN}/api/oauth/token`,
  revocationEndpoint: `${FUELIN}/api/oauth/revoke`,
};

// Fuelin only accepts https return addresses. This small page (docs/oauth/index.html,
// published with GitHub Pages) passes Fuelin's answer straight back into the app.
const REDIRECT_URI = 'https://clarabella64.github.io/Recipe_app/oauth/';

// Where the app itself listens. In Expo Go: exp://<your Mac>:8081/--/oauth. In a real build: reciperapp://oauth
const appReturnUrl = () => Linking.createURL('oauth');

// Fuelin lets apps register themselves (no secret). Done once, then remembered.
async function getClientId() {
  const saved = await SecureStore.getItemAsync('fuelin_client');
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
  await SecureStore.setItemAsync('fuelin_client', JSON.stringify({ redirectUri: REDIRECT_URI, clientId: client_id }));
  return client_id;
}

async function saveTokens(tokenResponse, oldRefresh) {
  const cfg = tokenResponse.getRequestConfig();
  if (!cfg.refreshToken && oldRefresh) cfg.refreshToken = oldRefresh;
  await SecureStore.setItemAsync('fuelin_tokens', JSON.stringify(cfg));
}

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

  // Opens Fuelin's login page and waits until the bounce page sends us back to returnUrl.
  const result = await WebBrowser.openAuthSessionAsync(authUrl, returnUrl);
  if (result.type !== 'success') throw new Error(`Sign-in ${result.type}`);

  const { queryParams } = Linking.parse(result.url);
  if (queryParams.error) throw new Error(`Fuelin said: ${queryParams.error_description || queryParams.error}`);
  if (queryParams.state !== state) throw new Error('Sign-in check failed (state did not match). Please try again.');

  const tokens = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code: queryParams.code,
      redirectUri: REDIRECT_URI,
      extraParams: { code_verifier: request.codeVerifier, resource: MCP_URL },
    },
    discovery,
  );
  await saveTokens(tokens);
}

export async function signOut() {
  await SecureStore.deleteItemAsync('fuelin_tokens');
}

export async function getAccessToken() {
  const raw = await SecureStore.getItemAsync('fuelin_tokens');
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

## 3. Save to GitHub

Commit all changes with the message "Fix Fuelin sign-in with https return page" and push to main.

## 4. Finish

Tell Claire it's done.
