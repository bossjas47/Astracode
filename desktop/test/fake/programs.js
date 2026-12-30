// โปรแกรมจำลองของค่าย AI สำหรับเทสต์บัญชี: ตอบแบบเดียวกับของจริงที่เคยรันเทียบ (Claude Code 2.1.358, Codex 0.179.0, โปรแกรม ACP) โดยไม่มีเครือข่าย
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const WIN = process.platform === 'win32', HERE = __dirname;
const tmp = t => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-acct-'))); t.after(async () => { for (let i = 0; ; i++) try { return fs.rmSync(d, { recursive: true, force: true }); } catch (e) { if (i > 30) throw e; await new Promise(ok => setTimeout(ok, 150)); } }); return d; }; // rmSync ไม่ลองซ้ำเองเมื่อโฟลเดอร์ย่อยยังถูกเปิดอยู่ (Windows)
/** วางโปรแกรมชื่อ name ลงใน dir: รัน fake/<js>.js ด้วย node ตัวนี้ */
function put(dir, name, js) { fs.mkdirSync(dir, { recursive: true }); const f = path.join(HERE, js + '.js'); if (WIN) fs.writeFileSync(path.join(dir, name + '.cmd'), `@"${process.execPath}" "${f}" %*\r\n`); else { fs.writeFileSync(path.join(dir, name), `#!/bin/sh\nexec "${process.execPath}" "${f}" "$@"\n`); fs.chmodSync(path.join(dir, name), 0o755); } }
/** เครื่องจำลอง: ที่เก็บบัญชี + โปรแกรมที่ติดตั้ง · say = สิ่งที่โปรแกรมจำลองต้องทำ (อ่านจากไฟล์ KY_SAY ทุกครั้งที่ถูกเรียก) */
function computer(t, bins, o = {}) {
  const { createAccounts } = require('../../accounts'), d = tmp(t), bin = path.join(d, 'bin'), sayFile = path.join(d, 'say.json'), log = path.join(d, 'calls.txt'); for (const [name, js] of Object.entries(bins)) put(bin, name, js); fs.writeFileSync(sayFile, '{}');
  const w = { d, bin, list: [], opened: [], errors: [], who: '', say: s => fs.writeFileSync(sayFile, JSON.stringify(s)), calls: () => fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [] };
  const env = { ...process.env, PATH: bin + path.delimiter + (WIN ? process.env.SystemRoot + '\\System32' : '/usr/bin:/bin'), KY_SAY: sayFile, KY_LOG: log, ANTHROPIC_API_KEY: 'sk-ant-owner', CLAUDE_CODE_OAUTH_TOKEN: 'owner', OPENAI_API_KEY: 'sk-owner', CODEX_HOME: path.join(d, 'owner-codex'), GH_TOKEN: 'gh-owner', ...o.env }; delete env.Path; delete env.NODE_OPTIONS; delete env.NODE_TEST_CONTEXT;
  w.A = createAccounts({ dir: path.join(d, 'accounts'), load: () => w.list, save: l => { w.list = l; }, openPath: f => { w.opened.push(f); }, report: e => w.errors.push(e), changed() {}, who: () => w.who, home: path.join(d, 'home'), env, every: 40 }); t.after(() => w.A.stop()); return w;
}
const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (!await f()) { if (Date.now() > end) throw new Error('waited too long: ' + f); await new Promise(ok => setTimeout(ok, 15)); } };
module.exports = { tmp, put, computer, until, WIN };
