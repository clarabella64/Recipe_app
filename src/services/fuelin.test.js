// Unit tests for the Fuelin MCP client: JSON-RPC over HTTPS, sessions, SSE replies and errors (src/services/fuelin.js).
jest.mock('./fuelinAuth', () => ({ MCP_URL: 'https://mcp.test/mcp', getAccessToken: jest.fn() }));

let fuelin;
let getAccessToken;

// A fake fetch Response.
const reply = ({ status = 200, body = '', type = 'application/json', session } = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (h) => ({ 'mcp-session-id': session, 'content-type': type })[h.toLowerCase()] ?? null },
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});
const result = (id, r) => reply({ body: { jsonrpc: '2.0', id, result: r } });
const sent = (n) => JSON.parse(global.fetch.mock.calls[n][1].body);
const headers = (n) => global.fetch.mock.calls[n][1].headers;

// The usual start: initialize answer, then the "initialized" notification (202, no body).
const handshake = () => global.fetch
  .mockResolvedValueOnce(reply({ body: { jsonrpc: '2.0', id: 1, result: {} }, session: 'sess-1' }))
  .mockResolvedValueOnce(reply({ status: 202 }));

beforeEach(() => {
  jest.resetModules(); // the module remembers its session, so start each test fresh
  fuelin = require('./fuelin');
  getAccessToken = require('./fuelinAuth').getAccessToken;
  getAccessToken.mockResolvedValue('tok');
  global.fetch = jest.fn();
});

test('connects once (initialize + initialized), then calls the tool', async () => {
  handshake().mockResolvedValueOnce(result(2, { content: [{ type: 'text', text: 'hi' }] }));
  await fuelin.callTool('whoami');
  expect(global.fetch).toHaveBeenCalledTimes(3);
  expect(sent(0)).toMatchObject({ method: 'initialize', id: 1, params: { protocolVersion: '2025-06-18' } });
  expect(sent(1)).toEqual({ jsonrpc: '2.0', method: 'notifications/initialized' }); // notification: no id
  expect(sent(2)).toEqual({ jsonrpc: '2.0', method: 'tools/call', id: 2, params: { name: 'whoami', arguments: {} } });

  global.fetch.mockResolvedValueOnce(result(3, { content: [] }));
  await fuelin.callTool('get_day', { date: '2026-12-09' });
  expect(global.fetch).toHaveBeenCalledTimes(4); // no second handshake
  expect(sent(3).params).toEqual({ name: 'get_day', arguments: { date: '2026-12-09' } });
});

test('sends the bearer token and reuses the session id Fuelin gave', async () => {
  handshake().mockResolvedValueOnce(result(2, { content: [] }));
  await fuelin.callTool('whoami');
  expect(global.fetch.mock.calls[0][0]).toBe('https://mcp.test/mcp');
  expect(headers(0)).toMatchObject({ Authorization: 'Bearer tok', 'MCP-Protocol-Version': '2025-06-18' });
  expect(headers(0)['Mcp-Session-Id']).toBeUndefined();
  expect(headers(2)['Mcp-Session-Id']).toBe('sess-1');
});

test('reads event-stream replies and picks the message with the matching id', async () => {
  const sse = [
    'event: message',
    `data: ${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/progress' })}`,
    `data: ${JSON.stringify({ jsonrpc: '2.0', id: 2, result: { content: [{ type: 'text', text: 'from sse' }] } })}`,
    '',
  ].join('\n');
  handshake().mockResolvedValueOnce(reply({ body: sse, type: 'text/event-stream' }));
  expect((await fuelin.callTool('whoami')).text).toBe('from sse');
});

test('joins the text parts and passes through isError and structured content', async () => {
  handshake().mockResolvedValueOnce(result(2, {
    content: [{ type: 'text', text: 'a' }, { type: 'image', data: 'x' }, { type: 'text', text: 'b' }],
    structuredContent: { ok: 1 },
    isError: true,
  }));
  expect(await fuelin.callTool('whoami')).toEqual({ text: 'a\nb', structured: { ok: 1 }, isError: true });
});

test('a tool result with no content gives empty text and isError false', async () => {
  handshake().mockResolvedValueOnce(result(2, {}));
  expect(await fuelin.callTool('whoami')).toEqual({ text: '', structured: undefined, isError: false });
});

test('listTools returns the tools list', async () => {
  handshake().mockResolvedValueOnce(result(2, { tools: [{ name: 'whoami' }] }));
  expect(await fuelin.listTools()).toEqual([{ name: 'whoami' }]);
  expect(sent(2).method).toBe('tools/list');
});

test('a JSON-RPC error is thrown with its message', async () => {
  handshake().mockResolvedValueOnce(reply({ body: { jsonrpc: '2.0', id: 2, error: { code: -1, message: 'Unknown tool' } } }));
  await expect(fuelin.callTool('nope')).rejects.toThrow('Unknown tool');
});

test('an HTTP failure is thrown with the status and body', async () => {
  global.fetch.mockResolvedValueOnce(reply({ status: 500, body: 'boom' }));
  await expect(fuelin.callTool('whoami')).rejects.toThrow('Fuelin initialize failed: 500 boom');
});

test('401 says the sign-in expired, and the next call connects again', async () => {
  handshake().mockResolvedValueOnce(reply({ status: 401 }));
  await expect(fuelin.callTool('whoami')).rejects.toThrow('Fuelin sign-in expired. Sign in again.');
  handshake().mockResolvedValueOnce(result(4, { content: [] }));
  await fuelin.callTool('whoami');
  expect(sent(3).method).toBe('initialize');
});

test('not signed in: throws before calling Fuelin', async () => {
  getAccessToken.mockResolvedValue(null);
  await expect(fuelin.callTool('whoami')).rejects.toThrow('Not signed in to Fuelin');
  expect(global.fetch).not.toHaveBeenCalled();
});
