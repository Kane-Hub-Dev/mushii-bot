'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSceneIntelligenceRuntime } = require('../lib/ai/scene-intelligence-runtime');

const cues = [
  { id: 'CUE-001', startMs: 0, endMs: 1000, text: 'The port connects ships to rail.' },
  { id: 'CUE-002', startMs: 1000, endMs: 2000, text: 'Cargo moves inland.' }
];

function validPlan() {
  return {
    channel_id: 'sike-systems',
    project_id: 'project-001',
    scenes: [{
      scene_id: 'SC-001',
      title: 'Port to rail',
      cue_ids: ['CUE-001', 'CUE-002'],
      visual_purpose: 'EXPLAIN',
      viewer_takeaway: 'The port connects maritime cargo to inland rail.',
      visual_concept: 'A diagram explains the physical connection.',
      shots: [{
        shot_id: 'SH-001',
        cue_ids: ['CUE-001', 'CUE-002'],
        production_method: 'DIAGRAM',
        visual_action: 'A route line connects quay and rail terminal.',
        prompt: 'Create a clean, schematic port-to-rail diagram.',
        is_illustrative: false,
        visual_label: '',
        evidence_refs: ['EV-01'],
        data_refs: [],
        continuity_refs: [],
        overlay_text: [],
        is_hypothetical: false,
        must_not_imply: [],
        fallback: 'Use a static source-labelled diagram.'
      }]
    }]
  };
}

function baseInput() {
  return {
    channelId: 'sike-systems',
    projectId: 'project-001',
    deliverableId: 'video-001',
    scriptVersion: 'script-v03',
    srtVersion: 'v001',
    approvedScriptText: cues.map(cue => cue.text).join(' '),
    cues,
    evidenceReferences: [{ id: 'EV-01', title: 'Approved project evidence' }]
  };
}

function fakeOpenAI({ calls, fail = false } = {}) {
  return {
    env: {
      OPENAI_API_KEY: 'mock-openai-key',
      OPENAI_SCENE_MODEL: 'mock-openai-scene-model'
    },
    loadSdk: async () => ({
      default: class {
        constructor() {
          this.responses = {
            create: async () => {
              if (calls) calls.push('openai');
              if (fail) throw Object.assign(new Error('mock provider error'), { status: 503 });
              return {
                output_text: JSON.stringify(validPlan()),
                model: 'mock-openai-scene-model',
                id: 'response-openai-001',
                usage: { input_tokens: 100, output_tokens: 200 }
              };
            }
          };
        }
      }
    })
  };
}

function fakeGoogle({ calls } = {}) {
  return {
    env: {
      GEMINI_API_KEY: 'mock-gemini-key',
      GEMINI_SCENE_MODEL: 'mock-gemini-scene-model'
    },
    loadSdk: async () => ({
      GoogleGenAI: class {
        constructor() {
          this.interactions = {
            create: async params => {
              if (calls) calls.push('google');
              assert.equal(params.store, false);
              return {
                output_text: JSON.stringify(validPlan()),
                model: 'mock-gemini-scene-model',
                id: 'interaction-google-001',
                usage: { input_tokens: 90, output_tokens: 180 }
              };
            }
          };
        }
      }
    })
  };
}

function fakeStore() {
  return {
    saveDraft: async draft => ({
      version: 'scene-v001',
      status: draft.status,
      approvalState: draft.approvalState
    }),
    readDraft: () => null,
    getLatestMetadata: () => null
  };
}

test('reports not ready and makes no provider request if no provider is configured', async () => {
  let imports = 0, calls = 0;
  const runtime = createSceneIntelligenceRuntime({
    env: {},
    adapterOptions: {
      openai: { loadSdk: async () => { imports++; throw new Error('not installed'); } },
      anthropic: { loadSdk: async () => { imports++; throw new Error('not installed'); } },
      google: { loadSdk: async () => { imports++; throw new Error('not installed'); } }
    },
    createStore: () => fakeStore()
  });
  const status = await runtime.getStatus();
  const result = await runtime.generateDraft(baseInput());
  assert.equal(imports, 0);
  assert.equal(calls, 0);
  assert.equal(status.sceneGenerationReady, false);
  assert.equal(status.ttsGenerationEnabled, false);
  assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
  assert.equal(result.providerCallPerformed, false);
  assert.equal(result.persisted, false);
});

