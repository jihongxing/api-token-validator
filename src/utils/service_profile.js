function safeHostname(baseUrl = '') {
  try {
    return new URL(baseUrl).hostname.toLowerCase();
  } catch (error) {
    return '';
  }
}

function isOfficialHost(provider, hostname) {
  if (!hostname) return false;

  if (provider === 'anthropic') {
    return hostname === 'api.anthropic.com';
  }

  if (provider === 'gemini') {
    return hostname === 'generativelanguage.googleapis.com';
  }

  if (provider === 'openai') {
    return hostname === 'api.openai.com';
  }

  return false;
}

function classifyServiceProfile({ provider, baseUrl, headers = {}, responseData }) {
  const hostname = safeHostname(baseUrl);
  const normalizedHeaders = normalizeHeaders(headers);
  const notes = [];
  let mode = 'unknown';

  if (isOfficialHost(provider, hostname)) {
    mode = 'official';
    notes.push('命中官方域名');
  } else if (looksCompatibleResponse(provider, responseData)) {
    mode = 'compatible';
    notes.push('响应结构符合兼容接口');
  }

  if (provider === 'anthropic' && normalizedHeaders['anthropic-version']) {
    notes.push('响应/链路中出现 anthropic 版本痕迹');
  }

  if (provider === 'gemini' && responseData?.modelVersion) {
    notes.push('响应包含 Gemini modelVersion');
  }

  if (provider === 'openai' && normalizedHeaders['openai-model']) {
    notes.push('响应头包含 openai-model');
  }

  return {
    mode,
    provider,
    hostname,
    isOfficialHost: isOfficialHost(provider, hostname),
    notes
  };
}

function looksCompatibleResponse(provider, responseData) {
  if (!responseData || typeof responseData !== 'object') {
    return false;
  }

  if (provider === 'anthropic') {
    return Boolean(responseData.type || responseData.content || responseData.usage);
  }

  if (provider === 'openai') {
    return Boolean(responseData.choices || responseData.object || responseData.usage);
  }

  if (provider === 'gemini') {
    return Boolean(responseData.candidates || responseData.responseId || responseData.usageMetadata);
  }

  return false;
}

function normalizeHeaders(headers) {
  return Object.fromEntries(
    Object.entries(headers || {}).map(([key, value]) => [String(key).toLowerCase(), value])
  );
}

function getBillingTolerance(baseTolerance, mode) {
  if (mode === 'official') {
    return baseTolerance;
  }

  if (mode === 'compatible') {
    return Math.max(baseTolerance * 2, 0.1);
  }

  return Math.max(baseTolerance * 2.5, 0.12);
}

module.exports = {
  classifyServiceProfile,
  getBillingTolerance,
  normalizeHeaders,
  safeHostname
};
