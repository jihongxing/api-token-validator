/**
 * 核心验证引擎
 */

const AuthenticityTest = require('../tests/authenticity');
const PerformanceTest = require('../tests/performance');
const BillingTest = require('../tests/billing');
const FeaturesTest = require('../tests/features');
const SecurityTest = require('../tests/security');
const Scorer = require('./scorer');
const Reporter = require('./reporter');
const { detectProvider } = require('../utils/provider');

class TokenValidator {
  constructor(config) {
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.provider = detectProvider(config.model, config.baseUrl);

    this.tests = {
      authenticity: new AuthenticityTest(this),
      performance: new PerformanceTest(this),
      billing: new BillingTest(this),
      features: new FeaturesTest(this),
      security: new SecurityTest(this)
    };

    this.scorer = new Scorer();
    this.reporter = new Reporter();
  }

  async run() {
    const results = {
      config: {
        baseUrl: this.baseUrl,
        model: this.model,
        provider: this.provider,
        testTime: new Date().toISOString()
      },
      dimensions: {},
      redFlags: [],
      rawData: {}
    };

    console.log(`\n🔍 开始验证 API 中转站质量...\n`);
    console.log(`📍 BASE_URL: ${this.baseUrl}`);
    console.log(`🤖 MODEL: ${this.model}`);
    console.log(`🏢 PROVIDER: ${this.provider}\n`);

    // 运行所有测试
    for (const [name, test] of Object.entries(this.tests)) {
      try {
        console.log(`⏳ 运行 ${name} 测试...`);
        const result = await test.run();
        results.dimensions[name] = result;
        results.rawData[name] = result.rawData || {};

        if (result.redFlags && result.redFlags.length > 0) {
          results.redFlags.push(...result.redFlags);
        }

        console.log(`✅ ${name} 完成: ${result.score}/${result.maxScore}`);
      } catch (error) {
        console.error(`❌ ${name} 测试失败:`, error.message);
        results.dimensions[name] = {
          score: 0,
          maxScore: test.maxScore || 0,
          issues: [error.message],
          redFlags: ['测试执行失败']
        };
      }
    }

    // 计算总分
    const scoreResult = this.scorer.calculate(results.dimensions);
    results.overallScore = scoreResult.overallScore;
    results.grade = scoreResult.grade;
    results.recommendations = scoreResult.recommendations;

    // 生成报告
    const report = this.reporter.generate(results);

    return report;
  }

  async quickTest() {
    // 快速测试模式，只运行关键检测
    const results = {
      config: {
        baseUrl: this.baseUrl,
        model: this.model,
        testTime: new Date().toISOString()
      },
      dimensions: {}
    };

    // 只运行真实性和计费测试
    results.dimensions.authenticity = await this.tests.authenticity.run();
    results.dimensions.billing = await this.tests.billing.run();

    const scoreResult = this.scorer.calculate(results.dimensions);
    results.overallScore = scoreResult.overallScore;
    results.grade = scoreResult.grade;

    return results;
  }
}

module.exports = TokenValidator;
