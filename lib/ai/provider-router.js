'use strict';

const PROVIDERS = Object.freeze(['openai', 'anthropic', 'google', 'xai']);
const ERROR_CODES = new Set(['AUTH_ERROR', 'RATE_LIMITED', 'TIMEOUT', 'UNAVAILABLE', 'INVALID_RESPONSE', 'PROVIDER_ERROR']);
const DEFAULT_TASK_POLICIES = Object.freeze({
  'scene-intelligence': Object.freeze({
    maxOutputTokens: 7000,
    temperature: 0.2,
    timeoutMs: 60000,
    maxTextCharacters: 2 * 1024 * 1024
  })
});

function safeLabel(value, fallback = 'UNKNOWN', maxLength = 100) {
  if (typeof value !== 'string') return fallback;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength);
  return clean || fallback;
}

function normalizeUsage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const usage = {};
  for (const key of ['input_tokens', 'output_tokens', 'total_tokens', 'prompt_tokens', 'completion_tokens']) {
    const number = Number(value[key]);
    if (Number.isSafeInteger(number) && number >= 0) usage[key] = number;
  }
  return Object.keys(usage).length ? usage : null;
}

function normalizeProviderError(error) {
  const code = String(error?.code || '').toUpperCase();
  return ERROR_CODES.has(code) ? code : 'PROVIDER_ERROR';
}

function resolveTaskPolicy(task, policies) {
  const policy = policies?.[task] || {};
  return {
    maxOutputTokens: Number.isSafeInteger(policy.maxOutputTokens) && policy.maxOutputTokens > 0 ? policy.maxOutputTokens : 4000,
    temperature: Number.isFinite(policy.temperature) ? policy.temperature : 0.2,
    timeoutMs: Number.isSafeInteger(policy.timeoutMs) && policy.timeoutMs > 0 ? policy.timeoutMs : 45000,
    maxTextCharacters: Number.isSafeInteger(policy.maxTextCharacters) && policy.maxTextCharacters > 0 ? policy.maxTextCharacters : 1024 * 1024
  };
}

