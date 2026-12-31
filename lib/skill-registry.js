'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_MANIFEST_PATH = path.join('skills', 'registry', 'native-skills.json');
const VALID_SCOPES = new Set(['shared', 'sike-systems', 'sike-cinema', 'kane-decoding']);
const VALID_CHANNELS = new Set(['sike-systems', 'sike-cinema', 'kane-decoding']);
const VALID_LIFECYCLE_STATES = new Set(['DRAFT', 'TESTED', 'APPROVED', 'ENABLED', 'DEPRECATED']);

function makeIssue(code, message, details = {}) {
  return { code, message, ...details };
}

function parseScalar(rawValue) {
  const value = rawValue.trim();
  if (!value) return '';
  if (value.startsWith('"') && value.endsWith('"')) {
    try { return JSON.parse(value); } catch { return value.slice(1, -1); }
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value === 'null' || value === '~') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

function normalizeRequirements(value) {
  if (Array.isArray(value)) {
    return [...new Set(value.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean))];
  }
  if (typeof value !== 'string' || !value.trim()) return [];
  return [...new Set(value.split(',').map(item => item.trim()).filter(Boolean))];
}

function parseSkillFrontmatter(content) {
  if (typeof content !== 'string') return { ok: false, error: 'SKILL_CONTENT_NOT_TEXT' };

  const normalized = content.replace(/^\uFEFF/, '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(normalized);
  if (!match) return { ok: false, error: 'FRONTMATTER_MISSING' };

  const metadata = {};
  const duplicateKeys = [];
  for (const line of match[1].split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || line.startsWith(' ') || line.startsWith('\t')) continue;

    const separator = line.indexOf(':');
    if (separator < 1) continue;

    const key = line.slice(0, separator).trim();
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key)) continue;
    if (Object.prototype.hasOwnProperty.call(metadata, key)) {
      duplicateKeys.push(key);
      continue;
    }
    metadata[key] = parseScalar(line.slice(separator + 1));
  }

  return { ok: true, metadata, duplicateKeys, requires: normalizeRequirements(metadata.requires) };
}

function isSafeNativeSkillPath(relativePath, scope) {
  if (typeof relativePath !== 'string' || typeof scope !== 'string') return false;
  if (!VALID_SCOPES.has(scope) || relativePath.includes('\\') || relativePath.includes('\0')) return false;

  const segments = relativePath.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) return false;
  if (segments.length !== 4 || segments[0] !== 'skills' || segments[1] !== scope || segments[3] !== 'SKILL.md') return false;
  if (segments[1] === 'external' || relativePath.startsWith('skills/external/')) return false;
  return path.posix.normalize(relativePath) === relativePath;
}

function failedRegistry(errors, manifest = null, warnings = []) {
  return {
    ok: false,
    status: 'INVALID',
    manifest,
    skills: [],
    errors,
    warnings,
    summary: { declaredCount: manifest?.skill_count ?? null, loadedCount: 0 }
  };
}

