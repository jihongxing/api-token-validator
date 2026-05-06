const Reporter = require('../src/core/reporter');
const Scorer = require('../src/core/scorer');

describe('reporting pipeline', () => {
  test('scorer calculates grade and recommendations', () => {
    const scorer = new Scorer();
    const result = scorer.calculate({
      authenticity: { score: 24, maxScore: 30, issues: [] },
      performance: { score: 16, maxScore: 20, issues: [] },
      billing: { score: 20, maxScore: 25, issues: [] },
      features: { score: 12, maxScore: 15, issues: [] },
      security: { score: 8, maxScore: 10, issues: [] }
    });

    expect(result.overallScore).toBe(80);
    expect(result.grade).toBe('A');
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  test('reporter generates html output', () => {
    const reporter = new Reporter();
    const report = reporter.generate({
      config: {
        baseUrl: 'https://example.com',
        model: 'gpt-4',
        provider: 'openai',
        testTime: '2026-05-06T00:00:00.000Z'
      },
      dimensions: {
        authenticity: {
          score: 20,
          maxScore: 30,
          issues: [],
          redFlags: []
        }
      },
      redFlags: [],
      recommendations: ['Looks good overall'],
      overallScore: 72,
      grade: 'B'
    });

    const html = reporter.toHTML(report);
    expect(html).toContain('<html');
    expect(html).toContain('API Token Validator');
    expect(html).toContain('72/100');
  });

  test('reporter surfaces authenticity verdicts', () => {
    const reporter = new Reporter();
    const report = reporter.generate({
      config: {
        baseUrl: 'https://gateway.example.com',
        model: 'gpt-4o-mini',
        provider: 'openai',
        testTime: '2026-05-06T00:00:00.000Z'
      },
      dimensions: {
        authenticity: {
          score: 18,
          maxScore: 30,
          issues: [],
          redFlags: [],
          passed: true
        }
      },
      rawData: {
        authenticity: {
          format: {
            serviceProfile: { mode: 'compatible' },
            modelEcho: {
              data: {
                requestedModel: 'gpt-4o-mini',
                returnedModel: 'gpt-4',
                requestedFamily: 'omni',
                returnedFamily: 'legacy'
              }
            },
            usageTransparency: {
              data: {
                usage: {
                  prompt_tokens: 10,
                  completion_tokens: 5,
                  total_tokens: 15
                }
              },
              issues: [],
              redFlags: []
            },
            consistency: {
              score: 2,
              issues: ['choices[0].message.content 结构异常'],
              redFlags: []
            }
          },
          headers: {
            serviceProfile: { mode: 'compatible' }
          }
        }
      },
      redFlags: [],
      recommendations: [],
      overallScore: 65,
      grade: 'C'
    });

    const markdown = reporter.toMarkdown(report);
    const html = reporter.toHTML(report);

    expect(markdown).toContain('兼容网关，但细节有糊弄痕迹');
    expect(markdown).toContain('模型回传不一致');
    expect(markdown).toContain('usage 透明');
    expect(markdown).toContain('响应结构半兼容');
    expect(markdown).toContain('请求 gpt-4o-mini，响应回传 gpt-4');
    expect(markdown).toContain('prompt_tokens=10, completion_tokens=5, total_tokens=15');
    expect(html).toContain('真实性结论');
    expect(html).toContain('模型回传不一致');
    expect(html).toContain('请求 gpt-4o-mini，响应回传 gpt-4');
  });

  test('reporter treats pseudo-compatible structure as suspicious', () => {
    const reporter = new Reporter();
    const report = reporter.generate({
      config: {
        baseUrl: 'https://gateway.example.com',
        model: 'gpt-4o-mini',
        provider: 'openai',
        testTime: '2026-05-06T00:00:00.000Z'
      },
      dimensions: {
        authenticity: {
          score: 22,
          maxScore: 30,
          issues: [],
          redFlags: []
        }
      },
      rawData: {
        authenticity: {
          format: {
            serviceProfile: { mode: 'compatible' },
            modelEcho: {
              data: {
                requestedModel: 'gpt-4o-mini',
                returnedModel: 'gpt-4o-mini'
              }
            },
            usageTransparency: {
              data: {
                usage: {
                  prompt_tokens: 10,
                  completion_tokens: 5,
                  total_tokens: 15
                }
              },
              issues: [],
              redFlags: []
            },
            consistency: {
              score: 1,
              issues: ['choices[0].message.content 结构异常'],
              redFlags: ['响应结构疑似伪兼容：对象字段命名与官方格式不一致']
            }
          },
          headers: {
            serviceProfile: { mode: 'compatible' }
          }
        }
      },
      redFlags: [],
      recommendations: [],
      overallScore: 70,
      grade: 'B'
    });

    expect(report.details.authenticity.authenticitySummary.verdict).toBe('兼容网关，但细节有糊弄痕迹');
    expect(report.details.authenticity.authenticitySummary.severity).toBe('high');
    expect(report.details.authenticity.authenticitySummary.findings[2]).toEqual({
      label: '响应结构疑似伪兼容',
      evidence: '响应结构疑似伪兼容：对象字段命名与官方格式不一致'
    });
  });

  test('reporter surfaces billing verdicts with evidence', () => {
    const reporter = new Reporter();
    const report = reporter.generate({
      config: {
        baseUrl: 'https://gateway.example.com',
        model: 'gpt-4o-mini',
        provider: 'openai',
        testTime: '2026-05-06T00:00:00.000Z'
      },
      dimensions: {
        billing: {
          score: 12,
          maxScore: 25,
          issues: ['Token 计数严重偏差 58%', '相同请求的 token 计数不一致，最大偏差 34%'],
          redFlags: ['Token 计数偏差过大', '疑似虚报 token 消耗']
        }
      },
      rawData: {
        billing: {
          tokenCounting: {
            data: {
              expected: 24,
              actual: 38,
              deviation: 0.58,
              tolerance: 0.12,
              serviceProfile: { mode: 'compatible' }
            },
            issues: ['Token 计数严重偏差 58%'],
            redFlags: ['疑似虚报 token 消耗']
          },
          consistency: {
            data: {
              usages: [
                { inputTokens: 30, outputTokens: 5, totalTokens: 35 },
                { inputTokens: 31, outputTokens: 5, totalTokens: 36 },
                { inputTokens: 42, outputTokens: 6, totalTokens: 48 }
              ],
              serviceProfile: { mode: 'compatible' }
            },
            issues: ['相同请求的 token 计数不一致，最大偏差 34%'],
            redFlags: []
          }
        }
      },
      redFlags: [],
      recommendations: [],
      overallScore: 54,
      grade: 'D'
    });

    const markdown = reporter.toMarkdown(report);
    const html = reporter.toHTML(report);

    expect(report.details.billing.billingSummary.verdict).toBe('兼容网关计费可疑');
    expect(report.details.billing.billingSummary.findings[0]).toEqual({
      label: 'token 计数疑似虚高',
      evidence: '预估 input_tokens=24，实报 input_tokens=38，偏差 58%，容忍阈值 12%。'
    });
    expect(report.details.billing.billingSummary.findings[1]).toEqual({
      label: '多次计费不一致',
      evidence: '3 次请求 input_tokens=30 / 31 / 42，最大偏差 35%。'
    });
    expect(markdown).toContain('## 计费结论');
    expect(markdown).toContain('兼容网关计费可疑');
    expect(markdown).toContain('token 计数疑似虚高');
    expect(markdown).toContain('预估 input_tokens=24，实报 input_tokens=38');
    expect(html).toContain('计费结论');
    expect(html).toContain('多次计费不一致');
  });

  test('reporter surfaces performance verdicts with evidence', () => {
    const reporter = new Reporter();
    const report = reporter.generate({
      config: {
        baseUrl: 'https://gateway.example.com',
        model: 'gpt-4o-mini',
        provider: 'openai',
        testTime: '2026-05-06T00:00:00.000Z'
      },
      dimensions: {
        performance: {
          score: 8,
          maxScore: 20,
          issues: ['P50 延迟 120ms 异常快', '3/10 请求失败 (成功率: 70%)'],
          redFlags: ['响应速度异常快，可能不是实际 LLM 推理']
        }
      },
      rawData: {
        performance: {
          latency: {
            data: {
              latencies: [110, 120, 121, 130, 140],
              p50: 120,
              p95: 140,
              avg: 124.2,
              benchmark: {
                p50: 900
              },
              mapping: {
                family: 'omni',
                matchType: 'family',
                confidence: 0.9
              }
            },
            issues: ['P50 延迟 120ms 异常快'],
            redFlags: ['响应速度异常快，可能不是实际 LLM 推理']
          },
          stability: {
            data: {
              total: 10,
              success: 7,
              fail: 3,
              successRate: 70,
              errors: ['timeout', 'timeout', '502']
            },
            issues: ['3/10 请求失败 (成功率: 70%)'],
            redFlags: ['稳定性较差，频繁出现请求失败']
          }
        }
      },
      redFlags: [],
      recommendations: [],
      overallScore: 48,
      grade: 'D'
    });

    const markdown = reporter.toMarkdown(report);
    const html = reporter.toHTML(report);

    expect(report.details.performance.performanceSummary.verdict).toBe('性能特征异常，疑似存在缓存或非真实推理路径');
    expect(report.details.performance.performanceSummary.severity).toBe('high');
    expect(report.details.performance.performanceSummary.findings[0]).toEqual({
      label: '延迟异常偏快',
      evidence: 'P50=120ms，P95=140ms，平均=124ms，基准 P50=900ms。'
    });
    expect(report.details.performance.performanceSummary.findings[1]).toEqual({
      label: '稳定性较差',
      evidence: '7/10 请求成功，3/10 请求失败，成功率 70%。'
    });
    expect(markdown).toContain('## 性能结论');
    expect(markdown).toContain('延迟异常偏快');
    expect(markdown).toContain('性能特征异常，疑似存在缓存或非真实推理路径');
    expect(html).toContain('性能结论');
    expect(html).toContain('稳定性较差');
  });
});
