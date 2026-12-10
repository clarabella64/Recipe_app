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
