const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

/**
 * 结构化日志记录器
 */
class Logger {
  constructor(logDir = './logs', logLevel = 'info') {
    this.logDir = logDir;
    this.logLevel = logLevel;
    this.logLevels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3
    };
    this.currentLogLevel = this.logLevels[logLevel] || 2;
    this.startTime = Date.now();

    this.ensureLogDir();
  }

  async ensureLogDir() {
    await fs.ensureDir(this.logDir);
  }

  formatMessage(level, category, message, data = null) {
    const timestamp = new Date().toISOString();
    const elapsedTime = Date.now() - this.startTime;

    const logEntry = {
      timestamp,
      level: level.toUpperCase(),
      category,
      message,
      elapsedTime: `${elapsedTime}ms`,
      ...(data && { data })
    };

    return logEntry;
  }

  async writeToFile(logEntry) {
    const logFileName = `security-check-${new Date().toISOString().split('T')[0]}.log`;
    const logFilePath = path.join(this.logDir, logFileName);

    const logLine = JSON.stringify(logEntry) + '\n';

    try {
      await fs.appendFile(logFilePath, logLine, 'utf8');
    } catch (error) {
      console.error('Failed to write log to file:', error.message);
    }
  }

  shouldLog(level) {
    return this.logLevels[level] <= this.currentLogLevel;
  }

  log(level, category, message, data = null) {
    if (!this.shouldLog(level)) {
      return;
    }

    const logEntry = this.formatMessage(level, category, message, data);

    this.writeToFile(logEntry);

    let consoleMessage = `[${logEntry.timestamp}] ${level.toUpperCase()} [${category}] ${message}`;

    switch (level) {
      case 'error':
        console.error(chalk.red(consoleMessage));
        if (data) console.error(chalk.red('  Data:', JSON.stringify(data, null, 2)));
        break;
      case 'warn':
        console.warn(chalk.yellow(consoleMessage));
        if (data) console.warn(chalk.yellow('  Data:', JSON.stringify(data, null, 2)));
        break;
      case 'info':
        console.info(chalk.blue(consoleMessage));
        break;
      case 'debug':
        console.debug(chalk.gray(consoleMessage));
        break;
    }
  }

  error(category, message, data = null) {
    this.log('error', category, message, data);
  }

  warn(category, message, data = null) {
    this.log('warn', category, message, data);
  }

  info(category, message, data = null) {
    this.log('info', category, message, data);
  }

  debug(category, message, data = null) {
    this.log('debug', category, message, data);
  }

  progress(step, total, category, message, data = null) {
    const percentage = Math.round((step / total) * 100);
    const progressMessage = `[${percentage}%] ${message}`;
    this.info(category, progressMessage, data);
  }

  success(category, message, data = null) {
    this.info(category, `✅ ${message}`, data);
  }

  failure(category, message, data = null) {
    this.error(category, `❌ ${message}`, data);
  }

  startTimer(operation) {
    const startTime = process.hrtime.bigint();
    return {
      end: (category, message, data = null) => {
        const endTime = process.hrtime.bigint();
        const duration = Number(endTime - startTime) / 1000000;

        const logData = {
          ...data,
          duration: `${duration.toFixed(2)}ms`
        };

        this.info(category, `${message} (耗时: ${duration.toFixed(2)}ms)`, logData);
        return duration;
      }
    };
  }

  async createReport(checkResults) {
    const reportFileName = `execution-report-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    const reportFilePath = path.join(this.logDir, reportFileName);

    const report = {
      timestamp: new Date().toISOString(),
      summary: checkResults.summary,
      executionTime: `${Date.now() - this.startTime}ms`,
      results: checkResults.results
    };

    try {
      await fs.writeJson(reportFilePath, report, { spaces: 2 });
      this.info('Logger', `详细报告已生成: ${reportFilePath}`);

      // 生成报告后清理旧的执行报告文件
      await this.cleanupOldReports();

      return reportFilePath;
    } catch (error) {
      this.error('Logger', `生成详细报告失败: ${error.message}`);
      throw error;
    }
  }

  /**
   * 清理旧的执行报告文件，只保留最新的一个
   */
  async cleanupOldReports() {
    try {
      const files = await fs.readdir(this.logDir);
      const reportFiles = files.filter(file =>
        file.startsWith('execution-report-') && file.endsWith('.json')
      );

      if (reportFiles.length <= 1) {
        return; // 只有一个或没有报告文件，无需清理
      }

      // 按文件名排序（时间戳排序），最新的在前面
      reportFiles.sort().reverse();

      // 保留最新的一个，删除其他
      for (let i = 1; i < reportFiles.length; i++) {
        const oldFile = path.join(this.logDir, reportFiles[i]);
        await fs.remove(oldFile);
        this.debug('Logger', `已清理旧报告文件: ${reportFiles[i]}`);
      }

      this.info('Logger', `✅ 已清理 ${reportFiles.length - 1} 个旧报告文件，保留最新: ${reportFiles[0]}`);
    } catch (error) {
      this.warn('Logger', `清理旧报告文件失败: ${error.message}`);
    }
  }
}

module.exports = Logger;