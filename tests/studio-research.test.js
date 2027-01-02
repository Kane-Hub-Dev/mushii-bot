'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeResearchUrl, normalizePublicationDate, normalizeResearchSource,
  normalizeSourceStatus
} = require('../lib/studio-research');

test('normalizes public HTTP and HTTPS evidence links', () => {
  assert.equal(normalizeResearchUrl('https://www.example.org/report?id=7'), 'https://www.example.org/report?id=7');
  assert.equal(normalizeResearchUrl('http://archive.example.org/source'), 'http://archive.example.org/source');
});

test('rejects unsafe, malformed and credential-bearing source URLs', () => {
  for (const value of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hello', 'http://localhost/private', 'https://user:pass@example.org/report', 'https://host.local/report']) {
    assert.throws(() => normalizeResearchUrl(value));
  }
});

test('validates dates and evidence metadata with explicit owner-controlled status', () => {
  assert.equal(normalizePublicationDate('2026-12-31'), '2026-12-31');
  assert.equal(normalizePublicationDate(''), null);
  assert.throws(() => normalizePublicationDate('2026-02-30'), /valid calendar date/);
  assert.throws(() => normalizePublicationDate('31/12/2026'), /YYYY-MM-DD/);
  assert.equal(normalizeSourceStatus('verified'), 'VERIFIED');
  assert.throws(() => normalizeSourceStatus('AUTO_VERIFIED'), /Choose/);
});

test('normalizes a complete source record and caps untrusted user fields', () => {
  assert.deepEqual(normalizeResearchSource({
    title:'World Bank global shipping report',
    sourceUrl:'https://www.worldbank.org/research',
    publisher:'World Bank',
    publicationDate:'2026-11-15',
    evidenceType:'PRIMARY',
    claimNote:'Supports the reported trade flow context.'
  }), {
    title:'World Bank global shipping report',
    sourceUrl:'https://www.worldbank.org/research',
    publisher:'World Bank',
    publicationDate:'2026-11-15',
    evidenceType:'PRIMARY',
    claimNote:'Supports the reported trade flow context.'
  });
  assert.throws(() => normalizeResearchSource({ title:'', sourceUrl:'https://example.org' }), /Source title is required/);
});