function createProviderRouter({
  adapters = {},
  defaultProvider = null,
  fallbackProvider = null,
  taskPolicies = DEFAULT_TASK_POLICIES
} = {}) {
  const selectedDefault = defaultProvider ? String(defaultProvider).trim().toLowerCase() : null;
  const selectedFallback = fallbackProvider ? String(fallbackProvider).trim().toLowerCase() : null;

  async function getAdapterStatus(providerId) {
    if (!PROVIDERS.includes(providerId)) {
      return { ok: false, code: 'UNAVAILABLE', message: 'Provider ID is not supported.' };
    }
    const adapter = adapters[providerId];
    if (!adapter || typeof adapter.generate !== 'function' || typeof adapter.isConfigured !== 'function') {
      return { ok: false, code: 'UNAVAILABLE', message: 'Provider adapter is not installed or registered.' };
    }
    try {
      const configured = await adapter.isConfigured();
      if (configured !== true) {
        return { ok: false, code: 'UNAVAILABLE', message: 'Provider adapter is not ready. Check its SDK installation and server-side configuration.' };
      }
      return { ok: true, adapter };
    } catch {
      return { ok: false, code: 'UNAVAILABLE', message: 'Provider configuration could not be checked.' };
    }
  }

  async function callOne(providerId, request, policy) {
    const status = await getAdapterStatus(providerId);
    if (!status.ok) return { status: 'ERROR', code: status.code, provider: providerId, requestSent: false, message: status.message };

    const requestSystem = typeof request.systemPrompt === 'string' ? request.systemPrompt : request.system;
    const requestPrompt = typeof request.userPrompt === 'string' ? request.userPrompt : request.prompt;
    if (typeof requestSystem !== 'string' || !requestSystem.trim() || typeof requestPrompt !== 'string' || !requestPrompt.trim()) {
      return { status: 'ERROR', code: 'INVALID_RESPONSE', provider: providerId, requestSent: false, message: 'Provider request must include non-empty system and user prompts.' };
    }

    let result;
    try {
      result = await status.adapter.generate({
        task: request.task,
        channelId: request.channelId,
        projectId: request.projectId,
        purpose: request.purpose,
        model: request.model || undefined,
        system: requestSystem,
        prompt: requestPrompt,
        maxOutputTokens: request.maxOutputTokens || policy.maxOutputTokens,
        temperature: Number.isFinite(request.temperature) ? request.temperature : policy.temperature,
        timeoutMs: request.timeoutMs || policy.timeoutMs
      });
    } catch (error) {
      return {
        status: 'ERROR',
        code: normalizeProviderError(error),
        provider: providerId,
        requestSent: true,
        message: 'The selected provider request failed.'
      };
    }

    if (!result || typeof result.text !== 'string' || !result.text.trim() || result.text.length > policy.maxTextCharacters) {
      return {
        status: 'ERROR',
        code: 'INVALID_RESPONSE',
        provider: providerId,
        requestSent: true,
        message: 'Provider returned empty, malformed, or oversized text output.'
      };
    }

    return {
      status: 'SUCCESS',
      text: result.text.trim(),
      provider: providerId,
      model: safeLabel(result.model, 'UNKNOWN'),
      requestId: safeLabel(result.requestId),
      usage: normalizeUsage(result.usage),
      fallbackUsed: false,
      requestSent: true
    };
  }

  async function generate(request = {}) {
    const task = safeLabel(request.task, 'unknown-task', 80);
    const policy = resolveTaskPolicy(task, taskPolicies);
    const primaryProvider = String(request.providerId || selectedDefault || '').trim().toLowerCase();
    if (!primaryProvider) {
      return {
        status: 'ERROR',
        code: 'UNAVAILABLE',
        provider: null,
        requestSent: false,
        message: 'No default provider is configured for this task. No model request was made.'
      };
    }
    if (!PROVIDERS.includes(primaryProvider)) {
      return { status: 'ERROR', code: 'UNAVAILABLE', provider: primaryProvider, requestSent: false, message: 'The selected provider ID is not supported.' };
    }

    const primary = await callOne(primaryProvider, { ...request, task }, policy);
    if (primary.status === 'SUCCESS') return primary;

    const requestedFallback = String(request.fallbackProviderId || selectedFallback || '').trim().toLowerCase();
    if (request.allowFallback !== true || !requestedFallback || requestedFallback === primaryProvider || !PROVIDERS.includes(requestedFallback)) {
      return primary;
    }

    const fallback = await callOne(requestedFallback, { ...request, task }, policy);
    if (fallback.status === 'SUCCESS') {
      return { ...fallback, fallbackUsed: true, primaryFailureCode: primary.code, requestSent: primary.requestSent || fallback.requestSent };
    }
    return {
      status: 'ERROR',
      code: fallback.code,
      provider: requestedFallback,
      message: 'The explicitly configured primary and fallback provider attempts both failed.',
      primaryFailureCode: primary.code,
      fallbackUsed: true,
      requestSent: primary.requestSent === true || fallback.requestSent === true
    };
  }

  async function getConfigurationSummary() {
    const adaptersConfigured = {};
    for (const providerId of PROVIDERS) {
      adaptersConfigured[providerId] = (await getAdapterStatus(providerId)).ok;
    }
    return {
      defaultProvider: selectedDefault,
      fallbackProvider: selectedFallback,
      fallbackRequiresExplicitRequest: true,
      adaptersConfigured
    };
  }

  return { generate, getConfigurationSummary };
}

function createSceneIntelligenceGenerate(router, { providerId = null, fallbackProviderId = null, allowFallback = false } = {}) {
  if (!router || typeof router.generate !== 'function') throw new TypeError('A provider router with generate() is required.');
  return async request => {
    const result = await router.generate({
      ...request,
      providerId: providerId || request.providerId,
      fallbackProviderId: fallbackProviderId || request.fallbackProviderId,
      allowFallback: allowFallback === true && request.allowFallback !== false
    });
    if (result.status !== 'SUCCESS') {
      const error = new Error(result.message || 'Scene Intelligence provider request failed.');
      error.code = result.code || 'PROVIDER_ERROR';
      error.requestSent = result.requestSent === true;
      throw error;
    }
    return result;
  };
}

module.exports = {
  PROVIDERS,
  DEFAULT_TASK_POLICIES,
  normalizeUsage,
  normalizeProviderError,
  createProviderRouter,
  createSceneIntelligenceGenerate
};
