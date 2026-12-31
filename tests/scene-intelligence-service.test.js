'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createSceneIntelligenceService,
  createPrivateSceneIntelligenceService
} = require('../lib/scene-intelligence-service');

const cues = [
  { id: 'CUE-001', startMs: 0, endMs: 1000, text: 'The port connects ships to the rail network.' },
  { id: 'CUE-002', startMs: 1000, endMs: 2000, text: 'Cargo then moves inland.' },
  { id: 'CUE-003', startMs: 2200, endMs: 3200, text: 'This final connection changes delivery options.' }
];

function validPlan() {
  return {
    channel_id: 'sike-systems',
    project_id: 'project-001',
    scenes: [
      {
        scene_id: 'SC-001',
        title: 'Port-to-rail connection',
        cue_ids: ['CUE-001', 'CUE-002'],
        visual_purpose: 'EXPLAIN',
        viewer_takeaway: 'The port connects maritime cargo to inland rail.',
        visual_concept: 'A labelled schematic traces the connection.',
        shots: [{
          shot_id: 'SH-001',
          cue_ids: ['CUE-001', 'CUE-002'],
          production_method: 'DIAGRAM',
          visual_action: 'A route line connects quay to rail.',
          prompt: 'Create a clean port-to-rail schematic.',
          is_illustrative: false,
          visual_label: '',
          evidence_refs: ['EV-01'],
          data_refs: [],
          continuity_refs: [],
          overlay_text: [],
          is_hypothetical: false,
          must_not_imply: [],
          fallback: 'Use a static diagram.'
        }]
      },
      {
        scene_id: 'SC-002',
        title: 'Delivery options',
        cue_ids: ['CUE-003'],
        visual_purpose: 'COMPARE',
        viewer_takeaway: 'The connection can change delivery options.',
        visual_concept: 'A conceptual logistics illustration shows alternative paths.',
        shots: [{
          shot_id: 'SH-002',
          cue_ids: ['CUE-003'],
          production_method: 'CINEMATIC_AI_VIDEO',
          visual_action: 'A stylized cargo journey moves inland.',
          prompt: 'Create a conceptual logistics sequence without identifiable facilities.',
          is_illustrative: true,
          visual_label: 'Illustrative reconstruction',
          evidence_refs: [],
          data_refs: [],
          continuity_refs: [],
          overlay_text: [],
          is_hypothetical: false,
          must_not_imply: ['Do not imply a named route.'],
          fallback: 'Use a neutral route animation.'
        }]
      }
    ]
  };
}

function baseInput() {
  return {
    channelId: 'sike-systems',
    projectId: 'project-001',
    deliverableId: 'video-001',
    scriptVersion: 'script-v03',
    srtVersion: 'v001',
    projectContextVersion: 'context-v002',
    cues,
    approvedScriptText: cues.map(cue => cue.text).join(' '),
    evidenceReferences: ['EV-01']
  };
}

test('returns the prepared prompt without making a model call when no provider is configured', async () => {
  const result = await createSceneIntelligenceService().generateDraft(baseInput());
  assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
  assert.equal(result.providerCallPerformed, false);
  assert.equal(result.preparedPrompt.providerCallPerformed, false);
  assert.match(result.message, /No model request was made/);
});

test('uses only the injected scene-intelligence adapter and saves a pending draft', async () => {
  let request = null, saved = null;
  const service = createSceneIntelligenceService({
    generate: async input => {
      request = input;
      return {
        provider: 'openai',
        model: 'configured-model',
        requestId: 'req-001',
        usage: { input_tokens: 100, output_tokens: 200, unexpected_secret_field: 'must not persist' },
        output: validPlan()
      };
    },
    saveDraft: async draft => {
      saved = draft;
      return { version: 'scene-v001' };
    },
    now: () => new Date('2026-12-31T10:00:00.000Z')
  });
  const result = await service.generateDraft(baseInput());
  assert.equal(request.task, 'scene-intelligence');
  assert.equal(request.purpose, 'visual-scene-planning');
  assert.ok(request.prohibitedActions.includes('tts'));
  assert.equal(result.status, 'DRAFT_FOR_CREATOR_REVIEW');
  assert.equal(result.persisted, true);
  assert.equal(result.persistence.version, 'scene-v001');
  assert.equal(saved.status, 'DRAFT');
  assert.equal(saved.approvalState, 'PENDING_CREATOR_REVIEW');
  assert.equal(saved.projectContextVersion, 'context-v002');
  assert.equal(saved.audioWaveformSync, 'NOT_VERIFIED_BY_THIS_SERVICE');
  assert.deepEqual(saved.provider.usage, { input_tokens: 100, output_tokens: 200 });
  assert.equal(saved.scenes[0].startMs, 0);
});

