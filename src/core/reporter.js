/**
 * 报告生成器
 */

class Reporter {
  constructor() {
    this.format = 'json'; // 默认格式
  }

  generate(results) {
    const report = {
      summary: this.generateSummary(results),
      details: this.generateDetails(results),
      rawData: results.rawData || {},
      metadata: {
        version: '0.1.0',
        generatedAt: new Date().toISOString()
      }
    };

    return report;
  }

  generateSummary(results) {
    return {
      overallScore: results.overallScore,
      grade: results.grade,
      baseUrl: results.config.baseUrl,
      model: results.config.model,
      provider: results.config.provider,
      testTime: results.config.testTime,
      redFlags: results.redFlags || [],
      recommendations: results.recommendations || []
    };
  }

  generateDetails(results) {
    const details = {};

    for (const [name, dimension] of Object.entries(results.dimensions)) {
      details[name] = {
        score: dimension.score,
        maxScore: dimension.maxScore,
        percentage: Math.round((dimension.score / dimension.maxScore) * 100),
        issues: dimension.issues || [],
        redFlags: dimension.redFlags || [],
        passed: dimension.score >= dimension.maxScore * 0.7
      };

      // 添加 billing 维度的详细数据
      if (name === 'billing' && results.rawData?.billing?.tokenCounting) {
        const tokenData = results.rawData.billing.tokenCounting;
        if (tokenData.expected && tokenData.actual) {
          details[name].tokenDeviation = {
            expected: tokenData.expected,
            actual: tokenData.actual,
            difference: tokenData.actual - tokenData.expected,
            deviationPercent: Math.round(tokenData.deviation * 100 * 10) / 10,
            verdict: tokenData.deviation > 0.15 ? '疑似虚报' : tokenData.deviation > 0.10 ? '偏差较大' : '正常'
          };
        }
      }

      const serviceProfile = this.extractServiceProfile(name, results.rawData?.[name]);
      if (serviceProfile) {
        details[name].serviceProfile = serviceProfile;
      }
    }

    return details;
  }

  extractServiceProfile(name, rawData) {
    if (!rawData) {
      return null;
    }

    if (rawData.serviceProfile) {
      return rawData.serviceProfile;
    }

    if (name === 'billing') {
      return rawData.tokenCounting?.serviceProfile || rawData.consistency?.serviceProfile || null;
    }

    if (name === 'authenticity') {
      return rawData.headers?.serviceProfile || rawData.format?.serviceProfile || null;
    }

    return null;
  }

  toConsole(report) {
    console.log('\n' + '='.repeat(60));
    console.log('📊 API Token Validator - 测试报告');
    console.log('='.repeat(60));

    console.log('\n📋 基本信息:');
    console.log(`  BASE_URL: ${report.summary.baseUrl}`);
    console.log(`  MODEL: ${report.summary.model}`);
    console.log(`  PROVIDER: ${report.summary.provider}`);
    console.log(`  测试时间: ${report.summary.testTime}`);

    console.log('\n🎯 总体评分:');
    console.log(`  分数: ${report.summary.overallScore}/100`);
    console.log(`  等级: ${report.summary.grade}`);

    console.log('\n📈 各维度得分:');
    for (const [name, detail] of Object.entries(report.details)) {
      const status = detail.passed ? '✅' : '❌';
      console.log(`  ${status} ${name}: ${detail.score}/${detail.maxScore} (${detail.percentage}%)`);

      if (detail.issues.length > 0) {
        detail.issues.forEach(issue => {
          console.log(`     ⚠️  ${issue}`);
        });
      }
    }

    if (report.summary.redFlags.length > 0) {
      console.log('\n🚨 红旗警告:');
      report.summary.redFlags.forEach(flag => {
        console.log(`  ❗ ${flag}`);
      });
    }

    console.log('\n💡 建议:');
    report.summary.recommendations.forEach(rec => {
      console.log(`  ${rec}`);
    });

    console.log('\n' + '='.repeat(60) + '\n');
  }

