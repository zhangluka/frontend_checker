const SecurityValidator = require('./src/security-validator');

function testRegexPatterns() {
  const validator = new SecurityValidator();
  
  const testPatterns = [
    {
      name: 'token_leakage',
      pattern: "(?:token|access[_\\-]?token|auth[_\\-]?token|api[_\\-]?key)\\s*[:=]\\s*['\"][^'\"]{8,}['\"]"
    },
    {
      name: 'password', 
      pattern: "(password|passwd|pwd)[\"']?\\s*[:=]\\s*['\"][^'\"]{6,}"
    },
    {
      name: 'private_key_enhanced',
      pattern: "(?:privatekey|private_key)\\s*[:=]\\s*['\"][^'\"]{16,}['\"]"
    },
    {
      name: 'nginx_body_size',
      pattern: "client_max_body_size\\s+(?!([1-5]m|\\d+k))\\d+[mM]"
    }
  ];

  console.log('🧪 测试正则表达式安全验证...\n');

  for (const test of testPatterns) {
    console.log(`测试: ${test.name}`);
    console.log(`模式: ${test.pattern}`);
    
    const validation = validator.validateRegexPattern(test.pattern);
    
    if (validation.isValid) {
      console.log(`✅ 通过 (执行时间: ${validation.executionTime}ms)\n`);
    } else {
      console.log(`❌ 失败: ${validation.error}\n`);
      
      // 检查具体是哪个危险模式匹配到了
      const dangerousPatterns = [
        /\([^)]*\([^)]*\([^)]*\([^)]*\(/,  // 4层嵌套括号
        /\([^)]*\{[^}]*\{[^}]*\{[^}]*\{/,  // 4层嵌套大括号
        /\*[^*]*\*[^*]*\*[^*]*\*[^*]*\*[^*]*\*/,  // 5个以上连续星号
        /\+[^+]*\+[^+]*\+[^+]*\+[^+]*\+/,         // 4个以上连续加号
        /\[\^.*\[\^.*\[\^/,                          // 3层嵌套否定字符类
        /\(\(\(\(\(\(/,                               // 4层嵌套开始括号
        /.{10,}\?.{10,}\?.{10,}\?.{10,}/,         // 多个超长可选分支
      ];
      
      for (let i = 0; i < dangerousPatterns.length; i++) {
        if (dangerousPatterns[i].test(test.pattern)) {
          console.log(`🔍 匹配到危险模式 ${i}: ${dangerousPatterns[i].toString()}`);
        }
      }
    }
  }
}

if (require.main === module) {
  testRegexPatterns();
}

module.exports = testRegexPatterns;