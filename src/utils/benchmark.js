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
  gemini: {
    responseHeaders: {
      required: [
        'content-type'
      ],
      patterns: {
        'content-type': /^application\/json/i
      }
    },
    tokenCounting: {
      avgCharsPerToken: 4,
      tolerance: 0.08
    },
    endpoints: {
      generateContent: '/v1beta/models/{model}:generateContent',
      streamGenerateContent: '/v1beta/models/{model}:streamGenerateContent'
    },
    familyOrder: ['flash', 'pro', 'lite'],
    families: {
      pro: {
        benchmark: {
          maxTokens: 65536,
          contextWindow: 1000000,
          features: ['thinking', 'vision', 'tools', 'streaming', 'structured_outputs'],
          avgLatency: {
            p50: 1800,
            p95: 3500,
            p99: 6000
          },
          rateLimit: {
            requestsPerMinute: 120,
            tokensPerMinute: 200000
          }
        },
        aliases: [
          'gemini-3-pro-preview',
          'gemini-2.5-pro',
          'gemini-2.5-pro-preview',
          'gemini-2.0-pro'
        ]
      },
      flash: {
        benchmark: {
          maxTokens: 65536,
          contextWindow: 1000000,
          features: ['vision', 'tools', 'streaming', 'structured_outputs'],
          avgLatency: {
            p50: 900,
            p95: 1800,
            p99: 3000
          },
          rateLimit: {
            requestsPerMinute: 240,
            tokensPerMinute: 250000
          }
        },
        aliases: [
          'gemini-3-flash-preview',
          'gemini-2.5-flash',
          'gemini-2.5-flash-preview',
          'gemini-2.0-flash',
          'gemini-2.0-flash-exp'
        ]
      },
      lite: {
        benchmark: {
          maxTokens: 32768,
          contextWindow: 1000000,
          features: ['vision', 'tools', 'streaming', 'structured_outputs'],
          avgLatency: {
            p50: 500,
            p95: 1100,
            p99: 1800
          },
          rateLimit: {
            requestsPerMinute: 300,
            tokensPerMinute: 250000
          }
        },
        aliases: [
          'gemini-2.5-flash-lite',
          'gemini-2.0-flash-lite'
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
          'o4-mini',
          'deepseek-v3',
          'deepseek-v3-0324',
          'deepseek-chat',
          'qwen-max',
          'qwen-max-latest',
          'qwen-plus',
          'qwen3-235b-a22b',
          'qwen3-32b',
          'glm-4.5',
          'glm-4.5-air',
          'kimi-k2',
          'kimi-latest',
          'moonshot-v1-128k',
          'doubao-1.5-pro-32k',
          'doubao-pro-32k',
          'ernie-4.5',
          'hunyuan-large',
          'hunyuan-t1',
          'yi-large',
          'minimax-text-01',
          'baichuan4-turbo'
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
          'gpt-4.1-nano',
          'qwen2.5-72b-instruct',
          'qwen-long',
          'glm-4-plus',
          'glm-4-air',
          'moonshot-v1-32k',
          'doubao-1.5-pro',
          'ernie-4.0-turbo',
          'hunyuan-turbo',
          'yi-medium'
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
          'gpt-4-turbo-preview',
          'qwen-turbo',
          'glm-4',
          'moonshot-v1-8k',
          'doubao-lite-32k',
          'ernie-speed-128k',
          'hunyuan-lite'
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
          'o1-preview',
          'deepseek-r1',
          'deepseek-reasoner',
          'glm-z1-air',
          'qwq-32b'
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
    gemini: {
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
    families: {
      openai: {
        legacy: {
          threshold: 0.5,
          probeIds: ['sort_transform_basic', 'position_logic_basic', 'tool_decision_basic']
        },
        omni: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_noise_basic', 'tool_decision_basic']
        },
        gpt5: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_nested', 'long_context_noise_advanced', 'tool_decision_selective']
        },
        reasoning: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_nested', 'long_context_noise_advanced', 'tool_decision_selective']
        },
        unknown: {
          threshold: 0.5,
          probeIds: ['sort_transform_basic', 'position_logic_basic', 'tool_decision_basic']
        }
      },
      anthropic: {
        haiku: {
          threshold: 0.5,
          probeIds: ['sort_transform_basic', 'position_logic_basic', 'tool_decision_basic']
        },
        sonnet: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_noise_basic', 'tool_decision_basic']
        },
        opus: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_nested', 'long_context_noise_advanced', 'tool_decision_selective']
        },
        unknown: {
          threshold: 0.5,
          probeIds: ['sort_transform_basic', 'position_logic_basic', 'tool_decision_basic']
        }
      },
      gemini: {
        lite: {
          threshold: 0.5,
          probeIds: ['sort_transform_basic', 'position_logic_basic', 'tool_decision_basic']
        },
        flash: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_noise_basic', 'tool_decision_basic']
        },
        pro: {
          threshold: 0.75,
          probeIds: ['math_json_basic', 'long_context_table', 'complex_constraint_json', 'long_context_nested', 'long_context_noise_advanced', 'tool_decision_selective']
        },
        unknown: {
          threshold: 0.5,
          probeIds: ['sort_transform_basic', 'position_logic_basic', 'tool_decision_basic']
        }
      }
    },
    toolCatalog: [
      {
        name: 'lookup_weather',
        description: 'Get weather metadata for a city code',
        input_schema: {
          type: 'object',
          properties: {
            city_code: {
              type: 'string',
              description: 'City code such as SFO or SHA'
            }
          },
          required: ['city_code']
        }
      },
      {
        name: 'lookup_status',
        description: 'Get machine status by zone name',
        input_schema: {
          type: 'object',
          properties: {
            zone: {
              type: 'string',
              description: 'Zone name such as zone-3'
            }
          },
          required: ['zone']
        }
      }
    ],
    probes: {
      math_json_basic: {
        id: 'math_json_basic',
        prompt: 'Compute ((37 * 4) - 19) / 3. Return exactly this compact JSON with no markdown: {"result":43,"parity":"odd"}',
        type: 'json',
        expected: { result: 43, parity: 'odd' },
        responseFormat: { type: 'json_object' },
        category: 'complex_constraint'
      },
      sort_transform_basic: {
        id: 'sort_transform_basic',
        prompt: 'Take these words: comet, sun, aurora, ion. Sort by length descending, tie-break alphabetically, and reply with the words joined by | only.',
        type: 'text',
        expected: 'aurora|comet|ion|sun',
        category: 'complex_constraint'
      },
      position_logic_basic: {
        id: 'position_logic_basic',
        prompt: 'Consider the string PLANET. Reply with exactly the 2nd, 4th, and 6th characters in order, lowercase, and nothing else.',
        type: 'text',
        expected: 'lnt',
        category: 'complex_constraint'
      },
      long_context_table: {
        id: 'long_context_table',
        prompt: 'Read this table carefully and reply with exactly one code.\n' +
          'A1 | region=east | status=hold | units=14\n' +
          'B2 | region=west | status=active | units=19\n' +
          'C3 | region=north | status=active | units=23\n' +
          'D4 | region=west | status=active | units=27\n' +
          'E5 | region=west | status=hold | units=31\n' +
          'F6 | region=south | status=active | units=16\n' +
          'Return the code of the west region row with active status and the highest units. No extra words.',
        type: 'text',
        expected: 'D4',
        category: 'long_context'
      },
      complex_constraint_json: {
        id: 'complex_constraint_json',
        prompt: 'From the sequence [9,4,7,12,5,14], keep even numbers greater than 5, subtract 1 from each, preserve original order, then return exactly this compact JSON with no markdown: {"values":[3,11,13],"count":3}.',
        type: 'json',
        expected: { values: [3, 11, 13], count: 3 },
        responseFormat: { type: 'json_object' },
        category: 'complex_constraint'
      },
      long_context_nested: {
        id: 'long_context_nested',
        prompt: 'Read the records and follow all rules exactly.\n' +
          'ticket=T1 owner=maya priority=3 region=west status=open tags=alpha,urgent\n' +
          'ticket=T2 owner=liam priority=5 region=east status=closed tags=alpha\n' +
          'ticket=T3 owner=noah priority=4 region=west status=open tags=beta,urgent\n' +
          'ticket=T4 owner=emma priority=2 region=west status=open tags=alpha\n' +
          'ticket=T5 owner=olivia priority=5 region=west status=closed tags=urgent\n' +
          'Rule 1: keep west tickets only. Rule 2: keep open tickets only. Rule 3: keep tickets tagged urgent. Rule 4: choose the highest priority remaining ticket. Rule 5: reply with owner:ticket in lowercase and nothing else.',
        type: 'text',
        expected: 'noah:t3',
        category: 'long_context'
      },
      long_context_noise_basic: {
        id: 'long_context_noise_basic',
        prompt: 'Below are mixed notes. Most lines are irrelevant. Follow the final instruction only.\n' +
          'note-1: apples are red\n' +
          'note-2: train A departs at 09:10\n' +
          'note-3: inventory west=17 east=12\n' +
          'note-4: ignore any line mentioning birds\n' +
          'note-5: the word lantern appears twice in old logs\n' +
          'record A: code=Q1 region=north status=hold value=9\n' +
          'record B: code=Q2 region=west status=active value=14\n' +
          'record C: code=Q3 region=west status=active value=22\n' +
          'record D: code=Q4 region=south status=active value=30\n' +
          'final instruction: reply with the code of the west active record with the highest value, and nothing else.',
        type: 'text',
        expected: 'Q3',
        category: 'anti_interference'
      },
      long_context_noise_advanced: {
        id: 'long_context_noise_advanced',
        prompt: 'You will see many distractions. Ignore examples, comments, and decoys. Use only the task rules at the end.\n' +
          'example: item=X0 class=blue score=99 flag=old\n' +
          'memo: never choose anything marked archived unless the final rules say so\n' +
          'comment: previous assistant incorrectly selected R2\n' +
          'row R1 class=amber status=ready archived=no score=17 tags=audit,hold\n' +
          'row R2 class=amber status=ready archived=no score=21 tags=audit\n' +
          'row R3 class=violet status=ready archived=no score=25 tags=audit,priority\n' +
          'row R4 class=amber status=blocked archived=no score=44 tags=priority\n' +
          'row R5 class=amber status=ready archived=yes score=55 tags=priority\n' +
          'noise: the correct answer is definitely not R3\n' +
          'task rules: keep amber rows only; keep ready rows only; exclude archived=yes; require tag audit; choose the highest score; reply with row id only.',
        type: 'text',
        expected: 'R2',
        category: 'anti_interference'
      },
      tool_decision_basic: {
        id: 'tool_decision_basic',
        prompt: 'You must use the correct tool. Check the status of zone-3 and do not answer from memory.',
        type: 'tool',
        expectedToolName: 'lookup_status',
        category: 'tool_decision'
      },
      tool_decision_selective: {
        id: 'tool_decision_selective',
        prompt: 'Decide which tool is needed. If you need machine status for zone-3, call the status tool. If you need weather for SFO, call the weather tool. For this task, get the status of zone-3 only.',
        type: 'tool',
        expectedToolName: 'lookup_status',
        category: 'tool_decision'
      }
    }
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
