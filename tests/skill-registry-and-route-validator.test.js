'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  loadNativeSkillRegistry,
  validateNativeSkillRegistry,
  listSkillsForChannel,
  resolveSkillById,
  isSafeNativeSkillPath,
  parseSkillFrontmatter
} = require('../lib/skill-registry');
const { validateSkillRoute } = require('../lib/skill-route-validator');

test('validates the committed native registry inventory', () => {
  const registry = loadNativeSkillRegistry();
  assert.equal(registry.ok, true, JSON.stringify(registry.errors, null, 2));
  assert.equal(registry.summary.declaredCount, 49);
  assert.equal(registry.summary.loadedCount, 49);

  const counts = Object.fromEntries(['shared', 'sike-systems', 'sike-cinema', 'kane-decoding'].map(scope => [
    scope,
    registry.skills.filter(skill => skill.scope === scope).length
  ]));
  assert.deepEqual(counts, {
    shared: 14,
    'sike-systems': 11,
    'sike-cinema': 14,
    'kane-decoding': 10
  });
});

function makeFixture(t) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-native-skills-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));

  const definitions = [
    { skillId: 'shared.core', scope: 'shared', status: 'DRAFT', version: '1.0.0' },
    { skillId: 'sike-systems.research', scope: 'sike-systems', status: 'TESTED', version: '0.2.0', requires: 'shared.core' },
    { skillId: 'sike-cinema.editor', scope: 'sike-cinema', status: 'APPROVED', version: '1.1.0' },
    { skillId: 'kane-decoding.claim-audit', scope: 'kane-decoding', status: 'ENABLED', version: '2.0.0' },
    { skillId: 'sike-systems.old-tool', scope: 'sike-systems', status: 'DEPRECATED', version: '0.1.0' }
  ];

  const entries = definitions.map(definition => {
    const directoryName = definition.skillId.split('.').slice(1).join('-');
    const relativePath = 'skills/' + definition.scope + '/' + directoryName + '/SKILL.md';
    const absolutePath = path.join(rootDir, ...relativePath.split('/'));
    fs.mkdirSync(path.dirname(absolutePath), { recursive: true });

    const frontmatter = [
      '---',
      'name: ' + definition.skillId,
      'version: ' + definition.version,
      'status: ' + definition.status,
      'scope: ' + definition.scope,
      ...(definition.scope === 'shared' ? [] : ['channel: ' + definition.scope]),
      ...(definition.requires ? ['requires: ' + definition.requires] : []),
      '---',
      '',
      '# Fixture skill',
      ''
    ].join('\n');
    fs.writeFileSync(absolutePath, frontmatter, 'utf8');

    return {
      skill_id: definition.skillId,
      path: relativePath,
      scope: definition.scope,
      channel: definition.scope,
      metadata_source: 'SKILL.md frontmatter'
    };
  });

  const manifest = {
    schema_version: '1.0.0',
    registry_status: 'DRAFT',
    runtime_loader_status: 'NOT_IMPLEMENTED',
    skill_count: entries.length,
    entries
  };
  const manifestPath = path.join(rootDir, 'skills', 'registry', 'native-skills.json');
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  return { rootDir, manifest, registry: loadNativeSkillRegistry({ rootDir }) };
}

test('loads the native manifest and derives lifecycle metadata from SKILL.md', t => {
  const { registry } = makeFixture(t);
  assert.equal(registry.ok, true);
  assert.equal(registry.status, 'VALID');
  assert.equal(registry.summary.declaredCount, 5);
  assert.equal(resolveSkillById(registry, 'sike-systems.research').status, 'TESTED');
  assert.deepEqual(resolveSkillById(registry, 'sike-systems.research').requires, ['shared.core']);
});

test('derives a channel skill scope from its native path when frontmatter omits scope', t => {
  const { rootDir, manifest } = makeFixture(t);
  const relativePath = manifest.entries[1].path;
  const absolutePath = path.join(rootDir, ...relativePath.split('/'));
  const original = fs.readFileSync(absolutePath, 'utf8');
  fs.writeFileSync(absolutePath, original.replace('scope: sike-systems\\n', ''), 'utf8');

  const registry = validateNativeSkillRegistry({ rootDir, manifest });
  assert.equal(registry.ok, true);
  assert.equal(resolveSkillById(registry, 'sike-systems.research').scope, 'sike-systems');
});

