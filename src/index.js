#!/usr/bin/env node

const chalk = require('chalk');
const path = require('path');
const ConfigManager = require('./config-manager');
const GitManager = require('./git-manager');
const SecurityChecker = require('./security-checker');
const ReportGenerator = require('./report-generator');
const Logger = require('./logger');
const PerformanceMonitor = require('./performance-monitor');

class FrontendSecurityChecker {
  constructor(configPath, options = {}) {
    this.configManager = new ConfigManager(configPath, options);
    this.gitManager = new GitManager('./temp/repos', options);
    this.securityChecker = new SecurityChecker(options);
    this.reportGenerator = new ReportGenerator('./reports', options);
    this.logger = new Logger('./logs', options.logLevel || 'info');
    this.performanceMonitor = new PerformanceMonitor();
    
    this.options = {
      maxConcurrency: options.maxConcurrency || 5,
      maxFileSize: options.maxFileSize || 10 * 1024 * 1024,
      logLevel: options.logLevel || 'info',
      enableCache: options.enableCache !== false,
      enablePerformanceMonitoring: options.enablePerformanceMonitoring !== false,
      ...options
    };
  }

  async run() {
    if (this.options.enablePerformanceMonitoring) {
      this.performanceMonitor.start();
    }
    
    const mainTimer = this.logger.startTimer('Main', '前端安全检查完成');
    
    this.logger.info('Main', '🚀 启动前端安全检查工具', {
      version: require('../package.json').version,
      options: this.options
    });

    try {
      // 1. 加载和验证配置
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('配置加载开始');
      }
      
      this.logger.info('Main', '⚙️  加载和验证配置文件...');
      await this.configManager.loadConfig();
      await this.configManager.validateConfig();
      
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('配置加载完成');
      }

      const config = this.configManager.getConfig();
      const repositories = this.configManager.getRepositories();
      const securityRules = this.configManager.getSecurityRules();

      this.logger.success('Main', `配置加载成功 - ${repositories.length} 个仓库, ${Object.keys(securityRules).length} 类检查规则`);

      // 2. Git 操作：克隆或更新仓库
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('Git操作开始');
      }
      
      this.logger.info('Main', '📥 准备仓库代码...');
      const gitResults = await this.gitManager.processAllRepos(repositories);
      
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('Git操作完成');
      }

      const successfulRepos = gitResults.filter(r => r.status === 'success');
      if (successfulRepos.length === 0) {
        throw new Error('没有仓库成功准备，无法执行安全检查');
      }

      this.logger.info('Main', `成功准备 ${successfulRepos.length}/${repositories.length} 个仓库`);

      // 3. 执行安全检查
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('安全检查开始');
      }
      
      this.logger.info('Main', '🔍 执行安全检查...');
      const checkResults = await this.securityChecker.checkAllRepositories(
        gitResults,
        securityRules
      );
      
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('安全检查完成');
      }

      // 4. 生成报告
      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('报告生成开始');
      }
      
      this.logger.info('Main', '📊 生成检查报告...');
      const outputConfig = this.configManager.getOutputConfig();

      if (outputConfig.format === 'html') {
        const reportPath = await this.reportGenerator.generateHtmlReport(checkResults, config);
        this.logger.success('Main', `📄 HTML报告: ${reportPath}`);
      }

      // 5. 显示结果摘要
      this.displaySummary(checkResults);

      // 6. 生成详细日志报告
      await this.logger.createReport(checkResults);

      // 7. 清理临时文件
      this.logger.info('Main', '🧹 清理临时文件...');
      await this.gitManager.cleanup();
      await this.securityChecker.clearCache();

      if (this.options.enablePerformanceMonitoring) {
        this.performanceMonitor.checkpoint('清理完成');
      }

      // 8. 性能报告
      if (this.options.enablePerformanceMonitoring) {
        const perfSummary = this.performanceMonitor.getSummary();
        this.logger.info('Main', '📈 性能监控报告', perfSummary);
      }

      this.logger.success('Main', '✅ 前端安全检查完成！');
      mainTimer.end('Main', '前端安全检查完成');

      return checkResults;

    } catch (error) {
      this.logger.failure('Main', `❌ 安全检查失败: ${error.message}`, {
        error: error.message,
        stack: error.stack,
        options: this.options
      });
      
      // 尝试清理临时文件
      try {
        await this.gitManager.cleanup();
        await this.securityChecker.clearCache();
      } catch (cleanupError) {
        this.logger.error('Main', `清理临时文件失败: ${cleanupError.message}`);
      }
      
      mainTimer.end('Main', '前端安全检查失败');
      process.exit(1);
    }
  }

  displaySummary(checkResults) {
    const { results, summary } = checkResults;

    console.log(chalk.blue('\n📊 检查结果摘要:'));
    console.log(`📁 检查仓库: ${summary.repositories}`);
    console.log(`🔍 总检查项: ${summary.totalChecks}`);
    console.log(`❌ 发现问题: ${chalk.red(summary.totalFailed)}`);
    console.log(`🚨 严重问题: ${chalk.red(summary.totalCritical)}`);
    console.log(`⚠️  高风险: ${chalk.yellow(summary.totalHigh)}`);
    console.log(`⚡ 中风险: ${chalk.hex('#f1c40f')(summary.totalMedium)}`);

    // 显示有问题仓库
    const failedRepos = results.filter(r => r.summary.failed > 0);
    if (failedRepos.length > 0) {
      console.log(chalk.red('\n❌ 需要修复的仓库:'));
      failedRepos.forEach(repo => {
        console.log(`  📁 ${repo.repository}: ${repo.summary.failed} 个问题`);
      });
    }

    // 显示安全仓库
    const safeRepos = results.filter(r => r.summary.failed === 0);
    if (safeRepos.length > 0) {
      console.log(chalk.green('\n✅ 安全的仓库:'));
      safeRepos.forEach(repo => {
        console.log(`  📁 ${repo.repository}: 无安全问题`);
      });
    }
  }
}

