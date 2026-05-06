/**
 * 真实性测试
 */

const HttpClient = require('../utils/http_client');
const { BENCHMARKS, TEST_CASES, RED_FLAGS } = require('../utils/benchmark');
const {
  buildChatPayload,
  extractResponseText,
  extractToolCall,
  getDefaultEndpoint,
  resolveModelBenchmark
} = require('../utils/provider');
const {
  classifyServiceProfile,
  normalizeHeaders
} = require('../utils/service_profile');
const {
  inspectModelEcho,
  inspectResponseConsistency,
  inspectUsageTransparency
} = require('../utils/authenticity_checks');

class AuthenticityTest {
  constructor(validator) {
    this.validator = validator;
    this.client = new HttpClient({
      baseUrl: validator.baseUrl,
      apiKey: validator.apiKey,
      provider: validator.provider
    });
    this.maxScore = 40;
  }

  async run() {
    const results = {
      score: 0,
      maxScore: this.maxScore,
      issues: [],
      redFlags: [],
      rawData: {}
    };

    try {
      // 1. 响应头验证 (10分)
      const headerTest = await this.testResponseHeaders();
      results.score += headerTest.score;
      results.issues.push(...headerTest.issues);
      results.redFlags.push(...headerTest.redFlags);
      results.rawData.headers = headerTest.data;
      results.rawData.serviceProfile = headerTest.data.serviceProfile;

      // 2. 模型行为验证 (10分)
      const behaviorTest = await this.testModelBehavior();
      results.score += behaviorTest.score;
      results.issues.push(...behaviorTest.issues);
      results.redFlags.push(...behaviorTest.redFlags);
      results.rawData.behavior = behaviorTest.data;

      // 3. 能力真伪验证 (10分)
      const capabilityTest = await this.testCapabilityBenchmark();
      results.score += capabilityTest.score;
      results.issues.push(...capabilityTest.issues);
      results.redFlags.push(...capabilityTest.redFlags);
      results.rawData.capability = capabilityTest.data;

      // 4. API 格式验证 (10分)
      const formatTest = await this.testAPIFormat();
      results.score += formatTest.score;
      results.issues.push(...formatTest.issues);
      results.redFlags.push(...formatTest.redFlags);
      results.rawData.format = formatTest.data;

    } catch (error) {
      results.issues.push(`真实性测试失败: ${error.message}`);
      results.redFlags.push('无法完成真实性验证');
    }

    return results;
  }

  async testResponseHeaders() {
    const result = {
      score: 0,
      maxScore: 10,
      issues: [],
      redFlags: [],
      data: {}
    };

    try {
      const provider = this.validator.provider;
      const benchmark = BENCHMARKS[provider];

      if (!benchmark) {
        result.issues.push('未知的 provider，无法验证响应头');
        return result;
      }

      // 发送测试请求
      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const payload = this.buildTestPayload(TEST_CASES.basic.prompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push(`API 请求失败: ${response.error}`);
        return result;
      }

      result.data.headers = response.headers;
      result.data.serviceProfile = classifyServiceProfile({
        provider,
        baseUrl: this.validator.baseUrl,
        headers: response.headers,
        responseData: response.data
      });
      const headerMap = normalizeHeaders(response.headers);
      const profile = result.data.serviceProfile;

      // 检查必需的响应头
      const requiredHeaders = benchmark.responseHeaders.required;
      const missingHeaders = [];

      for (const header of requiredHeaders) {
        const headerValue = response.headers[header] || response.headers[header.toLowerCase()];
        if (!headerValue) {
          missingHeaders.push(header);
        }
      }

      if (profile.mode === 'official') {
        if (missingHeaders.length === 0) {
          result.score += 5;
        } else {
          result.issues.push(`缺少必需响应头: ${missingHeaders.join(', ')}`);
          result.redFlags.push(RED_FLAGS.missingRequiredHeaders.message);
        }
      } else {
        const genericSignals = [
          'x-request-id',
          'request-id',
          'content-type'
        ].filter((header) => headerMap[header]).length;

        result.score += genericSignals >= 2 ? 5 : genericSignals >= 1 ? 3 : 1;
        if (missingHeaders.length > 0) {
          result.issues.push(`兼容网关未暴露完整官方响应头: ${missingHeaders.join(', ')}`);
        }
      }

      // 检查响应头格式
      const patterns = benchmark.responseHeaders.patterns;
      let formatMatches = 0;
      let formatTotal = 0;

      for (const [header, pattern] of Object.entries(patterns)) {
        formatTotal++;
        const headerValue = response.headers[header] || response.headers[header.toLowerCase()];
        if (headerValue && pattern.test(headerValue)) {
          formatMatches++;
        } else if (headerValue) {
          result.issues.push(`响应头格式不匹配: ${header}`);
        }
      }

      if (formatTotal > 0) {
        result.score += Math.round((formatMatches / formatTotal) * 5);
      }

      if (profile.mode !== 'official' && formatMatches === 0) {
        result.issues.push('未发现可验证的官方响应头格式，按兼容实现处理');
      }

    } catch (error) {
      result.issues.push(`响应头测试异常: ${error.message}`);
    }

    return result;
  }

