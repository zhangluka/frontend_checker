const ReportGenerator = require('./src/report-generator.js');

// 创建一个测试用的check对象
const testCheck = {
    status: 'failed',
    type: 'insecure_code',
    severity: 'medium',
    rule: 'inner_html',
    message: '测试消息',
    file: 'test.js',
    matches: 1,
    matchedLines: [
        { line: 30, content: 'test content' }
    ]
};

const generator = new ReportGenerator();
const result = generator.generateCheckHtml(testCheck);

console.log('Generated HTML:');
console.log(result);
console.log('\\n\\n=== Analysis ===');

// 分析div标签
const opens = (result.match(/<div/g) || []).length;
const closes = (result.match(/<\/div>/g) || []).length;
console.log('Open tags:', opens);
console.log('Close tags:', closes);
console.log('Balance:', opens - closes);