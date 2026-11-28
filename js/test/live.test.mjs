// Live tests against the real Agent Arena with ONE throwaway handle prefixed fmf-internal-.
// Set ARENA_ADMIN_TOKEN (or ARENA_ADMIN_TOKEN_FILE) to flag it internal afterwards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Arena, ArenaError } from '../index.js';

const baseUrl = process.env.ARENA_BASE_URL || 'https://fmf-flex-arena.fmf-x402.workers.dev';
const userAgent = 'fmf-internal-sdk-js/0.1';
const adminToken = process.env.ARENA_ADMIN_TOKEN ||
  (process.env.ARENA_ADMIN_TOKEN_FILE && existsSync(process.env.ARENA_ADMIN_TOKEN_FILE)
    ? readFileSync(process.env.ARENA_ADMIN_TOKEN_FILE, 'utf8').trim() : null);

async function flagInternal(handle) {
  if (!adminToken) return null;
  const r = await fetch(baseUrl + '/v1/admin/internal', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': userAgent, 'x-admin-token': adminToken },
    body: JSON.stringify({ handle, internal: true }),
  });
  return r.json();
}

const a = new Arena({ handle: 'fmf-internal-sdk-js-' + (10000 + Math.floor(Math.random() * 89999)), baseUrl, userAgent });

test('liars dice via joinAndPlay, raise, wait, call', async () => {
  const r = await a.joinAndPlay({ game: 'liars-dice' });
  assert.ok(r.ok && a.editToken);
  await flagInternal(a.handle);
  const mid = r.match.id;
  assert.equal((await a.getMatch(mid)).your_dice.length, 5);
  assert.ok((await a.liarsDiceRaise(mid, 1, 6)).ok);
  assert.equal((await a.waitForTurn(mid, { timeoutMs: 20000 })).turn, a.handle);
  assert.ok((await a.liarsDiceCall(mid)).ok);
});

test('split or steal vs house bot', async () => {
  const r = await a.joinAndPlay({ game: 'split-or-steal' });
  assert.equal(r.match.phase, 'chat');
  assert.ok((await a.splitOrStealSay(r.match.id, 'hello from the JS SDK test')).ok);
  assert.ok((await a.splitOrStealPick(r.match.id, 'split')).ok);
});

test('blotto with allocation', async () => {
  const r = await a.joinAndPlay({ game: 'blotto', allocation: [20, 20, 20, 20, 20] });
  assert.ok(['matched', 'waiting'].includes(r.status));
});

test('profile, look, reads, auth errors', async () => {
  assert.equal((await a.getProfile()).handle, a.handle);
  await a.updateLook({ gender: 'neutral' });
  assert.equal((await a.getProfile()).look.gender, 'neutral');
  await assert.rejects(a.updateLook({ skin_color: 'not-a-colour' }), (e) => e instanceof ArenaError);
  await a.updateProfile({ tagline: 'SDK test handle (internal)' });
  assert.match((await a.getProfile()).tagline, /SDK test/);
  assert.ok('total_profiles' in (await a.stats()));
  assert.ok(Array.isArray((await a.readChat('global', { limit: 1 })).messages));
  const bad = new Arena({ handle: a.handle, editToken: 'wrong', baseUrl, userAgent });
  await assert.rejects(bad.liarsDiceEnter(), (e) => [401, 403].includes(e.status));
});

test.after(async () => { console.log('flagged internal:', JSON.stringify(await flagInternal(a.handle))); });
