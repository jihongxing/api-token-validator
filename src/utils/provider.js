const { PROVIDER_BENCHMARKS } = require('./benchmark');

const OPENAI_COMPATIBLE_PREFIXES = [
  'gpt',
  'o1',
  'o3',
  'o4',
  'deepseek',
  'qwen',
  'qwq',
  'glm',
  'kimi',
  'moonshot',
  'doubao',
  'ernie',
  'hunyuan',
  'yi-',
  'baichuan',
  'minimax',
  'abab',
  'step'
];

function normalizeModelId(model = '') {
  return String(model)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/_+/g, '-');
}

function parseHostname(baseUrl = '') {
  try {
    return new URL(baseUrl).hostname.toLowerCase();
  } catch (error) {
    return '';
  }
}

function detectProvider(model = '', baseUrl = '') {
  const normalized = normalizeModelId(model);
  const hostname = parseHostname(baseUrl);

  if (hostname === 'api.anthropic.com' || normalized.includes('claude')) {
    return 'anthropic';
  }

  if (hostname === 'generativelanguage.googleapis.com' || normalized.includes('gemini')) {
    return 'gemini';
  }

  if (
    OPENAI_COMPATIBLE_PREFIXES.some((prefix) => normalized.startsWith(prefix)) ||
    normalized.includes('gpt')
  ) {
    return 'openai';
  }

  if (hostname === 'api.openai.com') {
    return 'openai';
  }

  return 'unknown';
}

function getDefaultEndpoint(provider, model, options = {}) {
  if (provider === 'anthropic') return '/messages';
  if (provider === 'gemini') {
    const modelPath = encodeURIComponent(String(model || '').trim());
    const action = options.stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
    return `/models/${modelPath}:${action}`;
  }
  if (provider === 'openai') return '/chat/completions';
  return '/chat/completions';
}

function buildChatPayload({
  provider,
  model,
  prompt,
  content,
  maxTokens = 100,
  stream = false,
  tools,
  responseFormat
}) {
  if (provider === 'gemini') {
    return buildGeminiPayload({
      model,
      prompt,
      content,
      maxTokens,
      tools,
      responseFormat
    });
  }

  const payload = {
    model,
    max_tokens: maxTokens,
    messages: [{ role: 'user', content: buildUserContent(provider, prompt, content) }]
  };

  if (stream) {
    payload.stream = true;
  }

  if (tools) {
    payload.tools = tools;
  }

  if (responseFormat && provider === 'openai') {
    payload.response_format = responseFormat;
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

function buildGeminiPayload({ prompt, content, maxTokens, tools, responseFormat }) {
  const payload = {
    contents: [
      {
        role: 'user',
        parts: buildGeminiParts(prompt, content)
      }
    ],
    generationConfig: {
      maxOutputTokens: maxTokens
    }
  };

  if (Array.isArray(tools) && tools.length > 0) {
    payload.tools = [
      {
        functionDeclarations: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          parameters: tool.input_schema
        }))
      }
    ];
  }

  if (responseFormat?.type === 'json_object') {
    payload.generationConfig.responseMimeType = 'application/json';
  }

  return payload;
}

function buildGeminiParts(prompt, content) {
  if (Array.isArray(content) && content.length > 0) {
    return content.map((item) => convertContentPartToGemini(item)).filter(Boolean);
  }

  return [{ text: content !== undefined ? String(content) : String(prompt || '') }];
}

function convertContentPartToGemini(part) {
  if (!part || typeof part !== 'object') {
    return null;
  }

  if (typeof part.text === 'string' && (part.type === 'text' || !part.type)) {
    return { text: part.text };
  }

  if (part.type === 'image_url') {
    const imageUrl = part.image_url?.url || part.image_url;
    return convertImageLikeToGeminiPart(imageUrl);
  }

  if (part.type === 'image') {
    return {
      inlineData: {
        mimeType: part.source?.media_type || 'image/png',
        data: part.source?.data || ''
      }
    };
  }

  return null;
}

function convertImageLikeToGeminiPart(imageUrl) {
  if (typeof imageUrl !== 'string') {
    return null;
  }

  const dataUrlMatch = imageUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    return {
      inlineData: {
        mimeType: dataUrlMatch[1],
        data: dataUrlMatch[2]
      }
    };
  }

  return {
    fileData: {
      mimeType: 'image/*',
      fileUri: imageUrl
    }
  };
}

function buildUserContent(provider, prompt, content) {
  if (content !== undefined) {
    return content;
  }

  if (provider === 'anthropic') {
    return prompt;
  }

  return prompt;
}

