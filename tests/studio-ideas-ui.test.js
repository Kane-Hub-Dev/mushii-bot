'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('private Idea Discovery page contains the three isolated channels and owner approval gate', () => {
  const html = fs.readFileSync(require.resolve('../smm/ideas.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /SIKE Systems/);
  assert.match(html, /SIKE Cinema/);
  assert.match(html, /KANE DECODING/);
  assert.match(html, /FLAT_2D_EXPLAINER/);
  assert.match(html, /Create project/);
  assert.match(html, /SELECTED/);
  assert.match(html, /PRIVATE IDEA DISCOVERY/);
  assert.match(html, /\/ideas/);
  new vm.Script(scripts[0][1], { filename:'smm/ideas.html:inline-script' });
});
