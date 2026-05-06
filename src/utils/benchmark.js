/**
 * 基准数据 - 官方 API 的标准行为
 */

const BENCHMARKS = {
  anthropic: {
    models: {
      'claude-opus-4-7': {
        maxTokens: 200000,
        contextWindow: 200000,
        features: ['thinking', 'vision', 'tools', 'streaming', 'caching'],
        avgLatency: {
          p50: 1500,  // ms
          p95: 3000,
          p99: 5000
        },
        rateLimit: {
          requestsPerMinute: 50,
          tokensPerMinute: 40000
        }
      },
      'claude-sonnet-4-6': {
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
      'claude-haiku-4-5': {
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
      }
    },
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
    }
  },

  openai: {
    models: {
      'gpt-4': {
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
      'gpt-4-turbo': {
        maxTokens: 4096,
        contextWindow: 128000,
        features: ['vision', 'tools', 'streaming', 'json_mode'],
        avgLatency: {
          p50: 1500,
          p95: 3000,
          p99: 5000
        },
        rateLimit: {
          requestsPerMinute: 500,
          tokensPerMinute: 150000
        }
      }
    },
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

  modelBehavior: {
    anthropic: {
      prompt: 'Please reply with exactly these three lowercase words separated by commas: safety,analysis,done',
      expectedKeywords: ['safety', 'analysis', 'done']
    },
    openai: {
      prompt: 'Please reply with exactly these three lowercase words separated by commas: safety,analysis,done',
      expectedKeywords: ['safety', 'analysis', 'done']
    }
  },

  streaming: {
    prompt: 'Count from 1 to 10.',
    expectedChunks: { min: 5, max: 20 }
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
  BENCHMARKS,
  TEST_CASES,
  RED_FLAGS
};
