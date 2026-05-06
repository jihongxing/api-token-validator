/**
 * 功能完整性测试
 */

const HttpClient = require('../utils/http_client');
const { TEST_CASES } = require('../utils/benchmark');
const {
  buildChatPayload,
  extractResponseText,
  extractToolCall,
  getDefaultEndpoint,
  resolveModelBenchmark
} = require('../utils/provider');

class FeaturesTest {
  constructor(validator) {
    this.validator = validator;
    this.client = new HttpClient({
      baseUrl: validator.baseUrl,
      apiKey: validator.apiKey,
      provider: validator.provider
    });
    this.maxScore = 15;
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
      const provider = this.validator.provider;
      const model = this.validator.model;
      const resolution = resolveModelBenchmark(provider, model);
      const benchmark = resolution.benchmark;

      if (!benchmark) {
        results.score = 15;
        results.issues.push('无基准数据，跳过功能测试');
        return results;
      }

      if (resolution.confidence < 0.8) {
        results.issues.push(`使用宽松基准映射: ${resolution.family} (${resolution.matchType})`);
      }

      const features = benchmark.features || [];
      const featureTests = [];

      // 1. Streaming 支持测试
      if (features.includes('streaming')) {
        const streamTest = await this.testStreaming();
        featureTests.push({ name: 'streaming', ...streamTest });
      }

      // 2. Tools 支持测试
      if (features.includes('tools')) {
        const toolsTest = await this.testTools();
        featureTests.push({ name: 'tools', ...toolsTest });
      }

      // 3. Vision 支持测试
      if (features.includes('vision')) {
        const visionTest = await this.testVision();
        featureTests.push({ name: 'vision', ...visionTest });
      }

      // 4. JSON / structured output 支持测试
      if (features.includes('json_mode') || features.includes('structured_outputs')) {
        const jsonTest = await this.testJsonMode();
        featureTests.push({ name: 'json_mode', ...jsonTest });
      }

      results.rawData.featureChecks = featureTests;
      results.rawData.mapping = {
        family: resolution.family,
        matchType: resolution.matchType,
        confidence: resolution.confidence
      };

      // 计算总分
      const totalFeatures = featureTests.length;
      if (totalFeatures === 0) {
        results.score = 15;
      } else {
        const scoredFeatures = featureTests.filter((f) => !f.skipped);
        const passedFeatures = scoredFeatures.filter((f) => f.passed).length;

        if (scoredFeatures.length === 0) {
          results.score = 15;
        } else {
          results.score = Math.round((passedFeatures / scoredFeatures.length) * 15);
        }

        featureTests.forEach(test => {
          if (test.skipped) {
            results.issues.push(`${test.name} 测试尚未实现，当前记为未评分`);
          } else if (!test.passed) {
            results.issues.push(`不支持 ${test.name} 功能`);
          }
        });

        if (scoredFeatures.length > 0 && passedFeatures < scoredFeatures.length * 0.5) {
          results.redFlags.push('缺少多个官方标准功能');
        }
      }

    } catch (error) {
      results.issues.push(`功能测试失败: ${error.message}`);
    }

    return results;
  }

  async testStreaming() {
    const result = {
      passed: false,
      data: {},
      issues: []
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model, { stream: true });
      const payload = {
        ...this.buildTestPayload(TEST_CASES.streaming.prompt),
        stream: true
      };

      const response = await this.client.stream(endpoint, payload, () => {
        // 接收到流数据
      });

      result.data.chunkCount = response.chunks?.length || 0;

      if (response.success && response.chunks && response.chunks.length >= TEST_CASES.streaming.expectedChunks.min) {
        result.passed = true;
      } else {
        result.issues.push('Streaming 功能不可用');
      }

    } catch (error) {
      result.issues.push(`Streaming 测试失败: ${error.message}`);
    }

    return result;
  }

  async testTools() {
    const result = {
      passed: false,
      data: {},
      issues: []
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);

      const tools = [{
        name: 'get_weather',
        description: 'Get the current weather in a location',
        input_schema: {
          type: 'object',
          properties: {
            location: {
              type: 'string',
              description: 'The city and state'
            }
          },
          required: ['location']
        }
      }];

      const payload = {
        ...this.buildTestPayload('What is the weather in San Francisco?'),
        tools
      };

      const response = await this.client.post(endpoint, payload);

      const toolCall = response.success ? extractToolCall(response.data, provider) : null;
      result.data.toolCall = toolCall;

      if (response.success && toolCall) {
        result.passed = true;
      } else {
        result.issues.push('Tools 功能不可用或未返回 tool call');
      }

    } catch (error) {
      result.issues.push(`Tools 测试失败: ${error.message}`);
    }

    return result;
  }

  async testVision() {
    const result = {
      passed: false,
      data: {},
      issues: []
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const payload = buildChatPayload({
        provider,
        model: this.validator.model,
        maxTokens: 60,
        content: this.buildVisionContent(provider)
      });

      const response = await this.client.post(endpoint, payload);
      const responseText = response.success ? extractResponseText(response.data, provider) : '';
      result.data.response = responseText;

      if (response.success && responseText) {
        result.passed = true;
      } else {
        result.issues.push('Vision 功能不可用');
      }
    } catch (error) {
      result.issues.push(`Vision 测试失败: ${error.message}`);
    }

    return result;
  }

  async testJsonMode() {
    const result = {
      passed: false,
      data: {},
      issues: []
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);
      const payload = buildChatPayload({
        provider,
        model: this.validator.model,
        prompt: TEST_CASES.jsonMode.prompt,
        maxTokens: 80,
        responseFormat: { type: 'json_object' }
      });

      const response = await this.client.post(endpoint, payload);
      const responseText = response.success ? extractResponseText(response.data, provider) : '';
      result.data.response = responseText;

      if (!response.success || !responseText) {
        result.issues.push('JSON mode 功能不可用');
        return result;
      }

      const parsed = JSON.parse(responseText);
      result.data.parsed = parsed;

      if (TEST_CASES.jsonMode.requiredKeys.every((key) => Object.prototype.hasOwnProperty.call(parsed, key))) {
        result.passed = true;
      } else {
        result.issues.push('JSON mode 未返回要求的字段');
      }
    } catch (error) {
      result.issues.push(`JSON mode 测试失败: ${error.message}`);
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

  buildVisionContent(provider) {
    const tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg==';

    if (provider === 'anthropic') {
      return [
        { type: 'text', text: 'Describe the image in one short phrase.' },
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: 'image/png',
            data: tinyPngBase64
          }
        }
      ];
    }

    return [
      { type: 'text', text: 'Describe the image in one short phrase.' },
      {
        type: 'image_url',
        image_url: {
          url: `data:image/png;base64,${tinyPngBase64}`
        }
      }
    ];
  }
}

module.exports = FeaturesTest;
