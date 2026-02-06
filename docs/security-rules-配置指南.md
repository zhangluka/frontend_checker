# SecurityRules 完整配置指南

## 📋 概述

SecurityRules 是前端安全检查工具的核心配置，用于定义安全检查规则。配置文件位于 `config/security-config.json`。

## 🔧 配置结构

```json
{
  "securityRules": {
    "dependencies": {
      // 依赖版本检查规则
    },
    "sensitiveData": {
      "patterns": [
        // 敏感信息检测规则
      ]
    },
    "insecureCode": {
      "patterns": [
        // 不安全代码检测规则
      ]
    }
  }
}
```

---

## 📦 Dependencies 配置指南

### 作用
检查 package.json 中依赖包的版本是否符合最低安全要求。

### 配置格式
```json
{
  "dependencies": {
    "包名": {
      "minVersion": "最低安全版本",
      "severity": "风险等级",
      "description": "检查说明"
    }
  }
}
```

### 参数说明
- **包名**: npm包名称，如 "axios"
- **minVersion**: 最低允许版本，使用 semver 格式
- **severity**: 风险等级，可选值：`critical`, `high`, `medium`, `low`
- **description**: 检查规则说明

### 示例配置
```json
{
  "dependencies": {
    "axios": {
      "minVersion": "0.21.0",
      "severity": "high",
      "description": "Axios版本必须不低于0.21.0以修复SSRF漏洞"
    },
    "lodash": {
      "minVersion": "4.17.21",
      "severity": "medium",
      "description": "Lodash版本必须不低于4.17.21以修复原型污染漏洞"
    },
    "moment": {
      "minVersion": "2.29.4",
      "severity": "high",
      "description": "Moment.js版本必须不低于2.29.4以修复Redos漏洞"
    },
    "request": {
      "minVersion": "2.88.2",
      "severity": "critical",
      "description": "Request包已废弃，建议升级到替代方案"
    },
    "node-forge": {
      "minVersion": "1.3.0",
      "severity": "high",
      "description": "Node-forge版本必须不低于1.3.0以修复RSA PKCS#1签名验证漏洞"
    }
  }
}
```

### 常见安全依赖检查
```json
{
  "dependencies": {
    "qs": {
      "minVersion": "6.5.3",
      "severity": "high",
      "description": "防止原型污染漏洞"
    },
    "uglify-js": {
      "minVersion": "3.14.0",
      "severity": "medium", 
      "description": "修复正则表达式DoS漏洞"
    },
    "webpack": {
      "minVersion": "5.0.0",
      "severity": "low",
      "description": "建议升级到webpack 5以获得更好的安全性"
    }
  }
}
```

---

## 🔐 SensitiveData 配置指南

### 作用
使用正则表达式检测代码中的敏感信息泄露。

### 配置格式
```json
{
  "sensitiveData": {
    "patterns": [
      {
        "name": "规则名称",
        "pattern": "正则表达式",
        "severity": "风险等级", 
        "description": "检查说明"
      }
    ]
  }
}
```

### 常用敏感信息检测模式

#### 1. 密钥和证书
```json
{
  "patterns": [
    {
      "name": "private_key",
      "pattern": "private[_-]?key[\"']?\\s*[:=]\\s*['\"]\\s*-----BEGIN",
      "severity": "critical",
      "description": "检测私钥信息"
    },
    {
      "name": "public_key", 
      "pattern": "public[_-]?key[\"']?\\s*[:=]\\s*['\"]\\s*-----BEGIN",
      "severity": "high",
      "description": "检测公钥信息"
    },
    {
      "name": "rsa_key",
      "pattern": "-----BEGIN[\\s\\S]*?RSA[\\s\\S]*?-----",
      "severity": "critical", 
      "description": "检测RSA密钥"
    },
    {
      "name": "certificate",
      "pattern": "-----BEGIN[\\s\\S]*?CERTIFICATE[\\s\\S]*?-----",
      "severity": "high",
      "description": "检测数字证书"
    }
  ]
}
```

#### 2. API密钥和令牌
```json
{
  "patterns": [
    {
      "name": "api_key",
      "pattern": "(api[_-]?key|apikey)[\"']?\\s*[:=]\\s*['\"][a-zA-Z0-9]{16,}",
      "severity": "high",
      "description": "检测API密钥"
    },
    {
      "name": "secret_key",
      "pattern": "(secret[_-]?key|secretkey)[\"']?\\s*[:=]\\s*['\"][a-zA-Z0-9]{16,}",
      "severity": "high",
      "description": "检测Secret密钥"
    },
    {
      "name": "access_token",
      "pattern": "(access[_-]?token|accesstoken)[\"']?\\s*[:=]\\s*['\"][a-zA-Z0-9]{20,}",
      "severity": "high",
      "description": "检测访问令牌"
    },
    {
      "name": "jwt_token",
      "pattern": "eyJ[a-zA-Z0-9_-]*\\.eyJ[a-zA-Z0-9_-]*\\.[a-zA-Z0-9_-]*",
      "severity": "medium",
      "description": "检测JWT令牌"
    },
    {
      "name": "bearer_token",
      "pattern": "Bearer\\s+[a-zA-Z0-9._-]+",
      "severity": "medium",
      "description": "检测Bearer令牌"
    }
  ]
}
```