function validateNativeSkillRegistry({ rootDir = path.resolve(__dirname, '..'), manifest, manifestPath = DEFAULT_MANIFEST_PATH } = {}) {
  const errors = [];
  const warnings = [];
  const absoluteRoot = path.resolve(rootDir);
  let parsedManifest = manifest;

  if (!parsedManifest) {
    const absoluteManifestPath = path.resolve(absoluteRoot, manifestPath);
    const relativeManifest = path.relative(absoluteRoot, absoluteManifestPath);
    if (relativeManifest.startsWith('..') || path.isAbsolute(relativeManifest)) {
      return failedRegistry([makeIssue('MANIFEST_PATH_OUTSIDE_ROOT', 'Manifest path must stay inside the repository root.')]);
    }
    try {
      parsedManifest = JSON.parse(fs.readFileSync(absoluteManifestPath, 'utf8'));
    } catch (error) {
      return failedRegistry([makeIssue(
        'MANIFEST_READ_FAILED',
        'The native skill manifest could not be read or parsed.',
        { detail: error.code || 'INVALID_JSON' }
      )]);
    }
  }

  if (!parsedManifest || typeof parsedManifest !== 'object' || Array.isArray(parsedManifest)) {
    return failedRegistry([makeIssue('MANIFEST_INVALID', 'Manifest must be a JSON object.')]);
  }
  if (!Array.isArray(parsedManifest.entries)) {
    errors.push(makeIssue('ENTRIES_INVALID', 'Manifest entries must be an array.'));
    return failedRegistry(errors, parsedManifest, warnings);
  }
  if (Number.isSafeInteger(parsedManifest.skill_count) && parsedManifest.skill_count !== parsedManifest.entries.length) {
    errors.push(makeIssue('SKILL_COUNT_MISMATCH', 'Manifest skill_count does not match entries.length.'));
  }

  const seenIds = new Set();
  const seenPaths = new Set();
  const skills = [];
  let realRoot;
  try {
    realRoot = fs.realpathSync(absoluteRoot);
  } catch {
    return failedRegistry([makeIssue('REPOSITORY_ROOT_MISSING', 'Repository root does not exist.')], parsedManifest, warnings);
  }

  for (let index = 0; index < parsedManifest.entries.length; index++) {
    const entry = parsedManifest.entries[index];
    const entryDetails = { entryIndex: index };
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(makeIssue('ENTRY_INVALID', 'Each registry entry must be an object.', entryDetails));
      continue;
    }

    const skillId = typeof entry.skill_id === 'string' ? entry.skill_id.trim() : '';
    const relativePath = entry.path;
    const scope = entry.scope;
    const channel = entry.channel;

    if (!skillId) {
      errors.push(makeIssue('SKILL_ID_MISSING', 'Registry entry has no skill_id.', entryDetails));
      continue;
    }
    if (seenIds.has(skillId)) {
      errors.push(makeIssue('DUPLICATE_SKILL_ID', 'Registry contains a duplicate skill_id.', { skillId }));
      continue;
    }
    seenIds.add(skillId);

    if (typeof relativePath === 'string' && seenPaths.has(relativePath)) {
      errors.push(makeIssue('DUPLICATE_SKILL_PATH', 'Registry contains a duplicate skill path.', { skillId, path: relativePath }));
      continue;
    }
    if (typeof relativePath === 'string') seenPaths.add(relativePath);

    if (!isSafeNativeSkillPath(relativePath, scope)) {
      errors.push(makeIssue('UNSAFE_SKILL_PATH', 'Skill path must point to a SKILL.md inside its declared native scope.', { skillId, path: relativePath }));
      continue;
    }

    const expectedChannel = scope === 'shared' ? 'shared' : scope;
    if (channel !== expectedChannel) {
      errors.push(makeIssue('MANIFEST_CHANNEL_MISMATCH', 'Manifest channel must match the declared scope.', {
        skillId, expectedChannel, actualChannel: channel
      }));
      continue;
    }

    const absoluteSkillPath = path.resolve(realRoot, ...relativePath.split('/'));
    const relativeToRoot = path.relative(realRoot, absoluteSkillPath);
    if (relativeToRoot.startsWith('..') || path.isAbsolute(relativeToRoot)) {
      errors.push(makeIssue('SKILL_PATH_OUTSIDE_ROOT', 'Resolved skill path escapes the repository root.', { skillId, path: relativePath }));
      continue;
    }

    let realSkillPath;
    let skillContent;
    try {
      realSkillPath = fs.realpathSync(absoluteSkillPath);
      const realRelative = path.relative(realRoot, realSkillPath);
      if (realRelative.startsWith('..') || path.isAbsolute(realRelative)) {
        errors.push(makeIssue('SKILL_SYMLINK_OUTSIDE_ROOT', 'Skill file resolves outside the repository root.', { skillId, path: relativePath }));
        continue;
      }
      if (realRelative.split(path.sep).join('/') !== relativePath) {
        errors.push(makeIssue('SKILL_PATH_SYMLINK_MISMATCH', 'Native skill files cannot be redirected through symbolic links.', { skillId, path: relativePath }));
        continue;
      }
      skillContent = fs.readFileSync(realSkillPath, 'utf8');
    } catch (error) {
      errors.push(makeIssue('SKILL_FILE_MISSING', 'Registry points to a skill file that cannot be read.', {
        skillId, path: relativePath, detail: error.code || 'READ_FAILED'
      }));
      continue;
    }

    const parsed = parseSkillFrontmatter(skillContent);
    if (!parsed.ok) {
      errors.push(makeIssue(parsed.error, 'Skill file must start with valid YAML-style frontmatter.', { skillId, path: relativePath }));
      continue;
    }
    if (parsed.duplicateKeys.length) {
      errors.push(makeIssue('DUPLICATE_FRONTMATTER_KEY', 'Skill frontmatter contains duplicate keys.', {
        skillId, path: relativePath, keys: parsed.duplicateKeys
      }));
    }

    const metadata = parsed.metadata;
    for (const requiredKey of ['name', 'version', 'status', 'scope']) {
      if (typeof metadata[requiredKey] !== 'string' || !metadata[requiredKey].trim()) {
        errors.push(makeIssue('FRONTMATTER_FIELD_MISSING', 'Skill frontmatter requires ' + requiredKey + '.', {
          skillId, path: relativePath, field: requiredKey
        }));
      }
    }

    const status = typeof metadata.status === 'string' ? metadata.status.trim().toUpperCase() : '';
    if (status && !VALID_LIFECYCLE_STATES.has(status)) {
      errors.push(makeIssue('LIFECYCLE_STATUS_INVALID', 'Skill lifecycle status is not supported.', { skillId, path: relativePath, status }));
    }
    if (metadata.scope && metadata.scope !== scope) {
      errors.push(makeIssue('FRONTMATTER_SCOPE_MISMATCH', 'Skill frontmatter scope does not match its registry entry.', {
        skillId, path: relativePath, expectedScope: scope, actualScope: metadata.scope
      }));
    }
    if (metadata.channel && metadata.channel !== channel) {
      errors.push(makeIssue('FRONTMATTER_CHANNEL_MISMATCH', 'Skill frontmatter channel does not match its registry entry.', {
        skillId, path: relativePath, expectedChannel: channel, actualChannel: metadata.channel
      }));
    }
    if (scope !== 'shared' && metadata.channel !== channel) {
      errors.push(makeIssue('CHANNEL_METADATA_REQUIRED', 'Channel-specific skills must declare their channel in frontmatter.', {
        skillId, path: relativePath, expectedChannel: channel
      }));
    }

    skills.push({
      skillId,
      path: relativePath,
      scope,
      channel,
      name: typeof metadata.name === 'string' ? metadata.name : '',
      version: typeof metadata.version === 'string' ? metadata.version : '',
      status,
      requires: parsed.requires
    });
  }

  if (parsedManifest.entries.length === 0) warnings.push(makeIssue('EMPTY_REGISTRY', 'The native skill registry contains no entries.'));
  const ok = errors.length === 0;
  return {
    ok,
    status: ok ? 'VALID' : 'INVALID',
    manifest: parsedManifest,
    skills,
    errors,
    warnings,
    summary: {
      declaredCount: parsedManifest.skill_count ?? parsedManifest.entries.length,
      loadedCount: skills.length,
      validCount: ok ? skills.length : null
    }
  };
}

function loadNativeSkillRegistry(options = {}) {
  return validateNativeSkillRegistry(options);
}

function listSkillsForChannel(registry, channel) {
  if (!registry?.ok || !VALID_CHANNELS.has(channel)) return [];
  return registry.skills.filter(skill => skill.scope === 'shared' || skill.channel === channel);
}

function resolveSkillById(registry, skillId) {
  if (!registry?.ok || typeof skillId !== 'string') return null;
  return registry.skills.find(skill => skill.skillId === skillId) || null;
}

module.exports = {
  VALID_SCOPES,
  VALID_CHANNELS,
  VALID_LIFECYCLE_STATES,
  parseSkillFrontmatter,
  isSafeNativeSkillPath,
  validateNativeSkillRegistry,
  loadNativeSkillRegistry,
  listSkillsForChannel,
  resolveSkillById
};