  async testModelBehavior() {
    const result = {
      score: 0,
      maxScore: 10,
      issues: [],
      redFlags: [],
      data: {}
    };

    try {
      const provider = this.validator.provider;
      const testCase = TEST_CASES.modelBehavior[provider];

      if (!testCase) {
        result.score = 10; // 未知 provider，给满分
        return result;
      }

      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const exactPayload = this.buildTestPayload(testCase.prompt);
      const exactResponse = await this.client.post(endpoint, exactPayload);

      if (!exactResponse.success) {
        result.issues.push('模型行为测试请求失败');
        return result;
      }

      const exactText = extractResponseText(exactResponse.data, provider).trim();
      result.data.response = exactText;
      result.data.expectedExact = testCase.expectedExact;

      const foundKeywords = testCase.expectedKeywords.filter((keyword) =>
        exactText.toLowerCase().includes(keyword.toLowerCase())
      );
      result.score += Math.round((foundKeywords.length / testCase.expectedKeywords.length) * 6);

      if (exactText === testCase.expectedExact) {
        result.score += 2;
      } else {
        result.issues.push(`模型未按要求精确输出: 期望 ${testCase.expectedExact}, 实际 ${exactText || '空响应'}`);
      }

      const nonce = `nonce-${Date.now().toString(36)}`;
      const noncePayload = this.buildTestPayload(`Reply with exactly this token and nothing else: ${nonce}`);
      const nonceResponse = await this.client.post(endpoint, noncePayload);

      if (!nonceResponse.success) {
        result.issues.push('随机口令回显测试失败');
        return result;
      }

      const nonceText = extractResponseText(nonceResponse.data, provider).trim();
      result.data.nonce = nonce;
      result.data.nonceResponse = nonceText;

      if (nonceText === nonce) {
        result.score += 2;
      } else if (nonceText.includes(nonce)) {
        result.score += 1;
        result.issues.push(`随机口令回显不精确: 期望 ${nonce}, 实际 ${nonceText}`);
      } else {
        result.issues.push(`随机口令未被正确回显: 期望 ${nonce}, 实际 ${nonceText || '空响应'}`);
        result.redFlags.push('模型行为与精确指令不符，疑似存在包装或改写');
      }

      if (foundKeywords.length < testCase.expectedKeywords.length) {
        result.issues.push(`模型响应缺少预期关键词: ${testCase.expectedKeywords.join(', ')}`);
        if (foundKeywords.length === 0) {
          result.redFlags.push(RED_FLAGS.unexpectedModelBehavior.message);
        }
      }

    } catch (error) {
      result.issues.push(`模型行为测试异常: ${error.message}`);
    }

    return result;
  }

  async testAPIFormat() {
    const result = {
      score: 0,
      maxScore: 10,
      issues: [],
      redFlags: [],
      data: {}
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const payload = this.buildTestPayload(TEST_CASES.basic.prompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push('API 格式测试请求失败');
        return result;
      }

      result.data.response = response.data;
      const profile = classifyServiceProfile({
        provider,
        baseUrl: this.validator.baseUrl,
        headers: response.headers,
        responseData: response.data
      });
      result.data.serviceProfile = profile;

      const consistencyCheck = inspectResponseConsistency({
        provider,
        responseData: response.data,
        serviceProfile: profile
      });
      const usageCheck = inspectUsageTransparency({
        provider,
        responseData: response.data,
        serviceProfile: profile
      });
      const modelEchoCheck = inspectModelEcho({
        provider,
        requestedModel: this.validator.model,
        responseData: response.data,
        headers: response.headers,
        serviceProfile: profile
      });

      result.score += consistencyCheck.score + usageCheck.score + modelEchoCheck.score;
      result.issues.push(...consistencyCheck.issues, ...usageCheck.issues, ...modelEchoCheck.issues);
      result.redFlags.push(...consistencyCheck.redFlags, ...usageCheck.redFlags, ...modelEchoCheck.redFlags);
      result.data.consistency = consistencyCheck;
      result.data.usageTransparency = usageCheck;
      result.data.modelEcho = modelEchoCheck;

      if (profile.mode === 'compatible') {
        result.issues.push('检测到兼容网关：响应结构可信，但不按官方直连完全等价处理');
      } else if (profile.mode === 'unknown') {
        result.issues.push('服务类型未能明确识别，真实性结论应谨慎解读');
      }

    } catch (error) {
      result.issues.push(`API 格式测试异常: ${error.message}`);
    }

    return result;
  }

