const path = require('path');
const fs = require('fs-extra');

/**
 * 输入验证和安全加固工具类
 */
class SecurityValidator {
  constructor() {
    // 允许的URL协议白名单
    this.allowedProtocols = ['https:', 'http:', 'git:', 'ssh:', 'file:'];
    
    // 危险的正则表达式模式（更精确的检测）
    this.dangerousPatterns = [
      // 防止ReDoS攻击的极复杂模式
      /\([^)]*\([^)]*\([^)]*\([^)]*\(/,  // 4层嵌套括号
      /\([^)]*\{[^}]*\{[^}]*\{[^}]*\{/,  // 4层嵌套大括号
      /\*[^*]*\*[^*]*\*[^*]*\*[^*]*\*[^*]*\*/,  // 5个以上连续星号
      /\+[^+]*\+[^+]*\+[^+]*\+[^+]*\+/,         // 4个以上连续加号
      /\[\^.*\[\^.*\[\^/,                          // 3层嵌套否定字符类
      /\(\(\(\(\(\(/,                               // 4层嵌套开始括号
      /.{20,}\?.{20,}\?.{20,}\?.{10,}/,         // 多个超长可选分支（更严格）
    ];
    
    // 路径遍历检测模式
    this.pathTraversalPatterns = [
      /\.\.[\/\\]/,
      /\.[\/\\]\.[\/\\]/,
      /\.[\/\\]\.[\/\\]\.[\/\\]/,
      /%2e%2e[\/\\]/i,
      /%252e%252e[\/\\]/i,
    ];
  }

  /**
   * 验证仓库URL安全性
   * @param {string} url 仓库URL
   * @returns {Object} {isValid: boolean, error?: string}
   */
  validateRepositoryUrl(url) {
    try {
      if (!url || typeof url !== 'string') {
        return { isValid: false, error: 'URL必须是非空字符串' };
      }

      // 处理SSH格式的Git URL (git@github.com:user/repo.git)
      if (url.startsWith('git@')) {
        return this.validateGitSshUrl(url);
      }

      const parsedUrl = new URL(url);
      
      // 检查协议是否在白名单中
      if (!this.allowedProtocols.includes(parsedUrl.protocol)) {
        return { 
          isValid: false, 
          error: `不允许的协议: ${parsedUrl.protocol}. 允许的协议: ${this.allowedProtocols.join(', ')}` 
        };
      }

      // 对于file://协议，进行额外的路径验证
      if (parsedUrl.protocol === 'file:') {
        const localPath = decodeURIComponent(parsedUrl.pathname);
        return this.validateLocalPath(localPath);
      }

      return { isValid: true };
    } catch (error) {
      return { isValid: false, error: `URL格式错误: ${error.message}` };
    }
  }

  validateGitSshUrl(url) {
    // SSH格式: git@github.com:user/repo.git
    const sshPattern = /^git@([a-zA-Z0-9.-]+):([a-zA-Z0-9._/-]+)\/([a-zA-Z0-9._/-]+)\.git$/;
    const match = url.match(sshPattern);

    if (!match) {
      return { isValid: false, error: 'SSH格式的Git URL无效，应为: git@host:user/repo.git' };
    }

    const [, host, user, repo] = match;

    // 验证主机名
    if (host.length > 253 || !/^[a-zA-Z0-9.-]+$/.test(host)) {
      return { isValid: false, error: '无效的主机名' };
    }

    // 验证仓库名
    if (repo.length === 0 || repo.length > 100) {
      return { isValid: false, error: '仓库名长度无效' };
    }

    return { isValid: true, type: 'ssh', host, user, repo };
  }

  /**
   * 验证本地路径安全性
   * @param {string} localPath 本地路径
   * @returns {Object} {isValid: boolean, error?: string}
   */
  validateLocalPath(localPath) {
    if (!localPath || typeof localPath !== 'string') {
      return { isValid: false, error: '路径必须是非空字符串' };
    }

    // 检查路径遍历攻击
    for (const pattern of this.pathTraversalPatterns) {
      if (pattern.test(localPath)) {
        return { isValid: false, error: '检测到潜在的路径遍历攻击' };
      }
    }

    // 解析为绝对路径
    const absolutePath = path.resolve(localPath);
    
    // 检查路径是否存在且可读
    try {
      const stats = fs.statSync(absolutePath);
      if (!stats.isDirectory()) {
        return { isValid: false, error: '路径必须是目录' };
      }

      // 检查目录权限
      fs.accessSync(absolutePath, fs.constants.R_OK);
    } catch (error) {
      return { isValid: false, error: `路径访问错误: ${error.message}` };
    }

    return { isValid: true, path: absolutePath };
  }

  /**
   * 验证正则表达式安全性
   * @param {string} pattern 正则表达式字符串
   * @param {string} flags 正则标志
   * @returns {Object} {isValid: boolean, error?: string, sanitized?: string}
   */
  validateRegexPattern(pattern, flags = 'gi') {
    if (!pattern || typeof pattern !== 'string') {
      return { isValid: false, error: '正则表达式必须是非空字符串' };
    }

    // 检查长度限制
    if (pattern.length > 1000) {
      return { isValid: false, error: '正则表达式过长（超过1000字符）' };
    }

    // 检查危险模式
    for (const dangerousPattern of this.dangerousPatterns) {
      if (dangerousPattern.test(pattern)) {
        return { isValid: false, error: '检测到潜在的危险正则表达式模式（可能导致ReDoS攻击）' };
      }
    }

    try {
      // 尝试编译正则表达式
      const regex = new RegExp(pattern, flags);
      
      // 测试正则表达式性能（简单测试）
      const testString = 'test string for regex validation';
      const startTime = process.hrtime.bigint();
      regex.test(testString);
      const endTime = process.hrtime.bigint();
      
      const executionTime = Number(endTime - startTime) / 1000000; // 转换为毫秒
      
      // 如果执行时间超过1秒，认为可能有性能问题
      if (executionTime > 1000) {
        return { isValid: false, error: '正则表达式执行时间过长，可能有性能问题' };
      }

      return { 
        isValid: true, 
        sanitized: pattern,
        executionTime: executionTime 
      };
    } catch (error) {
      return { isValid: false, error: `正则表达式语法错误: ${error.message}` };
    }
  }

  /**
   * 验证安全规则配置
   * @param {Object} securityRules 安全规则对象
   * @returns {Object} {isValid: boolean, errors: string[], warnings: string[]}
   */
  validateSecurityRules(securityRules) {
    const errors = [];
    const warnings = [];

    if (!securityRules || typeof securityRules !== 'object') {
      errors.push('安全规则配置必须是对象');
      return { isValid: false, errors, warnings };
    }

    // 验证依赖规则
    if (securityRules.dependencies) {
      for (const [packageName, rule] of Object.entries(securityRules.dependencies)) {
        if (!rule.minVersion) {
          errors.push(`依赖 ${packageName} 缺少最小版本要求`);
        }
        
        if (rule.severity && !['critical', 'high', 'medium', 'low'].includes(rule.severity)) {
          errors.push(`依赖 ${packageName} 的严重级别无效`);
        }
      }
    }

    // 验证模式规则（敏感数据、不安全代码等）
    const patternSections = ['sensitiveData', 'insecureCode', 'configuration', 'component', 'iis'];
    
    for (const section of patternSections) {
      if (securityRules[section]?.patterns) {
        for (let i = 0; i < securityRules[section].patterns.length; i++) {
          const patternObj = securityRules[section].patterns[i];
          
          if (!patternObj.name) {
            errors.push(`${section} 规则 ${i} 缺少名称`);
          }
          
          if (!patternObj.pattern && !patternObj.patterns) {
            errors.push(`${section} 规则 ${i} 缺少模式定义`);
          }
          
          if (patternObj.pattern) {
            const regexValidation = this.validateRegexPattern(patternObj.pattern);
            if (!regexValidation.isValid) {
              errors.push(`${section} 规则 ${patternObj.name || i} 正则表达式无效: ${regexValidation.error}`);
            }
          }
          
          // 嵌套模式验证
          if (patternObj.patterns && Array.isArray(patternObj.patterns)) {
            for (let j = 0; j < patternObj.patterns.length; j++) {
              const subPattern = patternObj.patterns[j];
              if (subPattern.pattern) {
                const regexValidation = this.validateRegexPattern(subPattern.pattern);
                if (!regexValidation.isValid) {
                  errors.push(`${section} 规则 ${patternObj.name || i} 子模式 ${j} 无效: ${regexValidation.error}`);
                }
              }
            }
          }
          
          if (patternObj.severity && !['critical', 'high', 'medium', 'low'].includes(patternObj.severity)) {
            errors.push(`${section} 规则 ${patternObj.name || i} 严重级别无效`);
          }
        }
      }
    }

    return { 
      isValid: errors.length === 0, 
      errors, 
      warnings 
    };
  }

  /**
   * 清理和标准化文件路径
   * @param {string} filePath 原始路径
   * @param {string} basePath 基础路径
   * @returns {string} 标准化的安全路径
   */
  sanitizeFilePath(filePath, basePath = process.cwd()) {
    if (!filePath || typeof filePath !== 'string') {
      throw new Error('文件路径必须是非空字符串');
    }

    // 移除路径中的特殊字符
    let sanitized = filePath
      .replace(/\.\./g, '')
      .replace(/[\/\\]+/g, path.sep);

    // 确保是相对路径
    if (path.isAbsolute(sanitized)) {
      const relativePath = path.relative(basePath, sanitized);
      if (relativePath.startsWith('..')) {
        throw new Error('文件路径超出基础目录范围');
      }
      sanitized = relativePath;
    }

    return sanitized;
  }

  /**
   * 创建安全的临时目录名
   * @param {string} repoName 仓库名称
   * @returns {string} 安全的目录名
   */
  createSafeDirectoryName(repoName) {
    if (!repoName || typeof repoName !== 'string') {
      throw new Error('仓库名称必须是非空字符串');
    }

    // 移除或替换危险字符
    return repoName
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_{2,}/g, '_')
      .toLowerCase()
      .substring(0, 50); // 限制长度
  }
}

module.exports = SecurityValidator;