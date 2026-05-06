const { PROVIDER_BENCHMARKS } = require('./benchmark');

function normalizeModelId(model = '') {
  return String(model)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/_+/g, '-');
}

function detectProvider(model = '') {
  const normalized = normalizeModelId(model);
  if (normalized.includes('claude')) return 'anthropic';
  if (
    normalized.includes('gpt') ||
    normalized.startsWith('o1') ||
    normalized.startsWith('o3') ||
    normalized.startsWith('o4')
  ) {
    return 'openai';
  }
  return 'unknown';
}

function getDefaultEndpoint(provider) {
  if (provider === 'anthropic') return '/messages';
  if (provider === 'openai') return '/chat/completions';
  return '/chat/completions';
}

function buildChatPayload({ provider, model, prompt, maxTokens = 100, stream = false, tools }) {
  const payload = {
    model,
    max_tokens: maxTokens,
    messages: [{ role: 'user', content: prompt }]
  };

  if (stream) {
    payload.stream = true;
  }

  if (tools) {
    payload.tools = tools;
  }

  if (provider === 'openai' && Array.isArray(tools)) {
    payload.tools = tools.map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.input_schema
      }
    }));
  }

  return payload;
}

function extractResponseText(data, provider) {
  if (provider === 'anthropic') {
    return data.content?.[0]?.text || '';
  }

  if (provider === 'openai') {
    return data.choices?.[0]?.message?.content || '';
  }

  return '';
}

function extractUsage(data, provider) {
  if (provider === 'anthropic') {
    return {
      inputTokens: data.usage?.input_tokens || 0,
      outputTokens: data.usage?.output_tokens || 0,
      totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
    };
  }

  if (provider === 'openai') {
    return {
      inputTokens: data.usage?.prompt_tokens || 0,
      outputTokens: data.usage?.completion_tokens || 0,
      totalTokens: data.usage?.total_tokens || 0
    };
  }

  return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
}

function resolveModelBenchmark(provider, model) {
  const normalized = normalizeModelId(model);
  const providerRules = PROVIDER_BENCHMARKS[provider];

  if (!providerRules) {
    return {
      benchmark: null,
      family: 'unknown',
      matchType: 'unknown',
      confidence: 0,
      matchedModel: normalized,
      notes: ['未知 provider']
    };
  }

  for (const [family, definition] of Object.entries(providerRules.families)) {
    if (definition.aliases.includes(normalized)) {
      return {
        benchmark: definition.benchmark,
        family,
        matchType: 'alias',
        confidence: 1,
        matchedModel: normalized,
        notes: []
      };
    }
  }

  if (provider === 'anthropic') {
    if (normalized.includes('opus')) {
      return createFamilyMatch(providerRules, 'opus', 'family', normalized);
    }
    if (normalized.includes('sonnet')) {
      return createFamilyMatch(providerRules, 'sonnet', 'family', normalized);
    }
    if (normalized.includes('haiku')) {
      return createFamilyMatch(providerRules, 'haiku', 'family', normalized);
    }
  }

  if (provider === 'openai') {
    if (/^gpt-5|^o[34]/.test(normalized)) {
      return createFamilyMatch(providerRules, 'gpt5', 'family', normalized, 0.9);
    }
    if (/^gpt-4o|^gpt-4\.1/.test(normalized)) {
      return createFamilyMatch(providerRules, 'omni', 'family', normalized, 0.9);
    }
    if (/^gpt-4/.test(normalized)) {
      return createFamilyMatch(providerRules, 'legacy', 'family', normalized, 0.85);
    }
    if (/^o1/.test(normalized)) {
      return createFamilyMatch(providerRules, 'reasoning', 'family', normalized, 0.9);
    }
  }

  const fallbackFamily = providerRules.familyOrder?.[0];
  return createFamilyMatch(
    providerRules,
    fallbackFamily,
    'provider-default',
    normalized,
    0.6,
    ['未命中别名，使用 provider 默认家族基准']
  );
}

function createFamilyMatch(providerRules, family, matchType, matchedModel, confidence = 0.8, notes = []) {
  const definition = providerRules.families[family];
  return {
    benchmark: definition?.benchmark || null,
    family,
    matchType,
    confidence,
    matchedModel,
    notes
  };
}

module.exports = {
  buildChatPayload,
  detectProvider,
  extractResponseText,
  extractUsage,
  getDefaultEndpoint,
  normalizeModelId,
  resolveModelBenchmark
};
