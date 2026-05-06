# API Token Validator

开源的 AI API 中转站质量检测工具，帮助你判断一个网关到底是可用、稳定，还是在“掺水”。

## 这是什么

`api-token-validator` 是一个基于 Node.js 的 CLI 和库，用来对 OpenAI / Anthropic / Gemini 官方直连，以及 OpenAI-compatible 兼容网关做多维度检查：

- 真实性：响应头、响应结构、基础行为是否像官方 API
- 性能：延迟和稳定性是否异常
- 计费：token 计数是否明显偏离
- 功能：streaming / tools 等能力是否可用
- 安全：是否暴露明显的服务端或调试信息

它更适合做“质量体检”和“风险初筛”，而不是法律意义上的最终裁定。

## 文档入口

- [使用指南](./docs/USAGE.md)
- [快速开始](./docs/QUICKSTART.md)
- [项目总结](./docs/PROJECT_SUMMARY.md)

## 当前状态

当前版本已经具备可运行的产品基线：

- 可用的 CLI：`test` / `quick` / `benchmark`
- 可复用的 JS API
- `json` / `markdown` / `html` / `console` 四种报告输出
- 五个维度都会输出审计式结论和最短证据句
- Gemini 官方直连已接入，支持按 `baseURL + key + model` 直接跑
- 常见中文模型家族已接入 OpenAI-compatible 映射层，便于审计兼容网关
- 基础单元测试与 ESLint 校验
- 打包产物已收口，不会把本地调试脚本和测试报告一起发布

当前仍是 `0.1.x` 阶段，规则库和模型基准会继续迭代。
这仍然是一个开源检测工具，不是 SaaS，也不做 dashboard 产品化。

## 安装

```bash
npm install
```

全局安装 CLI：

```bash
npm install -g api-token-validator
```

## Base URL 自适应

对于 OpenAI-compatible / Anthropic-compatible 网关：

- 你传 `https://host`
- 或者传 `https://host/v1`

工具都会自动尝试适配，不需要你先猜这个站到底要不要手动补 `/v1`。

对于 Gemini：

- 你传 `https://generativelanguage.googleapis.com`
- 或者传 `https://generativelanguage.googleapis.com/v1beta`

工具也会自动尝试适配到正确入口。

## 快速开始

### 1. 运行完整检测

```bash
api-validator test \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model claude-opus-4-7
```

### 2. 导出报告

```bash
api-validator test \
  -u https://api.example.com \
  -k $API_KEY \
  -m gpt-4-turbo \
  -o report.html \
  -f html
```

### 3. 快速模式

```bash
api-validator quick \
  -u https://api.example.com \
  -k $API_KEY \
  -m claude-sonnet-4-6
```

## 编程方式

```javascript
const { TokenValidator } = require('api-token-validator');

async function main() {
  const validator = new TokenValidator({
    baseUrl: 'https://api.example.com',
    apiKey: process.env.API_KEY,
    model: 'gpt-4-turbo'
  });

  const report = await validator.run();
  console.log(report.summary.overallScore, report.summary.grade);
}

main().catch(console.error);
```

## 报告格式

- `console`: 终端友好输出
- `json`: 便于二次处理或接入自己的脚本
- `markdown`: 便于发 issue / 发群
- `html`: 便于直接分享单次检测结果

## 报告口径

从这一版开始，报告不只给分数，还会给“结论 + 最短证据句”。

五个维度现在都会按这个口径输出：

- `真实性`: 模型回传、usage 透明度、响应结构一致性
- `能力档位真实性`: 分层能力题库、长上下文、复杂约束、工具调用决策
- `计费`: token 计数偏差、多次请求计费一致性
- `性能`: 延迟、稳定性
- `功能`: streaming / tools / vision 等能力覆盖
- `安全`: 响应头暴露、隐私回显风险

你看到的不是一串散乱日志，而是更像轻量审计摘要的结果。

## 怎么看最终结论

### 官方直连

这类结论通常意味着：

- 响应头、结构、usage、模型回传都比较像官方
- 对 Gemini，这里指的是 Google 官方直连链路
- 没有明显的“兼容但细节在糊弄”的信号
- 计费、性能、安全和功能也没有特别突兀的异常

典型文案：

- `官方直连特征明显`
- `计费表现与官方口径一致`

### 兼容网关

这类结论不等于“官方直连”，而是说它基本按兼容协议工作：

- 可以正常对接 SDK 或兼容接口
- 结构和字段大体可用
- 但某些官方细节可能没有完全对齐

典型文案：