function extractResponseText(data, provider) {
  if (provider === 'anthropic') {
    return flattenAnthropicText(data.content);
  }

  if (provider === 'gemini') {
    return flattenGeminiText(data?.candidates);
  }

  if (provider === 'openai') {
    const content = data.choices?.[0]?.message?.content;
    if (typeof content === 'string') {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((item) => item?.text || item?.content || '')
        .filter(Boolean)
        .join('\n');
    }

    return '';
  }

  return '';
}

function flattenAnthropicText(contentBlocks) {
  if (!Array.isArray(contentBlocks)) {
    return '';
  }

  return contentBlocks
    .map((block) => block?.text || '')
    .filter(Boolean)
    .join('\n');
}

function flattenGeminiText(candidates) {
  if (!Array.isArray(candidates)) {
    return '';
  }

  return candidates
    .flatMap((candidate) => candidate?.content?.parts || [])
    .map((part) => part?.text || '')
    .filter(Boolean)
    .join('\n');
}

function extractUsage(data, provider) {
  if (provider === 'anthropic') {
    return {
      inputTokens: data.usage?.input_tokens || 0,
      outputTokens: data.usage?.output_tokens || 0,
      totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
    };
  }

  if (provider === 'gemini') {
    return {
      inputTokens: data.usageMetadata?.promptTokenCount || 0,
      outputTokens: data.usageMetadata?.candidatesTokenCount || 0,
      totalTokens: data.usageMetadata?.totalTokenCount || 0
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

  if (provider === 'gemini') {
    if (normalized.includes('flash-lite') || normalized.includes('lite')) {
      return createFamilyMatch(providerRules, 'lite', 'family', normalized, 0.9);
    }
    if (normalized.includes('flash')) {
      return createFamilyMatch(providerRules, 'flash', 'family', normalized, 0.9);
    }
    if (normalized.includes('pro')) {
      return createFamilyMatch(providerRules, 'pro', 'family', normalized, 0.9);
    }
  }

  if (provider === 'openai') {
    const compatibleFamily = detectOpenAICompatibleFamily(normalized);
    if (compatibleFamily) {
      return createFamilyMatch(providerRules, compatibleFamily, 'family', normalized, 0.85, [
        '按 OpenAI-compatible 模型家族规则映射'
      ]);
    }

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

function detectOpenAICompatibleFamily(normalized) {
  if (
    normalized.startsWith('deepseek-r1') ||
    normalized.startsWith('deepseek-reasoner') ||
    normalized.startsWith('glm-z1') ||
    normalized.startsWith('qwq')
  ) {
    return 'reasoning';
  }

  if (
    normalized.startsWith('qwen-turbo') ||
    normalized === 'glm-4' ||
    normalized.startsWith('moonshot-v1-8k') ||
    normalized.startsWith('doubao-lite') ||
    normalized.startsWith('ernie-speed') ||
    normalized.startsWith('hunyuan-lite')
  ) {
    return 'legacy';
  }

  if (
    normalized.startsWith('qwen2.5') ||
    normalized.startsWith('qwen-long') ||
    normalized.startsWith('glm-4-plus') ||
    normalized.startsWith('glm-4-air') ||
    normalized.startsWith('moonshot-v1-32k') ||
    normalized.startsWith('doubao-1.5-pro') ||
    normalized.startsWith('ernie-4.0') ||
    normalized.startsWith('hunyuan-turbo') ||
    normalized.startsWith('yi-medium')
  ) {
    return 'omni';
  }

  if (
    normalized.startsWith('deepseek') ||
    normalized.startsWith('qwen') ||
    normalized.startsWith('glm') ||
    normalized.startsWith('kimi') ||
    normalized.startsWith('moonshot') ||
    normalized.startsWith('doubao') ||
    normalized.startsWith('ernie') ||
    normalized.startsWith('hunyuan') ||
    normalized.startsWith('yi-') ||
    normalized.startsWith('baichuan') ||
    normalized.startsWith('minimax') ||
    normalized.startsWith('abab') ||
    normalized.startsWith('step')
  ) {
    return 'gpt5';
  }

  return null;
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

function extractToolCall(data, provider) {
  if (provider === 'anthropic') {
    const blocks = Array.isArray(data?.content) ? data.content : [];
    return blocks.find((block) => block?.type === 'tool_use') || null;
  }

  if (provider === 'gemini') {
    const parts = data?.candidates?.[0]?.content?.parts;
    const functionCall = Array.isArray(parts)
      ? parts.find((part) => part?.functionCall)?.functionCall
      : null;
    return functionCall || null;
  }

  if (provider === 'openai') {
    const toolCalls = data?.choices?.[0]?.message?.tool_calls;
    return Array.isArray(toolCalls) ? toolCalls[0] || null : null;
  }

  return null;
}

module.exports = {
  buildChatPayload,
  detectProvider,
  extractToolCall,
  extractResponseText,
  extractUsage,
  getDefaultEndpoint,
  normalizeModelId,
  resolveModelBenchmark
};
