const HttpClient = require('../src/utils/http_client');

describe('http client baseUrl autodetect', () => {
  test('openai compatible baseUrl candidates include original and /v1 variant', () => {
    const client = new HttpClient({
      provider: 'openai',
      baseUrl: 'https://gateway.example.com',
      apiKey: 'test-key'
    });

    expect(client.getBaseUrlCandidates()).toEqual([
      'https://gateway.example.com',
      'https://gateway.example.com/v1'
    ]);
  });

  test('openai compatible baseUrl candidates remove /v1 when already present', () => {
    const client = new HttpClient({
      provider: 'openai',
      baseUrl: 'https://gateway.example.com/v1',
      apiKey: 'test-key'
    });

    expect(client.getBaseUrlCandidates()).toEqual([
      'https://gateway.example.com/v1',
      'https://gateway.example.com'
    ]);
  });

  test('anthropic baseUrl candidates also include /v1 fallback', () => {
    const client = new HttpClient({
      provider: 'anthropic',
      baseUrl: 'https://gateway.example.com',
      apiKey: 'test-key'
    });

    expect(client.getBaseUrlCandidates()).toEqual([
      'https://gateway.example.com',
      'https://gateway.example.com/v1'
    ]);
  });

  test('gemini baseUrl candidates include v1beta fallback', () => {
    const client = new HttpClient({
      provider: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com',
      apiKey: 'test-key'
    });

    expect(client.getBaseUrlCandidates()).toEqual([
      'https://generativelanguage.googleapis.com',
      'https://generativelanguage.googleapis.com/v1beta'
    ]);
  });

  test('gemini baseUrl candidates normalize v1 to v1beta', () => {
    const client = new HttpClient({
      provider: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1',
      apiKey: 'test-key'
    });

    expect(client.getBaseUrlCandidates()).toEqual([
      'https://generativelanguage.googleapis.com/v1',
      'https://generativelanguage.googleapis.com/v1beta'
    ]);
  });
});
