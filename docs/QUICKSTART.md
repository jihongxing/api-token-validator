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

## 当前限制

- 支持 OpenAI / Anthropic 兼容接口
- `vision` 维度暂未评分
- 复杂网关差异仍需要扩展 benchmark 规则
