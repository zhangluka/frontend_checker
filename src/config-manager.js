const fs = require('fs-extra');
const path = require('path');
const SecurityValidator = require('./security-validator');
const Logger = require('./logger');

class ConfigManager {
  constructor(configPath = './config/security-config.json', options = {}) {
    this.configPath = configPath;
    this.config = null;
    this.validator = new SecurityValidator();
    this.logger = new Logger('./logs', options.logLevel || 'info');
  }

  async loadConfig() {
    const timer = this.logger.startTimer('ConfigManager', '配置文件加载完成');
    
    try {
      if (!await fs.pathExists(this.configPath)) {
        throw new Error(`配置文件不存在: ${this.configPath}`);
      }

      const configData = await fs.readFile(this.configPath, 'utf8');
      this.config = JSON.parse(configData);
      
      this.logger.info('ConfigManager', `配置文件加载成功: ${this.configPath}`);
      timer.end('ConfigManager', '配置文件加载完成');
      
      return this.config;
    } catch (error) {
      this.logger.error('ConfigManager', `配置文件加载失败: ${error.message}`, { 
        configPath: this.configPath,
        error: error.message 
      });
      
      throw new Error(`配置文件加载失败: ${error.message}`);
    }
  }

  getConfig() {
    if (!this.config) {
      throw new Error('配置尚未加载，请先调用loadConfig()');
    }
    return this.config;
  }

  getRepositories() {
    return this.getConfig().repositories || [];
  }

  getSecurityRules() {
    return this.getConfig().securityRules || {};
  }

  getDependencyRules() {
    const rules = this.getSecurityRules();
    return rules.dependencies || {};
  }

  getSensitiveDataRules() {
    const rules = this.getSecurityRules();
    return rules.sensitiveData || { patterns: [] };
  }

  getInsecureCodeRules() {
    const rules = this.getSecurityRules();
    return rules.insecureCode || { patterns: [] };
  }

  getOutputConfig() {
    return this.getConfig().output || { format: 'html', directory: './reports' };
  }

  async validateConfig() {
    const timer = this.logger.startTimer('ConfigManager', '配置验证完成');
    
    try {
      const config = this.getConfig();

      if (!config.repositories || !Array.isArray(config.repositories)) {
        throw new Error('配置中缺少有效的仓库列表');
      }

      if (!config.securityRules) {
        throw new Error('配置中缺少安全规则定义');
      }

      // 验证仓库配置
      for (const repo of config.repositories) {
        if (!repo.name || !repo.url) {
          throw new Error(`仓库配置必须包含name和url字段: ${JSON.stringify(repo)}`);
        }

        const urlValidation = this.validator.validateRepositoryUrl(repo.url);
        if (!urlValidation.isValid) {
          throw new Error(`仓库 ${repo.name} URL验证失败: ${urlValidation.error}`);
        }

        this.logger.debug('ConfigManager', `仓库配置验证通过: ${repo.name}`);
      }

      // 验证安全规则
      const rulesValidation = this.validator.validateSecurityRules(config.securityRules);
      if (!rulesValidation.isValid) {
        throw new Error(`安全规则验证失败: ${rulesValidation.errors.join(', ')}`);
      }

      if (rulesValidation.warnings.length > 0) {
        rulesValidation.warnings.forEach(warning => {
          this.logger.warn('ConfigManager', `配置警告: ${warning}`);
        });
      }

      this.logger.success('ConfigManager', '配置验证通过');
      timer.end('ConfigManager', '配置验证完成');
      
      return true;
    } catch (error) {
      this.logger.error('ConfigManager', `配置验证失败: ${error.message}`, { 
        error: error.message,
        stack: error.stack 
      });
      
      timer.end('ConfigManager', '配置验证失败');
      throw error;
    }
  }
}

module.exports = ConfigManager;