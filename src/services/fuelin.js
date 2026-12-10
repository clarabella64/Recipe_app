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