test('uses the selected official OpenAI adapter and persists a pending draft', async () => {
  const calls = [], store = fakeStore();
  let saved = null;
  const runtime = createSceneIntelligenceRuntime({
    env: {
      MUSHII_SCENE_PROVIDER: 'openai',
      OPENAI_API_KEY: 'mock-openai-key',
      OPENAI_SCENE_MODEL: 'mock-openai-scene-model'
    },
    adapterOptions: {
      openai: {
        loadSdk: async () => ({
          default: class {
            constructor() {
              this.responses = { create: async () => {
                calls.push('openai');
                return {
                  output_text: JSON.stringify(validPlan()),
                  model: 'mock-openai-scene-model',
                  id: 'response-001',
                  usage: { input_tokens: 100, output_tokens: 200 }
                };
              } };
            }
          }
        })
      }
    },
    createStore: () => ({
      ...store,
      saveDraft: async draft => { saved = draft; return { version: 'scene-v001' }; }
    })
  });
  const status = await runtime.getStatus();
  const result = await runtime.generateDraft(baseInput());
  assert.equal(status.sceneGenerationReady, true);
  assert.equal(status.defaultProvider, 'openai');
  assert.equal(result.status, 'DRAFT_FOR_CREATOR_REVIEW');
  assert.equal(result.persisted, true);
  assert.deepEqual(calls, ['openai']);
  assert.equal(saved.approvalState, 'PENDING_CREATOR_REVIEW');
  assert.equal(saved.provider.id, 'openai');
  assert.equal(saved.provider.fallbackUsed, false);
  assert.equal(saved.audioWaveformSync, 'NOT_VERIFIED_BY_THIS_SERVICE');
});

test('uses Google only as an explicitly enabled fallback when the primary is unavailable', async () => {
  const calls = [];
  let saved = null;
  const runtime = createSceneIntelligenceRuntime({
    env: {
      MUSHII_SCENE_PROVIDER: 'openai',
      MUSHII_SCENE_FALLBACK_PROVIDER: 'google',
      MUSHII_SCENE_ALLOW_FALLBACK: 'true',
      GEMINI_API_KEY: 'mock-gemini-key',
      GEMINI_SCENE_MODEL: 'mock-gemini-scene-model'
    },
    adapterOptions: {
      openai: { loadSdk: async () => { throw new Error('OpenAI SDK missing'); } },
      google: fakeGoogle({ calls })
    },
    createStore: () => ({
      saveDraft: async draft => { saved = draft; return { version: 'scene-v002' }; },
      readDraft: () => null,
      getLatestMetadata: () => null
    })
  });
  const status = await runtime.getStatus();
  const result = await runtime.generateDraft(baseInput());
  assert.equal(status.sceneGenerationReady, true);
  assert.equal(status.fallbackAllowed, true);
  assert.deepEqual(calls, ['google']);
  assert.equal(result.status, 'DRAFT_FOR_CREATOR_REVIEW');
  assert.equal(saved.provider.id, 'google');
  assert.equal(saved.provider.fallbackUsed, true);
  assert.equal(saved.provider.primaryFailureCode, 'UNAVAILABLE');
});

test('does not call fallback when the explicit allow-fallback flag is absent', async () => {
  const calls = [];
  const runtime = createSceneIntelligenceRuntime({
    env: {
      MUSHII_SCENE_PROVIDER: 'openai',
      MUSHII_SCENE_FALLBACK_PROVIDER: 'google',
      GEMINI_API_KEY: 'mock-gemini-key',
      GEMINI_SCENE_MODEL: 'mock-gemini-scene-model'
    },
    adapterOptions: {
      openai: { loadSdk: async () => { throw new Error('OpenAI SDK missing'); } },
      google: fakeGoogle({ calls })
    },
    createStore: () => fakeStore()
  });
  const status = await runtime.getStatus();
  const result = await runtime.generateDraft(baseInput());
  assert.equal(status.fallbackAllowed, false);
  assert.equal(status.sceneGenerationReady, false);
  assert.deepEqual(calls, []);
  assert.equal(result.providerCallPerformed, false);
  assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
});

test('does not allow a disabled provider to issue a request even if an API key is present', async () => {
  let calls = 0;
  const runtime = createSceneIntelligenceRuntime({
    env: {
      MUSHII_SCENE_PROVIDER: 'anthropic',
      ANTHROPIC_API_KEY: 'key-only'
    },
    adapterOptions: {
      anthropic: { loadSdk: async () => { calls++; return {}; } }
    },
    createStore: () => fakeStore()
  });
  const result = await runtime.generateDraft(baseInput());
  assert.equal(calls, 0);
  assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
  assert.equal(result.providerCallPerformed, false);
});
