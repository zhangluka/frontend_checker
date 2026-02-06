const os = require('os');
const process = require('process');

class PerformanceMonitor {
  constructor() {
    this.startTime = null;
    this.memorySnapshots = [];
    this.checkpoints = [];
  }

  start() {
    this.startTime = process.hrtime.bigint();
    this.memorySnapshots = [{
      timestamp: Date.now(),
      rss: process.memoryUsage().rss,
      heapTotal: process.memoryUsage().heapTotal,
      heapUsed: process.memoryUsage().heapUsed,
      external: process.memoryUsage().external
    }];
  }

  checkpoint(label) {
    if (!this.startTime) {
      this.start();
    }

    const currentTime = process.hrtime.bigint();
    const elapsed = Number(currentTime - this.startTime) / 1000000;
    const memoryUsage = process.memoryUsage();

    this.checkpoints.push({
      label,
      timestamp: Date.now(),
      elapsed: `${elapsed.toFixed(2)}ms`,
      memory: {
        rss: `${(memoryUsage.rss / 1024 / 1024).toFixed(2)}MB`,
        heapTotal: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)}MB`,
        heapUsed: `${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`,
        external: `${(memoryUsage.external / 1024 / 1024).toFixed(2)}MB`
      }
    });

    this.memorySnapshots.push({
      timestamp: Date.now(),
      rss: memoryUsage.rss,
      heapTotal: memoryUsage.heapTotal,
      heapUsed: memoryUsage.heapUsed,
      external: memoryUsage.external
    });
  }

  getSummary() {
    if (!this.startTime || this.checkpoints.length === 0) {
      return null;
    }

    const totalElapsed = this.checkpoints[this.checkpoints.length - 1].elapsed;
    const initialMemory = this.memorySnapshots[0];
    const finalMemory = this.memorySnapshots[this.memorySnapshots.length - 1];

    const peakMemory = Math.max(...this.memorySnapshots.map(s => s.heapUsed));
    const memoryGrowth = finalMemory.heapUsed - initialMemory.heapUsed;

    return {
      totalElapsed,
      checkpoints: this.checkpoints,
      memory: {
        initial: {
          rss: `${(initialMemory.rss / 1024 / 1024).toFixed(2)}MB`,
          heapTotal: `${(initialMemory.heapTotal / 1024 / 1024).toFixed(2)}MB`,
          heapUsed: `${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
          external: `${(initialMemory.external / 1024 / 1024).toFixed(2)}MB`
        },
        final: {
          rss: `${(finalMemory.rss / 1024 / 1024).toFixed(2)}MB`,
          heapTotal: `${(finalMemory.heapTotal / 1024 / 1024).toFixed(2)}MB`,
          heapUsed: `${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
          external: `${(finalMemory.external / 1024 / 1024).toFixed(2)}MB`
        },
        peak: `${(peakMemory / 1024 / 1024).toFixed(2)}MB`,
        growth: `${(memoryGrowth / 1024 / 1024).toFixed(2)}MB`
      },
      system: {
        platform: os.platform(),
        arch: os.arch(),
        nodeVersion: process.version,
        cpuCount: os.cpus().length,
        totalMemory: `${(os.totalmem() / 1024 / 1024 / 1024).toFixed(2)}GB`,
        freeMemory: `${(os.freemem() / 1024 / 1024 / 1024).toFixed(2)}GB`
      }
    };
  }

  reset() {
    this.startTime = null;
    this.memorySnapshots = [];
    this.checkpoints = [];
  }
}

module.exports = PerformanceMonitor;