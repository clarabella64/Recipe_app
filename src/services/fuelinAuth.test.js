// Unit tests for Fuelin sign-in, sign-out and token refresh (src/services/fuelinAuth.js).
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { MCP_URL, getAccessToken, signIn, signOut } from './fuelinAuth';

// Mocks (Jest moves these above the imports).
const mockStore = new Map();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k) => (mockStore.has(k) ? mockStore.get(k) : null)),
  setItemAsync: jest.fn(async (k, v) => { mockStore.set(k, v); }),
  deleteItemAsync: jest.fn(async (k) => { mockStore.delete(k); }),
}));
jest.mock('expo-auth-session', () => ({
  AuthRequest: jest.fn().mockImplementation((cfg) => ({
    ...cfg,
    codeVerifier: 'verifier',
    makeAuthUrlAsync: jest.fn(async () => 'https://mcp.fuelin.com/oauth/authorize?x=1'),
  })),
  exchangeCodeAsync: jest.fn(),
  refreshAsync: jest.fn(),
  TokenResponse: { isTokenFresh: jest.fn() },
}));
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn(), openAuthSessionAsync: jest.fn() }));
jest.mock('expo-linking', () => ({ createURL: jest.fn(() => 'exp://app/--/oauth'), parse: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => 'uuid-1') }));


const REDIRECT = 'https://clarabella64.github.io/Recipe_app/oauth/';
const STATE = JSON.stringify({ r: 'exp://app/--/oauth', n: 'uuid-1' });
const tokenResponse = (cfg) => ({ ...cfg, getRequestConfig: () => ({ ...cfg }) });
const saved = (k) => JSON.parse(mockStore.get(k));

beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ client_id: 'client-new' }) }));
  WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'exp://app/--/oauth?code=c&state=s' });
  Linking.parse.mockReturnValue({ queryParams: { code: 'the-code', state: STATE } });
  AuthSession.exchangeCodeAsync.mockResolvedValue(tokenResponse({ accessToken: 'a1', refreshToken: 'r1' }));
});

test('the MCP address is Fuelin\'s /mcp endpoint', () => {
  expect(MCP_URL).toBe('https://mcp.fuelin.com/mcp');
});

describe('getAccessToken', () => {
  test('returns null when not signed in', async () => {
    expect(await getAccessToken()).toBeNull();
  });

  test('returns the saved token while it is still fresh', async () => {
    mockStore.set('fuelin_tokens', JSON.stringify({ accessToken: 'a1', refreshToken: 'r1' }));
    AuthSession.TokenResponse.isTokenFresh.mockReturnValue(true);
    expect(await getAccessToken()).toBe('a1');
    expect(AuthSession.refreshAsync).not.toHaveBeenCalled();
  });

  test('refreshes a stale token, saves it and keeps the old refresh token if none came back', async () => {
    mockStore.set('fuelin_client', JSON.stringify({ redirectUri: REDIRECT, clientId: 'client-1' }));
    mockStore.set('fuelin_tokens', JSON.stringify({ accessToken: 'old', refreshToken: 'r1' }));
    AuthSession.TokenResponse.isTokenFresh.mockReturnValue(false);
    AuthSession.refreshAsync.mockResolvedValue(tokenResponse({ accessToken: 'new' }));
    expect(await getAccessToken()).toBe('new');
    expect(AuthSession.refreshAsync).toHaveBeenCalledWith(
      { clientId: 'client-1', refreshToken: 'r1' }, expect.objectContaining({ tokenEndpoint: 'https://mcp.fuelin.com/api/oauth/token' }));
    expect(saved('fuelin_tokens')).toEqual({ accessToken: 'new', refreshToken: 'r1' });
  });

  test('a stale token with no refresh token is returned as it is', async () => {
    mockStore.set('fuelin_tokens', JSON.stringify({ accessToken: 'old' }));
    AuthSession.TokenResponse.isTokenFresh.mockReturnValue(false);
    expect(await getAccessToken()).toBe('old');
    expect(AuthSession.refreshAsync).not.toHaveBeenCalled();
  });
});

test('signOut forgets the saved tokens', async () => {
  mockStore.set('fuelin_tokens', '{}');
  await signOut();
  expect(mockStore.has('fuelin_tokens')).toBe(false);
});

describe('signIn', () => {
  test('registers the app once, signs in with PKCE, checks state and saves the tokens', async () => {
    await signIn();
    expect(global.fetch).toHaveBeenCalledWith('https://mcp.fuelin.com/api/oauth/register', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ redirect_uris: [REDIRECT], token_endpoint_auth_method: 'none' });
    expect(saved('fuelin_client')).toEqual({ redirectUri: REDIRECT, clientId: 'client-new' });
    expect(AuthSession.AuthRequest).toHaveBeenCalledWith(expect.objectContaining({
      clientId: 'client-new', redirectUri: REDIRECT, usePKCE: true, state: STATE, extraParams: { resource: MCP_URL },
    }));
    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith('https://mcp.fuelin.com/oauth/authorize?x=1', 'exp://app/--/oauth');
    expect(AuthSession.exchangeCodeAsync).toHaveBeenCalledWith(
      { clientId: 'client-new', code: 'the-code', redirectUri: REDIRECT, extraParams: { code_verifier: 'verifier', resource: MCP_URL } },
      expect.any(Object));
    expect(saved('fuelin_tokens')).toEqual({ accessToken: 'a1', refreshToken: 'r1' });
  });

  test('reuses a saved app registration for the same return address', async () => {
    mockStore.set('fuelin_client', JSON.stringify({ redirectUri: REDIRECT, clientId: 'client-1' }));
    await signIn();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(AuthSession.AuthRequest.mock.calls[0][0].clientId).toBe('client-1');
  });

  test('registers again if the saved registration was for a different return address', async () => {
    mockStore.set('fuelin_client', JSON.stringify({ redirectUri: 'https://old/', clientId: 'client-old' }));
    await signIn();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(saved('fuelin_client').clientId).toBe('client-new');
  });

  test('a failed registration gives Fuelin\'s status and message', async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 400, text: async () => 'bad request' });
    await expect(signIn()).rejects.toThrow('Fuelin app registration failed: 400 bad request');
  });

  test('closing the browser stops sign-in', async () => {
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'cancel' });
    await expect(signIn()).rejects.toThrow('Sign-in cancel');
    expect(mockStore.has('fuelin_tokens')).toBe(false);
  });

  test('passes on an error Fuelin sends back', async () => {
    Linking.parse.mockReturnValue({ queryParams: { error: 'access_denied', error_description: 'User said no' } });
    await expect(signIn()).rejects.toThrow('Fuelin said: User said no');
  });

  test('uses the error code when Fuelin gives no description', async () => {
    Linking.parse.mockReturnValue({ queryParams: { error: 'access_denied' } });
    await expect(signIn()).rejects.toThrow('Fuelin said: access_denied');
  });

  test('rejects an answer whose state does not match', async () => {
    Linking.parse.mockReturnValue({ queryParams: { code: 'c', state: 'forged' } });
    await expect(signIn()).rejects.toThrow('state did not match');
    expect(AuthSession.exchangeCodeAsync).not.toHaveBeenCalled();
  });
});
