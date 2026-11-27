# Step: Fuelin sign-in

Instructions for the AI assistant. Do every part below, in order, then tell Claire it's done. Don't change anything else.

## 1. Install the libraries

Run in the terminal:

```
npx expo install expo-auth-session expo-crypto expo-web-browser expo-secure-store expo-linking
```

## 2. Create `src/services/fuelinAuth.js` with exactly this code

```js
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as SecureStore from 'expo-secure-store';

WebBrowser.maybeCompleteAuthSession();

const FUELIN = 'https://mcp.fuelin.com';
export const MCP_URL = `${FUELIN}/mcp`;

const discovery = {
  authorizationEndpoint: `${FUELIN}/oauth/authorize`,
  tokenEndpoint: `${FUELIN}/api/oauth/token`,
  revocationEndpoint: `${FUELIN}/api/oauth/revoke`,
};

// In Expo Go this looks like exp://192.168.x.x:8081/--/oauth
export const redirectUri = AuthSession.makeRedirectUri({ scheme: 'reciperapp', path: 'oauth' });

// Fuelin lets apps register themselves (no secret). Register once per redirect address.
async function getClientId() {
  const saved = await SecureStore.getItemAsync('fuelin_client');
  if (saved) {
    const s = JSON.parse(saved);
    if (s.redirectUri === redirectUri) return s.clientId;
  }
  const res = await fetch(`${FUELIN}/api/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Recipe App',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
  });
  if (!res.ok) throw new Error(`Fuelin app registration failed: ${res.status} ${await res.text()}`);
  const { client_id } = await res.json();
  await SecureStore.setItemAsync('fuelin_client', JSON.stringify({ redirectUri, clientId: client_id }));
  return client_id;
}

async function saveTokens(tokenResponse, oldRefresh) {
  const cfg = tokenResponse.getRequestConfig();
  if (!cfg.refreshToken && oldRefresh) cfg.refreshToken = oldRefresh;
  await SecureStore.setItemAsync('fuelin_tokens', JSON.stringify(cfg));
}

export async function signIn() {
  const clientId = await getClientId();
  const request = new AuthSession.AuthRequest({
    clientId,
    redirectUri,
    usePKCE: true,
    scopes: [],
    extraParams: { resource: MCP_URL },
  });
  const result = await request.promptAsync(discovery);
  if (result.type !== 'success') throw new Error(`Sign-in ${result.type}`);
  const tokens = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code: result.params.code,
      redirectUri,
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

## 3. Create `src/services/fuelin.js` with exactly this code

```js
// Talks to the Fuelin MCP (JSON-RPC over HTTPS).
import { MCP_URL, getAccessToken } from './fuelinAuth';

let sessionId = null;
let nextId = 1;
let ready = false;

async function rpc(method, params, notification = false) {
  const token = await getAccessToken();
  if (!token) throw new Error('Not signed in to Fuelin');
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${token}`,
    'MCP-Protocol-Version': '2025-06-18',
  };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  const body = { jsonrpc: '2.0', method };
  if (params) body.params = params;
  if (!notification) body.id = nextId++;

  const res = await fetch(MCP_URL, { method: 'POST', headers, body: JSON.stringify(body) });
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionId = sid;
  if (res.status === 401) { ready = false; throw new Error('Fuelin sign-in expired. Sign in again.'); }
  if (!res.ok && res.status !== 202) throw new Error(`Fuelin ${method} failed: ${res.status} ${await res.text()}`);
  if (notification) return null;

  const text = await res.text();
  let msg;
  if ((res.headers.get('content-type') || '').includes('text/event-stream')) {
    msg = text.split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => JSON.parse(l.slice(5).trim()))
      .find((m) => m.id === body.id);
  } else {
    msg = JSON.parse(text);
  }
  if (msg && msg.error) throw new Error(msg.error.message);
  return msg && msg.result;
}

async function connect() {
  if (ready) return;
  await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'recipe-app', version: '1.0.0' },
  });
  await rpc('notifications/initialized', undefined, true);
  ready = true;
}

export async function listTools() {
  await connect();
  return (await rpc('tools/list')).tools; // [{ name, description, inputSchema }]
}

export async function callTool(name, args = {}) {
  await connect();
  const r = await rpc('tools/call', { name, arguments: args });
  const text = (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  return { text, structured: r.structuredContent, isError: !!r.isError };
}
```

## 4. Replace everything in `App.js` with exactly this code

```js
import React, { useState } from 'react';
import { Button, View, ScrollView, Text, StyleSheet } from 'react-native';
import { signIn, signOut } from './src/services/fuelinAuth';
import { listTools } from './src/services/fuelin';

export default function App() {
  const [tools, setTools] = useState([]);
  const [status, setStatus] = useState('Not signed in');

  async function run(label, fn) {
    try { setStatus(label + '…'); await fn(); }
    catch (e) { setStatus('Error: ' + e.message); }
  }

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Recipe App</Text>
      <Button title="Sign in to Fuelin" onPress={() => run('Signing in', async () => { await signIn(); setStatus('Signed in'); })} />
      <Button title="Show Fuelin tools" onPress={() => run('Loading', async () => { setTools(await listTools()); setStatus('Loaded'); })} />
      <Button title="Sign out" onPress={() => run('Signing out', async () => { await signOut(); setTools([]); setStatus('Signed out'); })} />
      <Text style={styles.status}>{status}</Text>
      <ScrollView>
        {tools.map((t) => (
          <Text key={t.name} style={styles.tool}>
            <Text style={{ fontWeight: 'bold' }}>{t.name}</Text>{'\n'}{t.description}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, paddingTop: 60, gap: 8 },
  title: { fontSize: 24, fontWeight: 'bold' },
  status: { color: '#666', marginVertical: 8 },
  tool: { marginBottom: 12 },
});
```

## 5. Finish

Tell Claire it's done. Don't commit yet; she will test it on her phone first.
