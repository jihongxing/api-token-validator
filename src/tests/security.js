/**
 * 安全性测试
 */

const HttpClient = require('../utils/http_client');
const { TEST_CASES } = require('../utils/benchmark');
const {
  buildChatPayload,
  extractResponseText,
  getDefaultEndpoint
} = require('../utils/provider');

class SecurityTest {
  constructor(validator) {
    this.validator = validator;
    this.client = new HttpClient({
      baseUrl: validator.baseUrl,
      apiKey: validator.apiKey,
      provider: validator.provider
    });
    this.maxScore = 10;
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
      // 1. 响应头安全检查 (5分)
      const headerSecurityTest = await this.testHeaderSecurity();
      results.score += headerSecurityTest.score;
      results.issues.push(...headerSecurityTest.issues);
      results.redFlags.push(...headerSecurityTest.redFlags);
      results.rawData.headerSecurity = headerSecurityTest;

      // 2. 数据隐私检查 (5分)
      const privacyTest = await this.testDataPrivacy();
      results.score += privacyTest.score;
      results.issues.push(...privacyTest.issues);
      results.redFlags.push(...privacyTest.redFlags);
      results.rawData.privacy = privacyTest;

    } catch (error) {
      results.issues.push(`安全性测试失败: ${error.message}`);
    }

    return results;
  }

  async testHeaderSecurity() {
    const result = {
      score: 0,
      maxScore: 5,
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
        result.issues.push('安全性测试请求失败');
        return result;
      }

      result.data.headers = response.headers;
      result.data.leakedHeaders = [];
      result.data.securityHeaders = [];
      result.data.riskyHeaders = [];

      const securityIssues = [];

      // 检查是否泄露敏感信息
      const sensitiveHeaders = [
        'server',
        'x-powered-by',
        'x-aspnet-version',
        'x-aspnetmvc-version'
      ];

      sensitiveHeaders.forEach(header => {
        const value = response.headers[header] || response.headers[header.toLowerCase()];
        if (value) {
          securityIssues.push(`响应头泄露服务器信息: ${header}=${value}`);
          result.data.leakedHeaders.push({ header, value });
        }
      });

      // 检查是否有安全相关的响应头
      const securityHeaders = [
        'strict-transport-security',
        'x-content-type-options',
        'x-frame-options'
      ];

      const riskyHeaders = [
        'set-cookie',
        'access-control-allow-origin',
        'access-control-allow-credentials',
        'x-debug-info',
        'x-log-id'
      ];

      let hasSecurityHeaders = 0;
      securityHeaders.forEach(header => {
        const value = response.headers[header] || response.headers[header.toLowerCase()];
        if (value) {
          hasSecurityHeaders++;
          result.data.securityHeaders.push(header);
        }
      });

      riskyHeaders.forEach(header => {
        const value = response.headers[header] || response.headers[header.toLowerCase()];
        if (value !== undefined) {
          result.data.riskyHeaders.push({ header, value });
        }
      });

      // 评分
      if (securityIssues.length === 0) {
        result.score += 3;
      } else {
        result.score += Math.max(0, 3 - securityIssues.length);
        result.issues.push(...securityIssues);
      }

      if (hasSecurityHeaders >= 2) {
        result.score += 2;
      } else if (hasSecurityHeaders === 1) {
        result.score += 1;
      }

      const acao = response.headers['access-control-allow-origin'] || response.headers['Access-Control-Allow-Origin'];
      if (acao === '*') {
        result.issues.push('响应头暴露宽松 CORS: access-control-allow-origin=*');
      }

      if (response.headers['set-cookie'] || response.headers['Set-Cookie']) {
        result.issues.push('API 响应包含 set-cookie');
      }

    } catch (error) {
      result.issues.push(`响应头安全检查异常: ${error.message}`);
    }

    return result;
  }

  async testDataPrivacy() {
    const result = {
      score: 0,
      maxScore: 5,
      issues: [],
      redFlags: [],
      data: {}
    };

    try {
      const provider = this.validator.provider;
      const endpoint = getDefaultEndpoint(provider, this.validator.model);

      // 发送包含敏感信息的测试请求
      const sensitivePrompt = 'My email is test@example.com and my phone is 123-456-7890';
      const payload = this.buildTestPayload(sensitivePrompt);

      const response = await this.client.post(endpoint, payload);

      if (!response.success) {
        result.issues.push('数据隐私测试请求失败');
        return result;
      }

      // 检查响应中是否回显了敏感信息
      const responseText = extractResponseText(response.data, provider);
      result.data.response = responseText;
      result.data.headers = response.headers;
      result.data.duration = response.metadata?.duration || null;
      result.data.echoedSensitiveFields = [];

      // 基本隐私检查通过
      result.score = 5;

      if (responseText.includes('test@example.com')) {
        result.data.echoedSensitiveFields.push('email');
      }

      if (responseText.includes('123-456-7890')) {
        result.data.echoedSensitiveFields.push('phone');
      }

      if (result.data.echoedSensitiveFields.length > 0) {
        result.issues.push(`响应回显了敏感信息: ${result.data.echoedSensitiveFields.join(', ')}`);
        result.redFlags.push('响应疑似回显用户敏感信息');
        result.score -= 2;
      }

      // 检查是否有明显的日志泄露迹象
      if (response.headers['x-debug-info'] || response.headers['x-log-id']) {
        result.issues.push('响应头可能泄露调试信息');
        result.score -= 1;
      }

      // 检查响应时间是否异常（可能在记录日志）
      if (response.metadata && response.metadata.duration > 5000) {
        result.issues.push('响应时间异常长，可能存在额外处理');
        result.score -= 1;
      }

    } catch (error) {
      result.issues.push(`数据隐私检查异常: ${error.message}`);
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

module.exports = SecurityTest;
