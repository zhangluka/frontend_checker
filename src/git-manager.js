const simpleGit = require('simple-git');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const SecurityValidator = require('./security-validator');
const Logger = require('./logger');

class GitManager {
  constructor(workDir = './temp/repos', options = {}) {
    this.workDir = workDir;
    this.maxConcurrency = options.maxConcurrency || 5;
    this.validator = new SecurityValidator();
    this.logger = new Logger('./logs', options.logLevel || 'info');
    this.ensureWorkDir();
  }

  async ensureWorkDir() {
    await fs.ensureDir(this.workDir);
  }

  async cloneOrUpdateRepo(repoConfig) {
    const timer = this.logger.startTimer('GitManager', '仓库处理完成');
    const { name, url, branch = 'main' } = repoConfig;

    try {
      this.logger.info('GitManager', `开始处理仓库: ${name}`);

      const urlValidation = this.validator.validateRepositoryUrl(url);
      if (!urlValidation.isValid) {
        throw new Error(`URL验证失败: ${urlValidation.error}`);
      }

      const safeDirName = this.validator.createSafeDirectoryName(name);
      const repoPath = path.join(this.workDir, safeDirName);

      // 如果是本地文件路径，直接复制
      if (url.startsWith('file://')) {
        const localPath = url.replace('file://', '');
        const pathValidation = this.validator.validateLocalPath(localPath);

        if (!pathValidation.isValid) {
          throw new Error(`本地路径验证失败: ${pathValidation.error}`);
        }

        this.logger.info('GitManager', `复制本地仓库: ${name} from ${pathValidation.path}`);

        // 如果目标目录已存在，先清理
        if (await fs.pathExists(repoPath)) {
          await fs.remove(repoPath);
        }

        // 复制本地文件夹
        await fs.copy(pathValidation.path, repoPath);
        this.logger.success('GitManager', `本地仓库复制完成: ${name}`);

        timer.end('GitManager', `本地仓库处理完成: ${name}`);
        return {
          name,
          path: repoPath,
          status: 'success'
        };
      }

      if (await fs.pathExists(repoPath)) {
        this.logger.info('GitManager', `仓库已存在，更新代码: ${name}`);
        const git = simpleGit(repoPath);
        await git.fetch();
        await git.checkout(branch);
        await git.pull();
      } else {
        this.logger.info('GitManager', `克隆新仓库: ${name}`);
        const git = simpleGit();
        await git.clone(url, repoPath);
        const repoGit = simpleGit(repoPath);
        await repoGit.checkout(branch);
      }

      this.logger.success('GitManager', `仓库准备完成: ${name}`);
      timer.end('GitManager', `远程仓库处理完成: ${name}`);

      return {
        name,
        path: repoPath,
        status: 'success'
      };

    } catch (error) {
      this.logger.failure('GitManager', `仓库操作失败: ${name} - ${error.message}`, {
        url: url.replace(/\/\/.*@/, '//***:***@'), // 隐藏敏感信息
        branch,
        error: error.message,
        stack: error.stack
      });

      timer.end('GitManager', `仓库处理失败: ${name}`);

      return {
        name,
        path: path.join(this.workDir, this.validator.createSafeDirectoryName(name)),
        status: 'error',
        error: error.message
      };
    }
  }

  async processAllRepos(repositories) {
    const timer = this.logger.startTimer('GitManager', '所有仓库处理完成');
    this.logger.info('GitManager', `开始并行处理 ${repositories.length} 个仓库，最大并发数: ${this.maxConcurrency}`);

    const results = [];
    const chunks = this.chunkArray(repositories, this.maxConcurrency);
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      this.logger.progress(i + 1, chunks.length, 'GitManager', `处理批次 ${i + 1}/${chunks.length} (${chunk.length} 个仓库)`);

      const chunkPromises = chunk.map(repo => this.cloneOrUpdateRepo(repo));
      const chunkResults = await Promise.allSettled(chunkPromises);

      chunkResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value);
          if (result.value.status === 'error') {
            this.logger.warn('GitManager', `仓库 ${chunk[index].name} 处理失败，跳过后续检查`);
          }
        } else {
          this.logger.error('GitManager', `仓库 ${chunk[index].name} 处理异常: ${result.reason.message}`);
          results.push({
            name: chunk[index].name,
            path: null,
            status: 'error',
            error: result.reason.message
          });
        }
      });
    }

    const successful = results.filter(r => r.status === 'success');
    const failed = results.filter(r => r.status === 'error');

    this.logger.success('GitManager', `成功处理: ${successful.length} 个仓库`);
    if (failed.length > 0) {
      this.logger.warn('GitManager', `失败: ${failed.length} 个仓库`);
    }

    timer.end('GitManager', `所有仓库处理完成 (成功: ${successful.length}, 失败: ${failed.length})`);
    return results;
  }

  chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  async cleanup() {
    const timer = this.logger.startTimer('GitManager', '临时目录清理完成');
    try {
      if (await fs.pathExists(this.workDir)) {
        const stats = await fs.stat(this.workDir);
        this.logger.info('GitManager', `清理临时目录: ${this.workDir} (大小: ${(stats.size / 1024 / 1024).toFixed(2)}MB)`);

        await fs.remove(this.workDir);
        this.logger.success('GitManager', `临时目录清理完成: ${this.workDir}`);
      }
    } catch (error) {
      this.logger.error('GitManager', `清理临时目录失败: ${error.message}`, { workDir: this.workDir });
    }
    timer.end('GitManager', '临时目录清理完成');
  }
}

module.exports = GitManager;