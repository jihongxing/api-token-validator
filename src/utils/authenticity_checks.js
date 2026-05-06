const {
  detectProvider,
  normalizeModelId,
  resolveModelBenchmark
} = require('./provider');

function inspectModelEcho({ provider, requestedModel, responseData, headers = {}, serviceProfile }) {
  const result = {
    score: 0,
    maxScore: 3,
    issues: [],
    redFlags: [],
    data: {}
  };

  const requested = normalizeModelId(requestedModel);
  const returned = normalizeReturnedModel(provider, responseData, headers);
  result.data.requestedModel = requested;
  result.data.returnedModel = returned;

  if (!returned) {
    if (serviceProfile?.mode === 'official') {
      result.issues.push('官方直连响应未明确回传模型标识');
    } else {
      result.score = 1;
      result.issues.push('响应未明确回传模型标识');
    }
    return result;
  }

  if (returned === requested) {
    result.score = 3;
    return result;
  }

  const requestedResolution = resolveModelBenchmark(provider, requested);
  const returnedProvider = detectProvider(returned) || provider;
  const returnedResolution = resolveModelBenchmark(returnedProvider, returned);
  result.data.requestedFamily = requestedResolution.family;
  result.data.returnedFamily = returnedResolution.family;

  if (
    requestedResolution.family !== 'unknown' &&
    requestedResolution.family === returnedResolution.family
  ) {
    result.score = 2;
    result.issues.push(`模型回传不精确: 请求 ${requested}, 返回 ${returned}`);
    return result;
  }

  result.score = serviceProfile?.mode === 'compatible' ? 1 : 0;
  result.issues.push(`模型回传与请求不一致: 请求 ${requested}, 返回 ${returned}`);
  result.redFlags.push('模型标识与请求不一致，疑似模型映射或回传存在伪装');
  return result;
}

function inspectUsageTransparency({ provider, responseData, serviceProfile }) {
  const result = {
    score: 0,
    maxScore: 3,
    issues: [],
    redFlags: [],
    data: {}
  };

  const usage = provider === 'gemini' ? responseData?.usageMetadata : responseData?.usage;
  result.data.usage = usage || null;

  if (!usage || typeof usage !== 'object') {
    result.issues.push('响应缺少 usage 字段');
    if (serviceProfile?.mode === 'official') {
      result.redFlags.push('官方直连缺少 usage 字段');
    }
    return result;
  }

  if (provider === 'openai') {
    const prompt = usage.prompt_tokens;
    const completion = usage.completion_tokens;
    const total = usage.total_tokens;

    if (isPositiveInt(prompt) && isPositiveInt(completion)) {
      result.score += 2;
    } else {
      result.issues.push('usage 中缺少 prompt_tokens 或 completion_tokens');
    }

    if (isPositiveInt(total)) {
      if (isPositiveInt(prompt) && isPositiveInt(completion) && total !== prompt + completion) {
        result.issues.push('usage.total_tokens 与输入/输出 token 之和不一致');
        result.redFlags.push('usage 统计前后不一致');
      } else {
        result.score += 1;
      }
    } else {
      result.issues.push('usage 中缺少 total_tokens');
      if (serviceProfile?.mode === 'official') {
        result.redFlags.push('官方直连缺少 total_tokens');
      }
    }
  } else if (provider === 'anthropic') {
    const input = usage.input_tokens;
    const output = usage.output_tokens;

    if (isPositiveInt(input)) {
      result.score += 1.5;
    } else {
      result.issues.push('usage 中缺少 input_tokens');
    }

    if (isPositiveInt(output)) {
      result.score += 1.5;
    } else {
      result.issues.push('usage 中缺少 output_tokens');
    }
  } else if (provider === 'gemini') {
    const prompt = usage.promptTokenCount;
    const completion = usage.candidatesTokenCount;
    const total = usage.totalTokenCount;

    if (isPositiveInt(prompt) && isPositiveInt(completion)) {
      result.score += 2;
    } else {
      result.issues.push('usageMetadata 中缺少 promptTokenCount 或 candidatesTokenCount');
    }

    if (isPositiveInt(total)) {
      if (isPositiveInt(prompt) && isPositiveInt(completion) && total !== prompt + completion) {
        result.issues.push('usageMetadata.totalTokenCount 与输入/输出 token 之和不一致');
        result.redFlags.push('usage 统计前后不一致');
      } else {
        result.score += 1;
      }
    } else {
      result.issues.push('usageMetadata 中缺少 totalTokenCount');
      if (serviceProfile?.mode === 'official') {
        result.redFlags.push('官方直连缺少 totalTokenCount');
      }
    }
  }

  if (result.score === 0 && serviceProfile?.mode !== 'unknown') {
    result.redFlags.push('usage 透明度极低，计费可信度不足');
  }

  return result;
}

