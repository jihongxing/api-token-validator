const { BENCHMARKS } = require('./benchmark');

function detectProvider(model = '') {
  const normalized = String(model).toLowerCase();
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
  const providerBenchmarks = BENCHMARKS[provider]?.models || {};
  if (providerBenchmarks[model]) {
    return providerBenchmarks[model];
  }

  const normalized = String(model).toLowerCase();
  const candidates = Object.entries(providerBenchmarks);

  const exactPrefixMatch = candidates.find(([candidate]) => normalized.startsWith(candidate.toLowerCase()));
  if (exactPrefixMatch) {
    return exactPrefixMatch[1];
  }

  const familyMatch = candidates.find(([candidate]) => {
    const parts = candidate.toLowerCase().split('-');
    return parts.length >= 2 && normalized.includes(parts.slice(0, 2).join('-'));
  });

  return familyMatch ? familyMatch[1] : null;
}

module.exports = {
  buildChatPayload,
  detectProvider,
  extractResponseText,
  extractUsage,
  getDefaultEndpoint,
  resolveModelBenchmark
};
