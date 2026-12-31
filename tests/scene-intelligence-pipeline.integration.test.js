'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createProviderRouter, createSceneIntelligenceGenerate } = require('../lib/ai/provider-router');
const { createPrivateSceneIntelligenceService } = require('../lib/scene-intelligence-service');

const cues = [
  { id: 'CUE-001', startMs: 0, endMs: 1000, text: 'The port connects ships to the rail network.' },
  { id: 'CUE-002', startMs: 1000, endMs: 2000, text: 'Cargo then moves inland.' }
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
      visual_concept: 'A sourced diagram shows the connection.',
      shots: [{
        shot_id: 'SH-001',
        cue_ids: ['CUE-001', 'CUE-002'],
        production_method: 'DIAGRAM',
        visual_action: 'A labelled route connects the quay to rail.',
        prompt: 'Create a clean port-to-rail diagram.',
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
    }]
  };
}

test('routes a mock visual-model response through validation into a private pending draft', async () => {
  let providerCalls = 0, savedDraft = null, providerRequest = null;
  const router = createProviderRouter({
    defaultProvider: 'openai',
    adapters: {
      openai: {
        isConfigured: async () => true,
        generate: async request => {
          providerCalls++;
          providerRequest = request;
          return {
            text: JSON.stringify(validPlan()),
            model: 'mock-scene-model',
            requestId: 'mock-request-001',
            usage: { input_tokens: 120, output_tokens: 340 }
          };
        }
      }
    }
  });

  const service = createPrivateSceneIntelligenceService({
    generate: createSceneIntelligenceGenerate(router),
    now: () => new Date('2026-12-31T12:00:00.000Z'),
    createStore: () => ({
      saveDraft: async draft => {
        savedDraft = draft;
        return { version: 'scene-v001' };
      },
      readDraft: () => null,
      getLatestMetadata: () => null
    })
  });

  const result = await service.generateDraft({
    channelId: 'sike-systems',
    projectId: 'project-001',
    deliverableId: 'video-001',
    scriptVersion: 'script-v03',
    srtVersion: 'v001',
    approvedScriptText: cues.map(cue => cue.text).join(' '),
    cues,
    evidenceReferences: [{ id: 'EV-01', title: 'Verified project evidence' }]
  });

  assert.equal(providerCalls, 1);
  assert.equal(providerRequest.task, 'scene-intelligence');
  assert.equal(providerRequest.projectId, 'project-001');
  assert.equal(result.status, 'DRAFT_FOR_CREATOR_REVIEW');
  assert.equal(result.persisted, true);
  assert.equal(result.persistence.version, 'scene-v001');
  assert.equal(savedDraft.status, 'DRAFT');
  assert.equal(savedDraft.approvalState, 'PENDING_CREATOR_REVIEW');
  assert.equal(savedDraft.provider.id, 'openai');
  assert.equal(savedDraft.provider.model, 'mock-scene-model');
  assert.deepEqual(savedDraft.scenes[0].cueIds, ['CUE-001', 'CUE-002']);
  assert.equal(savedDraft.scenes[0].startMs, 0);
  assert.equal(savedDraft.scenes[0].endMs, 2000);
  assert.equal(savedDraft.audioWaveformSync, 'NOT_VERIFIED_BY_THIS_SERVICE');
});
