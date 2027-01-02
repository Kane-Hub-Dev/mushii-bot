'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CHANNELS, normalizeIdeaInput, normalizeIdeaStatus, normalizeChannel } = require('../lib/studio-ideas');

test('requires a distinct creative channel and defaults to its correct format', () => {
  assert.equal(normalizeIdeaInput({ channelId:'sike-systems', title:'How a port works' }).format, 'DOCUMENTARY');
  assert.equal(normalizeIdeaInput({ channelId:'sike-cinema', title:'The Last Signal' }).format, 'ORIGINAL_SHORT_FILM');
  assert.equal(normalizeIdeaInput({ channelId:'kane-decoding', title:'How compound interest works' }).format, 'FLAT_2D_EXPLAINER');
  assert.throws(() => normalizeChannel('shared'), /Choose SIKE Systems/);
});

test('prevents channel-format mixing and keeps KANE DECODING flat 2D', () => {
  assert.throws(() => normalizeIdeaInput({ channelId:'kane-decoding', title:'Finance film', format:'CINEMATIC_FICTION' }), /flat 2D/);
  assert.throws(() => normalizeIdeaInput({ channelId:'sike-systems', title:'Port film', format:'FINANCIAL_DIAGRAM' }), /belongs to the selected channel/);
  assert.ok(CHANNELS['kane-decoding'].formats.every(format => !format.includes('2.5D')));
});

test('normalizes idea fields, supports partial edits, and rejects oversized or blank titles', () => {
  const idea = normalizeIdeaInput({
    channelId:'sike-systems',
    title:'Undersea cables',
    premise:'Explain how undersea fibre connects continents.',
    hook:'The internet crosses oceans through physical cables.',
    audienceValue:'Show the infrastructure beneath everyday connectivity.'
  });
  assert.equal(idea.format, 'DOCUMENTARY');
  assert.equal(idea.premise, 'Explain how undersea fibre connects continents.');
  assert.deepEqual(normalizeIdeaInput({ title:'Reframe the story' }, true), { title:'Reframe the story' });
  assert.throws(() => normalizeIdeaInput({ channelId:'sike-systems', title:' ' }), /Idea title is required/);
  assert.throws(() => normalizeIdeaInput({ channelId:'sike-systems', title:'x'.repeat(161) }), /160 characters/);
});

test('uses owner-controlled idea statuses and blocks direct project-created status as a new idea status?', () => {
  assert.equal(normalizeIdeaStatus('shortlisted'), 'SHORTLISTED');
  assert.equal(normalizeIdeaStatus('selected'), 'SELECTED');
  assert.throws(() => normalizeIdeaStatus('AUTO_APPROVED'), /valid idea status/);
});
