'use strict';

function safeEnvValue(env, key) {
  const value = env?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function classifyProviderError(error) {
  const status = Number(error?.status || error?.statusCode || error?.httpStatus || 0);
  const code = String(error?.code || error?.name || '').toUpperCase();
  if (['AUTH_ERROR', 'RATE_LIMITED', 'TIMEOUT', 'UNAVAILABLE', 'INVALID_RESPONSE', 'PROVIDER_ERROR'].includes(code)) return code;
  if (status === 401 || status === 403) return 'AUTH_ERROR';
  if (status === 429 || code.includes('RATE_LIMIT')) return 'RATE_LIMITED';
  if (status === 408 || status === 504 || code.includes('TIMEOUT') || code.includes('ETIMEDOUT') || code.includes('ABORT')) return 'TIMEOUT';
  if (status >= 500 || ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'].includes(code)) return 'UNAVAILABLE';
  return 'PROVIDER_ERROR';
}

function loadSdkSafely(loader) {
  return Promise.resolve().then(loader).catch(() => { throw codedError('UNAVAILABLE'); });
}

function codedError(code) {
  const error = new Error('Provider adapter request failed.');
  error.code = code;
  return error;
}

function safeUsage(usage, inputKey, outputKey) {
  if (!usage || typeof usage !== 'object') return null;
  const result = {};
  const input = Number(usage[inputKey]);
  const output = Number(usage[outputKey]);
  if (Number.isSafeInteger(input) && input >= 0) result.input_tokens = input;
  if (Number.isSafeInteger(output) && output >= 0) result.output_tokens = output;
  if (result.input_tokens !== undefined && result.output_tokens !== undefined) {
    result.total_tokens = result.input_tokens + result.output_tokens;
  }
  return Object.keys(result).length ? result : null;
}

function getDefaultExport(moduleValue) {
  return moduleValue?.default || moduleValue;
}

function createOpenAIAdapter({
  env = process.env,
  loadSdk = () => import('openai'),
  clientFactory,
  defaultTimeoutMs = 60000
} = {}) {
  let sdkPromise;
  let client;
  let clientKey;
  let clientModel;

  async function loadClient(apiKey, model, timeoutMs) {
    const cacheKey = apiKey + '|' + model;
    if (client && clientKey === cacheKey) return client;
    if (!sdkPromise) sdkPromise = loadSdkSafely(loadSdk);
    const sdkModule = await sdkPromise;
    const OpenAI = getDefaultExport(sdkModule);
    const factory = clientFactory || ((Client, options) => new Client(options));
    client = factory(OpenAI, { apiKey, maxRetries: 0, timeout: timeoutMs || defaultTimeoutMs });
    clientKey = cacheKey;
    clientModel = model;
    return client;
  }

  return {
    id: 'openai',
    isConfigured: async () => {
      if (!safeEnvValue(env, 'OPENAI_API_KEY') || !safeEnvValue(env, 'OPENAI_SCENE_MODEL')) return false;
      try {
        if (!sdkPromise) sdkPromise = loadSdkSafely(loadSdk);
        await sdkPromise;
        return true;
      } catch {
        return false;
      }
    },
    generate: async request => {
      const apiKey = safeEnvValue(env, 'OPENAI_API_KEY');
      const model = safeEnvValue(env, 'OPENAI_SCENE_MODEL');
      if (!apiKey || !model) throw codedError('AUTH_ERROR');
      try {
        const timeoutMs = Number.isSafeInteger(request.timeoutMs) && request.timeoutMs > 0 ? request.timeoutMs : defaultTimeoutMs;
        const active = await loadClient(apiKey, model, timeoutMs);
        const response = await active.responses.create({
          model: request.model || clientModel || model,
          instructions: request.system,
          input: request.prompt,
          max_output_tokens: request.maxOutputTokens,
          store: false
        }, { timeout: timeoutMs });
        const text = typeof response?.output_text === 'string' ? response.output_text : '';
        if (!text.trim()) throw codedError('INVALID_RESPONSE');
        return {
          text,
          model: response.model || request.model || model,
          requestId: response._request_id || response.id || '',
          usage: safeUsage(response.usage, 'input_tokens', 'output_tokens')
        };
      } catch (error) {
        if (error?.code === 'INVALID_RESPONSE') throw error;
        throw codedError(classifyProviderError(error));
      }
    }
  };
}

function createAnthropicAdapter({
  env = process.env,
  loadSdk = () => import('@anthropic-ai/sdk'),
  clientFactory,
  defaultTimeoutMs = 60000
} = {}) {
  let sdkPromise;
  let client;
  let clientKey;

  async function loadClient(apiKey, timeoutMs) {
    if (client && clientKey === apiKey) return client;
    if (!sdkPromise) sdkPromise = loadSdkSafely(loadSdk);
    const sdkModule = await sdkPromise;
    const Anthropic = getDefaultExport(sdkModule);
    const factory = clientFactory || ((Client, options) => new Client(options));
    client = factory(Anthropic, { apiKey, maxRetries: 0, timeout: timeoutMs || defaultTimeoutMs });
    clientKey = apiKey;
    return client;
  }

  return {
    id: 'anthropic',
    isConfigured: async () => {
      if (!safeEnvValue(env, 'ANTHROPIC_API_KEY') || !safeEnvValue(env, 'ANTHROPIC_SCENE_MODEL')) return false;
      try {
        if (!sdkPromise) sdkPromise = loadSdkSafely(loadSdk);
        await sdkPromise;
        return true;
      } catch {
        return false;
      }
    },
    generate: async request => {
      const apiKey = safeEnvValue(env, 'ANTHROPIC_API_KEY');
      const model = safeEnvValue(env, 'ANTHROPIC_SCENE_MODEL');
      if (!apiKey || !model) throw codedError('AUTH_ERROR');
      try {
        const timeoutMs = Number.isSafeInteger(request.timeoutMs) && request.timeoutMs > 0 ? request.timeoutMs : defaultTimeoutMs;
        const active = await loadClient(apiKey, timeoutMs);
        const message = await active.messages.create({
          model: request.model || model,
          max_tokens: request.maxOutputTokens,
          temperature: request.temperature,
          system: request.system,
          messages: [{ role: 'user', content: request.prompt }]
        }, { timeout: timeoutMs });
        const text = Array.isArray(message?.content)
          ? message.content.filter(part => part?.type === 'text').map(part => part.text).join('\n')
          : '';
        if (!text.trim()) throw codedError('INVALID_RESPONSE');
        return {
          text,
          model: message.model || request.model || model,
          requestId: message._request_id || message.id || '',
          usage: safeUsage(message.usage, 'input_tokens', 'output_tokens')
        };
      } catch (error) {
        if (error?.code === 'INVALID_RESPONSE') throw error;
        throw codedError(classifyProviderError(error));
      }
    }
  };
}

function createGoogleAdapter({
  env = process.env,
  loadSdk = () => import('@google/genai'),
  clientFactory,
  defaultTimeoutMs = 60000
} = {}) {
  let sdkPromise;
  let client;
  let clientKey;

  async function loadClient(apiKey, timeoutMs) {
    const cacheKey = apiKey + '|' + timeoutMs;
    if (client && clientKey === cacheKey) return client;
    if (!sdkPromise) sdkPromise = loadSdkSafely(loadSdk);
    const sdkModule = await sdkPromise;
    const GoogleGenAI = sdkModule?.GoogleGenAI || getDefaultExport(sdkModule)?.GoogleGenAI;
    if (typeof GoogleGenAI !== 'function') throw codedError('UNAVAILABLE');
    const factory = clientFactory || ((Client, options) => new Client(options));
    client = factory(GoogleGenAI, { apiKey, httpOptions: { timeout: timeoutMs || defaultTimeoutMs, retryOptions: { attempts: 1 } } });
    clientKey = cacheKey;
    return client;
  }

  return {
    id: 'google',
    isConfigured: async () => {
      if (!safeEnvValue(env, 'GEMINI_API_KEY') || !safeEnvValue(env, 'GEMINI_SCENE_MODEL')) return false;
      try {
        if (!sdkPromise) sdkPromise = loadSdkSafely(loadSdk);
        const sdkModule = await sdkPromise;
        const GoogleGenAI = sdkModule?.GoogleGenAI || getDefaultExport(sdkModule)?.GoogleGenAI;
        return typeof GoogleGenAI === 'function';
      } catch {
        return false;
      }
    },
    generate: async request => {
      const apiKey = safeEnvValue(env, 'GEMINI_API_KEY');
      const model = safeEnvValue(env, 'GEMINI_SCENE_MODEL');
      if (!apiKey || !model) throw codedError('AUTH_ERROR');
      try {
        const timeoutMs = Number.isSafeInteger(request.timeoutMs) && request.timeoutMs > 0 ? request.timeoutMs : defaultTimeoutMs;
        const active = await loadClient(apiKey, timeoutMs);
        const interaction = await active.interactions.create({
          model: request.model || model,
          system_instruction: request.system,
          input: request.prompt,
          store: false,
          generation_config: {
            max_output_tokens: request.maxOutputTokens
          }
        }, { timeout: timeoutMs });
        const text = typeof interaction?.output_text === 'string' ? interaction.output_text : '';
        if (!text.trim()) throw codedError('INVALID_RESPONSE');
        return {
          text,
          model: interaction.model || request.model || model,
          requestId: interaction.id || '',
          usage: safeUsage(interaction.usage, 'input_tokens', 'output_tokens')
        };
      } catch (error) {
        if (error?.code === 'INVALID_RESPONSE') throw error;
        throw codedError(classifyProviderError(error));
      }
    }
  };
}

function createOfficialProviderAdapters(options = {}) {
  return {
    openai: createOpenAIAdapter(options.openai),
    anthropic: createAnthropicAdapter(options.anthropic),
    google: createGoogleAdapter(options.google)
  };
}

module.exports = {
  safeEnvValue,
  classifyProviderError,
  safeUsage,
  createOpenAIAdapter,
  createAnthropicAdapter,
  createGoogleAdapter,
  createOfficialProviderAdapters
};
