const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const Logger = require('./logger');

class ReportGenerator {
    constructor(outputDir = './reports', options = {}) {
        this.outputDir = outputDir;
        this.logger = new Logger('./logs', options.logLevel || 'info');
        this.ensureOutputDir();
    }

    async ensureOutputDir() {
        await fs.ensureDir(this.outputDir);
    }

    async generateHtmlReport(checkResults, config) {
        const timer = this.logger.startTimer('ReportGenerator', 'HTML报告生成完成');

        try {
            // 删除旧报告
            await this.cleanOldReports();

            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const reportPath = path.join(this.outputDir, `security-report-${timestamp}.html`);



            const htmlContent = this.generateHtmlContent(checkResults, config);

            await fs.writeFile(reportPath, htmlContent, 'utf8');

            this.logger.success('ReportGenerator', `HTML报告已生成: ${reportPath}`);
            timer.end('ReportGenerator', 'HTML报告生成完成');

            return reportPath;
        } catch (error) {
            this.logger.error('ReportGenerator', `HTML报告生成失败: ${error.message}`, {
                error: error.message,
                stack: error.stack
            });

            timer.end('ReportGenerator', 'HTML报告生成失败');
            throw error;
        }
    }

    async cleanOldReports() {
        try {
            const files = await fs.readdir(this.outputDir);
            const reportFiles = files.filter(file => file.startsWith('security-report-') && file.endsWith('.html'));

            for (const file of reportFiles) {
                const filePath = path.join(this.outputDir, file);
                await fs.remove(filePath);
            }

            console.log(chalk.yellow(`[报告] 已清理 ${reportFiles.length} 个旧报告`));
        } catch (error) {
            console.log(chalk.red(`[报告] 清理旧报告失败: ${error.message}`));
        }
    }

    generateHtmlContent(checkResults, config) {
        const { results, summary } = checkResults;
        const reportTime = new Date().toLocaleString('zh-CN');

        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>普惠前端仓库安全扫描报告</title>
        <meta name="description" content="前端安全检查报告 - 详细的安全扫描结果和修复建议">
        <meta name="theme-color" content="#0a0a0f">
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Inter:wght@300;400;600;700&display=swap');
        
        :root {
            --bg-primary: #0a0a0f;
            --bg-secondary: #141422;
            --bg-card: #1e1e2e;
            --bg-hover: #2a2a3e;
            --text-primary: #e4e4e7;
            --text-secondary: #a1a1aa;
            --text-muted: #71717a;
            --accent-critical: #ff4757;
            --accent-high: #ff9f43;
            --accent-medium: #ffd32c;
            --accent-low: #54a0ff;
            --accent-success: #00d2d3;
            --accent-primary: #667eea;
            --accent-secondary: #764ba2;
            --glow-critical: 0 0 20px rgba(255, 71, 87, 0.5);
            --glow-high: 0 0 20px rgba(255, 159, 67, 0.5);
            --glow-medium: 0 0 20px rgba(255, 211, 44, 0.5);
            --glow-success: 0 0 20px rgba(0, 210, 211, 0.3);
            --gradient-primary: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary));
            --gradient-radial: radial-gradient(ellipse at top, rgba(102, 126, 234, 0.15), transparent 70%);
            --shadow-elevation-1: 0 2px 8px rgba(0, 0, 0, 0.3);
            --shadow-elevation-2: 0 8px 24px rgba(0, 0, 0, 0.4);
            --shadow-elevation-3: 0 16px 40px rgba(0, 0, 0, 0.5);
            --border-radius: 12px;
            --transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            line-height: 1.6;
            color: var(--text-primary);
            background: var(--bg-primary);
            background-image: 
                radial-gradient(circle at 20% 50%, rgba(102, 126, 234, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 80% 80%, rgba(118, 75, 162, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 40% 20%, rgba(255, 71, 87, 0.05) 0%, transparent 50%);
            background-attachment: fixed;
            min-height: 100vh;
            overflow-x: hidden;
        }
        
        body::before {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: 
                linear-gradient(0deg, transparent 50%, rgba(102, 126, 234, 0.03) 100%),
                linear-gradient(90deg, transparent 50%, rgba(118, 75, 162, 0.03) 100%);
            background-size: 100px 100px;
            pointer-events: none;
            z-index: 1;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
            padding: 24px;
            position: relative;
            z-index: 2;
        }
        
        .header {
            background: var(--bg-secondary);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: var(--border-radius);
            padding: 40px;
            margin-bottom: 40px;
            text-align: center;
            position: relative;
            overflow: hidden;
            backdrop-filter: blur(10px);
            box-shadow: var(--shadow-elevation-2);
        }
        
        .header::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 2px;
            background: var(--gradient-primary);
        }
        
