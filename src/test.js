const FrontendSecurityChecker = require('./index');
const path = require('path');

async function test() {
  console.log('🧪 开始测试前端安全检查工具...\n');

  // 使用示例配置文件路径
  const configPath = path.join(__dirname, '..', 'config', 'security-config.json');
  const checker = new FrontendSecurityChecker(configPath);

  try {
    console.log('📋 运行测试检查...');
    await checker.run();
    console.log('\n✅ 测试完成！');
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
  }
}

if (require.main === module) {
  test();
}

module.exports = test;