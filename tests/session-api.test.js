'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createSessionApi } = require('../lib/session-api');

const token = 'a'.repeat(48);

function response() {
    return {
        statusCode: 200,
        headers: {},
        status(code) { this.statusCode = code; return this; },
        set(name, value) { this.headers[name] = value; return this; },
        json(body) { this.body = body; return this; }
    };
}

function request(address, auth, body) {
    return {
        ip: address,
        body,
        get(name) { return name.toLowerCase() === 'authorization' ? auth : undefined; }
    };
}

test('session API requires a long bearer token and limits repeated failures', () => {
    let time = 10_000;
    const api = createSessionApi({
        getToken: () => token,
        getState: () => ({ phase: 'awaiting_qr', pairingCode: 'ABCD-EFGH' }),
        getSocket: () => null,
        getAuthState: () => null,
        now: () => time
    });

    for (let attempt = 0; attempt < 5; attempt++) {
        const res = response();
        api.authorize(request('client-a', 'Bearer wrong', {}), res, () => assert.fail('must reject'));
        assert.equal(res.statusCode, attempt === 4 ? 429 : 401);
    }

    const res = response();
    api.authorize(request('client-a', `Bearer ${token}`, {}), res, () => assert.fail('must throttle'));
    assert.equal(res.statusCode, 429);

    time += 5 * 60 * 1000;
    let authorized = false;
    api.authorize(request('client-a', `Bearer ${token}`, {}), response(), () => { authorized = true; });
    assert.equal(authorized, true);
});

test('session status is private and not cacheable', () => {
    const api = createSessionApi({
        getToken: () => token,
        getState: () => ({ phase: 'connected', accountNumber: '250788123456' }),
        getSocket: () => null,
        getAuthState: () => null
    });
    const res = response();

    api.status(request('client-a', `Bearer ${token}`), res);

    assert.equal(res.headers['Cache-Control'], 'no-store, private');
    assert.equal(res.headers.Pragma, 'no-cache');
    assert.deepEqual(res.body, { phase: 'connected', accountNumber: '250788123456' });
});

test('pairing validates the phone and uses the actual Baileys socket', async () => {
    let pairedNumber;
    const state = { phase: 'awaiting_qr', pairingCode: null, pairingNumber: null, error: null };
    const socket = {
        requestPairingCode: async number => {
            pairedNumber = number;
            return 'ABCD1234';
        }
    };
    let time = 10_000;
    const logs = [];
    const api = createSessionApi({
        getToken: () => token,
        getState: () => state,
        getSocket: () => socket,
        getAuthState: () => ({ creds: { registered: false } }),
        log: message => logs.push(message),
        now: () => time
    });

    state.phase = 'starting';
    const notReady = response();
    await api.pair(request('client-a', `Bearer ${token}`, { phoneNumber: '250788123456' }), notReady);
    assert.equal(notReady.statusCode, 503);
    assert.equal(pairedNumber, undefined);
    state.phase = 'awaiting_qr';

    const invalid = response();
    await api.pair(request('client-a', `Bearer ${token}`, { phoneNumber: 'abc250788123456' }), invalid);
    assert.equal(invalid.statusCode, 400);
    assert.equal(pairedNumber, undefined);

    const success = response();
    await api.pair(request('client-a', `Bearer ${token}`, { phoneNumber: '+250 788 123 456' }), success);
    assert.equal(success.statusCode, 200);
    assert.equal(pairedNumber, '250788123456');
    assert.deepEqual(success.body, { code: 'ABCD-1234' });
    assert.equal(state.pairingNumber, '250788123456');
    assert.doesNotMatch(logs.join('\n'), /ABCD1234|250788123456/);

    const limited = response();
    await api.pair(request('client-a', `Bearer ${token}`, { phoneNumber: '250788123456' }), limited);
    assert.equal(limited.statusCode, 429);
});
