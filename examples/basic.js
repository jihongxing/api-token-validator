const TokenValidator = require('../src/core/validator');

async function example() {
  // 创建验证器实例
  const validator = new TokenValidator({
    baseUrl: 'https://api.example.com',
    apiKey: 'sk-xxxxxxxxxxxxx',
    model: 'claude-opus-4-7'
  });

  console.log('开始验证 API 中转站质量...\n');

  try {
    // 运行完整测试
    const report = await validator.run();

    // 输出结果
    console.log('\n测试完成！');
    console.log(`总分: ${report.summary.overallScore}/100`);
    console.log(`等级: ${report.summary.grade}`);
    console.log(`\n建议:`);
    report.summary.recommendations.forEach(rec => {
      console.log(`  ${rec}`);
    });

    // 保存报告
    const fs = require('fs');
    fs.writeFileSync('report.json', JSON.stringify(report, null, 2));
    console.log('\n报告已保存到 report.json');

  } catch (error) {
    console.error('验证失败:', error.message);
  }
}

// 运行示例
example();