// 命令行接口
async function main() {
  const args = process.argv.slice(2);
  
  // 解析命令行参数
  const options = {
    maxConcurrency: 5,
    maxFileSize: 10 * 1024 * 1024,
    logLevel: 'info',
    enableCache: true
  };
  
  let configPath = './config/security-config.json';
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const nextArg = args[i + 1];
      
      switch (key) {
        case 'max-concurrency':
          options.maxConcurrency = parseInt(nextArg) || 5;
          i++;
          break;
        case 'max-file-size':
          options.maxFileSize = parseInt(nextArg) || 10 * 1024 * 1024;
          i++;
          break;
        case 'log-level':
          options.logLevel = nextArg || 'info';
          i++;
          break;
        case 'disable-cache':
          options.enableCache = false;
          break;
        default:
          if (!arg.startsWith('--help') && !arg.startsWith('-h')) {
            configPath = arg;
          }
      }
    } else if (!arg.startsWith('-') && i === 0) {
      configPath = arg;
    }
  }
  
  // 显示帮助信息
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
前端安全检查工具 v${require('../package.json').version}

使用方法:
  node src/index.js [配置文件路径] [选项]

选项:
  --max-concurrency <数量>     最大并发数 (默认: 5)
  --max-file-size <大小>      最大文件大小，单位字节 (默认: 10485760)
  --log-level <级别>         日志级别 (error|warn|info|debug, 默认: info)
  --disable-cache             禁用缓存
  --help, -h                显示此帮助信息

示例:
  node src/index.js ./config/custom-config.json
  node src/index.js --max-concurrency 10 --log-level debug
  node src/index.js --max-file-size 5242880 --disable-cache
    `);
    process.exit(0);
  }

  const checker = new FrontendSecurityChecker(configPath, options);
  await checker.run();
}

// 如果直接运行此脚本
if (require.main === module) {
  main().catch(error => {
    console.error(chalk.red(`💥 未处理的错误: ${error.message}`));
    console.error(error.stack);
    process.exit(1);
  });
}

module.exports = FrontendSecurityChecker;