'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const autoStatusPlugin = require('../plugins/autostatus');

// Build a ctx whose delivery goes exclusively through the LID-aware safeSend
// helper, and whose underlying sock.sendMessage is forbidden (so a regression
// that bypasses the handler's LID mechanism fails loudly).
function makeLidCtx(jid) {
    const sent = [];
    const directCalls = { sendMessage: 0 };
    const safeSend = async (content, opts) => { sent.push({ content, opts }); return { id: 'safe' }; };
    const sock = {
        sendMessage: async (...args) => {
            directCalls.sendMessage += 1;
            throw new Error('direct sock.sendMessage must not be used');
        },
    };
    const ctx = { jid, contextInfo: {}, safeSend, command: undefined };
    return { sock, ctx, sent, directCalls };
}

function bareMessage(text) {
    return { message: { conversation: text } };
}

test('.autostatus panel is delivered via safeSend in a LID chat', async t => {
    const { sock, ctx, sent } = makeLidCtx('owner@lid');
    await autoStatusPlugin.run(sock, bareMessage('.autostatus'), [], { ...ctx, command: 'autostatus' });

    assert.equal(sent.length, 1);
    assert.match(sent[0].content.text, /Auto-Status Settings/);
    assert.match(sent[0].content.text, /Auto View:/);
    assert.match(sent[0].content.text, /Auto Like:/);
});

test('.autoview on replies via safeSend and sets the runtime flag', async t => {
    const { sock, ctx, sent } = makeLidCtx('owner@lid');
    await autoStatusPlugin.run(sock, bareMessage('.autoview on'), ['on'], { ...ctx, command: 'autoview' });

    assert.equal(sent.length, 1);
    assert.match(sent[0].content.text, /Auto View: ON/);
    assert.equal(global.autoStatusFlags.seen, true);
});

test('.autoview off replies via safeSend and clears the runtime flag', async t => {
    global.autoStatusFlags = { seen: true, react: true };
    const { sock, ctx, sent } = makeLidCtx('owner@lid');
    await autoStatusPlugin.run(sock, bareMessage('.autoview off'), ['off'], { ...ctx, command: 'autoview' });

    assert.equal(sent.length, 1);
    assert.match(sent[0].content.text, /Auto View: OFF/);
    assert.equal(global.autoStatusFlags.seen, false);
});

test('.autolike on replies via safeSend and sets the runtime flag', async t => {
    const { sock, ctx, sent } = makeLidCtx('owner@lid');
    await autoStatusPlugin.run(sock, bareMessage('.autolike on'), ['on'], { ...ctx, command: 'autolike' });

    assert.equal(sent.length, 1);
    assert.match(sent[0].content.text, /Auto Like: ON/);
    assert.equal(global.autoStatusFlags.react, true);
});

test('.autoreact off replies via safeSend and clears the runtime flag', async t => {
    global.autoStatusFlags = { seen: true, react: true };
    const { sock, ctx, sent } = makeLidCtx('owner@lid');
    await autoStatusPlugin.run(sock, bareMessage('.autoreact off'), ['off'], { ...ctx, command: 'autoreact' });

    assert.equal(sent.length, 1);
    assert.match(sent[0].content.text, /Auto Like: OFF/);
    assert.equal(global.autoStatusFlags.react, false);
});

test('command replies are quoted and never bypass safeSend for LID recipients', async t => {
    const { sock, ctx, sent, directCalls } = makeLidCtx('owner@lid');
    const inbound = bareMessage('.autoview on');
    await autoStatusPlugin.run(sock, inbound, ['on'], { ...ctx, command: 'autoview' });

    assert.equal(sent.length, 1);
    assert.equal(sent[0].opts.quoted, inbound, 'reply should quote the original message');
    assert.equal(directCalls.sendMessage, 0, 'sock.sendMessage must remain unused (LID delivery via safeSend)');
});

test('wrapped/aliased commands still resolve through the dispatcher command name', async t => {
    global.autoStatusFlags = { seen: true, react: false };
    const { sock, ctx, sent } = makeLidCtx('owner@lid');
    const wrapped = { message: { ephemeralMessage: { message: { conversation: '!autoreact on' } } } };
    await autoStatusPlugin.run(sock, wrapped, ['on'], { ...ctx, command: 'autoreact' });

    assert.equal(global.autoStatusFlags.react, true);
    assert.match(sent.at(-1).content.text, /Auto Like: ON/);
});
