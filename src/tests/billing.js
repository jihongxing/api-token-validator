/**
 * 计费准确性测试
 */

const HttpClient = require('../utils/http_client');
const { BENCHMARKS, TEST_CASES, RED_FLAGS } = require('../utils/benchmark');
const {
  buildChatPayload,
  extractUsage,
  getDefaultEndpoint
} = require('../utils/provider');
const {
  classifyServiceProfile,
  getBillingTolerance
} = require('../utils/service_profile');

class BillingTest {
  constructor(validator) {
    this.validator = validator;
    this.client = new HttpClient({
      baseUrl: validator.baseUrl,
      apiKey: validator.apiKey,
      provider: validator.provider
    });
    this.maxScore = 25;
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
      // 1. Token 计数准确性 (15分)
      const tokenTest = await this.testTokenCounting();
      results.score += tokenTest.score;
      results.issues.push(...tokenTest.issues);
      results.redFlags.push(...tokenTest.redFlags);
      results.rawData.tokenCounting = tokenTest;

      // 2. 计费一致性 (10分)
      const consistencyTest = await this.testBillingConsistency();
      results.score += consistencyTest.score;
      results.issues.push(...consistencyTest.issues);
      results.redFlags.push(...consistencyTest.redFlags);
      results.rawData.consistency = consistencyTest;

    } catch (error) {
      results.issues.push(`计费测试失败: ${error.message}`);
    }