- `兼容网关，整体表现正常`
- `兼容网关计费基本自洽`

### 可疑糊弄

这是最该仔细看的部分。通常意味着网关“看起来兼容”，但细节信号不老实，比如：

- `模型回传不一致`
- `usage 总数不闭合`
- `响应结构半兼容`
- `token 计数疑似虚高`
- `延迟异常偏快`
- `响应疑似回显敏感信息`

这不自动等于恶意，但已经足够说明它值得人工复核。

## 怎么看能力档位真实性

从最近这几版开始，`真实性` 下面会单独抬出一个更醒目的子结论：

- `能力档位真实性: 能力基准与声明相符`
- `能力档位真实性: 能力基准低于声明档位`

它不是看字段，而是看模型在一组分层 probe 里的实际表现，重点覆盖：

- 长上下文检索
- 长上下文抗干扰
- 复杂约束执行
- 工具调用决策
- 严格 JSON / 精确输出

### 为什么不同家族跑的题不一样

这是有意设计，不是题库没对齐。

- `haiku / legacy` 这类档位，本来就不该被要求通过过重的长上下文和复杂工具决策题
- `omni / sonnet` 会多跑一层中档 probe，包括长上下文和基础抗干扰
- `gpt5 / reasoning / opus` 会再多跑高级抗干扰、复杂长上下文和选择性工具决策

换句话说，**probe 数量不同，不代表检测不公平，恰恰代表它在按声明档位做分层校验。**

如果所有模型都跑同一套题，低档模型会被无意义误伤，高档模型又很难被真正拉开差距。

## 示例输出

下面是一段典型的审计式摘要：

```text
真实性结论
- 结论: 兼容网关，但细节有糊弄痕迹
- 能力档位真实性: 能力基准低于声明档位
- 能力证据: 声明 omni 家族，5 个能力探针仅通过 2 个，预期阈值 75%。未通过 long_context_noise_basic。
- 模型回传不一致: 请求 gpt-4o-mini，响应回传 gpt-4。
- usage 总数不闭合: prompt_tokens=10, completion_tokens=5, total_tokens=99。
- 响应结构半兼容: choices[0].message.content 结构异常。

计费结论
- 结论: 兼容网关计费可疑
- token 计数疑似虚高: 预估 input_tokens=24，实报 input_tokens=38，偏差 58%，容忍阈值 12%。
- 多次计费不一致: 3 次请求 input_tokens=30 / 31 / 42，最大偏差 35%。

性能结论
- 结论: 性能特征异常，疑似存在缓存或非真实推理路径
- 延迟异常偏快: P50=120ms，P95=140ms，平均=124ms，基准 P50=900ms。
- 稳定性较差: 7/10 请求成功，3/10 请求失败，成功率 70%。
```

## 判定原则

这个工具的结论更像工程审计，不像法庭判决。

- 它会优先抓“表面兼容，细节糊弄”的信号
- 它会区分“官方直连”和“兼容网关”，不会混成一个概念
- 它会按模型家族分层跑能力题，不同档位 probe 数量不同是设计目标
- 它尽量降低误判率，但仍依赖 benchmark、模型映射和真实样本持续迭代
- 如果一个维度已经出现多条红旗，建议结合原始 `json` 报告一起看

## 项目结构

```text
api-token-validator/
├── bin/                 # CLI 入口
├── docs/                # 项目说明
├── examples/            # 使用示例
├── src/
│   ├── core/            # 验证引擎、评分、报告
│   ├── tests/           # 五个检测维度
│   └── utils/           # provider、HTTP、benchmark
└── __tests__/           # 单元测试
```

## 本地开发

```bash
npm test
npm run lint
npm run build
```

## 已知边界

- 目前官方直连优先支持 OpenAI / Anthropic / Gemini
- 中文大模型的覆盖主要先走 OpenAI-compatible 家族映射，不等于所有厂商官方协议都已支持
- 基准数据使用内置规则，仍需要持续扩充
- 报告结论是工程判断，不替代合规、法务或商务尽调
- 能力题库已经分层，但真实世界样本还不够多，阈值仍会继续校正

## 路线图

- [x] CLI 检测主链路
- [x] HTML 报告导出
- [x] 自动化测试与基础 lint
- [x] 审计式报告结论与证据句
- [ ] 更完整的模型 / 供应商基准库
- [ ] 更细的误判控制与网关细分规则
- [ ] 真正可配置的规则引擎
- [ ] CLI 侧历史报告对比

## 许可证

MIT

---

仅用于合法的服务质量检测与研究，请勿用于恶意攻击或未授权压测。
