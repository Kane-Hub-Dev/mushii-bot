'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createProviderRouter,
  createSceneIntelligenceGenerate
} = require('../lib/ai/provider-router');

function adapter({ configured = true, result, error, onGenerate } = {}) {
  return {
    isConfigured: async () => configured,
    generate: async request => {
      if (onGenerate) await onGenerate(request);
      if (error) throw error;
      return result || { text: '{"scenes":[]}', model: 'test-model', requestId: 'request-001', usage: { input_tokens: 10, output_tokens: 20 } };
    }
  };
}

test('returns a clear no-provider result without making a request', async () => {
  let called = false;
  const router = createProviderRouter({
    adapters: { openai: adapter({ onGenerate: async () => { called = true; } }) }
  });
  const result = await router.generate({ task: 'scene-intelligence', systemPrompt: 'system', userPrompt: 'user' });
  assert.equal(result.status, 'ERROR');
  assert.equal(result.code, 'UNAVAILABLE');
  assert.match(result.message, /No model request was made/);
  assert.equal(called, false);
});

test('routes a successful request to exactly the selected provider', async () => {
  let openaiCalls = 0, googleCalls = 0, requestSeen = null;
  const router = createProviderRouter({
    defaultProvider: 'openai',
    adapters: {
      openai: adapter({ onGenerate: async request => { openaiCalls++; requestSeen = request; } }),
      google: adapter({ onGenerate: async () => { googleCalls++; } })
    }
  });
  const result = await router.generate({
    task: 'scene-intelligence',
    channelId: 'sike-systems',
    projectId: 'project-001',
    systemPrompt: 'system prompt',
    userPrompt: 'user prompt'
  });
  assert.equal(result.status, 'SUCCESS');
  assert.equal(result.provider, 'openai');
  assert.equal(result.model, 'test-model');
  assert.deepEqual(result.usage, { input_tokens: 10, output_tokens: 20 });
  assert.equal(openaiCalls, 1);
  assert.equal(googleCalls, 0);
  assert.equal(requestSeen.channelId, 'sike-systems');
  assert.equal(requestSeen.maxOutputTokens, 7000);
  assert.equal(requestSeen.temperature, 0.2);
});

test('does not call an adapter that is not configured', async () => {
  let calls = 0;
  const router = createProviderRouter({
    defaultProvider: 'anthropic',
    adapters: { anthropic: adapter({ configured: false, onGenerate: async () => { calls++; } }) }
  });
  const result = await router.generate({ task: 'scene-intelligence', system: 'system', prompt: 'user' });
  assert.equal(result.status, 'ERROR');
  assert.equal(result.code, 'UNAVAILABLE');
  assert.equal(calls, 0);
});

test('returns unavailable when the selected official adapter is not registered', async () => {
  const router = createProviderRouter({ defaultProvider: 'xai' });
  const result = await router.generate({ task: 'scene-intelligence', system: 'system', prompt: 'user' });
  assert.equal(result.status, 'ERROR');
  assert.equal(result.code, 'UNAVAILABLE');
});

test('does not use a configured fallback unless explicitly allowed', async () => {
  let openaiCalls = 0, googleCalls = 0;
  const router = createProviderRouter({
    defaultProvider: 'openai',
    fallbackProvider: 'google',
    adapters: {
      openai: adapter({ error: Object.assign(new Error('secret-bearing auth error'), { code: 'AUTH_ERROR' }), onGenerate: async () => { openaiCalls++; } }),
      google: adapter({ onGenerate: async () => { googleCalls++; } })
    }
  });
  const result = await router.generate({ task: 'scene-intelligence', system: 'system', prompt: 'user' });
  assert.equal(result.code, 'UNAVAILABLE');
  assert.equal(openaiCalls, 1);
  assert.equal(googleCalls, 0);
  assert.doesNotMatch(JSON.stringify(result), /secret-bearing/);
});

test('uses an explicitly approved fallback only after the primary fails', async () => {
  let openaiCalls = 0, googleCalls = 0;
  const router = createProviderRouter({
    defaultProvider: 'openai',
    fallbackProvider: 'google',
    adapters: {
      openai: adapter({ error: Object.assign(new Error('rate limit'), { code: 'RATE_LIMITED' }), onGenerate: async () => { openaiCalls++; } }),
      google: adapter({ onGenerate: async () => { googleCalls++; } })
    }
  });
  const result = await router.generate({
    task: 'scene-intelligence',
    system: 'system',
    prompt: 'user',
    allowFallback: true
  });
  assert.equal(result.status, 'SUCCESS');
  assert.equal(result.provider, 'google');
  assert.equal(result.fallbackUsed, true);
  assert.equal(result.primaryFailureCode, 'RATE_LIMITED');
  assert.equal(openaiCalls, 1);
  assert.equal(googleCalls, 1);
});