        .header h1 {
            font-size: 3em;
            font-weight: 700;
            margin-bottom: 16px;
            background: var(--gradient-primary);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            letter-spacing: -0.02em;
        }
        
        .header .subtitle {
            font-size: 1.1em;
            color: var(--text-secondary);
            margin-bottom: 24px;
            font-weight: 300;
        }
        
        .header .meta {
            display: flex;
            justify-content: center;
            gap: 32px;
            font-size: 0.9em;
            color: var(--text-muted);
        }
        
        .header .meta-item {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .header .meta-item::before {
            content: '●';
            color: var(--accent-primary);
        }
        
        .dashboard {
            display: grid;
            grid-template-columns: 1fr 320px;
            gap: 32px;
            margin-bottom: 40px;
        }
        
        @media (max-width: 1024px) {
            .dashboard {
                grid-template-columns: 1fr;
            }
        }
        
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 20px;
            margin-bottom: 32px;
        }
        
        .metric-card {
            background: var(--bg-card);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: var(--border-radius);
            padding: 24px;
            position: relative;
            overflow: hidden;
            transition: var(--transition);
            box-shadow: var(--shadow-elevation-1);
        }
        
        .metric-card:hover {
            transform: translateY(-2px);
            border-color: rgba(255, 255, 255, 0.15);
            box-shadow: var(--shadow-elevation-2);
        }
        
