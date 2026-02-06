const fs = require('fs-extra');
const path = require('path');
const semver = require('semver');
const glob = require('glob');
const chalk = require('chalk');
const SecurityValidator = require('./security-validator');
const Logger = require('./logger');

class SecurityChecker {
  constructor(options = {}) {
    this.results = [];
    this.maxConcurrency = options.maxConcurrency || 10;
    this.maxFileSize = options.maxFileSize || 10 * 1024 * 1024; // 10MB
    this.validator = new SecurityValidator();
    this.logger = new Logger('./logs', options.logLevel || 'info');
    this.fileContentCache = new Map(); // 简单的内存缓存
  }

  async checkRepository(repoInfo, securityRules) {
    const timer = this.logger.startTimer('SecurityChecker', `仓库检查完成: ${repoInfo.name}`);
    const { name, path: repoPath } = repoInfo;
    
    this.logger.info('SecurityChecker', `开始检查仓库: ${name}`);

    const repoResult = {
      repository: name,
      path: repoPath,
      checks: [],
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
        critical: 0,
        high: 0,
        medium: 0,
        low: 0
      }
    };

    try {
      // 验证安全规则
      const rulesValidation = this.validator.validateSecurityRules(securityRules);
      if (!rulesValidation.isValid) {
        throw new Error(`安全规则验证失败: ${rulesValidation.errors.join(', ')}`);
      }

      // 并行执行所有检查类型
      const checkPromises = [
        this.checkDependencies(repoResult, securityRules.dependencies || {}),
        this.checkSensitiveData(repoResult, securityRules.sensitiveData?.patterns || []),
        this.checkInsecureCode(repoResult, securityRules.insecureCode?.patterns || []),
        this.checkConfiguration(repoResult, securityRules.configuration?.patterns || []),
        this.checkComponent(repoResult, securityRules.component?.patterns || []),
        this.checkIIS(repoResult, securityRules.iis?.patterns || [])
      ];

      await Promise.allSettled(checkPromises);

      // 计算总结
      this.calculateSummary(repoResult);

      this.logger.success('SecurityChecker', `仓库检查完成: ${name} - 失败: ${repoResult.summary.failed}/${repoResult.summary.total}`);
      timer.end('SecurityChecker', `仓库检查完成: ${name}`);

      return repoResult;
    } catch (error) {
      this.logger.failure('SecurityChecker', `仓库检查失败: ${name} - ${error.message}`, {
        path: repoPath,
        error: error.message,
        stack: error.stack
      });
      
      timer.end('SecurityChecker', `仓库检查失败: ${name}`);
      
      return {
        ...repoResult,
        checks: [{
          type: 'system',
          rule: '系统检查',
          status: 'error',
          severity: 'high',
          message: `检查过程发生错误: ${error.message}`
        }],
        summary: {
          total: 1,
          passed: 0,
          failed: 1,
          critical: 0,
          high: 1,
          medium: 0,
          low: 0
        }
      };
    }
  }

  async checkDependencies(repoResult, dependencyRules) {
    const packageJsonPath = path.join(repoResult.path, 'package.json');

    if (!await fs.pathExists(packageJsonPath)) {
      return;
    }

    try {
      const packageJson = await fs.readJson(packageJsonPath);
      const dependencies = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies
      };

      for (const [packageName, rule] of Object.entries(dependencyRules)) {
        const installedVersion = dependencies[packageName];

        if (!installedVersion) {
          repoResult.checks.push({
            type: 'dependency',
            rule: `检查 ${packageName} 依赖`,
            status: 'passed',
            severity: 'low',
            message: `${packageName} 未安装`
          });
          continue;
        }

        const cleanVersion = installedVersion.replace(/^[\^~]/, '');
        const meetsRequirement = semver.gte(cleanVersion, rule.minVersion);

        repoResult.checks.push({
          type: 'dependency',
          rule: `${packageName} >= ${rule.minVersion}`,
          status: meetsRequirement ? 'passed' : 'failed',
          severity: rule.severity,
          currentVersion: installedVersion,
          requiredVersion: rule.minVersion,
          message: meetsRequirement
            ? `${packageName} 版本符合要求 (${installedVersion} >= ${rule.minVersion})`
            : `${packageName} 版本过低 (${installedVersion} < ${rule.minVersion}) - ${rule.description}`
        });
      }
    } catch (error) {
      repoResult.checks.push({
        type: 'dependency',
        rule: '解析 package.json',
        status: 'error',
        severity: 'high',
        message: `无法解析 package.json: ${error.message}`
      });
    }
  }

  async checkSensitiveData(repoResult, patterns) {
    const timer = this.logger.startTimer('SecurityChecker', '敏感数据检查完成');
    
    try {
      const filePaths = await this.getSourceFiles(repoResult.path);
      const checkPromises = filePaths.map(filePath => 
        this.checkFilePatterns(filePath, patterns, 'sensitive_data', repoResult)
      );

      await Promise.allSettled(checkPromises);
      
      timer.end('SecurityChecker', '敏感数据检查完成');
    } catch (error) {
      this.logger.error('SecurityChecker', `敏感数据检查失败: ${error.message}`);
      timer.end('SecurityChecker', '敏感数据检查失败');
    }
  }

  async checkFilePatterns(filePath, patterns, checkType, repoResult) {
    try {
      const content = await this.getFileContent(filePath);
      const relativeFilePath = path.relative(repoResult.path, filePath);

      for (const pattern of patterns) {
        // 验证正则表达式安全性
        const regexValidation = this.validator.validateRegexPattern(pattern.pattern);
        if (!regexValidation.isValid) {
          this.logger.warn('SecurityChecker', `跳过无效的正则表达式: ${pattern.name} - ${regexValidation.error}`);
          continue;
        }

        try {
          const regex = new RegExp(pattern.pattern, 'gi');
          const matches = [...content.matchAll(regex)];

          if (matches.length > 0) {
            // 提取匹配的代码行
            const lines = content.split('\n');
            const matchedLines = [];

            for (const match of matches) {
              const lineNumber = content.substring(0, match.index).split('\n').length;
              const lineContent = lines[lineNumber - 1]?.trim();
              if (lineContent) {
                matchedLines.push({
                  line: lineNumber,
                  content: lineContent
                });
              }
            }

            // 限制匹配行数量，防止内存过大
            const limitedMatchedLines = matchedLines.slice(0, 100);

            repoResult.checks.push({
              type: checkType,
              rule: pattern.name,
              status: 'failed',
              severity: pattern.severity,
              file: relativeFilePath,
              matches: matches.length,
              pattern: pattern.pattern,
              matchedLines: limitedMatchedLines,
              message: `在 ${relativeFilePath} 中发现 ${matches.length} 处 ${pattern.description}`
            });

            this.logger.warn('SecurityChecker', `${checkType} 发现问题: ${pattern.name} 在 ${relativeFilePath} 中匹配 ${matches.length} 次`);
          }
        } catch (regexError) {
          this.logger.error('SecurityChecker', `正则表达式执行失败: ${pattern.name} - ${regexError.message}`);
        }
      }
    } catch (error) {
      this.logger.warn('SecurityChecker', `文件检查失败: ${filePath} - ${error.message}`);
    }
  }

  async checkInsecureCode(repoResult, patterns) {
    const timer = this.logger.startTimer('SecurityChecker', '不安全代码检查完成');
    
    try {
      const filePaths = await this.getSourceFiles(repoResult.path);
      const checkPromises = filePaths.map(filePath => 
        this.checkFilePatterns(filePath, patterns, 'insecure_code', repoResult)
      );

      await Promise.allSettled(checkPromises);
      
      timer.end('SecurityChecker', '不安全代码检查完成');
    } catch (error) {
      this.logger.error('SecurityChecker', `不安全代码检查失败: ${error.message}`);
      timer.end('SecurityChecker', '不安全代码检查失败');
    }
  }

  async checkConfiguration(repoResult, patterns) {
    const timer = this.logger.startTimer('SecurityChecker', '配置检查完成');
    
    try {
      const filePaths = await this.getSourceFiles(repoResult.path);
      const checkPromises = filePaths.map(filePath => 
        this.checkConfigurationPatterns(filePath, patterns, repoResult)
      );

      await Promise.allSettled(checkPromises);
      
      timer.end('SecurityChecker', '配置检查完成');
    } catch (error) {
      this.logger.error('SecurityChecker', `配置检查失败: ${error.message}`);
      timer.end('SecurityChecker', '配置检查失败');
    }
  }

  async checkConfigurationPatterns(filePath, patterns, repoResult) {
    try {
      const content = await this.getFileContent(filePath);
      const relativeFilePath = path.relative(repoResult.path, filePath);

      for (const pattern of patterns) {
        // 处理嵌套patterns的情况
        if (pattern.patterns) {
          for (const subPattern of pattern.patterns) {
            const regexValidation = this.validator.validateRegexPattern(subPattern.pattern);
            if (!regexValidation.isValid) {
              this.logger.warn('SecurityChecker', `跳过无效的配置正则表达式: ${subPattern.description} - ${regexValidation.error}`);
              continue;
            }

            await this.executePatternCheck(content, subPattern.pattern, subPattern.description, 'configuration', pattern.name, pattern.severity, relativeFilePath, repoResult);
          }
        } else {
          const regexValidation = this.validator.validateRegexPattern(pattern.pattern);
          if (!regexValidation.isValid) {
            this.logger.warn('SecurityChecker', `跳过无效的配置正则表达式: ${pattern.name} - ${regexValidation.error}`);
            continue;
          }

          await this.executePatternCheck(content, pattern.pattern, pattern.description, 'configuration', pattern.name, pattern.severity, relativeFilePath, repoResult);
        }
      }
    } catch (error) {
      this.logger.warn('SecurityChecker', `配置文件检查失败: ${filePath} - ${error.message}`);
    }
  }

  async executePatternCheck(content, patternString, description, checkType, ruleName, severity, filePath, repoResult) {
    try {
      const regex = new RegExp(patternString, 'gi');
      const matches = [...content.matchAll(regex)];

      if (matches.length > 0) {
        const lines = content.split('\n');
        const matchedLines = [];

        for (const match of matches) {
          const lineNumber = content.substring(0, match.index).split('\n').length;
          const lineContent = lines[lineNumber - 1]?.trim();
          if (lineContent) {
            matchedLines.push({
              line: lineNumber,
              content: lineContent
            });
          }
        }

        const limitedMatchedLines = matchedLines.slice(0, 100);

        repoResult.checks.push({
          type: checkType,
          rule: ruleName,
          status: 'failed',
          severity: severity,
          file: filePath,
          matches: matches.length,
          pattern: patternString,
          matchedLines: limitedMatchedLines,
          message: `在 ${filePath} 中发现 ${matches.length} 处 ${description}`
        });

        this.logger.warn('SecurityChecker', `${checkType} 发现问题: ${ruleName} 在 ${filePath} 中匹配 ${matches.length} 次`);
      }
    } catch (regexError) {
      this.logger.error('SecurityChecker', `正则表达式执行失败: ${ruleName} - ${regexError.message}`);
    }
  }

  async checkComponent(repoResult, patterns) {
    const timer = this.logger.startTimer('SecurityChecker', '组件检查完成');
    
    try {
      const filePaths = await this.getSourceFiles(repoResult.path);
      const checkPromises = filePaths.map(filePath => 
        this.checkFilePatterns(filePath, patterns, 'component', repoResult)
      );

      await Promise.allSettled(checkPromises);
      
      timer.end('SecurityChecker', '组件检查完成');
    } catch (error) {
      this.logger.error('SecurityChecker', `组件检查失败: ${error.message}`);
      timer.end('SecurityChecker', '组件检查失败');
    }
  }

  async checkIIS(repoResult, patterns) {
    const timer = this.logger.startTimer('SecurityChecker', 'IIS检查完成');
    
    try {
      const filePaths = await this.getSourceFiles(repoResult.path);
      const checkPromises = filePaths.map(filePath => 
        this.checkFilePatterns(filePath, patterns, 'iis', repoResult)
      );

      await Promise.allSettled(checkPromises);
      
      timer.end('SecurityChecker', 'IIS检查完成');
    } catch (error) {
      this.logger.error('SecurityChecker', `IIS检查失败: ${error.message}`);
      timer.end('SecurityChecker', 'IIS检查失败');
    }
  }

  async getSourceFiles(repoPath) {
    const cacheKey = `${repoPath}_files`;
    
    // 检查缓存
    if (this.fileContentCache.has(cacheKey)) {
      this.logger.debug('SecurityChecker', `从缓存获取文件列表: ${repoPath}`);
      return this.fileContentCache.get(cacheKey);
    }

    const patterns = [
      '**/*.js',
      '**/*.jsx',
      '**/*.ts',
      '**/*.tsx',
      '**/*.vue',
      '**/*.html',
      '**/*.json',
      '**/*.yml',
      '**/*.yaml',
      '**/*.env*',
      '**/webpack.config.*',
      '**/vue.config.*',
      '**/nginx.conf',
      '**/*.conf',
      '**/web.config',
      '**/config.xml',
      '**/package.json',
      '**/*.config.js',
      '**/*.config.ts'
    ];

    const excludePatterns = [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.git/**',
      '**/coverage/**'
    ];

    let filePaths = [];

    try {
      for (const pattern of patterns) {
        const files = glob.sync(pattern, {
          cwd: repoPath,
          ignore: excludePatterns,
          absolute: true
        });
        filePaths.push(...files);
      }

      // 去重并过滤大文件
      filePaths = [...new Set(filePaths)].filter(filePath => {
        try {
          const stats = fs.statSync(filePath);
          const isValidSize = stats.size <= this.maxFileSize;
          if (!isValidSize) {
            this.logger.warn('SecurityChecker', `跳过过大文件: ${filePath} (${(stats.size / 1024 / 1024).toFixed(2)}MB)`);
          }
          return isValidSize;
        } catch (error) {
          this.logger.warn('SecurityChecker', `无法获取文件信息: ${filePath} - ${error.message}`);
          return false;
        }
      });

      // 缓存结果
      this.fileContentCache.set(cacheKey, filePaths);
      this.logger.debug('SecurityChecker', `发现 ${filePaths.length} 个文件: ${repoPath}`);

      return filePaths;
    } catch (error) {
      this.logger.error('SecurityChecker', `获取文件列表失败: ${repoPath} - ${error.message}`);
      return [];
    }
  }

  async getFileContent(filePath) {
    const cacheKey = `${filePath}_content`;
    
    // 检查缓存
    if (this.fileContentCache.has(cacheKey)) {
      return this.fileContentCache.get(cacheKey);
    }

    try {
      const stats = await fs.stat(filePath);
      
      if (stats.size > this.maxFileSize) {
        throw new Error(`文件过大: ${filePath} (${stats.size} bytes)`);
      }

      const content = await fs.readFile(filePath, 'utf8');
      
      // 缓存文件内容（限制缓存大小）
      if (this.fileContentCache.size < 1000) { // 简单的缓存大小限制
        this.fileContentCache.set(cacheKey, content);
      }

      return content;
    } catch (error) {
      this.logger.error('SecurityChecker', `读取文件失败: ${filePath} - ${error.message}`);
      throw error;
    }
  }

  clearCache() {
    this.fileContentCache.clear();
    this.logger.debug('SecurityChecker', '缓存已清空');
  }

  calculateSummary(repoResult) {
    repoResult.summary.total = repoResult.checks.length;

    for (const check of repoResult.checks) {
      if (check.status === 'passed') {
        repoResult.summary.passed++;
      } else if (check.status === 'failed') {
        repoResult.summary.failed++;
        repoResult.summary[check.severity]++;
      }
    }
  }

  async checkAllRepositories(repositories, securityRules) {
    console.log(chalk.blue(`[检查] 开始安全检查，共 ${repositories.length} 个仓库`));

    const results = [];

    for (const repo of repositories.filter(r => r.status === 'success')) {
      const repoResult = await this.checkRepository(repo, securityRules);
      results.push(repoResult);
    }

    // 计算总体统计
    const totalSummary = {
      repositories: results.length,
      totalChecks: results.reduce((sum, r) => sum + r.summary.total, 0),
      totalFailed: results.reduce((sum, r) => sum + r.summary.failed, 0),
      totalCritical: results.reduce((sum, r) => sum + r.summary.critical, 0),
      totalHigh: results.reduce((sum, r) => sum + r.summary.high, 0),
      totalMedium: results.reduce((sum, r) => sum + r.summary.medium, 0)
    };

    console.log(chalk.green(`[检查] 安全检查完成 - 总问题数: ${totalSummary.totalFailed}/${totalSummary.totalChecks}`));

    return {
      results,
      summary: totalSummary
    };
  }
}

module.exports = SecurityChecker;