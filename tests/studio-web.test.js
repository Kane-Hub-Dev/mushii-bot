'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createPasswordHash, verifyPassword, normalizeProjectInput,
  safeEqualHex, hashToken, requestIsSameOrigin, isSecureRequest, SESSION_TTL_MS
} = require('../lib/studio-web');

test('owner password hashes use scrypt and verify without storing plaintext', async () => {
  const encoded = await createPasswordHash('a-strong-private-password');
  assert.match(encoded, /^scrypt\$16384\$8\$1\$/);
  assert.notEqual(encoded, 'a-strong-private-password');
  assert.equal(await verifyPassword('a-strong-private-password', encoded), true);
  assert.equal(await verifyPassword('wrong-password', encoded), false);
  assert.equal(await verifyPassword('anything', 'invalid-hash'), false);
  await assert.rejects(createPasswordHash('short'), /12/);
});

test('studio session helpers use fixed-length hashes and constant-time compatible inputs', () => {
  const hash = hashToken('private-session-token');
  assert.equal(safeEqualHex(hash, hash), true);
  assert.equal(safeEqualHex(hash, hashToken('other-token')), false);
  assert.equal(safeEqualHex(hash, 'invalid'), false);
  assert.equal(SESSION_TTL_MS, 12 * 60 * 60 * 1000);
});

test('project creation validates channel, title, priority and target date', () => {
  const input = normalizeProjectInput({
    channelId: 'kane-decoding',
    title: 'Understanding compound interest',
    description: 'A flat 2D finance explainer.',
    priority: 'high',
    targetDate: '2027-02-10'
  });
  assert.deepEqual(input, {
    channelId: 'kane-decoding',
    title: 'Understanding compound interest',
    description: 'A flat 2D finance explainer.',
    priority: 'HIGH',
    targetDate: '2027-02-10'
  });
  assert.throws(() => normalizeProjectInput({ channelId: 'other', title: 'Test' }), /Unknown channel/);
  assert.throws(() => normalizeProjectInput({ channelId: 'sike-systems', title: '' }), /required/);
  assert.throws(() => normalizeProjectInput({ channelId: 'sike-systems', title: 'Test', targetDate: '2027-02-31' }), /valid YYYY-MM-DD/);
});

test('partial project updates accept only declared statuses and stages', () => {
  assert.deepEqual(normalizeProjectInput({ status: 'paused' }, true), { status: 'PAUSED' });
  assert.deepEqual(normalizeProjectInput({ currentStage: 'srt' }, true), { currentStage: 'SRT' });
  assert.throws(() => normalizeProjectInput({ status: 'PUBLISHED_WITHOUT_APPROVAL' }, true), /Invalid project status/);
  assert.throws(() => normalizeProjectInput({ currentStage: 'UNKNOWN' }, true), /Invalid project stage/);
});

test('mutating requests require a matching same-origin host', () => {
  const req = { get: name => ({ origin: 'https://sike.systems', host: 'sike.systems' })[name] };
  assert.equal(requestIsSameOrigin(req), true);
  const foreign = { get: name => ({ origin: 'https://attacker.example', host: 'sike.systems' })[name] };
  assert.equal(requestIsSameOrigin(foreign), false);
  const missing = { get: name => ({ host: 'sike.systems' })[name] };
  assert.equal(requestIsSameOrigin(missing), false);
});

test('production owner sign-in can require a real HTTPS request', () => {
  assert.equal(isSecureRequest({ secure: true, socket: {} }), true);
  assert.equal(isSecureRequest({ secure: false, socket: { encrypted: true } }), true);
  assert.equal(isSecureRequest({ secure: false, socket: {} }), false);
  assert.equal(isSecureRequest({}), false);
});