test('blocks an invalid model response and never persists it', async () => {
  let saved = false;
  const plan = validPlan();
  plan.scenes.pop();
  const service = createSceneIntelligenceService({
    generate: async () => ({ provider: 'anthropic', model: 'configured-model', output: plan }),
    saveDraft: async () => { saved = true; }
  });
  const result = await service.generateDraft(baseInput());
  assert.equal(result.status, 'BLOCKED_VALIDATION');
  assert.equal(result.providerCallPerformed, true);
  assert.equal(saved, false);
  assert.ok(result.errors.some(item => item.code === 'UNMAPPED_CUES'));
});

test('returns an unpersisted draft when no private draft store is supplied', async () => {
  const service = createSceneIntelligenceService({
    generate: async () => ({ provider: 'google', model: 'configured-model', text: JSON.stringify(validPlan()) })
  });
  const result = await service.generateDraft(baseInput());
  assert.equal(result.status, 'DRAFT_FOR_CREATOR_REVIEW_NOT_PERSISTED');
  assert.equal(result.persisted, false);
  assert.equal(result.draft.approvalState, 'PENDING_CREATOR_REVIEW');
});

test('does not silently fall back when the configured provider fails', async () => {
  let calls = 0;
  const service = createSceneIntelligenceService({
    generate: async () => { calls++; throw new Error('private credential detail'); }
  });
  const result = await service.generateDraft(baseInput());
  assert.equal(calls, 1);
  assert.equal(result.status, 'PROVIDER_ERROR');
  assert.match(result.message, /No fallback provider was called/);
  assert.doesNotMatch(JSON.stringify(result), /private credential detail/);
});

test('does not make a provider call when the channel or project input is invalid', async () => {
  let calls = 0;
  const service = createSceneIntelligenceService({
    generate: async () => { calls++; return { output: validPlan() }; }
  });
  const result = await service.generateDraft({ ...baseInput(), channelId: 'other-channel' });
  assert.equal(result.status, 'INPUT_INVALID');
  assert.equal(result.providerCallPerformed, false);
  assert.equal(calls, 0);
});

test('keeps a validated draft unapproved if draft persistence fails', async () => {
  const service = createSceneIntelligenceService({
    generate: async () => ({ provider: 'xai', model: 'configured-model', output: validPlan() }),
    saveDraft: async () => { throw new Error('database path or credential detail'); }
  });
  const result = await service.generateDraft(baseInput());
  assert.equal(result.status, 'DRAFT_PERSISTENCE_FAILED');
  assert.equal(result.persisted, false);
  assert.equal(result.draft.status, 'DRAFT');
  assert.equal(result.draft.approvalState, 'PENDING_CREATOR_REVIEW');
  assert.doesNotMatch(JSON.stringify(result), /credential detail/);
});


test('wires the provider-injected service to a private scene-plan store factory', async () => {
  let saved = null, factoryArgs = null;
  const service = createPrivateSceneIntelligenceService({
    generate: async () => ({ provider: 'mock', model: 'scene-model', output: validPlan() }),
    root: '/private/test-root',
    now: () => new Date('2026-12-31T11:00:00.000Z'),
    createStore: args => {
      factoryArgs = args;
      return {
        saveDraft: async draft => { saved = draft; return { version: 'v001' }; },
        readDraft: args => ({ requested: args }),
        getLatestMetadata: args => ({ requested: args })
      };
    }
  });
  const result = await service.generateDraft(baseInput());
  assert.equal(result.status, 'DRAFT_FOR_CREATOR_REVIEW');
  assert.equal(result.persisted, true);
  assert.equal(saved.approvalState, 'PENDING_CREATOR_REVIEW');
  assert.equal(factoryArgs.root, '/private/test-root');
  assert.equal(service.readDraft({ channelId: 'sike-systems', projectId: 'project-001' }).requested.projectId, 'project-001');
});
