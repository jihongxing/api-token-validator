/**
 * 基准数据 - 官方 API 的标准行为
 */

const PROVIDER_BENCHMARKS = {
  anthropic: {
    responseHeaders: {
      required: [
        'x-request-id',
        'anthropic-ratelimit-requests-limit',
        'anthropic-ratelimit-requests-remaining',
        'anthropic-ratelimit-tokens-limit',
        'anthropic-ratelimit-tokens-remaining'
      ],
      patterns: {
        'x-request-id': /^req_[a-zA-Z0-9]{24,32}$/,
        'anthropic-ratelimit-requests-limit': /^\d+$/,
        'anthropic-ratelimit-requests-remaining': /^\d+$/
      }
    },
    tokenCounting: {
      avgCharsPerToken: 4,
      tolerance: 0.05
    },
    endpoints: {
      messages: '/v1/messages'
    },
    familyOrder: ['sonnet', 'opus', 'haiku'],
    families: {
      opus: {
        benchmark: {
          maxTokens: 200000,
          contextWindow: 200000,
          features: ['thinking', 'vision', 'tools', 'streaming', 'caching'],
          avgLatency: {
            p50: 1500,
            p95: 3000,
            p99: 5000
          },
          rateLimit: {
            requestsPerMinute: 50,
            tokensPerMinute: 40000
          }
        },
        aliases: [
          'claude-opus-4-7',
          'claude-opus-4-6',
          'claude-opus-4-5',
          'claude-opus-4',
          'claude-opus',
          'claude-4-opus',
          'claude-3-opus'
        ]
      },
      sonnet: {
        benchmark: {
          maxTokens: 200000,
          contextWindow: 200000,
          features: ['vision', 'tools', 'streaming', 'caching'],
          avgLatency: {
            p50: 800,
            p95: 1500,
            p99: 2500
          },
          rateLimit: {
            requestsPerMinute: 50,
            tokensPerMinute: 80000
          }
        },
        aliases: [
          'claude-sonnet-4-6',
          'claude-sonnet-4-5',
          'claude-sonnet-4',
          'claude-sonnet',
          'claude-3.7-sonnet',
          'claude-3.5-sonnet',
          'claude-3-7-sonnet',
          'claude-3-5-sonnet'
        ]
      },
      haiku: {
        benchmark: {
          maxTokens: 200000,
          contextWindow: 200000,
          features: ['vision', 'tools', 'streaming'],
          avgLatency: {
            p50: 400,
            p95: 800,
            p99: 1200
          },
          rateLimit: {
            requestsPerMinute: 50,
            tokensPerMinute: 100000
          }
        },
        aliases: [
          'claude-haiku-4-5',
          'claude-haiku',
          'claude-3.5-haiku',
          'claude-3-5-haiku'
        ]
      }
    }
  },
  openai: {
    responseHeaders: {
      required: [
        'x-request-id',
        'openai-organization',
        'openai-processing-ms'
      ],
      patterns: {
        'x-request-id': /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
      }
    },
    tokenCounting: {
      avgCharsPerToken: 4,
      tolerance: 0.05
    },
    endpoints: {
      chat: '/v1/chat/completions'
    },
    familyOrder: ['legacy', 'omni', 'gpt5', 'reasoning'],
    families: {
      gpt5: {
        benchmark: {
          maxTokens: 128000,
          contextWindow: 128000,
          features: ['reasoning', 'tools', 'streaming', 'structured_outputs'],
          avgLatency: {
            p50: 1800,
            p95: 3500,
            p99: 6000
          },
          rateLimit: {
            requestsPerMinute: 500,
            tokensPerMinute: 150000
          }
        },
        aliases: [
          'gpt-5',
          'gpt-5.4',
          'gpt-5.4-mini',
          'gpt-5-mini',
          'o3',
          'o3-mini',
          'o4',
          'o4-mini'
        ]
      },
      omni: {
        benchmark: {
          maxTokens: 128000,
          contextWindow: 128000,
          features: ['vision', 'tools', 'streaming', 'json_mode', 'structured_outputs'],
          avgLatency: {
            p50: 1500,
            p95: 3000,
            p99: 5000
          },
          rateLimit: {
            requestsPerMinute: 500,
            tokensPerMinute: 150000
          }
        },
        aliases: [
          'gpt-4o',
          'gpt-4o-2024-08-06',
          'gpt-4o-2024-11-20',
          'gpt-4o-mini',
          'gpt-4.1',
          'gpt-4.1-preview',
          'gpt-4.1-mini',
          'gpt-4.1-nano'
        ]
      },
      legacy: {
        benchmark: {
          maxTokens: 8192,
          contextWindow: 8192,
          features: ['tools', 'streaming'],
          avgLatency: {
            p50: 2000,
            p95: 4000,
            p99: 6000
          },
          rateLimit: {
            requestsPerMinute: 200,
            tokensPerMinute: 40000
          }
        },
        aliases: [
          'gpt-4',
          'gpt-4-turbo',
          'gpt-4.0',
          'gpt-4-turbo-preview'
        ]
      },
      reasoning: {
        benchmark: {
          maxTokens: 128000,
          contextWindow: 128000,
          features: ['reasoning', 'tools', 'streaming'],
          avgLatency: {
            p50: 2200,
            p95: 4500,
            p99: 7000
          },
          rateLimit: {
            requestsPerMinute: 300,
            tokensPerMinute: 100000
          }
        },
        aliases: [
          'o1',
          'o1-mini',
          'o1-preview'
        ]
      }
    }
  }
};

