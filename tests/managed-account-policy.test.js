'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isManagedAccountPluginAllowed } = require('../lib/managed-account-policy');

test('allows only commands from explicitly reviewed stateless plugin files', () => {
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'menu.js' }, 'menu'), true);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'math-tools.js' }, 'sqrt'), true);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'text-tools.js' }, 'reverse'), true);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'owner.js' }, 'menu'), false);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'autostatus.js' }, 'autostatus'), false);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'menu.js' }, 'owner'), false);
});

test('rejects plugins without source-file metadata and unknown commands', () => {
    assert.equal(isManagedAccountPluginAllowed({ commands: ['ping'] }, 'ping'), false);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'ping.js' }, 'eval'), false);
});

test('allows only the reviewed Agent v2 entrypoint, not legacy AI routers', () => {
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'agent-v2.js' }, 'mushii'), true);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'agent-v2.js' }, 'autopilot'), true);
    assert.equal(isManagedAccountPluginAllowed({ __mushiiSourceFile: 'legacy-agent.js' }, 'mushii'), false);
});
