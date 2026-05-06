# 快速开始

## 安装依赖

```bash
npm install
```

## 命令行使用

### 完整测试

```bash
api-validator test \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model claude-opus-4-7
```

Gemini 官方直连示例：

```bash
api-validator test \
  --base-url https://generativelanguage.googleapis.com/v1beta \
  --api-key $GEMINI_KEY \
  --model gemini-2.5-flash
```

中文模型兼容网关示例：

```bash
api-validator test \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model deepseek-r1
```

### 快速测试

```bash
api-validator quick \
  -u https://api.example.com \
  -k $API_KEY \
  -m gpt-4-turbo
```

### 导出 JSON 报告

```bash
api-validator test \
  -u https://api.example.com \
  -k $API_KEY \
  -m claude-sonnet-4-6 \
  -o report.json \
  -f json
```

### 导出 Markdown 报告

```bash
api-validator test \
  -u https://api.example.com \
  -k $API_KEY \
  -m claude-sonnet-4-6 \
  -o report.md \
  -f markdown
```

### 导出 HTML 报告

```bash
api-validator test \
  -u https://api.example.com \
  -k $API_KEY \
  -m claude-sonnet-4-6 \
  -o report.html \
  -f html
```

## 编程方式

```javascript
const { TokenValidator } = require('api-token-validator');

async function validateAPI() {
  const validator = new TokenValidator({
    baseUrl: 'https://api.example.com',
    apiKey: process.env.API_KEY,
    model: 'claude-opus-4-7'
  });

  const report = await validator.run();

  console.log(`总分: ${report.summary.overallScore}/100`);
  console.log(`等级: ${report.summary.grade}`);

  return report;
}

validateAPI().catch(console.error);
```

## 质量门槛

- `90-100`: A+
- `80-89`: A
- `70-79`: B
- `60-69`: C
- `<60`: D

## 跑完以后先看什么

建议先按这个顺序读：

1. `真实性结论`
2. `能力档位真实性`
3. `计费结论`
4. `性能结论`
5. `安全结论`

如果 `真实性结论` 已经提示“兼容网关，但细节有糊弄痕迹”，再看下面的证据句，通常就能很快定位问题是：

- 模型回传不一致
- usage 不透明
- 响应结构半兼容
- 能力档位真实性掉队
- 计费增量异常

## 为什么不同模型跑的 probe 数量不一样

这是有意设计。

`能力档位真实性` 现在使用的是按模型家族分层的题库，不是所有模型都跑同一套题：

- 低档位家族跑基础复杂约束和基础工具决策
- 中档位家族再加长上下文和基础抗干扰
- 高档位家族再加高级抗干扰、复杂长上下文、选择性工具调用

所以，如果你看到某个模型跑了 3 个 probe，另一个跑了 6 个 probe，不代表前者被少测了，而是因为它们声明的能力档位本来就不同。

## 一个典型信号

如果报告里出现下面这种组合，通常就值得高度警惕：

```text
真实性结论
- 结论: 兼容网关，但细节有糊弄痕迹
- 能力档位真实性: 能力基准低于声明档位
- 能力证据: 声明 gpt5 家族，6 个能力探针仅通过 2 个，预期阈值 75%。未通过 long_context_noise_advanced。
```

这类结果的含义通常不是“接口坏了”，而是“它声称自己是高档位模型，但真实能力没跟上”。

## 当前限制

- 支持 OpenAI / Anthropic / Gemini 官方直连，以及 OpenAI-compatible 兼容接口
- 复杂网关差异仍需要扩展 benchmark 规则
- 能力题库阈值仍会继续根据真实样本校正
