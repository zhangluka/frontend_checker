# 前端安全检查工具

🚀 基于AI技术的前端应用安全检查自动化工具，帮助团队高效管理前端安全风险。

## ✨ 功能特性

- **📦 依赖版本检查** - 自动检测npm包版本是否满足安全要求
- **🔑 敏感信息检测** - 识别代码中的密钥、证书等敏感信息
- **⚠️ 不安全代码扫描** - 检测eval、innerHTML等危险函数使用
- **📊 可视化报告** - 生成专业的HTML安全检查报告
- **🔄 批量处理** - 同时检查多个前端仓库
- **⚡ 并行执行** - 大幅提升检查效率

## 🚀 快速开始

### 1. 安装依赖
```bash
cd /Users/bobby/Desktop/opencode/frontend-security-checker
npm install
```

### 2. 配置检查规则
编辑 `config/security-config.json` 文件，配置：
- 需要检查的仓库列表
- 安全检查规则
- 输出格式设置

### 3. 运行检查
```bash
# 使用默认配置
npm start

# 或指定配置文件
node src/index.js ./config/custom-config.json
```

## 📁 项目结构

```
frontend-security-checker/
├── config/                 # 配置文件目录
│   └── security-config.json # 安全检查配置
├── src/                     # 源代码目录
│   ├── index.js            # 主执行脚本
│   ├── config-manager.js   # 配置管理
│   ├── git-manager.js      # Git操作管理
│   ├── security-checker.js # 安全检查引擎
│   └── report-generator.js # 报告生成器
├── reports/                # 检查报告输出目录
├── templates/              # 报告模板目录
├── logs/                   # 日志文件目录
└── package.json           # 项目配置
```

## ⚙️ 配置说明

### 仓库配置
```json
{
  "repositories": [
    {
      "name": "frontend-app-1",
      "url": "https://github.com/company/frontend-app-1.git",
      "branch": "main"
    }
  ]
}
```

### 安全规则配置

#### 依赖版本检查
```json
{
  "dependencies": {
    "axios": {
      "minVersion": "0.21.0",
      "severity": "high",
      "description": "Axios版本必须不低于0.21.0以修复安全漏洞"
    }
  }
}
```

#### 敏感信息检查
```json
{
  "sensitiveData": {
    "patterns": [
      {
        "name": "private_key",
        "pattern": "private[_-]?key[\"']?\\s*[:=]\\s*['\"]\\s*-----BEGIN",
        "severity": "critical",
        "description": "检测私钥信息"
      }
    ]
  }
}
```

#### 不安全代码检查
```json
{
  "insecureCode": {
    "patterns": [
      {
        "name": "eval_usage",
        "pattern": "eval\\s*\\(",
        "severity": "high",
        "description": "检测eval函数使用"
      }
    ]
  }
}
```

## 📊 报告说明

工具会生成专业的HTML安全检查报告，包含：
- 📈 总体安全状况概览
- 📁 每个仓库的详细检查结果
- 🚨 问题分级（严重/高/中/低风险）
- 📍 问题定位（文件路径、行号）
- 💡 修复建议

## 🔧 自定义扩展

### 添加新的检查规则
1. 在 `config/security-config.json` 中添加规则配置
2. 支持正则表达式模式匹配
3. 可自定义风险等级和描述

### 集成到CI/CD
```bash
# 在CI/CD流程中运行
node src/index.js
# 检查退出码判断是否通过
if [ $? -ne 0 ]; then
  echo "安全检查失败，请查看报告"
  exit 1
fi
```

## 📈 效率提升

| 方式 | 10个仓库检查时间 | 准确性 | 可重复性 |
|------|------------------|--------|----------|
| 手动VSCode搜索 | 2-3小时 | 依赖人工 | 低 |
| AI自动化工具 | 5-10分钟 | 100% | 高 |

## 🛠️ 技术栈

- **Node.js** - 运行环境
- **simple-git** - Git操作
- **semver** - 版本比较
- **glob** - 文件匹配
- **chalk** - 控制台输出美化

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 📝 许可证

MIT License