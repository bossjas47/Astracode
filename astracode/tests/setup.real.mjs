// ทำตามหน้า /coding จริงทุกขั้นบนเครื่องจริง: ลงโปรแกรมด้วยคำสั่งทางการ → วางคำสั่งตั้งค่าของ Kyber → เปิดเทอร์มินัลใหม่แล้วสั่งงาน
// เซิร์ฟเวอร์คือ Worker ในเครื่องกับโมเดลปลอม ไม่ใช้ secret · ลงโปรแกรมและเขียนไฟล์ในโฮมจริง จึงรันเฉพาะเครื่อง CI (.github/workflows/setup-cmd-test.yml)
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { INSTALL } from '../src/setup.js';
if (!process.env.CI) { console.error('This installs programs and edits settings in your home folder. It only runs on a CI machine.'); process.exit(2); }

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin', only = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const up = await fakeModel((req, res, body) => { if (body.stream) up.sse(res, 'KYBER-OK ' + body.model); else { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'KYBER-OK ' + body.model }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } })); } });
const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
const slug = n => n.toLowerCase().replace(/[^a-z0-9.]+/g, '-'), names = [['Claude Sonnet 5.5', 'up-sonnet'], ['Claude Opus 5.5', 'up-opus'], ['ChatGPT 6.2 Sol', 'up-sol']];
const ids = names.map(([name, api_model]) => addModel(t.DB, { name, api_model, base_url: up.url }).id), plan = addPlan(t.DB, { price: 349, limit_4h: 1e6, limit_week: 1e6, models: ids }), u = await t.user();
t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=500 WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
let port; const log = [], srv = createServer(async (rq, res) => {
  const body = await new Promise(r => { const b = []; rq.on('data', d => b.push(d)); rq.on('end', () => r(Buffer.concat(b))); });
  try {
    const r = await t.worker.default.fetch(new Request(`http://localhost:${port}${rq.url}`, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : body }), t.env, t.ctx), h = {}; r.headers.forEach((v, k) => { h[k] = v; });
    res.writeHead(r.status, h); if (r.body) for await (const c of r.body) res.write(c); res.end(); let m = ''; try { m = JSON.parse(body).model || ''; } catch { /* ไม่มีโมเดล */ } log.push(`${rq.method} ${rq.url.split('?')[0].replace(/setup\/[\w-]+/, 'setup/…')} ${r.status} ${m}`);
  } catch (e) { log.push(`ERR ${rq.url} ${e.message}`); res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => srv.listen(0, r)); port = srv.address().port; const base = 'http://localhost:' + port;

// วางคำสั่งในเทอร์มินัลใหม่แบบที่ลูกค้าทำ: ได้ PATH ที่โปรแกรมติดตั้งเพิ่งเพิ่ม · เครื่อง CI เปิดเราจาก PowerShell 7 ซึ่งทิ้ง PSModulePath ของตัวเองไว้ ทำให้ PowerShell 5 ของ Windows หาคำสั่งพื้นฐานไม่เจอ (ลูกค้าไม่เจอแบบนี้) · Mac จริงใช้ zsh แต่เครื่อง CI ตั้ง SHELL เป็น bash ตัวติดตั้งจึงเขียน PATH ผิดไฟล์
const clean = { ...process.env, ...(MAC ? { SHELL: '/bin/zsh' } : {}) }; for (const k of Object.keys(clean)) if (/^psmodulepath$/i.test(k)) delete clean[k];
if (!WIN) clean.PATH = clean.PATH.split(':').filter(d => !/\.(local|opencode)\/bin/.test(d)).join(':'); // เครื่องลูกค้าไม่มีสองโฟลเดอร์นี้ใน PATH จนกว่าตัวติดตั้งหรือคำสั่งของเราจะเพิ่ม
const cwd = mkdtempSync(join(tmpdir(), 'kyber-proj-')); writeFileSync(join(cwd, 'a.txt'), 'hello\n');
const shell = (cmd, ms, kind) => new Promise(done => {
  const ps = `$env:Path=[Environment]::GetEnvironmentVariable('Path','Machine')+';'+[Environment]::GetEnvironmentVariable('Path','User')+';'+$env:Path\n${cmd}\n`;
  const [bin, args, input] = kind === 'cmd' ? [process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${cmd}"`]] : WIN ? ['powershell.exe', ['-NoProfile', '-Command', '-'], ps] : [MAC ? 'zsh' : 'bash', ['-ic', cmd]];
  const c = spawn(bin, args, { cwd, env: { ...clean, NO_PROXY: 'localhost', no_proxy: 'localhost', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }, windowsVerbatimArguments: kind === 'cmd', stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
  let o = ''; const add = d => { o += d; }; c.stdout.on('data', add); c.stderr.on('data', add); if (input) c.stdin.end(input);
  const k = setTimeout(() => { o += '\n[TIMEOUT]'; c.kill('SIGKILL'); }, ms); c.on('error', e => { o += e.message; }); c.on('close', code => { clearTimeout(k); done({ code, o: o.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').replace(/\r/g, '').trim() }); });
});
const ASK = { 'Claude Code': ['claude -p "say hi"', 'claude -p --model claude-opus-5.5 "say hi"', '/v1/messages'], Codex: ['codex exec --skip-git-repo-check "say hi"', 'codex exec -m claude-opus-5.5 --skip-git-repo-check "say hi"', '/v1/responses'], OpenCode: ['opencode run "say hi"', 'opencode run -m astra/claude-opus-5.5 "say hi"', '/v1/chat/completions'] };
let bad = 0; const say = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? '\n' + more.split('\n').map(l => '       ' + l).join('\n') : ''}`); };
for (const [tool, ins] of Object.entries(INSTALL)) {
  if (only && !only.test(tool)) continue; console.log(`\n== ${tool} on ${process.platform}`);
  const a = await shell(WIN ? ins.win : ins.unix, 300e3);
  const r = await fetch(base + '/api/setup-cmd', { method: 'POST', headers: { cookie: u.cookie, 'content-type': 'application/json' }, body: JSON.stringify({ tool, model: slug(names[0][0]), models: names.map(n => slug(n[0])), lang: 'th' }) }).then(x => x.json()), cmd = WIN ? r.windows : r.unix;
  const s = await shell(cmd, 60e3); say(/ตั้งค่า .+ ให้ใช้ Kyber แล้ว/.test(s.o) || (WIN && /Kyber/.test(s.o) && !/expired/.test(s.o)), 'our setup command', s.o);
  if (WIN) { const c = await shell(cmd, 60e3, 'cmd'); say(/Kyber/.test(c.o) && !/expired/.test(c.o), 'the same command pasted into Command Prompt'); }
  const v = await shell(`${ins.bin} --version`, 60e3); say(v.code === 0 && /\d+\.\d+/.test(v.o), `a new terminal finds the program: ${v.o.split('\n').pop()}`, v.code === 0 ? '' : a.o.slice(-1500));
  for (const [q, want] of [[ASK[tool][0], 'up-sonnet'], [ASK[tool][1], 'up-opus']]) { const n = log.length, x = await shell(q, 120e3), hit = log.slice(n).join(' | '); say(x.o.includes('KYBER-OK ' + want) && hit.includes(ASK[tool][2] + ' 200'), q, x.o.includes('KYBER-OK ' + want) ? hit : x.o.slice(-1500) + '\n' + hit); }
}
srv.closeAllConnections?.(); srv.close(); up.close(); console.log(bad ? `\n${bad} failed` : '\nall good'); process.exit(bad ? 1 : 0);
