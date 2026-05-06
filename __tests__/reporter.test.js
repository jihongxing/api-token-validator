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
});
