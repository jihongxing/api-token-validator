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
});
