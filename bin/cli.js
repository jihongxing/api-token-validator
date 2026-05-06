#!/usr/bin/env node

/**
 * CLI 入口
 */

const { Command } = require('commander');
const chalkModule = require('chalk');
const chalk = chalkModule.default || chalkModule;
const oraModule = require('ora');
const ora = oraModule.default || oraModule;
const TokenValidator = require('../src/core/validator');
const Reporter = require('../src/core/reporter');
const fs = require('fs');

const program = new Command();

program
  .name('api-validator')
  .description('AI API 中转站质量检测工具')
  .version('0.1.0');

program
  .command('test')
  .description('运行完整的质量检测')
  .requiredOption('-u, --base-url <url>', 'API 中转站地址')
  .requiredOption('-k, --api-key <key>', 'API 密钥')
  .requiredOption('-m, --model <model>', '模型名称或 ID')
  .option('-o, --output <file>', '输出报告到文件')
  .option('-f, --format <format>', '报告格式 (json|markdown|html|console)', 'console')
  .option('-q, --quick', '快速测试模式（仅运行关键检测）')
  .action(async (options) => {
    const spinner = ora('初始化验证器...').start();

    try {
      const validator = new TokenValidator({
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        model: options.model
      });

      spinner.succeed('验证器初始化完成');

      const report = options.quick
        ? await validator.quickTest()
        : await validator.run();

      spinner.stop();

      const reporter = new Reporter();

      if (options.format === 'console' || !options.output) {
        reporter.toConsole(report);
      }

      if (options.output) {
        let content;
        if (options.format === 'json') {
          content = reporter.toJSON(report);
        } else if (options.format === 'markdown') {
          content = reporter.toMarkdown(report);
        } else if (options.format === 'html') {
          content = reporter.toHTML(report);
        } else {
          content = reporter.toJSON(report);
        }

        fs.writeFileSync(options.output, content);
        console.log(chalk.green(`\n✅ 报告已保存到: ${options.output}`));
      }

      process.exit(report.summary.overallScore >= 60 ? 0 : 1);

    } catch (error) {
      spinner.fail('验证失败');
      console.error(chalk.red(`\n❌ 错误: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('quick')
  .description('快速测试（仅运行关键检测）')
  .requiredOption('-u, --base-url <url>', 'API 中转站地址')
  .requiredOption('-k, --api-key <key>', 'API 密钥')
  .requiredOption('-m, --model <model>', '模型名称或 ID')
  .action(async (options) => {
    const spinner = ora('运行快速测试...').start();

    try {
      const validator = new TokenValidator({
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        model: options.model
      });

      const report = await validator.quickTest();
      spinner.succeed('快速测试完成');

      console.log('\n' + '='.repeat(60));
      console.log(chalk.bold('📊 快速测试结果'));
      console.log('='.repeat(60));
      console.log(`\n总分: ${chalk.bold(report.overallScore)}/100`);
      console.log(`等级: ${chalk.bold(report.grade)}\n`);

      process.exit(report.overallScore >= 60 ? 0 : 1);

    } catch (error) {
      spinner.fail('快速测试失败');
      console.error(chalk.red(`\n❌ 错误: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('benchmark')
  .description('查看支持的模型基准数据')
  .action(() => {
    const { BENCHMARKS } = require('../src/utils/benchmark');

    console.log('\n' + chalk.bold('📚 支持的模型基准数据\n'));

    for (const [provider, data] of Object.entries(BENCHMARKS)) {
      console.log(chalk.cyan(`\n${provider.toUpperCase()}:`));
      for (const [model, info] of Object.entries(data.models)) {
        console.log(`  • ${model}`);
        console.log(`    - Context: ${info.contextWindow} tokens`);
        console.log(`    - Features: ${info.features.join(', ')}`);
        console.log(`    - Latency P50: ${info.avgLatency.p50}ms`);
      }
    }
    console.log();
  });

program.parse();
