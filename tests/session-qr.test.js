'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createSessionQrRenderer } = require('../lib/session-qr');
function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}
test('delayed QR render cannot restore a QR after WhatsApp connects', async () => {
    const pending = deferred(), state = { phase: 'starting', qrDataUrl: null, error: null };
    const renderer = createSessionQrRenderer({ state, toDataUrl: () => pending.promise });
    const render = renderer.render('old');
    renderer.invalidate();
    state.phase = 'connected';
    pending.resolve('data:image/png;base64,old');
    assert.equal(await render, false);
    assert.equal(state.qrDataUrl, null);
    assert.equal(state.phase, 'connected');
});
test('only newest QR render may update the session page', async () => {
    const first = deferred(), second = deferred(), state = { phase: 'starting', qrDataUrl: null, error: null };
    const renderer = createSessionQrRenderer({ state, toDataUrl: qr => qr === 'first' ? first.promise : second.promise });
    const firstRender = renderer.render('first'), secondRender = renderer.render('second');
    second.resolve('data:image/png;base64,second');
    assert.equal(await secondRender, true);
    first.resolve('data:image/png;base64,first');
    assert.equal(await firstRender, false);
    assert.equal(state.qrDataUrl, 'data:image/png;base64,second');
});
test('stale QR errors do not overwrite connected page state', async () => {
    const pending = deferred(), state = { phase: 'starting', qrDataUrl: null, error: null };
    const renderer = createSessionQrRenderer({ state, toDataUrl: () => pending.promise });
    const render = renderer.render('old');
    renderer.invalidate();
    state.phase = 'connected';
    pending.reject(new Error('stale'));
    assert.equal(await render, false);
    assert.equal(state.error, null);
});
