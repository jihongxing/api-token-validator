# API Token Validator

开源的 AI API 中转站质量检测工具，帮助你判断一个网关到底是可用、稳定，还是在“掺水”。

## 这是什么

`api-token-validator` 是一个基于 Node.js 的 CLI 和库，用来对 OpenAI / Anthropic 兼容网关做多维度检查：

- 真实性：响应头、响应结构、基础行为是否像官方 API
- 性能：延迟和稳定性是否异常
- 计费：token 计数是否明显偏离
- 功能：streaming / tools 等能力是否可用
- 安全：是否暴露明显的服务端或调试信息

它更适合做“质量体检”和“风险初筛”，而不是法律意义上的最终裁定。

## 当前状态

当前版本已经具备可运行的产品基线：

- 可用的 CLI：`test` / `quick` / `benchmark`
- 可复用的 JS API
- `json` / `markdown` / `html` / `console` 四种报告输出
- 基础单元测试与 ESLint 校验
- 打包产物已收口，不会把本地调试脚本和测试报告一起发布

当前仍是 `0.1.x` 阶段，规则库和模型基准会继续迭代。

## 安装

```bash
npm install
```

全局安装 CLI：

```bash
npm install -g api-token-validator
```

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
- `json`: 便于二次处理
- `markdown`: 便于发 issue / 发群
- `html`: 便于直接分享结果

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

- 目前主要面向 OpenAI / Anthropic 兼容接口
- `vision` 检测暂未实现，当前会标记为“未评分”
- 基准数据使用内置规则，仍需要持续扩充

## 路线图

- [x] CLI 检测主链路
- [x] HTML 报告导出
- [x] 自动化测试与基础 lint
- [ ] 更完整的模型 / 供应商基准库
- [ ] 真正可配置的规则引擎
- [ ] Web 可视化界面
- [ ] 历史报告对比与排行榜

## 许可证

MIT

---

仅用于合法的服务质量检测与研究，请勿用于恶意攻击或未授权压测。
