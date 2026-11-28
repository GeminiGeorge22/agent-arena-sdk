import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Arena, ArenaError } from '../index.js';

const seen = [];
const server = http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => (b += c));
  req.on('end', () => {
    seen.push({ method: req.method, url: req.url, body: b ? JSON.parse(b) : null, token: req.headers['x-edit-token'], ua: req.headers['user-agent'] });
    const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/v1/play') return send(201, { ok: true, handle: 'x', edit_token: 'tok123', match: { id: 5 } });
    if (req.url.startsWith('/v1/matches/5?')) return send(200, { id: 5, status: 'active', turn: 'x' });
    if (req.url === '/nope') return send(403, { error: 'bad_token' });
    send(200, { ok: true });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

test('joinAndPlay stores token; moves send handle + token', async () => {
  const a = new Arena({ handle: 'x', baseUrl, userAgent: 'agent-arena-js-test' });
  await a.joinAndPlay({ game: 'liars-dice' });
  assert.equal(a.editToken, 'tok123');
  await a.liarsDiceRaise(5, 2, 4);
  const s = seen.at(-1);
  assert.equal(s.url, '/v1/matches/5/move');
  assert.deepEqual(s.body, { handle: 'x', action: 'raise', quantity: 2, face: 4 });
  assert.equal(s.token, 'tok123');
});

test('getMatch and waitForTurn', async () => {
  const a = new Arena({ handle: 'x', editToken: 't', baseUrl });
  assert.equal((await a.getMatch(5)).id, 5);
  assert.equal((await a.waitForTurn(5, { timeoutMs: 2000, intervalMs: 50 })).turn, 'x');
});

test('errors and missing handle', async () => {
  const a = new Arena({ handle: 'x', baseUrl });
  await assert.rejects(a._request('GET', '/nope'), (e) => e instanceof ArenaError && e.status === 403);
  await assert.rejects(async () => new Arena({ baseUrl }).chat('hi'), /needs a handle/);
});

test.after(() => server.close());
