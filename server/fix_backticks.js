const fs = require('fs');
const files = ['c:/AntiGravity/Refynlabs/server/src/llm/index.js', 'c:/AntiGravity/Refynlabs/server/src/ws/interview.js'];
files.forEach(f => {
    let data = fs.readFileSync(f, 'utf8');
    data = data.replace(/\\\`/g, '`');
    fs.writeFileSync(f, data);
});
console.log('Fixed backticks!');
