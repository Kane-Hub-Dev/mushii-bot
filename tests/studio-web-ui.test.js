'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('private Studio page has syntactically valid browser JavaScript and no external script dependency', () => {
  const html = fs.readFileSync(require.resolve('../smm/studio.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1, 'expected one inline application script');
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'Studio must not pull executable scripts from external hosts');
  assert.doesNotMatch(html, /<form[^>]+action=["']https?:/i, 'private forms must not post credentials to external hosts');
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /id="loginForm"/);
  assert.match(html, /id="projectForm"/);
  assert.match(html, /Africa\/Kigali/);
  new vm.Script(scripts[0][1], { filename: 'smm/studio.html:inline-script' });
});
