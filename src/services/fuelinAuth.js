// Fuelin sign-in (OAuth with PKCE). Keeps the tokens in the phone's secure storage and refreshes them when needed.
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as SecureStore from 'expo-secure-store';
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

// Saves the tokens securely, keeping the old refresh token if Fuelin didn't send a new one.
async function saveTokens(tokenResponse, oldRefresh) {
  const cfg = tokenResponse.getRequestConfig();
  if (!cfg.refreshToken && oldRefresh) cfg.refreshToken = oldRefresh;
  await SecureStore.setItemAsync('fuelin_tokens', JSON.stringify(cfg));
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

// Forgets the Fuelin tokens on this phone.
export async function signOut() {
  await SecureStore.deleteItemAsync('fuelin_tokens');
}

// Returns a working Fuelin access token, refreshing it first if it has expired. null if not signed in.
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