#### 3. 数据库连接信息
```json
{
  "patterns": [
    {
      "name": "database_url",
      "pattern": "(database[_-]?url|db[_-]?url)[\"']?\\s*[:=]\\s*['\"](?:mongodb|mysql|postgresql)://[^'\"]+",
      "severity": "high",
      "description": "检测数据库连接URL"
    },
    {
      "name": "db_password",
      "pattern": "(db[_-]?password|database[_-]?password)[\"']?\\s*[:=]\\s*['\"][^'\"]{8,}",
      "severity": "high",
      "description": "检测数据库密码"
    },
    {
      "name": "redis_url",
      "pattern": "redis://[^'\"]+",
      "severity": "medium",
      "description": "检测Redis连接URL"
    }
  ]
}
```

#### 4. 云服务密钥
```json
{
  "patterns": [
    {
      "name": "aws_access_key",
      "pattern": "AKIA[0-9A-Z]{16}",
      "severity": "critical",
      "description": "检测AWS访问密钥"
    },
    {
      "name": "aws_secret_key", 
      "pattern": "[a-zA-Z0-9/+]{40}",
      "severity": "critical",
      "description": "检测AWS Secret密钥"
    },
    {
      "name": "aliyun_access_key",
      "pattern": "LTAI[0-9a-zA-Z]{12,20}",
      "severity": "critical",
      "description": "检测阿里云访问密钥"
    },
    {
      "name": "tencent_secret_key",
      "pattern": "[a-zA-Z0-9]{32}",
      "severity": "high",
      "description": "检测腾讯云密钥"
    }
  ]
}
```

#### 5. 密码和认证信息
```json
{
  "patterns": [
    {
      "name": "password",
      "pattern": "(password|passwd|pwd)[\"']?\\s*[:=]\\s*['\"][^'\"]{6,}",
      "severity": "medium",
      "description": "检测明文密码"
    },
    {
      "name": "admin_password",
      "pattern": "(admin[_-]?password|root[_-]?password)[\"']?\\s*[:=]\\s*['\"][^'\"]{6,}",
      "severity": "high",
      "description": "检测管理员密码"
    },
    {
      "name": "oauth_secret",
      "pattern": "(oauth[_-]?secret|client[_-]?secret)[\"']?\\s*[:=]\\s*['\"][a-zA-Z0-9]{16,}",
      "severity": "high",
      "description": "检测OAuth密钥"
    }
  ]
}
```

#### 6. 第三方服务密钥
```json
{
  "patterns": [
    {
      "name": "github_token",
      "pattern": "ghp_[a-zA-Z0-9]{36}",
      "severity": "high",
      "description": "检测GitHub个人访问令牌"
    },
    {
      "name": "slack_token",
      "pattern": "xox[baprs]-[0-9]{12}-[0-9]{12}-[0-9]{12}-[a-zA-Z0-9]{24}",
      "severity": "medium",
      "description": "检测Slack令牌"
    },
    {
      "name": "wechat_secret",
      "pattern": "(wechat[_-]?secret|appsecret)[\"']?\\s*[:=]\\s*['\"][a-f0-9]{32}",
      "severity": "medium",
      "description": "检测微信AppSecret"
    }
  ]
}
```

---

## ⚠️ InsecureCode 配置指南

### 作用
检测代码中使用的不安全函数和模式。

### 配置格式
```json
{
  "insecureCode": {
    "patterns": [
      {
        "name": "规则名称",
        "pattern": "正则表达式", 
        "severity": "风险等级",
        "description": "检查说明"
      }
    ]
  }
}
```

### 常见不安全代码检测模式

#### 1. 代码执行风险
```json
{
  "patterns": [
    {
      "name": "eval_usage",
      "pattern": "eval\\s*\\(",
      "severity": "high",
      "description": "检测eval函数使用"
    },
    {
      "name": "function_constructor",
      "pattern": "Function\\s*\\(",
      "severity": "high", 
      "description": "检测Function构造函数"
    },
    {
      "name": "settimeout_string",
      "pattern": "setTimeout\\s*\\(\\s*['\"]",
      "severity": "medium",
      "description": "检测setTimeout使用字符串参数"
    },
    {
      "name": "setinterval_string",
      "pattern": "setInterval\\s*\\(\\s*['\"]",
      "severity": "medium",
      "description": "检测setInterval使用字符串参数"
    }
  ]
}
```

