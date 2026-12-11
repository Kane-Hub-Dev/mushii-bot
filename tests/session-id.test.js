'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const zlib = require('node:zlib');
const {
    SESSION_PREFIX,
    createSessionId,
    decodeSessionId,
    restoreSessionId
} = require('../lib/session-id');

function tempDir(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-session-test-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return dir;
}

test('exports and restores the complete multi-file WhatsApp auth state', t => {
    const source = tempDir(t);
    const target = path.join(tempDir(t), 'restored');
    const creds = { registered: true, me: { id: '250788000000@s.whatsapp.net' } };
    const key = { keyData: 'test-signal-key' };
    fs.writeFileSync(path.join(source, 'creds.json'), JSON.stringify(creds));
    fs.writeFileSync(path.join(source, 'pre-key-1.json'), JSON.stringify(key));
    fs.writeFileSync(path.join(source, 'app-state-sync-key-abc.json'), JSON.stringify({ value: 1 }));

    const sessionId = createSessionId(source);
    assert.ok(sessionId.startsWith(SESSION_PREFIX));
    assert.equal(sessionId.includes('test-signal-key'), false);

    const result = restoreSessionId(sessionId, target);
    assert.deepEqual(result, { restored: true, fileCount: 3 });
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(target, 'creds.json'), 'utf8')), creds);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(target, 'pre-key-1.json'), 'utf8')), key);
    assert.equal(decodeSessionId(sessionId).length, 3);
});

test('does not overwrite an existing local WhatsApp session', t => {
    const source = tempDir(t);
    const target = tempDir(t);
    fs.writeFileSync(path.join(source, 'creds.json'), JSON.stringify({ registered: true }));
    fs.writeFileSync(path.join(target, 'creds.json'), JSON.stringify({ registered: true, existing: true }));

    const result = restoreSessionId(createSessionId(source), target);
    assert.deepEqual(result, { restored: false, reason: 'existing-session' });
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(target, 'creds.json'), 'utf8')), {
        registered: true,
        existing: true
    });
});

test('does not merge imported auth files into a non-empty incomplete directory', t => {
    const source = tempDir(t);
    const target = tempDir(t);
    fs.writeFileSync(path.join(source, 'creds.json'), JSON.stringify({ registered: true }));
    fs.writeFileSync(path.join(target, 'pre-key-1.json'), JSON.stringify({ existing: true }));

    assert.deepEqual(restoreSessionId(createSessionId(source), target), {
        restored: false,
        reason: 'existing-auth-files'
    });
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(target, 'pre-key-1.json'), 'utf8')), {
        existing: true
    });
    assert.equal(fs.existsSync(path.join(target, 'creds.json')), false);
});

test('rejects invalid prefixes, corrupt data, and missing credential files', () => {
    assert.throws(() => decodeSessionId('Silva~abc'), /prefix/i);
    assert.throws(() => decodeSessionId('MUSHII~not-a-session'), /read|archive/i);
});

test('rejects corrupt auth JSON inside a syntactically valid archive', () => {
    const archive = {
        format: 'MUSHII_SESSION',
        version: 1,
        files: [
            { name: 'creds.json', data: Buffer.from('{}').toString('base64') },
            { name: 'pre-key-1.json', data: Buffer.from('{').toString('base64') }
        ]
    };
    const id = SESSION_PREFIX + zlib.gzipSync(Buffer.from(JSON.stringify(archive))).toString('base64url');
    assert.throws(() => decodeSessionId(id), /invalid JSON auth data/i);
});
