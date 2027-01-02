'use strict';

const {
  buildSceneIntelligencePrompt,
  validateSceneIntelligenceOutput
} = require('./scene-intelligence-contract');
const { createScenePlanStore } = require('./scene-plan-store');

function safeLabel(value, fallback = 'UNKNOWN', maxLength = 80) {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength);
  return cleaned || fallback;
}

function safeUsage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result = {};
  for (const key of ['input_tokens', 'output_tokens', 'total_tokens', 'prompt_tokens', 'completion_tokens']) {
    const number = Number(value[key]);
    if (Number.isSafeInteger(number) && number >= 0) result[key] = number;
  }
  return Object.keys(result).length ? result : null;
}

function extractModelOutput(result) {
  if (result && typeof result === 'object' && Object.hasOwn(result, 'output')) return result.output;
  if (result && typeof result === 'object' && Object.hasOwn(result, 'text')) return result.text;
  if (result && typeof result === 'object' && Object.hasOwn(result, 'content')) return result.content;
  return result;
}

function createSceneIntelligenceService({
  generate,
  saveDraft,
  now = () => new Date()
} = {}) {
  async function generateDraft(input = {}) {
    let prepared;
    try {
      prepared = buildSceneIntelligencePrompt(input);
    } catch (error) {
      return {
        status: 'INPUT_INVALID',
        providerCallPerformed: false,
        message: safeLabel(error?.message, 'Scene Intelligence input is invalid.', 240)
      };
    }

    if (typeof generate !== 'function') {
      return {
        status: 'PROVIDER_NOT_CONFIGURED',
        providerCallPerformed: false,
        preparedPrompt: prepared,
        message: 'No explicitly configured Scene Intelligence provider adapter was supplied. No model request was made.'
      };
    }

    let providerResult;
    try {
      providerResult = await generate({
        task: 'scene-intelligence',
        purpose: 'visual-scene-planning',
        channelId: prepared.channelId,
        projectId: prepared.projectId,
        systemPrompt: prepared.systemPrompt,
        userPrompt: prepared.userPrompt,
        expectedOutputShape: prepared.expectedOutputShape,
        prohibitedActions: ['tts', 'audio-generation', 'voice-cloning', 'media-rendering', 'publishing']
      });
    } catch (error) {
      return {
        status: 'PROVIDER_ERROR',
        providerCallPerformed: error?.requestSent === false ? false : true,
        message: 'The configured Scene Intelligence provider route failed. No fallback provider was called. This service made no additional request after the route returned an error.'
      };
    }

    let validation;
    try {
      validation = validateSceneIntelligenceOutput({
        output: extractModelOutput(providerResult),
        channelId: prepared.channelId,
        projectId: prepared.projectId,
        cues: input.cues,
        allowedCanonSceneIds: input.allowedCanonSceneIds || [],
        evidenceReferences: input.evidenceReferences || [],
        continuityReferences: input.continuityReferences || [],
        dataReferences: input.dataReferences || []
      });
    } catch (error) {
      return {
        status: 'BLOCKED_VALIDATION',
        providerCallPerformed: true,
        message: safeLabel(error?.message, 'The model response could not be validated.', 240),
        errors: [{ code: 'OUTPUT_VALIDATION_FAILED', message: safeLabel(error?.message, 'Output validation failed.', 240) }]
      };
    }

    if (!validation.valid) {
      return {
        status: 'BLOCKED_VALIDATION',
        providerCallPerformed: true,
        provider: safeLabel(providerResult?.provider),
        model: safeLabel(providerResult?.model),
        errors: validation.errors,
        warnings: validation.warnings,
        unmappedCueIds: validation.unmappedCueIds
      };
    }

    const createdAt = now();
    const draft = {
      schemaVersion: 1,
      channelId: prepared.channelId,
      projectId: prepared.projectId,
      deliverableId: safeLabel(input.deliverableId, 'UNASSIGNED'),
      scriptVersion: safeLabel(input.scriptVersion, 'UNKNOWN'),
      srtVersion: safeLabel(input.srtVersion, 'UNKNOWN'),
      projectContextVersion: safeLabel(input.projectContextVersion, 'UNKNOWN'),
      status: 'DRAFT',
      approvalState: 'PENDING_CREATOR_REVIEW',
      createdAt: createdAt instanceof Date ? createdAt.toISOString() : new Date(createdAt).toISOString(),
      provider: {
        id: safeLabel(providerResult?.provider),
        model: safeLabel(providerResult?.model),
        requestId: safeLabel(providerResult?.requestId),
        usage: safeUsage(providerResult?.usage),
        fallbackUsed: providerResult?.fallbackUsed === true,
        primaryFailureCode: safeLabel(providerResult?.primaryFailureCode, '')
      },
      timingSource: 'validated-srt',
      audioWaveformSync: 'NOT_VERIFIED_BY_THIS_SERVICE',
      scenes: validation.scenes,
      validation: {
        valid: true,
        errors: [],
        warnings: validation.warnings,
        modelTimestampsIgnored: true
      }
    };

    if (typeof saveDraft !== 'function') {
      return {
        status: 'DRAFT_FOR_CREATOR_REVIEW_NOT_PERSISTED',
        providerCallPerformed: true,
        persisted: false,
        draft
      };
    }

    try {
      const persistence = await saveDraft(draft);
      return {
        status: 'DRAFT_FOR_CREATOR_REVIEW',
        providerCallPerformed: true,
        persisted: true,
        persistence,
        draft
      };
    } catch {
      return {
        status: 'DRAFT_PERSISTENCE_FAILED',
        providerCallPerformed: true,
        persisted: false,
        message: 'The scene plan passed validation but could not be saved. It remains an unpersisted draft; no approval was recorded.',
        draft
      };
    }
  }

  return { generateDraft };
}

function createPrivateSceneIntelligenceService({ generate, root, now = () => new Date(), createStore = createScenePlanStore } = {}) {
  const store = createStore({ root, now });
  const service = createSceneIntelligenceService({
    generate,
    saveDraft: store.saveDraft,
    now
  });
  return {
    ...service,
    readDraft: store.readDraft,
    getLatestMetadata: store.getLatestMetadata
  };
}

module.exports = {
  safeLabel,
  safeUsage,
  extractModelOutput,
  createSceneIntelligenceService,
  createPrivateSceneIntelligenceService
};
