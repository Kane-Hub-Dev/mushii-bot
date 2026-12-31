'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyProviderError,
  createOpenAIAdapter,
  createAnthropicAdapter,
  createGoogleAdapter,
  createOfficialProviderAdapters
} = require('../lib/ai/providers/official-adapters');

const request = {
  task: 'scene-intelligence',
  channelId: 'sike-systems',
  projectId: 'project-001',
  system: 'Return valid scene JSON.',
  prompt: 'Build scenes from the supplied SRT.',
  maxOutputTokens: 7000,
  temperature: 0.2,
  timeoutMs: 45000
};

test('OpenAI adapter loads lazily and uses the Responses API without hidden retries', async () => {
  let init = null, params = null, options = null, loads = 0;
  class FakeOpenAI {
    constructor(config) {
      init = config;
      this.responses = {
        create: async (body, callOptions) => {
          params = body;
          options = callOptions;
          return {
            output_text: '{"scenes":[]}',
            model: 'configured-openai-model',
            id: 'response-001',
            _request_id: 'request-001',
            usage: { input_tokens: 120, output_tokens: 230, total_tokens: 350 }
          };
        }
      };
    }
  }
  const adapter = createOpenAIAdapter({
    env: { OPENAI_API_KEY: 'test-secret', OPENAI_SCENE_MODEL: 'configured-openai-model' },
    loadSdk: async () => { loads++; return { default: FakeOpenAI }; }
  });
  assert.equal(await adapter.isConfigured(), true);
  assert.equal(loads, 1);
  const result = await adapter.generate(request);
  assert.equal(init.apiKey, 'test-secret');
  assert.equal(init.maxRetries, 0);
  assert.equal(params.model, 'configured-openai-model');
  assert.equal(params.instructions, request.system);
  assert.equal(params.input, request.prompt);
  assert.equal(params.max_output_tokens, 7000);
  assert.equal(params.store, false);
  assert.equal(Object.hasOwn(params, 'temperature'), false);
  assert.equal(options.timeout, 45000);
  assert.equal(result.text, '{"scenes":[]}');
  assert.equal(result.requestId, 'request-001');
  assert.deepEqual(result.usage, { input_tokens: 120, output_tokens: 230, total_tokens: 350 });
});

test('Anthropic adapter uses the Messages API and extracts text blocks', async () => {
  let init = null, params = null, options = null;
  class FakeAnthropic {
    constructor(config) {
      init = config;
      this.messages = {
        create: async (body, callOptions) => {
          params = body;
          options = callOptions;
          return {
            content: [
              { type: 'text', text: '{"channel_id":"sike-systems",' },
              { type: 'tool_use', id: 'ignored' },
              { type: 'text', text: '"project_id":"project-001","scenes":[]}' }
            ],
            model: 'configured-claude-model',
            id: 'msg-001',
            _request_id: 'request-anthropic-001',
            usage: { input_tokens: 100, output_tokens: 240 }
          };
        }
      };
    }
  }
  const adapter = createAnthropicAdapter({
    env: { ANTHROPIC_API_KEY: 'anthropic-test-secret', ANTHROPIC_SCENE_MODEL: 'configured-claude-model' },
    loadSdk: async () => ({ default: FakeAnthropic })
  });
  assert.equal(await adapter.isConfigured(), true);
  const result = await adapter.generate(request);
  assert.equal(init.apiKey, 'anthropic-test-secret');
  assert.equal(init.maxRetries, 0);
  assert.equal(params.model, 'configured-claude-model');
  assert.equal(params.max_tokens, 7000);
  assert.equal(params.system, request.system);
  assert.deepEqual(params.messages, [{ role: 'user', content: request.prompt }]);
  assert.equal(options.timeout, 45000);
  assert.equal(result.text, '{"channel_id":"sike-systems",\n"project_id":"project-001","scenes":[]}');
  assert.equal(result.requestId, 'request-anthropic-001');
  assert.deepEqual(result.usage, { input_tokens: 100, output_tokens: 240, total_tokens: 340 });
});

test('Google adapter uses the Interactions API with server storage disabled', async () => {
  let init = null, params = null;
  class FakeGoogleGenAI {
    constructor(config) {
      init = config;
      this.interactions = {
        create: async body => {
          params = body;
          return {
            output_text: '{"channel_id":"sike-systems","project_id":"project-001","scenes":[]}',
            model: 'configured-gemini-model',
            id: 'interaction-001',
            usage: { input_tokens: 90, output_tokens: 210 }
          };
        }
      };
    }
  }
  const adapter = createGoogleAdapter({
    env: { GEMINI_API_KEY: 'gemini-test-secret', GEMINI_SCENE_MODEL: 'configured-gemini-model' },
    loadSdk: async () => ({ GoogleGenAI: FakeGoogleGenAI })
  });
  assert.equal(await adapter.isConfigured(), true);
  const result = await adapter.generate(request);
  assert.equal(init.apiKey, 'gemini-test-secret');
  assert.equal(init.httpOptions.timeout, 45000);
  assert.equal(init.httpOptions.retryOptions.attempts, 1);
  assert.equal(params.model, 'configured-gemini-model');
  assert.equal(params.system_instruction, request.system);
  assert.equal(params.input, request.prompt);
  assert.equal(params.store, false);
  assert.equal(params.generation_config.max_output_tokens, 7000);
  assert.equal(Object.hasOwn(params.generation_config, 'temperature'), false);
  assert.equal(result.model, 'configured-gemini-model');
  assert.equal(result.requestId, 'interaction-001');
  assert.deepEqual(result.usage, { input_tokens: 90, output_tokens: 210, total_tokens: 300 });
});