  toJSON(report) {
    return JSON.stringify(report, null, 2);
  }

  toMarkdown(report) {
    let md = '# API Token Validator - 测试报告\n\n';

    md += '## 基本信息\n\n';
    md += `- **BASE_URL**: ${report.summary.baseUrl}\n`;
    md += `- **MODEL**: ${report.summary.model}\n`;
    md += `- **PROVIDER**: ${report.summary.provider}\n`;
    md += `- **测试时间**: ${report.summary.testTime}\n\n`;

    md += '## 总体评分\n\n';
    md += `- **分数**: ${report.summary.overallScore}/100\n`;
    md += `- **等级**: ${report.summary.grade}\n\n`;

    md += '## 各维度得分\n\n';
    md += '| 维度 | 得分 | 百分比 | 状态 |\n';
    md += '|------|------|--------|------|\n';

    for (const [name, detail] of Object.entries(report.details)) {
      const status = detail.passed ? '✅ 通过' : '❌ 未通过';
      md += `| ${name} | ${detail.score}/${detail.maxScore} | ${detail.percentage}% | ${status} |\n`;
    }

    md += '\n## 问题详情\n\n';
    for (const [name, detail] of Object.entries(report.details)) {
      if (detail.issues.length > 0) {
        md += `### ${name}\n\n`;
        detail.issues.forEach(issue => {
          md += `- ⚠️ ${issue}\n`;
        });
        md += '\n';
      }
    }

    if (report.summary.redFlags.length > 0) {
      md += '## 🚨 红旗警告\n\n';
      report.summary.redFlags.forEach(flag => {
        md += `- ❗ ${flag}\n`;
      });
      md += '\n';
    }

    md += '## 💡 建议\n\n';
    report.summary.recommendations.forEach(rec => {
      md += `- ${rec}\n`;
    });

    return md;
  }

  toHTML(report) {
    const rows = Object.entries(report.details)
      .map(([name, detail]) => `
        <tr>
          <td>${name}</td>
          <td>${detail.score}/${detail.maxScore}</td>
          <td>${detail.percentage}%</td>
          <td>${detail.passed ? '通过' : '未通过'}</td>
        </tr>
      `)
      .join('');

    const issueBlocks = Object.entries(report.details)
      .filter(([, detail]) => detail.issues.length > 0)
      .map(([name, detail]) => `
        <section>
          <h3>${name}</h3>
          <ul>${detail.issues.map((issue) => `<li>${issue}</li>`).join('')}</ul>
        </section>
      `)
      .join('');

    return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API Token Validator Report</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 32px; color: #111827; }
      h1, h2, h3 { margin-bottom: 12px; }
      .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 24px; }
      .panel { border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; background: #f9fafb; }
      table { width: 100%; border-collapse: collapse; margin: 16px 0 24px; }
      th, td { border-bottom: 1px solid #e5e7eb; text-align: left; padding: 12px 8px; }
      ul { padding-left: 20px; }
    </style>
  </head>
  <body>
    <h1>API Token Validator</h1>
    <div class="summary">
      <div class="panel"><strong>分数</strong><div>${report.summary.overallScore}/100</div></div>
      <div class="panel"><strong>等级</strong><div>${report.summary.grade}</div></div>
      <div class="panel"><strong>BASE_URL</strong><div>${report.summary.baseUrl}</div></div>
      <div class="panel"><strong>MODEL</strong><div>${report.summary.model}</div></div>
    </div>
    <h2>各维度得分</h2>
    <table>
      <thead>
        <tr><th>维度</th><th>得分</th><th>百分比</th><th>状态</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <h2>建议</h2>
    <ul>${report.summary.recommendations.map((item) => `<li>${item}</li>`).join('')}</ul>
    ${issueBlocks ? `<h2>问题详情</h2>${issueBlocks}` : ''}
  </body>
</html>`;
  }
}

module.exports = Reporter;
