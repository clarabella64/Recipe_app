# Step: stop the "Internal error" when changing tab while the Coach is working

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** in the Mac Terminal app and on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/39-fuelin-tab-switch-error.md exactly."

Why: while the Coach (or a recipe request) is working, switching to another tab at the bottom of the app showed "Internal error". The Firebase logs show the Coach and recipe requests themselves all finished fine. What breaks is the app's own connection to Fuelin: tabs like This week read Fuelin again when you open them, and while the Coach is reading Fuelin with the same sign-in, Fuelin can drop or mix up the app's connection and answer "Internal error". The app then just showed that error.

Now the app:
- starts a fresh Fuelin connection and asks once more when Fuelin answers like that (only for reading; logging food is never sent twice), and
- never starts two Fuelin connections at the same time when two tabs ask at once.

## Part 1 (Copilot)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

### 1a. Replace everything in `src/services/fuelin.js` with exactly this code

```js
// Talks to the Fuelin MCP (JSON-RPC over HTTPS).
import { MCP_URL, getAccessToken } from './fuelinAuth';

// One MCP session is shared by the whole app.
let sessionId = null;
let nextId = 1;
let ready = false;
let connecting = null; // the handshake in progress, so two screens never start two sessions at once

// Fuelin tools that change data. These are never sent twice automatically.
const WRITE_TOOLS = ['log_food', 'undo_last_log'];

// Forgets the MCP session, so the next call starts a fresh one.
function resetSession() {
  sessionId = null;
  ready = false;
  connecting = null;
}

// True for errors that mean Fuelin lost or mixed up our session (for example while the Coach reads Fuelin
// with the same sign-in): HTTP 400/404, or a JSON-RPC "Internal error" (-32603) or server error (-32000 to -32099).
const isSessionError = (status, code) =>
  status === 400 || status === 404 || code === -32603 || (code <= -32000 && code >= -32099);

// An Error that remembers whether trying again with a fresh session may help.
function fuelinError(message, retry) {
  const e = new Error(message);
  e.retry = retry;
  return e;
}

// Sends one JSON-RPC message to Fuelin with the signed-in token and returns its result.
// Copes with plain JSON and event-stream answers. A 401 means the sign-in has expired.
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
  if (!res.ok && res.status !== 202) {
    throw fuelinError(`Fuelin ${method} failed: ${res.status} ${await res.text()}`, isSessionError(res.status));
  }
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
  if (msg && msg.error) throw fuelinError(msg.error.message, isSessionError(res.status, msg.error.code));
  return msg && msg.result;
}

// Starts the MCP session once (initialize, then initialized). Later calls reuse it.
// If two screens ask at the same time, they share the same handshake.
async function connect() {
  if (ready) return;
  if (!connecting) {
    connecting = (async () => {
      await rpc('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'recipe-app', version: '1.0.0' },
      });
      await rpc('notifications/initialized', undefined, true);
      ready = true;
    })().finally(() => { connecting = null; });
  }
  await connecting;
}

// Lists the tools Fuelin offers. Useful for exploring; the app's screens don't use it.
export async function listTools() {
  await connect();
  return (await rpc('tools/list')).tools; // [{ name, description, inputSchema }]
}

// Calls one Fuelin tool, e.g. callTool('get_week_summary'). Returns { text, structured, isError }.
// If Fuelin lost the session, it starts a fresh one and asks once more (read tools only).
export async function callTool(name, args = {}) {
  let r;
  try {
    await connect();
    r = await rpc('tools/call', { name, arguments: args });
  } catch (e) {
    if (!e.retry || WRITE_TOOLS.includes(name)) throw e;
    resetSession();
    await connect();
    r = await rpc('tools/call', { name, arguments: args });
  }
  const text = (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  return { text, structured: r.structuredContent, isError: !!r.isError };
}
```

### 1b. In `src/services/fuelin.test.js`, add these tests at the very end of the file

Keep every test already in the file as it is.