test('adapters remain unconfigured without both API key and model name', async () => {
  let loads = 0;
  const loadSdk = async () => { loads++; return {}; };
  const openai = createOpenAIAdapter({ env: { OPENAI_API_KEY: 'key-only' }, loadSdk });
  const anthropic = createAnthropicAdapter({ env: { ANTHROPIC_SCENE_MODEL: 'model-only' }, loadSdk });
  const google = createGoogleAdapter({ env: {}, loadSdk });
  assert.equal(await openai.isConfigured(), false);
  assert.equal(await anthropic.isConfigured(), false);
  assert.equal(await google.isConfigured(), false);
  assert.equal(loads, 0);
});

test('adapters report SDK installation failures as not configured', async () => {
  const adapter = createGoogleAdapter({
    env: { GEMINI_API_KEY: 'test-key', GEMINI_SCENE_MODEL: 'test-model' },
    loadSdk: async () => { throw new Error('private module path'); }
  });
  assert.equal(await adapter.isConfigured(), false);
  await assert.rejects(() => adapter.generate(request), error => error.code === 'UNAVAILABLE');
});

test('maps provider errors to safe normalized codes', () => {
  assert.equal(classifyProviderError({ status: 401 }), 'AUTH_ERROR');
  assert.equal(classifyProviderError({ status: 403 }), 'AUTH_ERROR');
  assert.equal(classifyProviderError({ status: 429 }), 'RATE_LIMITED');
  assert.equal(classifyProviderError({ status: 504 }), 'TIMEOUT');
  assert.equal(classifyProviderError({ code: 'ETIMEDOUT' }), 'TIMEOUT');
  assert.equal(classifyProviderError({ status: 503 }), 'UNAVAILABLE');
  assert.equal(classifyProviderError({ code: 'ECONNRESET' }), 'UNAVAILABLE');
  assert.equal(classifyProviderError({ status: 400 }), 'PROVIDER_ERROR');
});

test('does not expose provider messages or key values when a request fails', async () => {
  const adapter = createOpenAIAdapter({
    env: { OPENAI_API_KEY: 'private-key-value', OPENAI_SCENE_MODEL: 'model-x' },
    loadSdk: async () => ({
      default: class {
        constructor() {
          this.responses = { create: async () => { throw Object.assign(new Error('private-key-value leaked'), { status: 401 }); } };
        }
      }
    })
  });
  await assert.rejects(() => adapter.generate(request), error => {
    assert.equal(error.code, 'AUTH_ERROR');
    assert.doesNotMatch(error.message, /private-key-value/);
    return true;
  });
});

test('rejects empty provider output with a stable invalid-response code', async () => {
  const adapter = createAnthropicAdapter({
    env: { ANTHROPIC_API_KEY: 'key', ANTHROPIC_SCENE_MODEL: 'model' },
    loadSdk: async () => ({
      default: class {
        constructor() {
          this.messages = { create: async () => ({ content: [], model: 'model' }) };
        }
      }
    })
  });
  await assert.rejects(() => adapter.generate(request), error => error.code === 'INVALID_RESPONSE');
});

test('creates only the three stable official provider adapters', () => {
  const adapters = createOfficialProviderAdapters({
    openai: { env: {} },
    anthropic: { env: {} },
    google: { env: {} }
  });
  assert.deepEqual(Object.keys(adapters).sort(), ['anthropic', 'google', 'openai']);
  assert.equal(typeof adapters.openai.generate, 'function');
  assert.equal(typeof adapters.anthropic.generate, 'function');
  assert.equal(typeof adapters.google.generate, 'function');
});

test('never loads or invokes any TTS or audio generation API', async () => {
  const adapter = createGoogleAdapter({
    env: { GEMINI_API_KEY: 'key', GEMINI_SCENE_MODEL: 'model' },
    loadSdk: async () => ({
      GoogleGenAI: class {
        constructor() {
          this.interactions = {
            create: async params => ({
              output_text: '{"scenes":[]}',
              model: params.model,
              usage: {}
            })
          };
          this.audios = { generate: async () => { throw new Error('Must not be used'); } };
        }
      }
    })
  });
  const result = await adapter.generate(request);
  assert.equal(result.text, '{"scenes":[]}');
});
