const {
  inspectModelEcho,
  inspectResponseConsistency,
  inspectUsageTransparency
} = require('../src/utils/authenticity_checks');

describe('authenticity checks', () => {
  test('model echo accepts exact match', () => {
    const result = inspectModelEcho({
      provider: 'openai',
      requestedModel: 'gpt-4o-mini',
      responseData: { model: 'gpt-4o-mini' },
      serviceProfile: { mode: 'compatible' }
    });

    expect(result.score).toBe(3);
    expect(result.issues).toHaveLength(0);
  });

  test('model echo flags family mismatch', () => {
    const result = inspectModelEcho({
      provider: 'openai',
      requestedModel: 'gpt-4o-mini',
      responseData: { model: 'gpt-4' },
      serviceProfile: { mode: 'compatible' }
    });

    expect(result.score).toBe(1);
    expect(result.redFlags.length).toBeGreaterThan(0);
  });

  test('usage transparency catches inconsistent totals', () => {
    const result = inspectUsageTransparency({
      provider: 'openai',
      responseData: {
        usage: {
          prompt_tokens: 10,
          completion_tokens: 5,
          total_tokens: 99
        }
      },
      serviceProfile: { mode: 'official' }
    });

    expect(result.redFlags).toContain('usage 统计前后不一致');
  });

  test('response consistency flags empty choice content', () => {
    const result = inspectResponseConsistency({
      provider: 'openai',
      responseData: {
        id: 'chatcmpl_123',
        object: 'chat.completion',
        choices: [{ message: {} }]
      },
      serviceProfile: { mode: 'compatible' }
    });

    expect(result.issues).toContain('choices[0].message.content 结构异常');
  });
});