        .metric-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            opacity: 0;
            transition: opacity 0.3s ease;
        }
        
        .metric-card:hover::before {
            opacity: 1;
        }
        
        .metric-card.critical::before { background: var(--accent-critical); }
        .metric-card.high::before { background: var(--accent-high); }
        .metric-card.medium::before { background: var(--accent-medium); }
        .metric-card.low::before { background: var(--accent-low); }
        .metric-card.success::before { background: var(--accent-success); }
        
        .metric-card.critical:hover { box-shadow: var(--glow-critical), var(--shadow-elevation-2); }
        .metric-card.high:hover { box-shadow: var(--glow-high), var(--shadow-elevation-2); }
        .metric-card.medium:hover { box-shadow: var(--glow-medium), var(--shadow-elevation-2); }
        .metric-card.success:hover { box-shadow: var(--glow-success), var(--shadow-elevation-2); }
        
        .metric-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 16px;
        }
        
        .metric-title {
            font-size: 0.9em;
            color: var(--text-secondary);
            text-transform: uppercase;
            letter-spacing: 0.05em;
            font-weight: 600;
        }
        
        .metric-icon {
            width: 24px;
            height: 24px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
        }
        
        .metric-value {
            font-size: 2.5em;
            font-weight: 700;
            line-height: 1;
            margin-bottom: 8px;
            font-feature-settings: 'tnum';
        }
        
        .metric-change {
            font-size: 0.85em;
            color: var(--text-muted);
        }
        
        .metric-card.critical .metric-value { color: var(--accent-critical); }
        .metric-card.high .metric-value { color: var(--accent-high); }
        .metric-card.medium .metric-value { color: var(--accent-medium); }
        .metric-card.low .metric-value { color: var(--accent-low); }
        .metric-card.success .metric-value { color: var(--accent-success); }
        
        .radar-container {
            background: var(--bg-card);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: var(--border-radius);
            padding: 24px;
            box-shadow: var(--shadow-elevation-1);
            height: fit-content;
        }
        
        .radar-title {
            font-size: 1.1em;
            font-weight: 600;
            margin-bottom: 20px;
            color: var(--text-primary);
            text-align: center;
        }
        
        .radar-chart {
            width: 100%;
            height: 240px;
            position: relative;
        }
        
        .progress-ring {
            width: 120px;
            height: 120px;
            margin: 0 auto 16px;
        }
        
        .progress-ring circle {
            fill: none;
            stroke-width: 8;
            stroke-linecap: round;
            transform: rotate(-90deg);
            transform-origin: 50% 50%;
            transition: stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .progress-ring .background {
            stroke: rgba(255, 255, 255, 0.1);
        }
        
        .progress-ring .progress {
            stroke: var(--accent-primary);
            stroke-dasharray: 339.292;
            stroke-dashoffset: 339.292;
        }
        
        .progress-text {
            text-align: center;
            font-size: 1.8em;
            font-weight: 700;
            color: var(--text-primary);
        }
        
        .progress-label {
            text-align: center;
            font-size: 0.9em;
            color: var(--text-secondary);
            margin-top: 8px;
        }
        
        .repositories-section {
            margin-top: 40px;
        }
        
        .section-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 24px;
            padding-bottom: 16px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        .section-title {
            font-size: 1.8em;
            font-weight: 700;
            color: var(--text-primary);
            display: flex;
            align-items: center;
            gap: 12px;
        }
        
        .section-title::before {
            content: '📁';
            font-size: 0.9em;
        }
        
        .filter-tabs {
            display: flex;
            gap: 8px;
            background: var(--bg-secondary);
            padding: 4px;
            border-radius: 8px;
        }
        
        .filter-tab {
            padding: 8px 16px;
            border: none;
            background: transparent;
            color: var(--text-secondary);
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.9em;
            font-weight: 500;
            transition: var(--transition);
        }
        
        .filter-tab:hover {
            color: var(--text-primary);
        }
        
        .filter-tab.active {
            background: var(--bg-card);
            color: var(--text-primary);
            box-shadow: var(--shadow-elevation-1);
        }
        
        #repositories {
            display: grid;
            grid-template-columns: 1fr;
            gap: 24px;
        }
        
        @media (min-width: 1024px) {
            #repositories {
                grid-template-columns: repeat(auto-fit, minmax(480px, 1fr));
            }
        }
        
        .repository {
            background: var(--bg-card);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: var(--border-radius);
            overflow: hidden;
            transition: var(--transition);
            box-shadow: var(--shadow-elevation-1);
            position: relative;
        }
        
        .repository:hover {
            transform: translateY(-2px);
            border-color: rgba(255, 255, 255, 0.12);
            box-shadow: var(--shadow-elevation-2);
        }
        
        .repository-header {
            background: var(--bg-secondary);
            padding: 24px;
            cursor: pointer;
            display: flex;
            justify-content: space-between;
            align-items: center;
            transition: var(--transition);
            position: relative;
            overflow: hidden;
        }
        
        .repository-header::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 4px;
            height: 100%;
            background: var(--gradient-primary);
            transform: scaleY(0);
            transition: transform 0.3s ease;
        }
        
        .repository:hover .repository-header::before,
        .repository.active .repository-header::before {
            transform: scaleY(1);
        }
        
        .repository-info h3 {
            margin: 0 0 8px 0;
            font-size: 1.3em;
            font-weight: 600;
            color: var(--text-primary);
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .repository-info .url {
            font-size: 0.85em;
            color: var(--text-muted);
            font-family: 'JetBrains Mono', monospace;
        }
        
        .repository-stats {
            display: flex;
            align-items: center;
            gap: 20px;
        }
        
        .stat-item {
            text-align: center;
        }
        
        .stat-value {
            font-size: 1.4em;
            font-weight: 700;
            line-height: 1;
            margin-bottom: 4px;
        }
        
        .stat-label {
            font-size: 0.75em;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }
        
        .toggle-btn {
            background: rgba(255, 255, 255, 0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            color: var(--text-primary);
            padding: 8px 16px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.85em;
            font-weight: 500;
            transition: var(--transition);
            backdrop-filter: blur(10px);
        }
        
        .toggle-btn:hover {
            background: rgba(255, 255, 255, 0.15);
            transform: scale(1.05);
        }
        
        .repository-content {
            max-height: 0;
            overflow: hidden;
            transition: max-height 0.5s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .repository.active .repository-content {
            max-height: 2000px;
        }
        
        .checks-container {
            padding: 24px;
        }
        
        .check-item {
            background: var(--bg-secondary);
            border: 1px solid rgba(255, 255, 255, 0.05);
            border-radius: 8px;
            margin-bottom: 12px;
            overflow: hidden;
            transition: var(--transition);
            position: relative;
        }
        
        .check-item:hover {
            border-color: rgba(255, 255, 255, 0.1);
            transform: translateX(4px);
        }
        
        .check-item::before {
            content: '';
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 4px;
        }
        
        .check-item.passed::before { background: var(--accent-success); }
        .check-item.failed::before { background: var(--accent-critical); }
        .check-item.error::before { background: var(--accent-high); }
        
        .check-header {
            padding: 16px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: pointer;
        }
        
        .check-title {
            display: flex;
            align-items: center;
            gap: 12px;
            font-weight: 600;
            color: var(--text-primary);
        }
        
        .check-icon {
            width: 32px;
            height: 32px;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            background: rgba(255, 255, 255, 0.05);
        }
        
        .check-severity {
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 0.75em;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }
        
        .severity-critical { 
            background: var(--accent-critical); 
            color: white;
            box-shadow: 0 0 12px rgba(255, 71, 87, 0.4);
        }
        .severity-high { 
            background: var(--accent-high); 
            color: white;
            box-shadow: 0 0 12px rgba(255, 159, 67, 0.4);
        }
        .severity-medium { 
            background: var(--accent-medium); 
            color: var(--bg-primary);
        }
        .severity-low { 
            background: var(--accent-low); 
            color: white;
        }
        
        .check-message {
            color: var(--text-secondary);
            font-size: 0.9em;
            line-height: 1.5;
            padding: 0 20px 16px;
        }
        
        .check-details {
            margin-top: 12px;
            padding-top: 12px;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            font-size: 0.85em;
            color: var(--text-muted);
            padding: 0 20px 20px;
        }
        
        .code-block {
            margin: 16px 20px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 8px;
            overflow: hidden;
            background: var(--bg-primary);
            position: relative;
        }
        
        .code-header {
            background: var(--bg-secondary);
            padding: 12px 16px;
            font-size: 0.85em;
            font-weight: 600;
            color: var(--text-secondary);
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        .code-lang {
            background: rgba(255, 255, 255, 0.1);
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 0.8em;
            text-transform: uppercase;
        }
        
        .code-content {
            background: var(--bg-primary);
            padding: 0;
            max-height: 400px;
            overflow-y: auto;
        }
        
        .code-content::-webkit-scrollbar {
            width: 8px;
        }
        
        .code-content::-webkit-scrollbar-track {
            background: var(--bg-secondary);
        }
        
        .code-content::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.2);
            border-radius: 4px;
        }
        
        .code-content::-webkit-scrollbar-thumb:hover {
            background: rgba(255, 255, 255, 0.3);
        }
        
        .code-line {
            display: flex;
            align-items: flex-start;
            padding: 8px 16px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.05);
            font-family: 'JetBrains Mono', monospace;
            font-size: 0.8em;
            line-height: 1.5;
            transition: var(--transition);
        }
        
        .code-line:hover {
            background: rgba(255, 255, 255, 0.02);
        }
        
        .code-line:last-child {
            border-bottom: none;
        }
        
        .line-number {
            min-width: 48px;
            color: var(--text-muted);
            font-size: 0.75em;
            margin-right: 16px;
            text-align: right;
            user-select: none;
            font-weight: 600;
        }
        
        .line-content {
            flex: 1;
            overflow-x: auto;
            white-space: pre;
            color: var(--text-primary);
        }
        
        .truncated-warning {
            background: rgba(255, 211, 44, 0.1);
            border: 1px solid rgba(255, 211, 44, 0.3);
            color: var(--accent-medium);
            padding: 12px 16px;
            margin: 16px 20px;
            border-radius: 8px;
            font-size: 0.85em;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .truncated-warning::before {
            content: '⚠️';
            font-size: 1em;
        }
        
        .footer {
            text-align: center;
            margin-top: 60px;
            padding: 32px;
            background: var(--bg-card);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: var(--border-radius);
            box-shadow: var(--shadow-elevation-1);
        }
        
        .footer-content {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
        }
        
        .footer-text {
            color: var(--text-secondary);
            font-size: 0.9em;
        }
        
        .footer-brand {
            font-weight: 600;
            color: var(--text-primary);
            background: var(--gradient-primary);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
        }
        
        @keyframes glow {
            0%, 100% { 
                box-shadow: 0 0 5px rgba(102, 126, 234, 0.5);
            }
            50% { 
                box-shadow: 0 0 20px rgba(102, 126, 234, 0.8);
            }
        }
        
        .animate-in {
            animation: fadeInUp 0.6s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
        
        .metric-card {
            animation-delay: calc(var(--index) * 0.1s);
        }
        
        .repository {
            animation-delay: calc(var(--repo-index) * 0.1s);
        }
        
        @media (max-width: 768px) {
            .container {
                padding: 16px;
            }
            
            .header h1 {
                font-size: 2em;
            }
            
            .header .meta {
                flex-direction: column;
                gap: 12px;
            }
            
            .dashboard {
                grid-template-columns: 1fr;
                gap: 24px;
            }
            
            .metrics-grid {
                grid-template-columns: 1fr;
            }
            
            .repository-header {
                flex-direction: column;
                align-items: flex-start;
                gap: 16px;
            }
            
            .repository-stats {
                width: 100%;
                justify-content: space-between;
            }
        }
    </style>
    
    <script>
        // 核心交互函数，确保在DOM渲染前就可用
        window.toggleRepository = function(headerElement) {
            const repository = headerElement.closest('.repository');
            if (!repository) return;
            
            repository.classList.toggle('active');
            
            const btn = headerElement.querySelector('.toggle-btn');
            if (btn) {
                btn.textContent = repository.classList.contains('active') ? '收起 ▲' : '展开 ▼';
            }
        };
    </script>
</head>
<body>
    <div class="container">
        <div class="header animate-in">
            <h1>🛡️ Security Command Center</h1>
            <div class="subtitle">前端安全检查报告</div>
            <div class="meta">
                <div class="meta-item">生成时间: ${reportTime}</div>
                <div class="meta-item">检查规则: ${Object.keys(config.securityRules.dependencies).length + (config.securityRules.sensitiveData?.patterns?.length || 0) + (config.securityRules.insecureCode?.patterns?.length || 0)} 条</div>
                <div class="meta-item">版本: ${require('../package.json').version}</div>
            </div>
        </div>
        
        <div class="dashboard">
            <div class="metrics-section">
                <div class="metrics-grid">
                    <div class="metric-card success animate-in" style="--index: 0">
                        <div class="metric-header">
                            <div class="metric-title">检查仓库</div>
                            <div class="metric-icon" style="background: rgba(0, 210, 211, 0.2);">📁</div>
                        </div>
                        <div class="metric-value">${summary.repositories}</div>
                        <div class="metric-change">已完成扫描</div>
                    </div>
                    
                    <div class="metric-card animate-in" style="--index: 1">
                        <div class="metric-header">
                            <div class="metric-title">总检查项</div>
                            <div class="metric-icon" style="background: rgba(102, 126, 234, 0.2);">🔍</div>
                        </div>
                        <div class="metric-value" style="color: var(--accent-primary)">${summary.totalChecks}</div>
                        <div class="metric-change">安全规则执行</div>
                    </div>
                    
                    <div class="metric-card critical animate-in" style="--index: 2">
                        <div class="metric-header">
                            <div class="metric-title">发现问题</div>
                            <div class="metric-icon" style="background: rgba(255, 71, 87, 0.2);">⚠️</div>
                        </div>
                        <div class="metric-value">${summary.totalFailed}</div>
                        <div class="metric-change">需要修复</div>
                    </div>
                    
                    <div class="metric-card high animate-in" style="--index: 3">
                        <div class="metric-header">
                            <div class="metric-title">严重问题</div>
                            <div class="metric-icon" style="background: rgba(255, 71, 87, 0.2);">🚨</div>
                        </div>
                        <div class="metric-value">${summary.totalCritical}</div>
                        <div class="metric-change">立即处理</div>
                    </div>
                    
                    <div class="metric-card medium animate-in" style="--index: 4">
                        <div class="metric-header">
                            <div class="metric-title">高风险</div>
                            <div class="metric-icon" style="background: rgba(255, 159, 67, 0.2);">⚡</div>
                        </div>
                        <div class="metric-value">${summary.totalHigh}</div>
                        <div class="metric-change">优先修复</div>
                    </div>
                    
                    <div class="metric-card low animate-in" style="--index: 5">
                        <div class="metric-header">
                            <div class="metric-title">中风险</div>
                            <div class="metric-icon" style="background: rgba(255, 211, 44, 0.2);">🔶</div>
                        </div>
                        <div class="metric-value">${summary.totalMedium}</div>
                        <div class="metric-change">计划修复</div>
                    </div>
                </div>
            </div>
            
            <div class="radar-container animate-in" style="--index: 6">
                <div class="radar-title">🎯 安全评分</div>
                <div class="progress-ring">
                    <svg width="120" height="120" viewBox="0 0 120 120">
                        <circle class="background" cx="60" cy="60" r="54"></circle>
                        <circle class="progress" cx="60" cy="60" r="54" 
                                style="stroke-dashoffset: ${339.292 - (339.292 * Math.max(0, 100 - (summary.totalFailed / summary.totalChecks * 100)) / 100)}"></circle>
                    </svg>
                </div>
                <div class="progress-text">${Math.max(0, Math.round(100 - (summary.totalFailed / summary.totalChecks * 100)))}%</div>
                <div class="progress-label">安全评分</div>
                
            <div class="radar-chart">
                <canvas id="securityRadar" data-security='${JSON.stringify({
            dependency: Math.max(0, 100 - ((summary.totalDependencyFailed || 0) / Math.max(1, summary.totalDependencyChecks || 1) * 100)),
            sensitive: Math.max(0, 100 - ((summary.totalSensitiveFailed || 0) / Math.max(1, summary.totalSensitiveChecks || 1) * 100)),
            insecure: Math.max(0, 100 - ((summary.totalInsecureFailed || 0) / Math.max(1, summary.totalInsecureChecks || 1) * 100)),
            config: Math.max(0, 100 - ((summary.totalConfigFailed || 0) / Math.max(1, summary.totalConfigChecks || 1) * 100)),
            component: Math.max(0, 100 - ((summary.totalComponentFailed || 0) / Math.max(1, summary.totalComponentChecks || 1) * 100))
        })}' width="272" height="240"></canvas>
            </div>
            </div>
        </div>
        
        <div class="repositories-section">
            <div class="section-header">
                <h2 class="section-title">仓库详情</h2>
                <div class="filter-tabs">
                    <button class="filter-tab active" data-filter="all">全部</button>
                    <button class="filter-tab" data-filter="failed">有问题</button>
                    <button class="filter-tab" data-filter="passed">安全</button>
                </div>
            </div>
            
            <div id="repositories">
                ${results.map((repo, index) => this.generateRepositoryHtml(repo, index)).join('')}
            </div>
        </div>
        
        <div class="footer">
            <div class="footer-content">
                <div class="footer-text">📊 报告由 <span class="footer-brand">前端安全检查工具</span> 自动生成</div>
                <div class="footer-text">🚀 使用 AI 技术提升代码安全检查效率</div>
                <div class="footer-text">扫描时间: ${new Date().toLocaleTimeString('zh-CN')}</div>
            </div>
        </div>
    </div>
    
    <script>
        const securityData = {
            critical: ${summary.totalCritical},
            high: ${summary.totalHigh},
            medium: ${summary.totalMedium},
            low: ${summary.totalLow || 0},
            passed: ${summary.totalPassed || 0}
        };
        
        function initRadarChart() {
            const canvas = document.getElementById('securityRadar');
            if (!canvas) return;
            
            const ctx = canvas.getContext('2d');
            const centerX = canvas.width / 2;
            const centerY = canvas.height / 2;
            const radius = 80;
            
            const securityData = JSON.parse(canvas.dataset.security || '{}');
            const categories = ['依赖安全', '敏感信息', '代码安全', '配置安全', '组件安全'];
            const data = [
                securityData.dependency || 80,
                securityData.sensitive || 75,
                securityData.insecure || 85,
                securityData.config || 70,
                securityData.component || 90
            ];
            
            const angleStep = (Math.PI * 2) / categories.length;
            
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.lineWidth = 1;
            
            for (let i = 1; i <= 5; i++) {
                ctx.beginPath();
                for (let j = 0; j < categories.length; j++) {
                    const angle = j * angleStep - Math.PI / 2;
                    const x = centerX + Math.cos(angle) * (radius * i / 5);
                    const y = centerY + Math.sin(angle) * (radius * i / 5);
                    if (j === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                }
                ctx.closePath();
                ctx.stroke();
            }
            
            categories.forEach((category, index) => {
                const angle = index * angleStep - Math.PI / 2;
                ctx.beginPath();
                ctx.moveTo(centerX, centerY);
                ctx.lineTo(
                    centerX + Math.cos(angle) * radius,
                    centerY + Math.sin(angle) * radius
                );
                ctx.stroke();
            });
            
            ctx.fillStyle = 'rgba(102, 126, 234, 0.3)';
            ctx.strokeStyle = 'rgba(102, 126, 234, 0.8)';
            ctx.lineWidth = 2;
            
            ctx.beginPath();
            data.forEach((value, index) => {
                const angle = index * angleStep - Math.PI / 2;
                const x = centerX + Math.cos(angle) * (radius * value / 100);
                const y = centerY + Math.sin(angle) * (radius * value / 100);
                if (index === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.font = '11px Inter';
            ctx.textAlign = 'center';
            
            categories.forEach((category, index) => {
                const angle = index * angleStep - Math.PI / 2;
                const x = centerX + Math.cos(angle) * (radius + 15);
                const y = centerY + Math.sin(angle) * (radius + 15);
                ctx.fillText(category, x, y);
            });
        }
        
        
        
        function initFilters() {
            const filterTabs = document.querySelectorAll('.filter-tab');
            const repositories = document.querySelectorAll('.repository');
            
            filterTabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    filterTabs.forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    
                    const filter = tab.dataset.filter;
                    
                    repositories.forEach(repo => {
                        const failedChecks = repo.querySelectorAll('.check-item.failed').length;
                        const passedChecks = repo.querySelectorAll('.check-item.passed').length;
                        
                        let show = false;
                        switch (filter) {
                            case 'all':
                                show = true;
                                break;
                            case 'failed':
                                show = failedChecks > 0;
                                break;
                            case 'passed':
                                show = failedChecks === 0;
                                break;
                        }
                        
                        // 使用CSS类而不是直接设置style，避免与CSS冲突
                        if (show) {
                            repo.style.display = '';
                            repo.classList.remove('filtered-hidden');
                        } else {
                            repo.style.display = 'none';
                            repo.classList.add('filtered-hidden');
                        }
                    });
                });
            });
            
            // 确保初始状态下所有repository都可见
            repositories.forEach(repo => {
                repo.style.display = '';
                repo.classList.remove('filtered-hidden');
            });
        }
        
        function animateElements() {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-in');
                    }
                });
            });
            
            document.querySelectorAll('.metric-card, .repository').forEach(el => {
                observer.observe(el);
            });
        }
        
        function addMicroInteractions() {
            document.querySelectorAll('.metric-card').forEach(card => {
                card.addEventListener('mouseenter', function() {
                    this.style.transform = 'translateY(-4px) scale(1.02)';
                });
                
                card.addEventListener('mouseleave', function() {
                    this.style.transform = 'translateY(0) scale(1)';
                });
            });
            
            document.querySelectorAll('.check-item').forEach(item => {
                item.addEventListener('mouseenter', function() {
                    if (this.classList.contains('failed')) {
                        this.style.background = 'rgba(255, 71, 87, 0.05)';
                    }
                });
                
                item.addEventListener('mouseleave', function() {
                    this.style.background = '';
                });
            });
            
            document.querySelectorAll('.code-line').forEach(line => {
                line.addEventListener('click', function() {
                    this.style.background = 'rgba(102, 126, 234, 0.1)';
                    setTimeout(() => {
                        this.style.background = '';
                    }, 300);
                });
            });
        }
        
        function addHoverEffects() {
            const toggleBtns = document.querySelectorAll('.toggle-btn');
            toggleBtns.forEach(btn => {
                btn.addEventListener('mouseenter', function() {
                    this.style.transform = 'scale(1.05)';
                    this.style.boxShadow = '0 0 12px rgba(102, 126, 234, 0.4)';
                });
                
                btn.addEventListener('mouseleave', function() {
                    this.style.transform = 'scale(1)';
                    this.style.boxShadow = '';
                });
            });
        }
        
        function applySyntaxHighlighting() {
            console.log('Syntax highlighting temporarily disabled for stability');
        }
        
        document.addEventListener('DOMContentLoaded', function() {
            const repos = document.querySelectorAll('.repository');
            repos.forEach(repo => {
                const failedChecks = repo.querySelectorAll('.check-item.failed').length;
                if (failedChecks > 0) {
                    repo.classList.add('active');
                    const btn = repo.querySelector('.toggle-btn');
                    if (btn) btn.textContent = '收起 ▲';
                }
            });
            
            initRadarChart();
            initFilters();
            animateElements();
            addMicroInteractions();
            addHoverEffects();
            applySyntaxHighlighting();
            
            setTimeout(() => {
                const progressRing = document.querySelector('.progress-ring .progress');
                if (progressRing) {
                    progressRing.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1)';
                }
            }, 500);
        });
        
        window.addEventListener('resize', () => {
            initRadarChart();
        });
    </script>