function inspectResponseConsistency({ provider, responseData, serviceProfile }) {
  const result = {
    score: 0,
    maxScore: 4,
    issues: [],
    redFlags: [],
    data: {}
  };

  if (!responseData || typeof responseData !== 'object') {
    result.issues.push('响应不是可解析对象');
    result.redFlags.push('响应结构异常');
    return result;
  }

  if (provider === 'openai') {
    const objectType = responseData.object;
    const choices = responseData.choices;
    const firstChoice = Array.isArray(choices) ? choices[0] : null;
    const content = firstChoice?.message?.content;

    if (typeof responseData.id === 'string' && Array.isArray(choices) && choices.length > 0) {
      result.score += 2;
    } else {
      result.issues.push('缺少 id 或 choices 结构');
    }

    if (objectType) {
      if (String(objectType).includes('chat.completion')) {
        result.score += 1;
      } else {
        result.issues.push(`object 字段异常: ${objectType}`);
      }
    } else if (serviceProfile?.mode === 'compatible') {
      result.score += 0.5;
      result.issues.push('兼容网关未回传 object 字段');
    }

    if (typeof content === 'string' || Array.isArray(firstChoice?.message?.content)) {
      result.score += 1;
    } else {
      result.issues.push('choices[0].message.content 结构异常');
      if (firstChoice?.message && !content) {
        result.redFlags.push('消息结构存在但内容为空');
      }
    }
  } else if (provider === 'anthropic') {
    const content = responseData.content;
    const firstBlock = Array.isArray(content) ? content[0] : null;

    if (typeof responseData.id === 'string' && Array.isArray(content) && content.length > 0) {
      result.score += 2;
    } else {
      result.issues.push('缺少 id 或 content 结构');
    }

    if (responseData.type === 'message' || !responseData.type) {
      result.score += 1;
    } else {
      result.issues.push(`type 字段异常: ${responseData.type}`);
    }

    if (firstBlock?.type === 'text' && typeof firstBlock.text === 'string') {
      result.score += 1;
    } else {
      result.issues.push('content[0] 不是标准文本块');
    }
  } else if (provider === 'gemini') {
    const candidates = responseData.candidates;
    const firstCandidate = Array.isArray(candidates) ? candidates[0] : null;
    const parts = firstCandidate?.content?.parts;
    const firstPart = Array.isArray(parts) ? parts[0] : null;

    if (
      (typeof responseData.responseId === 'string' || typeof responseData.id === 'string') &&
      Array.isArray(candidates) &&
      candidates.length > 0
    ) {
      result.score += 2;
    } else {
      result.issues.push('缺少 responseId 或 candidates 结构');
    }

    if (typeof responseData.modelVersion === 'string' && responseData.modelVersion.trim()) {
      result.score += 1;
    } else if (serviceProfile?.mode === 'compatible') {
      result.score += 0.5;
      result.issues.push('兼容网关未回传 modelVersion');
    } else {
      result.issues.push('缺少 modelVersion 字段');
    }

    if (typeof firstPart?.text === 'string' || firstPart?.functionCall) {
      result.score += 1;
    } else {
      result.issues.push('candidates[0].content.parts[0] 结构异常');
      if (firstCandidate?.content && !firstPart) {
        result.redFlags.push('消息结构存在但内容为空');
      }
    }
  }

  if (result.score <= 1) {
    result.redFlags.push('响应字段一致性较差，疑似伪兼容实现');
  }

  return result;
}

function normalizeReturnedModel(provider, responseData, headers) {
  const directModel = provider === 'gemini' ? responseData?.modelVersion : responseData?.model;
  if (typeof directModel === 'string' && directModel.trim()) {
    return normalizeModelId(directModel);
  }

  const lowerHeaders = Object.fromEntries(
    Object.entries(headers || {}).map(([key, value]) => [String(key).toLowerCase(), value])
  );

  if (provider === 'openai' && typeof lowerHeaders['openai-model'] === 'string') {
    return normalizeModelId(lowerHeaders['openai-model']);
  }

  if (provider === 'gemini' && typeof responseData?.model === 'string') {
    return normalizeModelId(responseData.model);
  }

  return '';
}

function isPositiveInt(value) {
  return Number.isInteger(value) && value >= 0;
}

module.exports = {
  inspectModelEcho,
  inspectResponseConsistency,
  inspectUsageTransparency
};