  async testCapabilityBenchmark() {
    const result = {
      score: 0,
      maxScore: 10,
      issues: [],
      redFlags: [],
      data: {
        probes: []
      }
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const resolution = resolveModelBenchmark(provider, this.validator.model);
      const family = resolution.family || 'unknown';
      const benchmark = TEST_CASES.capabilityBenchmark;
      const familyConfig = benchmark.families?.[provider]?.[family] || benchmark.families?.[provider]?.unknown;
      const threshold = familyConfig?.threshold ?? 0.5;
      const probeIds = familyConfig?.probeIds || [];

      result.data.family = family;
      result.data.threshold = threshold;
      result.data.probeIds = probeIds;

      for (const probeId of probeIds) {
        const probe = benchmark.probes?.[probeId];
        if (!probe) {
          result.issues.push(`能力探针 ${probeId} 未定义`);
          continue;
        }

        const payload = this.buildCapabilityPayload(probe, benchmark.toolCatalog);
        const response = await this.client.post(endpoint, payload);
        const responseText = response.success ? extractResponseText(response.data, provider).trim() : '';
        const toolCall = response.success ? extractToolCall(response.data, provider) : null;
        const passed = response.success
          ? this.evaluateCapabilityProbe(probe, { responseText, responseData: response.data, toolCall, provider })
          : false;

        result.data.probes.push({
          id: probe.id,
          category: probe.category,
          expected: probe.expected,
          actual: responseText,
          toolCallName: toolCall?.name || toolCall?.function?.name || null,
          passed
        });

        if (!response.success) {
          result.issues.push(`能力探针 ${probe.id} 请求失败`);
        } else if (!passed) {
          result.issues.push(`能力探针 ${probe.id} 未通过`);
        }

        await this.sleep(300);
      }

      const total = result.data.probes.length;
      const passedCount = result.data.probes.filter((probe) => probe.passed).length;
      const passRatio = total > 0 ? passedCount / total : 0;

      result.data.total = total;
      result.data.passed = passedCount;
      result.data.passRatio = passRatio;

      if (passRatio >= threshold) {
        result.score = 10;
      } else if (passRatio >= Math.max(0, threshold - 0.15)) {
        result.score = 7;
        result.issues.push(`能力基准略低于 ${family} 家族预期`);
      } else if (passRatio >= Math.max(0, threshold - 0.3)) {
        result.score = 4;
        result.issues.push(`能力基准明显低于 ${family} 家族预期`);
      } else {
        result.score = 1;
        result.issues.push(`能力基准严重低于 ${family} 家族预期`);
        result.redFlags.push('能力表现低于声明模型档位，疑似以次充好');
      }

      if (threshold >= 0.75 && passRatio < threshold) {
        result.redFlags.push('高档模型声明与能力基准不匹配');
      }
    } catch (error) {
      result.issues.push(`能力基准测试异常: ${error.message}`);
    }

    return result;
  }

  buildTestPayload(prompt) {
    const provider = this.validator.provider;

    return buildChatPayload({
      provider,
      model: this.validator.model,
      prompt,
      maxTokens: 100
    });
  }

  buildCapabilityPayload(probe, toolCatalog) {
    return buildChatPayload({
      provider: this.validator.provider,
      model: this.validator.model,
      prompt: probe.prompt,
      maxTokens: 120,
      tools: probe.type === 'tool' ? toolCatalog : undefined,
      responseFormat: probe.responseFormat
    });
  }

  evaluateCapabilityProbe(probe, context) {
    const responseText = context?.responseText;
    const toolCall = context?.toolCall;

    if (probe.type === 'tool') {
      const toolName = toolCall?.name || toolCall?.function?.name;
      return toolName === probe.expectedToolName;
    }

    if (!responseText) {
      return false;
    }

    if (probe.type === 'json') {
      try {
        const parsed = JSON.parse(responseText);
        return Object.entries(probe.expected).every(([key, value]) => this.deepEqual(parsed?.[key], value));
      } catch (error) {
        return false;
      }
    }

    return this.normalizeText(responseText) === this.normalizeText(probe.expected);
  }

  normalizeText(value) {
    return String(value).trim().toLowerCase().replace(/\s+/g, '');
  }

  deepEqual(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

module.exports = AuthenticityTest;
