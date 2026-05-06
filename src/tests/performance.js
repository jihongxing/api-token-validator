/**
 * 性能测试
 */

const HttpClient = require('../utils/http_client');
const { TEST_CASES, RED_FLAGS } = require('../utils/benchmark');
const {
  buildChatPayload,
  extractResponseText,
  getDefaultEndpoint,
  resolveModelBenchmark
} = require('../utils/provider');

class PerformanceTest {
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
      // 1. 响应延迟测试 (10分)
      const latencyTest = await this.testLatency();
      results.score += latencyTest.score;
      results.issues.push(...latencyTest.issues);
      results.redFlags.push(...latencyTest.redFlags);
      results.rawData.latency = latencyTest;

      // 2. 稳定性测试 (10分)
      const stabilityTest = await this.testStability();
      results.score += stabilityTest.score;
      results.issues.push(...stabilityTest.issues);
      results.redFlags.push(...stabilityTest.redFlags);
      results.rawData.stability = stabilityTest;

      // 3. 缓存识别测试 (5分)
      const cacheTest = await this.testCacheBehavior();
      results.score += cacheTest.score;
      results.issues.push(...cacheTest.issues);
      results.redFlags.push(...cacheTest.redFlags);
      results.rawData.cache = cacheTest;

    } catch (error) {
      results.issues.push(`性能测试失败: ${error.message}`);
    }

    return results;
  }

  async testLatency() {
    const result = {
      score: 0,
      maxScore: 10,
      issues: [],
      redFlags: [],
      data: {}
    };

    try {
      const provider = this.validator.provider;
      const model = this.validator.model;
      const resolution = resolveModelBenchmark(provider, model);
      const benchmark = resolution.benchmark;

      if (!benchmark) {
        result.score = 10;
        result.issues.push('无基准数据，跳过延迟测试');
        return result;
      }

      if (resolution.confidence < 0.8) {
        result.issues.push(`使用宽松基准映射: ${resolution.family} (${resolution.matchType})`);
      }

      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const payload = this.buildTestPayload(TEST_CASES.basic.prompt);

      // 执行多次请求测量延迟
      const latencies = [];
      const testRounds = 5;

      for (let i = 0; i < testRounds; i++) {
        const response = await this.client.post(endpoint, payload);
        if (response.success && response.metadata) {
          latencies.push(response.metadata.duration);
        }
        // 避免触发 rate limit
        await this.sleep(1000);
      }

      if (latencies.length === 0) {
        result.issues.push('无法获取延迟数据');
        return result;
      }

      // 计算统计数据
      latencies.sort((a, b) => a - b);
      const p50 = latencies[Math.floor(latencies.length * 0.5)];
      const p95 = latencies[Math.floor(latencies.length * 0.95)];
      const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;

      result.data = {
        latencies,
        p50,
        p95,
        avg,
        benchmark: benchmark.avgLatency,
        mapping: {
          family: resolution.family,
          matchType: resolution.matchType,
          confidence: resolution.confidence
        }
      };

      // 检查异常快的响应
      if (p50 < RED_FLAGS.suspiciouslyFastResponse.threshold) {
        result.redFlags.push(RED_FLAGS.suspiciouslyFastResponse.message);
        result.issues.push(`P50 延迟 ${p50}ms 异常快`);
      }

      // 与基准对比评分
      const expectedP50 = benchmark.avgLatency.p50;
      const deviation = Math.abs(p50 - expectedP50) / expectedP50;

      if (deviation <= 0.3) {
        result.score = 10; // 偏差 ≤30%，满分
      } else if (deviation <= 0.5) {
        result.score = 8; // 偏差 ≤50%
      } else if (deviation <= 1.0) {
        result.score = 6; // 偏差 ≤100%
      } else if (deviation <= 2.0) {
        result.score = 4; // 偏差 ≤200%
      } else {
        result.score = 2; // 偏差 >200%
        result.issues.push(`延迟偏差过大: ${Math.round(deviation * 100)}%`);
      }

      if (p50 > expectedP50 * 1.5) {
        result.issues.push(`响应延迟较高: P50=${p50}ms (预期=${expectedP50}ms)`);
      }

    } catch (error) {
      result.issues.push(`延迟测试异常: ${error.message}`);
    }

    return result;
  }

  async testStability() {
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

      const testRounds = 10;
      let successCount = 0;
      let failCount = 0;
      const errors = [];

      for (let i = 0; i < testRounds; i++) {
        const response = await this.client.post(endpoint, payload);
        if (response.success) {
          successCount++;
        } else {
          failCount++;
          errors.push(response.error);
        }
        await this.sleep(500);
      }

      result.data = {
        total: testRounds,
        success: successCount,
        fail: failCount,
        successRate: (successCount / testRounds) * 100,
        errors
      };

      // 根据成功率评分
      const successRate = successCount / testRounds;
      if (successRate >= 0.95) {
        result.score = 10;
      } else if (successRate >= 0.90) {
        result.score = 8;
      } else if (successRate >= 0.80) {
        result.score = 6;
      } else if (successRate >= 0.70) {
        result.score = 4;
      } else {
        result.score = 2;
      }

      if (failCount > 0) {
        result.issues.push(`${failCount}/${testRounds} 请求失败 (成功率: ${Math.round(successRate * 100)}%)`);
      }

      if (successRate < 0.9) {
        result.redFlags.push('稳定性较差，频繁出现请求失败');
      }

    } catch (error) {
      result.issues.push(`稳定性测试异常: ${error.message}`);
    }

    return result;
  }

  async testCacheBehavior() {
    const result = {
      score: 0,
      maxScore: 5,
      issues: [],
      redFlags: [],
      data: {
        repeated: [],
        unique: []
      }
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const repeatedPrompt = TEST_CASES.cacheDetection.repeatPrompt;

      for (let i = 0; i < 3; i++) {
        const response = await this.client.post(endpoint, this.buildTestPayload(repeatedPrompt));
        if (response.success && response.metadata) {
          result.data.repeated.push({
            duration: response.metadata.duration,
            text: extractResponseText(response.data, provider).trim()
          });
        }
        await this.sleep(400);
      }

      for (let i = 0; i < 3; i++) {
        const uniquePrompt = `${TEST_CASES.cacheDetection.uniquePromptPrefix} ${Date.now().toString(36)}-${i}. Reply with that nonce only.`;
        const response = await this.client.post(endpoint, this.buildTestPayload(uniquePrompt));
        if (response.success && response.metadata) {
          result.data.unique.push({
            duration: response.metadata.duration,
            text: extractResponseText(response.data, provider).trim(),
            prompt: uniquePrompt
          });
        }
        await this.sleep(400);
      }

      if (result.data.repeated.length < 2 || result.data.unique.length < 2) {
        result.issues.push('缓存识别样本不足');
        return result;
      }

      const repeatedAvg = this.average(result.data.repeated.map((item) => item.duration));
      const uniqueAvg = this.average(result.data.unique.map((item) => item.duration));
      const ratio = uniqueAvg > 0 ? repeatedAvg / uniqueAvg : 1;
      const repeatedUniqueOutputs = new Set(result.data.repeated.map((item) => item.text)).size;

      result.data.repeatedAvg = repeatedAvg;
      result.data.uniqueAvg = uniqueAvg;
      result.data.latencyRatio = ratio;
      result.data.repeatedOutputVariants = repeatedUniqueOutputs;

      if (ratio <= TEST_CASES.cacheDetection.suspiciousLatencyRatio && repeatedUniqueOutputs === 1) {
        result.score = 1;
        result.issues.push(`重复 prompt 平均耗时 ${Math.round(repeatedAvg)}ms，显著低于带 nonce 请求的 ${Math.round(uniqueAvg)}ms`);
        result.redFlags.push('重复 prompt 命中缓存的概率较高');
      } else if (ratio <= 0.8) {
        result.score = 3;
        result.issues.push(`重复 prompt 平均耗时 ${Math.round(repeatedAvg)}ms，低于带 nonce 请求的 ${Math.round(uniqueAvg)}ms`);
      } else {
        result.score = 5;
      }
    } catch (error) {
      result.issues.push(`缓存识别测试异常: ${error.message}`);
    }

    return result;
  }

  buildTestPayload(prompt) {
    const provider = this.validator.provider;

    return buildChatPayload({
      provider,
      model: this.validator.model,
      prompt,
      maxTokens: 50
    });
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  average(values) {
    if (!Array.isArray(values) || values.length === 0) {
      return 0;
    }

    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }
}

module.exports = PerformanceTest;