```js
// Regression (step 39): switching tabs while the Coach was reading Fuelin showed "Internal error".
test('a JSON-RPC Internal error starts a fresh session and asks once more', async () => {
  handshake().mockResolvedValueOnce(reply({ body: { jsonrpc: '2.0', id: 2, error: { code: -32603, message: 'Internal error' } } }));
  global.fetch
    .mockResolvedValueOnce(reply({ body: { jsonrpc: '2.0', id: 3, result: {} }, session: 'sess-2' }))
    .mockResolvedValueOnce(reply({ status: 202 }))
    .mockResolvedValueOnce(result(4, { content: [{ type: 'text', text: 'ok' }] }));
  expect((await fuelin.callTool('get_week_summary')).text).toBe('ok');
  expect(sent(3).method).toBe('initialize');
  expect(headers(3)['Mcp-Session-Id']).toBeUndefined(); // the old session is forgotten
  expect(headers(5)['Mcp-Session-Id']).toBe('sess-2');
  expect(sent(5).params.name).toBe('get_week_summary');
});

test('an HTTP 404 (session gone) also starts a fresh session and asks once more', async () => {
  handshake().mockResolvedValueOnce(reply({ status: 404, body: 'Session not found' }));
  handshake().mockResolvedValueOnce(result(4, { content: [{ type: 'text', text: 'ok' }] }));
  expect((await fuelin.callTool('whoami')).text).toBe('ok');
  expect(global.fetch).toHaveBeenCalledTimes(6);
});

test('only asks once more: a second failure is shown', async () => {
  handshake().mockResolvedValueOnce(reply({ status: 404, body: 'gone' }));
  handshake().mockResolvedValueOnce(reply({ status: 404, body: 'still gone' }));
  await expect(fuelin.callTool('whoami')).rejects.toThrow('Fuelin tools/call failed: 404 still gone');
  expect(global.fetch).toHaveBeenCalledTimes(6);
});

test('never sends log_food twice, even if Fuelin lost the session', async () => {
  handshake().mockResolvedValueOnce(reply({ body: { jsonrpc: '2.0', id: 2, error: { code: -32603, message: 'Internal error' } } }));
  await expect(fuelin.callTool('log_food', { slot: 'Lunch' })).rejects.toThrow('Internal error');
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test('two screens asking at once share one handshake', async () => {
  let open;
  global.fetch
    .mockImplementationOnce(() => new Promise((r) => { open = r; }))
    .mockResolvedValueOnce(reply({ status: 202 }))
    .mockResolvedValueOnce(result(2, { content: [{ type: 'text', text: 'a' }] }))
    .mockResolvedValueOnce(result(3, { content: [{ type: 'text', text: 'b' }] }));
  const a = fuelin.callTool('get_week_summary');
  const b = fuelin.callTool('get_dietary_profile');
  await new Promise((r) => setTimeout(r, 0));
  open(reply({ body: { jsonrpc: '2.0', id: 1, result: {} }, session: 'sess-1' }));
  await Promise.all([a, b]);
  const methods = global.fetch.mock.calls.map((c) => JSON.parse(c[1].body).method);
  expect(methods.filter((m) => m === 'initialize')).toHaveLength(1);
  expect(global.fetch).toHaveBeenCalledTimes(4);
});
```

### 1c. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (259 tests: 5 new).

### 1d. Commit

```bash
git add src/services/fuelin.js src/services/fuelin.test.js steps/39-fuelin-tab-switch-error.md
git commit -m "Fuelin: fresh session and one retry when the connection is lost; one handshake at a time"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2: build the app again."

## Part 2 (Claire): build and install the new version

1. In the Mac **Terminal** app:

   ```bash
   cd ~/Recipe_app
   eas build -p android --profile preview
   ```

2. When it finishes (about 10 to 25 minutes), scan the QR code with your phone and install it, like in Part 3 of step 37. It installs over the old one, and you stay signed in.
3. Test it: ask the Coach a question, and while it is thinking, tap This week, then go back to Coach. The answer should arrive, and This week should load without an error.

If you still see an error, send a screenshot to the Claude thread and say which tab it was on.

## Done when

- ☐ `src/services/fuelin.js` replaced and the 5 new tests added
- ☐ `npm run test:regression` passes (259 tests)
- ☐ Committed and pushed
- ☐ New build installed, and changing tab while the Coach works shows no error