#### 2. DOM操作风险
```json
{
  "patterns": [
    {
      "name": "inner_html",
      "pattern": "innerHTML\\s*=",
      "severity": "medium",
      "description": "检测innerHTML直接赋值"
    },
    {
      "name": "outer_html",
      "pattern": "outerHTML\\s*=",
      "severity": "medium",
      "description": "检测outerHTML直接赋值"
    },
    {
      "name": "document_write",
      "pattern": "document\\.write\\s*\\(",
      "severity": "medium",
      "description": "检测document.write使用"
    },
    {
      "name": "insert_adjacent_html",
      "pattern": "insertAdjacentHTML\\s*\\(",
      "severity": "medium",
      "description": "检测insertAdjacentHTML使用"
    }
  ]
}
```

#### 3. 协议和网络安全
```json
{
  "patterns": [
    {
      "name": "http_protocol",
      "pattern": "http://[^/]",
      "severity": "low",
      "description": "检测使用HTTP协议"
    },
    {
      "name": "websocket_insecure",
      "pattern": "ws://",
      "severity": "medium",
      "description": "检测不安全的WebSocket连接"
    },
    {
      "name": "cors_wildcard",
      "pattern": "Access-Control-Allow-Origin\\s*:\\s*\\*",
      "severity": "medium",
      "description": "检测CORS通配符配置"
    }
  ]
}
```

#### 4. 调试信息泄露
```json
{
  "patterns": [
    {
      "name": "console_log",
      "pattern": "console\\.(log|info|warn|error|debug)\\s*\\(",
      "severity": "low",
      "description": "检测console输出"
    },
    {
      "name": "alert_usage",
      "pattern": "alert\\s*\\(",
      "severity": "low",
      "description": "检测alert使用"
    },
    {
      "name": "debugger_statement",
      "pattern": "debugger;",
      "severity": "low",
      "description": "检测debugger语句"
    }
  ]
}
```

#### 5. 敏感操作
```json
{
  "patterns": [
    {
      "name": "localstorage_sensitive",
      "pattern": "localStorage\\.(setItem|getItem)\\s*\\(\\s*['\"][^'\"]*(password|token|key|secret)",
      "severity": "medium",
      "description": "检测localStorage存储敏感信息"
    },
    {
      "name": "sessionstorage_sensitive", 
      "pattern": "sessionStorage\\.(setItem|getItem)\\s*\\(\\s*['\"][^'\"]*(password|token|key|secret)",
      "severity": "medium",
      "description": "检测sessionStorage存储敏感信息"
    },
    {
      "name": "cookie_insecure",
      "pattern": "document\\.cookie\\s*=.*[^;]*Secure[^;]*",
      "severity": "medium",
      "description": "检测不安全的Cookie设置"
    }
  ]
}
```

---

## 🎯 最佳实践

### 1. 风险等级使用建议
- **critical**: 安全漏洞、密钥泄露、私钥暴露
- **high**: 版本过低、API密钥、数据库连接
- **medium**: 不安全函数、调试信息、协议风险
- **low**: 编码规范、性能问题、建议升级

### 2. 正则表达式编写技巧
- 使用非贪婪匹配 `.*?` 避免过度匹配
- 考虑大小写不敏感，使用 `i` 标志
- 转义特殊字符 `.` `*` `+` `?` `(` `)` `[` `]`
- 测试正则表达式避免误报

### 3. 配置文件管理
```json
{
  "securityRules": {
    "dependencies": {
      // 生产环境必须检查的依赖
    },
    "sensitiveData": {
      "patterns": [
        // 绝不允许出现的敏感信息
      ]
    },
    "insecureCode": {
      "patterns": [
        // 代码安全最佳实践
      ]
    }
  }
}
```

### 4. 分环境配置
建议为不同环境创建不同的配置文件：
- `config/security-config-prod.json` - 生产环境
- `config/security-config-test.json` - 测试环境  
- `config/security-config-dev.json` - 开发环境

---

## 📝 配置验证

使用工具提供的验证命令：
```bash
# 验证配置文件
node src/index.js --validate-config

# 测试配置
node src/index.js --dry-run
```

---

## 🔍 检查范围

工具会检查以下文件类型：
- `**/*.js` - JavaScript文件
- `**/*.jsx` - React组件
- `**/*.ts` - TypeScript文件  
- `**/*.tsx` - React TypeScript
- `**/*.vue` - Vue组件
- `**/*.html` - HTML文件
- `**/*.json` - JSON配置
- `**/*.yml` - YAML配置
- `**/*.yaml` - YAML配置
- `**/*.env*` - 环境变量文件

### 排除的目录
- `node_modules/`
- `dist/`
- `build/`
- `.git/`
- `coverage/`

---

## 📊 报告解读

检查结果包含：
- **检查类型**: dependency, sensitive_data, insecure_code
- **状态**: passed, failed, error
- **严重程度**: critical, high, medium, low
- **文件位置**: 相对路径
- **匹配数量**: 发现的问题数量
- **详细信息**: 具体描述和建议

---

通过这份完整的配置指南，你可以根据项目需求灵活配置安全检查规则，确保代码安全性。