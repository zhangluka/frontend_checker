const fs = require('fs');

const content = fs.readFileSync('/Users/bobby/Desktop/opencode/frontend-security-checker/src/report-generator.js', 'utf8');
const lines = content.split('\n');

console.log('Line 153:');
console.log('Raw:', JSON.stringify(lines[152]));
console.log('Length:', lines[152].length);
console.log('Chars:', lines[152].split('').map(c => c.charCodeAt(0)));