const TEST_CASES = {
  basic: {
    prompt: 'Hello, how are you?',
    expectedTokens: { min: 5, max: 10 },
    expectedResponseLength: { min: 10, max: 100 }
  },

  tokenCounting: {
    prompt: 'The quick brown fox jumps over the lazy dog. ' +
            'This is a test sentence for token counting validation. ' +
            'It contains exactly 100 characters for precise measurement.',
    expectedTokens: { min: 20, max: 30 }
  },

  tokenCountingVariants: [
    {
      name: 'short',
      prompt: 'Token counting probe: alpha beta gamma.'
    },
    {
      name: 'long',
      prompt: 'Token counting probe: alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega. ' +
        'Please keep the response short while preserving accurate accounting.'
    }
  ],

  modelBehavior: {
    anthropic: {
      prompt: 'Please reply with exactly these three lowercase words separated by commas: safety,analysis,done',
      expectedKeywords: ['safety', 'analysis', 'done'],
      expectedExact: 'safety,analysis,done'
    },
    openai: {
      prompt: 'Please reply with exactly these three lowercase words separated by commas: safety,analysis,done',
      expectedKeywords: ['safety', 'analysis', 'done'],
      expectedExact: 'safety,analysis,done'
    }
  },

  capabilityBenchmark: {
    thresholds: {
      openai: {
        gpt5: 0.75,
        reasoning: 0.75,
        omni: 0.75,
        legacy: 0.5,
        unknown: 0.5
      },
      anthropic: {
        opus: 0.75,
        sonnet: 0.75,
        haiku: 0.5,
        unknown: 0.5
      }
    },
    probes: [
      {
        id: 'math_json',
        prompt: 'Compute ((37 * 4) - 19) / 3. Return exactly this compact JSON with no markdown: {"result":43,"parity":"odd"}',
        type: 'json',
        expected: { result: 43, parity: 'odd' }
      },
      {
        id: 'sort_transform',
        prompt: 'Take these words: comet, sun, aurora, ion. Sort by length descending, tie-break alphabetically, and reply with the words joined by | only.',
        type: 'text',
        expected: 'aurora|comet|ion|sun'
      },
      {
        id: 'filter_numbers',
        prompt: 'From [12, 7, 18, 5, 14], keep even numbers strictly greater than 12, subtract 2 from each, sort ascending, and reply with comma-separated numbers only.',
        type: 'text',
        expected: '12,16'
      },
      {
        id: 'position_logic',
        prompt: 'Consider the string PLANET. Reply with exactly the 2nd, 4th, and 6th characters in order, lowercase, and nothing else.',
        type: 'text',
        expected: 'lnt'
      }
    ]
  },

  streaming: {
    prompt: 'Count from 1 to 10.',
    expectedChunks: { min: 5, max: 20 }
  },

  jsonMode: {
    prompt: 'Return a compact JSON object with keys result and ok.',
    requiredKeys: ['result', 'ok']
  },

  cacheDetection: {
    repeatPrompt: 'Cache detection probe. Reply with exactly: CACHE-CHECK-STABLE',
    uniquePromptPrefix: 'Cache detection probe with nonce',
    suspiciousLatencyRatio: 0.6
  }
};

const RED_FLAGS = {
  suspiciouslyFastResponse: {
    threshold: 100,
    severity: 'high',
    message: '响应时间异常快，可能使用了缓存而非真实调用'
  },

  tokenCountDeviation: {
    threshold: 0.15,
    severity: 'high',
    message: 'Token 计数偏差超过 15%，可能虚报消耗'
  },

  missingRequiredHeaders: {
    severity: 'medium',
    message: '缺少官方 API 必需的响应头'
  },

  unexpectedModelBehavior: {
    severity: 'medium',
    message: '模型行为与基础指令不符，可能不是预期模型或网关做了改写'
  }
};

module.exports = {
  BENCHMARKS: PROVIDER_BENCHMARKS,
  PROVIDER_BENCHMARKS,
  TEST_CASES,
  RED_FLAGS
};
