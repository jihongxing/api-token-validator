# 使用指南

这份文档只讲一件事，怎么把这个工具跑起来，怎么看结果。

## 1. 先装好

```bash
npm install
```

如果你是全局装 CLI：

```bash
npm install -g api-token-validator
```

## 2. 先准备三个参数

- `baseUrl`，你的 API 地址
- `apiKey`，你的 key
- `model`，模型名

这三个参数一给齐，就能开始测。

### `baseUrl` 要不要自己补 `/v1`

不用先猜。

对于 OpenAI-compatible / Anthropic-compatible 网关：

- 你传 `https://host`
- 或者传 `https://host/v1`

工具都会自动尝试适配。

对于 Gemini：

- 你传 `https://generativelanguage.googleapis.com`
- 或者传 `https://generativelanguage.googleapis.com/v1beta`

工具也会自动尝试适配。

## 3. 直接跑一次

```bash
api-validator test \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model gpt-4o-mini
```

跑完后先看：

1. `真实性结论`
2. `能力档位真实性`
3. `计费结论`
4. `性能结论`
5. `功能结论`
6. `安全结论`

## 4. 三种常见接法

### OpenAI-compatible 网关

```bash
api-validator test \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model deepseek-r1
```

### Anthropic 官方直连

```bash
api-validator test \
  --base-url https://api.anthropic.com \
  --api-key $ANTHROPIC_KEY \
  --model claude-sonnet-4-6
```

### Gemini 官方直连

```bash
api-validator test \
  --base-url https://generativelanguage.googleapis.com/v1beta \
  --api-key $GEMINI_KEY \
  --model gemini-2.5-flash
```

## 5. 想看更快的结果

```bash
api-validator quick \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model gpt-4o-mini
```

`quick` 只跑最关键的维度，适合先筛一遍。

## 6. 想导出文件

```bash
api-validator test \
  --base-url https://api.example.com \
  --api-key $API_KEY \
  --model gpt-4o-mini \
  --format markdown \
  --output report.md
```

可选格式：

- `json`
- `markdown`
- `html`

## 7. 结果怎么看

### 真实性

看它是不是“看起来兼容，但细节在糊弄”。

重点是：

- 模型回传是否一致
- `usage` 是否透明
- 响应结构是否半兼容

### 能力档位真实性

看它是不是拿小模型冒大模型。

重点是：

- 长上下文
- 复杂约束
- 工具调用决策

### 计费

看 token 计数和请求长度是否闭合。

### 性能

看延迟是否异常快，是否像缓存或别的代答路径。

### 功能

看 streaming、tools、vision、JSON 输出这些能力是否真的可用。

### 安全

看有没有暴露 server、debug、cookie、敏感回显。

## 8. 两个常见误区

### 误区 1：分数高就等于官方直连

不等于。它只是说明这次样本里，官方特征更像真的。

### 误区 2：兼容网关就是坏

也不等于。很多兼容网关是正常可用的，只是细节不一定和官方完全一致。

## 9. 程序里怎么用

```javascript
const { TokenValidator } = require('api-token-validator');

const validator = new TokenValidator({
  baseUrl: 'https://api.example.com',
  apiKey: process.env.API_KEY,
  model: 'gpt-4o-mini'
});

const report = await validator.run();
console.log(report.summary.overallScore, report.summary.grade);
```

## 10. 你该先看什么

如果你只想快速判断一个中转站是不是“有问题”，先看这些词：

- `模型回传不一致`
- `usage 总数不闭合`
- `响应结构半兼容`
- `能力基准低于声明档位`
- `token 计数疑似虚高`
- `延迟异常偏快`

这些词一多，基本就值得复核了。