test('lists shared skills with the selected channel and excludes other channels', t => {
  const { registry } = makeFixture(t);
  const systems = listSkillsForChannel(registry, 'sike-systems').map(skill => skill.skillId);
  assert.deepEqual(systems.sort(), ['shared.core', 'sike-systems.old-tool', 'sike-systems.research']);
  assert.deepEqual(listSkillsForChannel(registry, 'unknown-channel'), []);
});

test('rejects traversal, external paths and malformed native paths', () => {
  assert.equal(isSafeNativeSkillPath('skills/sike-systems/topic/SKILL.md', 'sike-systems'), true);
  assert.equal(isSafeNativeSkillPath('skills/../outside/SKILL.md', 'sike-systems'), false);
  assert.equal(isSafeNativeSkillPath('skills/external/import/SKILL.md', 'shared'), false);
  assert.equal(isSafeNativeSkillPath('skills/shared/tool/../SKILL.md', 'shared'), false);
  assert.equal(isSafeNativeSkillPath('skills/shared/tool/SKILL.md', 'shared'), true);
});

test('reports duplicate IDs, count mismatches and unsafe manifest paths', t => {
  const { rootDir, manifest } = makeFixture(t);
  const invalid = structuredClone(manifest);
  invalid.entries[1].skill_id = invalid.entries[0].skill_id;
  invalid.entries[2].path = 'skills/../../outside/SKILL.md';
  invalid.skill_count = 99;

  const result = validateNativeSkillRegistry({ rootDir, manifest: invalid });
  assert.equal(result.ok, false);
  const codes = result.errors.map(issue => issue.code);
  assert.ok(codes.includes('DUPLICATE_SKILL_ID'));
  assert.ok(codes.includes('UNSAFE_SKILL_PATH'));
  assert.ok(codes.includes('SKILL_COUNT_MISMATCH'));
});

test('rejects missing skill files and frontmatter scope/channel mismatches', t => {
  const { rootDir, manifest } = makeFixture(t);
  const missing = structuredClone(manifest);
  missing.entries[0].path = 'skills/shared/missing/SKILL.md';
  const missingResult = validateNativeSkillRegistry({ rootDir, manifest: missing });
  assert.ok(missingResult.errors.some(issue => issue.code === 'SKILL_FILE_MISSING'));

  const mismatchRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-scope-mismatch-'));
  t.after(() => fs.rmSync(mismatchRoot, { recursive: true, force: true }));
  const relativePath = 'skills/sike-systems/research/SKILL.md';
  const absolutePath = path.join(mismatchRoot, relativePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, [
    '---',
    'name: wrong-scope',
    'version: 1.0.0',
    'status: DRAFT',
    'scope: sike-cinema',
    'channel: sike-cinema',
    '---',
    ''
  ].join('\n'));
  const mismatchManifest = {
    skill_count: 1,
    entries: [{
      skill_id: 'sike-systems.research',
      path: relativePath,
      scope: 'sike-systems',
      channel: 'sike-systems'
    }]
  };
  const mismatchResult = validateNativeSkillRegistry({ rootDir: mismatchRoot, manifest: mismatchManifest });
  assert.ok(mismatchResult.errors.some(issue => issue.code === 'FRONTMATTER_SCOPE_MISMATCH'));
  assert.ok(mismatchResult.errors.some(issue => issue.code === 'FRONTMATTER_CHANNEL_MISMATCH'));
});

test('blocks manifest paths that resolve outside the repository root', t => {
  const { rootDir } = makeFixture(t);
  const result = validateNativeSkillRegistry({
    rootDir,
    manifestPath: '../outside.json'
  });
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, 'MANIFEST_PATH_OUTSIDE_ROOT');
});

test('parses supported frontmatter scalar fields and dependency strings', () => {
  const parsed = parseSkillFrontmatter([
    '---',
    'name: "Example Skill"',
    'version: 1.2.3',
    'status: DRAFT',
    'scope: shared',
    'requires: shared.alpha, shared.beta',
    '---',
    '# Body'
  ].join('\n'));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.metadata.name, 'Example Skill');
  assert.deepEqual(parsed.requires, ['shared.alpha', 'shared.beta']);
});

