'use strict';

const SOURCE_TYPES = Object.freeze(['PRIMARY', 'SECONDARY', 'DATASET', 'OTHER']);
const SOURCE_STATUSES = Object.freeze(['UNVERIFIED', 'VERIFIED', 'DISPUTED', 'ARCHIVED']);

function cleanText(value, field, max, required = false) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw new TypeError(field + ' must be text.');
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();
  if (required && !cleaned) throw new Error(field + ' is required.');
  if (cleaned.length > max) throw new Error(field + ' must be ' + max + ' characters or fewer.');
  return cleaned;
}

function normalizeResearchUrl(value) {
  const input = cleanText(value, 'Source URL', 2048, true);
  let parsed;
  try { parsed = new URL(input); }
  catch { throw new Error('Enter a complete source URL starting with https:// or http://.'); }
  if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error('Source URL must be a public HTTP or HTTPS link without embedded credentials.');
  }
  if (parsed.hostname === 'localhost' || parsed.hostname.endsWith('.localhost') ||
      parsed.hostname.endsWith('.local') || parsed.hostname === '0.0.0.0') {
    throw new Error('Local or private-network source URLs are not accepted.');
  }
  return parsed.toString();
}

function normalizePublicationDate(value) {
  const date = cleanText(value, 'Publication date', 10, false);
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Publication date must use YYYY-MM-DD.');
  const parsed = new Date(date + 'T00:00:00.000Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Publication date is not a valid calendar date.');
  }
  return date;
}

function normalizeSourceType(value) {
  const type = String(value || 'OTHER').toUpperCase();
  if (!SOURCE_TYPES.includes(type)) throw new Error('Choose PRIMARY, SECONDARY, DATASET or OTHER as the evidence type.');
  return type;
}

function normalizeSourceStatus(value) {
  const status = String(value || 'UNVERIFIED').toUpperCase();
  if (!SOURCE_STATUSES.includes(status)) throw new Error('Choose UNVERIFIED, VERIFIED, DISPUTED or ARCHIVED as the source status.');
  return status;
}

function normalizeResearchSource(input = {}) {
  return {
    title: cleanText(input.title, 'Source title', 240, true),
    sourceUrl: normalizeResearchUrl(input.sourceUrl),
    publisher: cleanText(input.publisher, 'Publisher', 160, false),
    publicationDate: normalizePublicationDate(input.publicationDate),
    evidenceType: normalizeSourceType(input.evidenceType),
    claimNote: cleanText(input.claimNote, 'Claim note', 4000, false)
  };
}

module.exports = {
  SOURCE_TYPES,
  SOURCE_STATUSES,
  cleanText,
  normalizeResearchUrl,
  normalizePublicationDate,
  normalizeSourceType,
  normalizeSourceStatus,
  normalizeResearchSource
};
