'use strict';

const CHANNELS = Object.freeze({
  'sike-systems': {
    label: 'SIKE Systems',
    formats: ['DOCUMENTARY', 'SYSTEMS_EXPLAINER', 'INVESTIGATION'],
    defaultFormat: 'DOCUMENTARY'
  },
  'sike-cinema': {
    label: 'SIKE Cinema',
    formats: ['ORIGINAL_SHORT_FILM', 'CINEMATIC_FICTION', 'SERIAL_STORY'],
    defaultFormat: 'ORIGINAL_SHORT_FILM'
  },
  'kane-decoding': {
    label: 'KANE DECODING',
    formats: ['FLAT_2D_EXPLAINER', 'FINANCIAL_LITERACY', 'FINANCIAL_DIAGRAM'],
    defaultFormat: 'FLAT_2D_EXPLAINER'
  }
});

const IDEA_STATUSES = Object.freeze(['INBOX', 'SHORTLISTED', 'RESEARCHING', 'SELECTED', 'REJECTED', 'ARCHIVED', 'PROJECT_CREATED']);

function cleanText(value, field, max, required = false) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw new TypeError(field + ' must be text.');
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();
  if (required && !cleaned) throw new Error(field + ' is required.');
  if (cleaned.length > max) throw new Error(field + ' must be ' + max + ' characters or fewer.');
  return cleaned;
}

function normalizeChannel(value) {
  const channel = String(value || '').trim().toLowerCase();
  if (!Object.hasOwn(CHANNELS, channel)) throw new Error('Choose SIKE Systems, SIKE Cinema or KANE DECODING.');
  return channel;
}

function normalizeIdeaInput(input = {}, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Idea data must be an object.');
  const result = {};
  if (!partial || Object.hasOwn(input, 'channelId')) result.channelId = normalizeChannel(input.channelId);
  if (!partial || Object.hasOwn(input, 'title')) result.title = cleanText(input.title, 'Idea title', 160, true);
  if (!partial || Object.hasOwn(input, 'premise')) result.premise = cleanText(input.premise, 'Idea premise', 2400, false);
  if (!partial || Object.hasOwn(input, 'hook')) result.hook = cleanText(input.hook, 'Audience hook', 800, false);
  if (!partial || Object.hasOwn(input, 'audienceValue')) result.audienceValue = cleanText(input.audienceValue, 'Audience value', 1000, false);

  if (!partial || Object.hasOwn(input, 'format')) {
    const channel = result.channelId || normalizeChannel(input.channelId);
    const definition = CHANNELS[channel];
    const format = String(input.format || definition.defaultFormat).toUpperCase();
    if (!definition.formats.includes(format)) {
      if (channel === 'kane-decoding') throw new Error('KANE DECODING ideas must use a flat 2D finance-explainer format.');
      throw new Error('Choose a format that belongs to the selected channel.');
    }
    result.format = format;
  }
  if (result.channelId === 'kane-decoding' && result.format && result.format.startsWith('2.5D')) {
    throw new Error('KANE DECODING uses flat 2D visuals by default.');
  }
  return result;
}

function normalizeIdeaStatus(value) {
  const status = String(value || '').trim().toUpperCase();
  if (!IDEA_STATUSES.includes(status)) throw new Error('Choose a valid idea status.');
  return status;
}

module.exports = { CHANNELS, IDEA_STATUSES, cleanText, normalizeChannel, normalizeIdeaInput, normalizeIdeaStatus };
