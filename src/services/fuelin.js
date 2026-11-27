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
