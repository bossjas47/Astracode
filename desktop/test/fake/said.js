// สิ่งที่โปรแกรมจำลองต้องทำ + จดว่าถูกเรียกด้วยอะไร (ไม่จดค่าของคีย์ จดแค่ว่ามีไหม)
'use strict';
const fs = require('fs');
const S = JSON.parse(fs.readFileSync(process.env.KY_SAY, 'utf8')), args = process.argv.slice(2);
const note = o => fs.appendFileSync(process.env.KY_LOG, JSON.stringify({ args, cwd: process.cwd(), home: process.env.CLAUDE_CONFIG_DIR || process.env.CODEX_HOME || process.env.GROK_HOME || process.env.KIMI_CODE_HOME || process.env.COPILOT_HOME || '', keys: Object.keys(process.env).filter(k => /^(ANTHROPIC|OPENAI|CLAUDE_CODE)_/.test(k)), ...o }) + '\n');
const input = () => new Promise(ok => { let b = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => { b += d; }); process.stdin.on('end', () => ok(b)); });
const out = o => process.stdout.write((typeof o === 'string' ? o : JSON.stringify(o)) + '\n');
module.exports = { S, args, note, input, out };
