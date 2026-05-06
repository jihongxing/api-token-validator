const {
  classifyServiceProfile,
  getBillingTolerance
} = require('../src/utils/service_profile');

describe('service profile', () => {
  test('classifies official hosts correctly', () => {
    const profile = classifyServiceProfile({
      provider: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      headers: {},
      responseData: {}
    });

    expect(profile.mode).toBe('official');
    expect(profile.isOfficialHost).toBe(true);
  });

  test('classifies compatible gateways from response shape', () => {
    const profile = classifyServiceProfile({
      provider: 'openai',
      baseUrl: 'https://gateway.example.com/v1',
      headers: {},
      responseData: {
        id: 'chatcmpl_123',
        choices: [{ message: { content: 'ok' } }],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }
      }
    });

    expect(profile.mode).toBe('compatible');
    expect(profile.isOfficialHost).toBe(false);
  });

  test('billing tolerance widens for compatible gateways', () => {
    expect(getBillingTolerance(0.05, 'official')).toBe(0.05);
    expect(getBillingTolerance(0.05, 'compatible')).toBe(0.1);
    expect(getBillingTolerance(0.05, 'unknown')).toBe(0.125);
  });
});
