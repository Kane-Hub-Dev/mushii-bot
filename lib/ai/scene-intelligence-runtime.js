'use strict';

const { createProviderRouter, createSceneIntelligenceGenerate } = require('./provider-router');
const { createOfficialProviderAdapters } = require('./providers/official-adapters');
const { createPrivateSceneIntelligenceService } = require('../scene-intelligence-service');

function createSceneIntelligenceRuntime({
  env = process.env,
  root,
  now = () => new Date(),
  adapterOptions = {},
  createStore,
  taskPolicies
} = {}) {
  const adapters = createOfficialProviderAdapters({
    openai: { ...adapterOptions.openai, env },
    anthropic: { ...adapterOptions.anthropic, env },
    google: { ...adapterOptions.google, env }
  });
  const selectedProvider = typeof env.MUSHII_SCENE_PROVIDER === 'string'
    ? env.MUSHII_SCENE_PROVIDER.trim().toLowerCase()
    : '';
  const fallbackProvider = typeof env.MUSHII_SCENE_FALLBACK_PROVIDER === 'string'
    ? env.MUSHII_SCENE_FALLBACK_PROVIDER.trim().toLowerCase()
    : '';
  const allowFallback = String(env.MUSHII_SCENE_ALLOW_FALLBACK || '').trim().toLowerCase() === 'true';

  const router = createProviderRouter({
    adapters,
    defaultProvider: selectedProvider || null,
    fallbackProvider: fallbackProvider || null,
    taskPolicies
  });
  const service = createPrivateSceneIntelligenceService({
    generate: createSceneIntelligenceGenerate(router, {
      providerId: selectedProvider || null,
      fallbackProviderId: fallbackProvider || null,
      allowFallback
    }),
    root,
    now,
    createStore
  });

  async function getStatus() {
    const configuration = await router.getConfigurationSummary();
    const primaryReady = configuration.defaultProvider
      && configuration.adaptersConfigured[configuration.defaultProvider] === true;
    const fallbackReady = allowFallback
      && configuration.fallbackProvider
      && configuration.adaptersConfigured[configuration.fallbackProvider] === true;
    return {
      ...configuration,
      fallbackAllowed: allowFallback,
      sceneGenerationReady: Boolean(primaryReady || fallbackReady),
      ttsGenerationEnabled: false,
      liveProviderRequestPerformed: false
    };
  }

  async function generateDraft(input = {}) {
    const status = await getStatus();
    if (!status.sceneGenerationReady) {
      return {
        status: 'PROVIDER_NOT_CONFIGURED',
        providerCallPerformed: false,
        persisted: false,
        configuration: status,
        message: 'No ready Scene Intelligence provider is configured. Set the chosen provider key/model and install its official SDK; no model request was made.'
      };
    }
    return service.generateDraft(input);
  }

  return {
    generateDraft,
    readDraft: service.readDraft,
    getLatestMetadata: service.getLatestMetadata,
    getStatus
  };
}

module.exports = { createSceneIntelligenceRuntime };