    return results;
  }

  async testTokenCounting() {
    const result = {
      score: 0,
      maxScore: 15,
      issues: [],
      redFlags: [],
      data: {}
    };

    try {
      const provider = this.validator.provider;
      const benchmark = BENCHMARKS[provider];

      if (!benchmark) {
        result.score = 15;
        result.issues.push('无基准数据，跳过 token 计数测试');
        return result;
      }

      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const testCase = TEST_CASES.tokenCounting;
      const payload = this.buildTestPayload(testCase.prompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push('Token 计数测试请求失败');
        return result;
      }

      // 提取 token 使用数据
      const usage = extractUsage(response.data, provider);
      const profile = classifyServiceProfile({
        provider,
        baseUrl: this.validator.baseUrl,
        headers: response.headers,
        responseData: response.data
      });
      result.data.usage = usage;
      result.data.serviceProfile = profile;

      if (!usage.inputTokens || !usage.outputTokens) {
        result.issues.push('无法获取 token 使用数据');
        result.redFlags.push('缺少 token 计数信息');
        return result;
      }

      // 估算预期 token 数
      const expectedInputTokens = this.estimateExpectedInputTokens(testCase.prompt, benchmark);
      const tolerance = getBillingTolerance(benchmark.tokenCounting.tolerance, profile.mode);

      result.data.expected = expectedInputTokens;
      result.data.actual = usage.inputTokens;
      result.data.deviation = Math.abs(usage.inputTokens - expectedInputTokens) / expectedInputTokens;
      result.data.tolerance = tolerance;

      // 检查偏差
      if (result.data.deviation <= tolerance) {
        result.score = 10;
      } else if (result.data.deviation <= tolerance * 2) {
        result.score = 8;
        result.issues.push(`Token 计数偏差 ${Math.round(result.data.deviation * 100)}%`);
      } else if (result.data.deviation <= tolerance * 3) {
        result.score = 5;
        result.issues.push(`Token 计数偏差较大 ${Math.round(result.data.deviation * 100)}%`);
      } else {
        result.score = 2;
        result.issues.push(`Token 计数严重偏差 ${Math.round(result.data.deviation * 100)}%`);
        result.redFlags.push(RED_FLAGS.tokenCountDeviation.message);
      }

      // 检查是否虚报 token
      if (usage.inputTokens > expectedInputTokens * (1 + tolerance * 3)) {
        result.redFlags.push('疑似虚报 token 消耗');
      }

      if (profile.mode === 'compatible' && result.data.deviation > benchmark.tokenCounting.tolerance) {
        result.issues.push('兼容网关已使用宽松 token 容忍度');
      }

      const scalingCheck = await this.testTokenScaling(endpoint, benchmark, tolerance, profile.mode);
      result.score += scalingCheck.score;
      result.issues.push(...scalingCheck.issues);
      result.redFlags.push(...scalingCheck.redFlags);
      result.data.scaling = scalingCheck.data;

    } catch (error) {
      result.issues.push(`Token 计数测试异常: ${error.message}`);
    }

    return result;
  }

  async testBillingConsistency() {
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
      let profile = null;

      // 多次请求相同内容，检查计费一致性
      const usages = [];
      const testRounds = 3;

      for (let i = 0; i < testRounds; i++) {
        const response = await this.client.post(endpoint, payload);
        if (response.success) {
          const usage = extractUsage(response.data, provider);
          usages.push(usage);
          if (!profile) {
            profile = classifyServiceProfile({
              provider,
              baseUrl: this.validator.baseUrl,
              headers: response.headers,
              responseData: response.data
            });
          }
        }
        await this.sleep(1000);
      }

      if (usages.length < testRounds) {
        result.issues.push('无法完成一致性测试');
        return result;
      }

      result.data.usages = usages;
      result.data.serviceProfile = profile;

      // 检查 input tokens 是否一致
      const inputTokens = usages.map(u => u.inputTokens);
      const inputTokensSet = new Set(inputTokens);
      const strictTolerance = profile?.mode === 'official' ? 0.05 : profile?.mode === 'compatible' ? 0.1 : 0.12;

      if (inputTokensSet.size === 1) {
        result.score = 10; // 完全一致
      } else {
        const maxDiff = Math.max(...inputTokens) - Math.min(...inputTokens);
        const avgTokens = inputTokens.reduce((a, b) => a + b, 0) / inputTokens.length;
        const diffPercent = maxDiff / avgTokens;

        if (diffPercent <= strictTolerance) {
          result.score = 8; // 偏差 ≤5%
        } else if (diffPercent <= strictTolerance * 2) {
          result.score = 6; // 偏差 ≤10%
        } else {
          result.score = 4; // 偏差 >10%
          result.issues.push(`相同请求的 token 计数不一致，最大偏差 ${Math.round(diffPercent * 100)}%`);
        }
      }

      const missingUsageCount = usages.filter((usage) => !usage.inputTokens).length;
      if (missingUsageCount > 0) {
        result.issues.push(`${missingUsageCount}/${usages.length} 次请求缺少可用 token 统计`);
      }

    } catch (error) {
      result.issues.push(`计费一致性测试异常: ${error.message}`);
    }

    return result;
  }

  async testTokenScaling(endpoint, benchmark, tolerance, mode) {
    const result = {
      score: 0,
      issues: [],
      redFlags: [],
      data: {
        samples: []
      }
    };

    try {
      const provider = this.validator.provider;

      for (const variant of TEST_CASES.tokenCountingVariants || []) {
        const response = await this.client.post(endpoint, this.buildTestPayload(variant.prompt));
        if (!response.success) {
          result.issues.push(`${variant.name} token 扩展测试失败`);
          continue;
        }

        const usage = extractUsage(response.data, provider);
        const expected = this.estimateExpectedInputTokens(variant.prompt, benchmark);
        result.data.samples.push({
          name: variant.name,
          expected,
          actual: usage.inputTokens
        });
      }

      if (result.data.samples.length < 2) {
        return result;
      }

      const shortSample = result.data.samples[0];
      const longSample = result.data.samples[result.data.samples.length - 1];
      const expectedDelta = Math.max(1, longSample.expected - shortSample.expected);
      const actualDelta = Math.max(0, longSample.actual - shortSample.actual);
      const scalingDeviation = Math.abs(actualDelta - expectedDelta) / expectedDelta;

      result.data.expectedDelta = expectedDelta;
      result.data.actualDelta = actualDelta;
      result.data.scalingDeviation = scalingDeviation;

      if (scalingDeviation <= tolerance * 1.5) {
        result.score = 5;
      } else if (scalingDeviation <= tolerance * 3) {
        result.score = 3;
        result.issues.push(`Token 增量计费偏差 ${Math.round(scalingDeviation * 100)}%`);
      } else {
        result.score = 1;
        result.issues.push(`Token 增量计费异常 ${Math.round(scalingDeviation * 100)}%`);
        if (actualDelta > expectedDelta * (1 + tolerance * 3)) {
          result.redFlags.push('不同长度 prompt 的计费增量异常偏高');
        }
      }

      if (mode === 'compatible' && scalingDeviation > tolerance) {
        result.issues.push('兼容网关的 token 增量计费与输入长度不够线性');
      }
    } catch (error) {
      result.issues.push(`Token 扩展计费测试异常: ${error.message}`);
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

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  estimateExpectedInputTokens(prompt, benchmark) {
    return Math.ceil(prompt.length / benchmark.tokenCounting.avgCharsPerToken);
  }
}

module.exports = BillingTest;