</body>
</html>`;
    }

    generateRepositoryHtml(repo, index = 0) {
        const hasFailed = repo.checks.some(c => c.status === 'failed');
        const failedCount = repo.checks.filter(c => c.status === 'failed').length;
        const passedCount = repo.checks.filter(c => c.status === 'passed').length;

        return `
        <div class="repository" style="--repo-index: ${index}">
            <div class="repository-header" onclick="toggleRepository(this)">
                <div class="repository-info">
                    <h3>📁 ${repo.repository}</h3>
                    <div class="url">${repo.url || 'local'}</div>
                </div>
                <div class="repository-stats">
                    <div class="stat-item">
                        <div class="stat-value" style="color: var(--accent-critical)">${failedCount}</div>
                        <div class="stat-label">失败</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value" style="color: var(--accent-success)">${passedCount}</div>
                        <div class="stat-label">通过</div>
                    </div>
                    <button class="toggle-btn">展开 ▼</button>
                </div>
            </div>
            <div class="repository-content">
                <div class="checks-container">
                    ${repo.checks.map(check => this.generateCheckHtml(check)).join('\n')}
                </div>
            </div>
        </div>
    `;
    }

    generateCheckHtml(check) {
        if (!check) {
            return '';
        }

        const severityClass = check.status === 'failed' ? `severity-${check.severity || 'medium'}` : '';

        const detailsHtml = this.generateDetailsHtml(check);
        const codeLinesHtml = this.generateCodeLinesHtml(check);

        return [
            '<div class="check-item ' + (check.status || 'unknown') + '">',
            '    <div class="check-header">',
            '        <div class="check-title">',
            '            <div class="check-icon">' + this.getCheckIcon(check.type) + '</div>',
            '            <span>' + this.escapeHtml(check.rule || '未知规则') + '</span>',
            '        </div>',
            (check.status === 'failed'
                ? '        <div class="check-severity ' + severityClass + '">' + this.getSeverityText(check.severity) + '</div>'
                : ''),
            '    </div>',
            '    <div class="check-message">' + this.escapeHtml(check.message || '') + '</div>',
            detailsHtml,
            codeLinesHtml,
            '</div>'
        ].join('\n');
    }

    generateDetailsHtml(check) {
        if (check.type === 'dependency' && check.currentVersion) {
            return [
                '    <div class="check-details">',
                '        当前版本: <strong>' + this.escapeHtml(check.currentVersion) + '</strong> | 要求版本: <strong>' + this.escapeHtml(check.requiredVersion || '') + '</strong>',
                '    </div>'
            ].join('\n');
        }

        const supportedTypes = ['sensitive_data', 'insecure_code', 'configuration', 'component', 'iis'];
        if (supportedTypes.includes(check.type) && check.file) {
            return [
                '    <div class="check-details">',
                '        📁 文件: <strong>' + this.escapeHtml(check.file) + '</strong> | 🎯 匹配次数: <strong>' + (check.matches || 0) + '</strong>',
                '    </div>'
            ].join('\n');
        }

        return '';
    }

    generateCodeLinesHtml(check) {
        if (!check.matchedLines || !Array.isArray(check.matchedLines) || check.matchedLines.length === 0) {
            return '';
        }

        try {
            const keyLines = this.getKeyLines(check.matchedLines);
            const { linesToShow, isTruncated } = this.truncateCodeLines(keyLines);

            if (!linesToShow || linesToShow.length === 0) {
                return '';
            }

            const codeLineElements = linesToShow.map(line => {
                const escapedContent = this.escapeHtml(line.content || '');
                const lineNumber = line.line || 0;
                return [
                    '                <div class="code-line" data-original="' + escapedContent + '">',
                    '                    <span class="line-number">' + lineNumber + '</span>',
                    '                    <span class="line-content">' + escapedContent + '</span>',
                    '                </div>'
                ].join('\n');
            }).join('\n');

            const truncatedWarning = isTruncated ? [
                '                <div class="truncated-warning">',
                '                    代码片段过大（超过1KB），已截断显示。完整内容请查看源文件。',
                '                </div>'
            ].join('\n') : '';

            return [
                '    <div class="code-block">',
                '        <div class="code-header">',
                '            <span>问题代码行</span>',
                '            <span class="code-lang">javascript</span>',
                '        </div>',
                '        <div class="code-content">',
                codeLineElements,
                truncatedWarning,
                '        </div>',
                '    </div>'
            ].join('\n');

        } catch (error) {
            return [
                '    <div class="code-block">',
                '        <div class="code-header">',
                '            <span>问题代码行</span>',
                '            <span class="code-lang">javascript</span>',
                '        </div>',
                '        <div class="code-content">',
                '            <div class="truncated-warning">',
                '                代码块生成失败: ' + this.escapeHtml(error.message),
                '            </div>',
                '        </div>',
                '    </div>'
            ].join('\n');
        }
    }

    // 获取关键行（问题行及其前后两行）
    getKeyLines(allLines) {
        if (!allLines || allLines.length === 0) return [];

        // 提取所有匹配行的行号
        const matchedLineNumbers = allLines.map(line => line.line);

        // 创建一个集合来存储需要显示的行号
        const linesToShow = new Set();

        // 添加匹配行及其前后两行
        for (const line of matchedLineNumbers) {
            for (let i = line - 2; i <= line + 2; i++) {
                linesToShow.add(i);
            }
        }

        // 过滤出需要显示的行
        return allLines.filter(line => linesToShow.has(line.line));
    }

    // 截断代码行（超过1KB时截断）
    truncateCodeLines(lines) {
        if (!lines || lines.length === 0) return { linesToShow: [], isTruncated: false };

        const MAX_SIZE = 1024; // 1KB
        let currentSize = 0;
        const linesToShow = [];

        for (const line of lines) {
            const lineSize = Buffer.byteLength(line.content, 'utf8');

            // 如果添加这一行会超过限制，就停止添加
            if (currentSize + lineSize > MAX_SIZE) {
                return {
                    linesToShow,
                    isTruncated: true
                };
            }

            linesToShow.push(line);
            currentSize += lineSize;
        }

        return {
            linesToShow,
            isTruncated: false
        };
    }

    getCheckIcon(type) {
        const icons = {
            'dependency': '📦',
            'sensitive_data': '🔑',
            'insecure_code': '⚠️'
        };
        return icons[type] || '🔍';
    }

    getSeverityText(severity) {
        const texts = {
            'critical': '严重',
            'high': '高风险',
            'medium': '中风险',
            'low': '低风险'
        };
        return texts[severity] || severity;
    }

    escapeHtml(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

module.exports = ReportGenerator;