/**
 * 真实性测试
 */

const HttpClient = require('../utils/http_client');
const { BENCHMARKS, TEST_CASES, RED_FLAGS } = require('../utils/benchmark');
const {
  buildChatPayload,
  extractResponseText,
  getDefaultEndpoint
} = require('../utils/provider');

class AuthenticityTest {
  constructor(validator) {
    this.validator = validator;
    this.client = new HttpClient({
      baseUrl: validator.baseUrl,
      apiKey: validator.apiKey,
      provider: validator.provider
    });
    this.maxScore = 30;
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

      // 2. 模型行为验证 (10分)
      const behaviorTest = await this.testModelBehavior();
      results.score += behaviorTest.score;
      results.issues.push(...behaviorTest.issues);
      results.redFlags.push(...behaviorTest.redFlags);
      results.rawData.behavior = behaviorTest.data;

      // 3. API 格式验证 (10分)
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
      const endpoint = getDefaultEndpoint(provider);
      const payload = this.buildTestPayload(TEST_CASES.basic.prompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push(`API 请求失败: ${response.error}`);
        return result;
      }

      result.data.headers = response.headers;

      // 检查必需的响应头
      const requiredHeaders = benchmark.responseHeaders.required;
      const missingHeaders = [];

      for (const header of requiredHeaders) {
        const headerValue = response.headers[header] || response.headers[header.toLowerCase()];
        if (!headerValue) {
          missingHeaders.push(header);
        }
      }

      if (missingHeaders.length === 0) {
        result.score += 5;
      } else {
        result.issues.push(`缺少必需响应头: ${missingHeaders.join(', ')}`);
        result.redFlags.push(RED_FLAGS.missingRequiredHeaders.message);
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

      const endpoint = getDefaultEndpoint(provider);
      const payload = this.buildTestPayload(testCase.prompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push('模型行为测试请求失败');
        return result;
      }

      // 提取响应文本
      const responseText = extractResponseText(response.data, provider);
      result.data.response = responseText;

      // 检查关键词
      const foundKeywords = testCase.expectedKeywords.filter(keyword =>
        responseText.toLowerCase().includes(keyword.toLowerCase())
      );

      const keywordScore = (foundKeywords.length / testCase.expectedKeywords.length) * 10;
      result.score = Math.round(keywordScore);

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
      const endpoint = getDefaultEndpoint(provider);
      const payload = this.buildTestPayload(TEST_CASES.basic.prompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push('API 格式测试请求失败');
        return result;
      }

      result.data.response = response.data;

      // 检查响应结构
      if (provider === 'anthropic') {
        if (response.data.id && response.data.content && response.data.usage) {
          result.score += 5;
        } else {
          result.issues.push('响应结构不符合 Anthropic API 规范');
        }

        if (response.data.usage && response.data.usage.input_tokens && response.data.usage.output_tokens) {
          result.score += 5;
        } else {
          result.issues.push('缺少 token 使用统计');
        }
      } else if (provider === 'openai') {
        if (response.data.id && response.data.choices && response.data.usage) {
          result.score += 5;
        } else {
          result.issues.push('响应结构不符合 OpenAI API 规范');
        }

        if (response.data.usage && response.data.usage.prompt_tokens && response.data.usage.completion_tokens) {
          result.score += 5;
        } else {
          result.issues.push('缺少 token 使用统计');
        }
      }

    } catch (error) {
      result.issues.push(`API 格式测试异常: ${error.message}`);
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
}

module.exports = AuthenticityTest;
