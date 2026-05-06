const {
  buildChatPayload,
  detectProvider,
  extractToolCall,
  extractUsage,
  getDefaultEndpoint,
  resolveModelBenchmark
} = require('../src/utils/provider');

describe('provider utils', () => {
  test('detectProvider identifies supported model families', () => {
    expect(detectProvider('claude-opus-4-6')).toBe('anthropic');
    expect(detectProvider('gpt-5.4')).toBe('openai');
    expect(detectProvider('o3-mini')).toBe('openai');
    expect(detectProvider('mystery-model')).toBe('unknown');
  });

  test('resolveModelBenchmark falls back by family', () => {
    const resolution = resolveModelBenchmark('anthropic', 'claude-opus-4-6');
    expect(resolution.family).toBe('opus');
    expect(resolution.confidence).toBe(1);
    expect(resolution.benchmark.contextWindow).toBeGreaterThan(0);
  });

  test('resolveModelBenchmark maps common aliases', () => {
    const openaiResolution = resolveModelBenchmark('openai', 'gpt-4o-mini');
    expect(openaiResolution.family).toBe('omni');
    expect(openaiResolution.benchmark.features).toContain('vision');

    const reasoningResolution = resolveModelBenchmark('openai', 'o3-mini');
    expect(reasoningResolution.family).toBe('gpt5');
    expect(reasoningResolution.confidence).toBe(1);
  });

  test('buildChatPayload maps tools for openai compatible APIs', () => {
    const payload = buildChatPayload({
      provider: 'openai',
      model: 'gpt-4',
      prompt: 'Hello',
      tools: [
        {
          name: 'ping',
          description: 'Test tool',
          input_schema: {
            type: 'object',
            properties: {}
          }
        }
      ]
    });

    expect(payload.tools[0].type).toBe('function');
    expect(payload.tools[0].function.name).toBe('ping');
  });

  test('buildChatPayload supports response format and multimodal content', () => {
    const payload = buildChatPayload({
      provider: 'openai',
      model: 'gpt-4o-mini',
      content: [
        { type: 'text', text: 'Describe this image briefly.' },
        { type: 'image_url', image_url: { url: 'data:image/png;base64,abc' } }
      ],
      responseFormat: { type: 'json_object' }
    });

    expect(Array.isArray(payload.messages[0].content)).toBe(true);
    expect(payload.response_format).toEqual({ type: 'json_object' });
  });

  test('extractUsage normalizes provider usage fields', () => {
    expect(
      extractUsage(
        { usage: { input_tokens: 12, output_tokens: 8 } },
        'anthropic'
      )
    ).toEqual({ inputTokens: 12, outputTokens: 8, totalTokens: 20 });

    expect(
      extractUsage(
        { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } },
        'openai'
      )
    ).toEqual({ inputTokens: 10, outputTokens: 5, totalTokens: 15 });
  });

  test('getDefaultEndpoint returns provider routes', () => {
    expect(getDefaultEndpoint('anthropic')).toBe('/messages');
    expect(getDefaultEndpoint('openai')).toBe('/chat/completions');
  });

  test('extractToolCall normalizes provider tool signals', () => {
    expect(
      extractToolCall(
        {
          choices: [
            {
              message: {
                tool_calls: [{ id: 'call_1', function: { name: 'ping' } }]
              }
            }
          ]
        },
        'openai'
      )
    ).toEqual({ id: 'call_1', function: { name: 'ping' } });

    expect(
      extractToolCall(
        {
          content: [{ type: 'tool_use', id: 'tool_1', name: 'ping' }]
        },
        'anthropic'
      )
    ).toEqual({ type: 'tool_use', id: 'tool_1', name: 'ping' });
  });
});