test('allows a DRAFT route only as supervised review guidance', t => {
  const { registry } = makeFixture(t);
  const result = validateSkillRoute({
    registry,
    channel: 'sike-systems',
    nodes: ['shared.core', 'sike-systems.research']
  });
  assert.equal(result.status, 'DRAFT_ROUTE');
  assert.equal(result.canPrepareDraft, true);
  assert.equal(result.runtimeExecutable, false);
  assert.equal(result.nodes[0].executionMode, 'DRAFT_REVIEW');
  assert.equal(result.nodes[1].executionMode, 'TESTED_SUPERVISED');
});

test('requires dependencies to appear earlier in the route', t => {
  const { registry } = makeFixture(t);
  const result = validateSkillRoute({
    registry,
    channel: 'sike-systems',
    nodes: ['sike-systems.research', 'shared.core']
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.errors.some(issue => issue.code === 'DEPENDENCY_ORDER_INVALID'));
});

test('blocks cross-channel skills and routes that reuse a skill', t => {
  const { registry } = makeFixture(t);
  const crossChannel = validateSkillRoute({
    registry,
    channel: 'sike-cinema',
    nodes: ['sike-systems.research']
  });
  assert.ok(crossChannel.errors.some(issue => issue.code === 'CHANNEL_SCOPE_VIOLATION'));

  const duplicate = validateSkillRoute({
    registry,
    channel: 'sike-cinema',
    nodes: ['sike-cinema.editor', 'sike-cinema.editor']
  });
  assert.ok(duplicate.errors.some(issue => issue.code === 'DUPLICATE_ROUTE_SKILL'));
});

test('routes approved skills for supervised draft preparation, not runtime execution', t => {
  const { registry } = makeFixture(t);
  const result = validateSkillRoute({
    registry,
    channel: 'sike-cinema',
    nodes: ['sike-cinema.editor']
  });
  assert.equal(result.status, 'READY_FOR_DRAFT');
  assert.equal(result.nodes[0].executionMode, 'APPROVED_SUPERVISED');
  assert.equal(result.runtimeExecutable, false);
});

test('requires an exact runtime version match before an ENABLED_ROUTE is allowed', t => {
  const { registry } = makeFixture(t);
  const blocked = validateSkillRoute({
    registry,
    channel: 'kane-decoding',
    nodes: ['kane-decoding.claim-audit'],
    runtimeEnabledSkills: { 'kane-decoding.claim-audit': '1.9.0' }
  });
  assert.equal(blocked.status, 'BLOCKED');
  assert.ok(blocked.errors.some(issue => issue.code === 'RUNTIME_VERSION_UNVERIFIED'));

  const enabled = validateSkillRoute({
    registry,
    channel: 'kane-decoding',
    nodes: ['kane-decoding.claim-audit'],
    runtimeEnabledSkills: { 'kane-decoding.claim-audit': '2.0.0' }
  });
  assert.equal(enabled.status, 'ENABLED_ROUTE');
  assert.equal(enabled.runtimeExecutable, true);
});

test('blocks deprecated skills, missing channels and invalid registries', t => {
  const { registry } = makeFixture(t);
  const deprecated = validateSkillRoute({
    registry,
    channel: 'sike-systems',
    nodes: ['sike-systems.old-tool']
  });
  assert.equal(deprecated.status, 'BLOCKED');
  assert.ok(deprecated.errors.some(issue => issue.code === 'SKILL_LIFECYCLE_BLOCKED'));

  const noChannel = validateSkillRoute({ registry, nodes: ['shared.core'] });
  assert.equal(noChannel.status, 'BLOCKED');
  assert.ok(noChannel.errors.some(issue => issue.code === 'CHANNEL_REQUIRED'));

  const invalidRegistry = validateSkillRoute({
    registry: { ok: false, skills: [] },
    channel: 'sike-systems',
    nodes: ['shared.core']
  });
  assert.equal(invalidRegistry.status, 'BLOCKED');
});

test('does not accept DRAFT skills when the caller explicitly disallows them', t => {
  const { registry } = makeFixture(t);
  const result = validateSkillRoute({
    registry,
    channel: 'sike-cinema',
    nodes: ['shared.core'],
    allowDraft: false
  });
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.errors.some(issue => issue.code === 'DRAFT_SKILL_NOT_ALLOWED'));
});