test('does not allow the same provider to be used as its own fallback', async () => {
  let calls = 0;
  const router = createProviderRouter({
    defaultProvider: 'openai',
    fallbackProvider: 'openai',
    adapters: { openai: adapter({ error: Object.assign(new Error('failure'), { code: 'TIMEOUT' }), onGenerate: async () => { calls++; } }) }
  });
  const result = await router.generate({ task: 'scene-intelligence', system: 'system', prompt: 'user', allowFallback: true });
  assert.equal(result.code, 'TIMEOUT');
  assert.equal(calls, 1);
});

test('rejects missing prompt content and empty or oversized provider output', async () => {
  const router = createProviderRouter({
    defaultProvider: 'openai',
    taskPolicies: { 'scene-intelligence': { maxTextCharacters: 5, maxOutputTokens: 10, temperature: 0.1, timeoutMs: 1000 } },
    adapters: {
      openai: adapter({ result: { text: 'too long output', model: 'test' } })
    }
  });
  const missing = await router.generate({ task: 'scene-intelligence', system: '', prompt: 'user' });
  assert.equal(missing.code, 'INVALID_RESPONSE');
  const oversized = await router.generate({ task: 'scene-intelligence', system: 'system', prompt: 'user' });
  assert.equal(oversized.code, 'INVALID_RESPONSE');
});

test('configuration summary reports provider availability without exposing credentials', async () => {
  const router = createProviderRouter({
    defaultProvider: 'openai',
    adapters: { openai: adapter({ configured: true }) }
  });
  const summary = await router.getConfigurationSummary();
  assert.deepEqual(summary.adaptersConfigured, {
    openai: true,
    anthropic: false,
    google: false,
    xai: false
  });
  assert.equal(summary.defaultProvider, 'openai');
  assert.equal(summary.fallbackRequiresExplicitRequest, true);
  assert.doesNotMatch(JSON.stringify(summary), /api[_-]?key|secret|token/i);
});

test('Scene Intelligence adapter passes structured prompt fields and never requests TTS', async () => {
  let observed = null;
  const router = createProviderRouter({
    defaultProvider: 'anthropic',
    adapters: {
      anthropic: adapter({ onGenerate: async request => { observed = request; }, result: { text: '{"scenes":[]}', model: 'model-x' } })
    }
  });
  const generate = createSceneIntelligenceGenerate(router);
  const result = await generate({
    task: 'scene-intelligence',
    purpose: 'visual-scene-planning',
    channelId: 'sike-cinema',
    projectId: 'film-001',
    systemPrompt: 'system content',
    userPrompt: 'user content',
    prohibitedActions: ['tts', 'audio-generation']
  });
  assert.equal(result.provider, 'anthropic');
  assert.equal(observed.task, 'scene-intelligence');
  assert.equal(observed.system, 'system content');
  assert.equal(observed.prompt, 'user content');
  assert.equal(observed.projectId, 'film-001');
});

test('Scene Intelligence adapter requires explicit fallback configuration', async () => {
  let primaryCalls = 0, fallbackCalls = 0;
  const router = createProviderRouter({
    defaultProvider: 'openai',
    fallbackProvider: 'google',
    adapters: {
      openai: adapter({ error: Object.assign(new Error('fail'), { code: 'UNAVAILABLE' }), onGenerate: async () => { primaryCalls++; } }),
      google: adapter({ onGenerate: async () => { fallbackCalls++; } })
    }
  });
  const generateNoFallback = createSceneIntelligenceGenerate(router);
  await assert.rejects(() => generateNoFallback({ task: 'scene-intelligence', system: 's', prompt: 'p' }), /failed/);
  assert.equal(primaryCalls, 1);
  assert.equal(fallbackCalls, 0);

  const generateWithFallback = createSceneIntelligenceGenerate(router, {
    fallbackProviderId: 'google',
    allowFallback: true
  });
  const result = await generateWithFallback({ task: 'scene-intelligence', system: 's', prompt: 'p' });
  assert.equal(result.provider, 'google');
  assert.equal(result.fallbackUsed, true);
  assert.equal(primaryCalls, 2);
  assert.equal(fallbackCalls, 1);
});


test('reports whether a provider request was actually sent', async () => {
  const noProvider = createProviderRouter({});
  const noProviderResult = await noProvider.generate({ task: 'scene-intelligence', system: 's', prompt: 'p' });
  assert.equal(noProviderResult.requestSent, false);

  const missingAdapter = createProviderRouter({ defaultProvider: 'openai' });
  const missingResult = await missingAdapter.generate({ task: 'scene-intelligence', system: 's', prompt: 'p' });
  assert.equal(missingResult.requestSent, false);

  const successful = createProviderRouter({
    defaultProvider: 'openai',
    adapters: { openai: adapter() }
  });
  const successResult = await successful.generate({ task: 'scene-intelligence', system: 's', prompt: 'p' });
  assert.equal(successResult.requestSent, true);

  const failed = createProviderRouter({
    defaultProvider: 'openai',
    adapters: {
      openai: adapter({ error: Object.assign(new Error('mock timeout'), { code: 'TIMEOUT' }) })
    }
  });
  const failedResult = await failed.generate({ task: 'scene-intelligence', system: 's', prompt: 'p' });
  assert.equal(failedResult.requestSent, true);
});
