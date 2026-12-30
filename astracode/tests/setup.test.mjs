// คำสั่งติดตั้ง 1 บรรทัด: สร้าง key + ลิงก์ใช้ได้ 3 ครั้ง/15 นาที · สคริปต์เขียนไฟล์ตั้งค่า Codex/Claude Code/OpenCode โดยคงค่าเดิมของผู้ใช้ไว้
// สคริปต์มีสี่ภาษา (Node, Python, sh, PowerShell) ทำตามแผนเดียวกัน: ผลต้องตรงกันทุกภาษา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync, symlinkSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeEnv, addPlan } from './helpers.mjs';

const WIN = process.platform === 'win32', CMDS = { 'Claude Code': 'claude', Codex: 'codex', OpenCode: 'opencode' }, FILES = { 'Claude Code': ['.claude', 'settings.json'], Codex: ['.codex', 'config.toml'], OpenCode: ['.config', 'opencode', 'opencode.json'] };
const where = c => { for (const d of (process.env.PATH || '').split(delimiter)) for (const x of WIN ? ['.exe'] : ['']) if (d && existsSync(join(d, c + x))) return join(d, c + x); return null; };
const pwsh = [process.env.PWSH, WIN && where('powershell'), where('pwsh')].filter(Boolean).find(p => existsSync(p));
const paid = async (extra = {}) => {
  const t = await makeEnv({ K: 'k', ...extra }); await t.json('/api/version');
  const u = await t.user(), p = addPlan(t.DB, { price: 349 }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=0 WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = (tool, lang) => t.DB.raw.exec('DELETE FROM rate') || t.json('/api/setup-cmd', { method: 'POST', cookie: u.cookie, body: { tool, lang, model: 'claude-opus-5.5', models: ['claude-sonnet-5.5', 'chatgpt-6.1-sol'] } });
  return { t, u, ask };
};
const get = async (t, d, ext = '') => { const r = await t.call(new URL(d.url).pathname + ext); assert.equal(r.status, 200); return r.text(); };
const tools = (...names) => { const d = mkdtempSync(join(tmpdir(), 'kyber-bin-')); for (const n of names) { const f = where(n); if (f) symlinkSync(f, join(d, n)); } return d; };
const BASE = ['sh', 'uname', 'mkdir', 'dirname', 'cat'];

const OLD = {
  Codex: 'model = "gpt-old"\napproval_policy = "never"\nnotify = [\n  ["a", "b"],\n]\n\n[model_providers.astra]\nname = "old"\nbase_url = "https://old.test/v1"\n\n[profiles.astra-old-model]\nmodel = "old-model"\n\n[mcp_servers.kyber]\nurl = "https://old.test/v1/mcp"\n\n[mcp_servers.x]\ncommand = "y"\nmodel = "stays"\n',
  'Claude Code': '{"theme":"dark","env":{"FOO":"1","ANTHROPIC_MODEL":"old"},"permissions":{"allow":["Bash(ls:*)"],"deny":[]}}',
  OpenCode: '{\n  // my own notes, with "quotes"\n  "theme": "a // b",\n  "provider": { "mine": { "npm": "x" }, "astra": { "models": { "old": {} } } },\n}\n',
};
const homeWith = (tool, text) => { const h = mkdtempSync(join(tmpdir(), 'kyber-home-')), f = join(h, ...FILES[tool]); if (text != null) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); } return [h, f]; };
const envOf = (home, path) => { const e = { ...process.env, HOME: home, USERPROFILE: home, PATH: path || process.env.PATH, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: '1' }; for (const k of ['CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'XDG_CONFIG_HOME']) delete e[k]; return e; };

test('setup command: paid users only; the link holds the key, works 3 times, then the script itself says why it stopped', async () => {
  const { t, u, ask } = await paid(), free = await t.user(); t.DB.raw.prepare('UPDATE users SET balance=0 WHERE id=?').run(free.id);
  assert.equal((await t.json('/api/setup-cmd', { method: 'POST', cookie: free.cookie, body: { tool: 'Codex', model: 'claude-opus-5.5' } })).status, 403);
  const r = await ask('Codex'); assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(r.data.unix, /^curl -fsSL https:\/\/t\.test\/setup\/[A-Za-z0-9_-]+\.sh \| sh$/); assert.match(r.data.windows, /^powershell -c "irm https:\/\/t\.test\/setup\/[A-Za-z0-9_-]+\.ps1 \| iex"$/);
  await ask('Codex'); assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM api_keys WHERE user_id=? AND name='Setup Codex' AND revoked=0").get(u.id).n, 1, 'a new command replaces the old key');
  const again = (await ask('Claude Code')).data; for (const x of ['', '.sh', '.ps1']) assert.ok((await get(t, again, x)).includes(again.key), 'use ' + x);
  for (const x of ['', '.sh', '.ps1']) { const s = await get(t, again, x); assert.ok(/expired or was already used/.test(s) && !s.includes(again.key), 'used up ' + x); }
  if (!WIN) { const o = spawnSync('sh', ['-c', await get(t, again, '.sh')], { encoding: 'utf8' }); assert.equal(o.status, 1); assert.match(o.stderr, /expired or was already used[\s\S]*หมดอายุ/); }
  const js = spawnSync(process.execPath, ['-e', await get(t, again)], { encoding: 'utf8' }); assert.equal(js.status, 1); assert.match(js.stderr, /หมดอายุ/);
});

test('setup scripts: Node, Python, sh and PowerShell write the same file, keep the user\'s own settings and keep the first backup', async t0 => {
  const { t, ask } = await paid(), noNode = WIN ? null : tools(...BASE, 'python3', 'xcode-select'), bare = WIN ? null : tools(...BASE);
  const runners = { js: [''], ...(WIN ? {} : { sh: ['.sh'], python: ['.sh', noNode] }), ...(pwsh ? { ps1: ['.ps1'] } : {}) };
  if (!pwsh) t0.diagnostic('no PowerShell here: the Windows script is not run');
  const run = (kind, text, home, path) => kind === 'js' ? execFileSync(process.execPath, ['-e', text], { env: envOf(home), encoding: 'utf8' })
    : kind === 'ps1' ? execFileSync(pwsh, ['-NoProfile', '-Command', '-'], { env: envOf(home), encoding: 'utf8', input: text + '\n' }) : execFileSync(where('sh'), ['-c', text], { env: envOf(home, path), encoding: 'utf8' });
  const OWN = OLD['Claude Code'].replace('{', '{"autoCompactWindow":500000,'); // ผู้ใช้ตั้งจุดย่อบทสนทนาเองแล้ว: ไม่แก้
  for (const tool of Object.keys(OLD)) for (const old of [null, OLD[tool], ...(tool === 'Claude Code' ? [OWN] : [])]) {
    const seen = {};
    for (const [kind, [ext, path]] of Object.entries(runners)) {
      const d = (await ask(tool)).data, [home, f] = homeWith(tool, old), out = run(kind, await get(t, d, ext), home, path), text = readFileSync(f, 'utf8'), tag = `${tool} ${kind} ${old ? 'with' : 'without'} old settings`;
      assert.ok(!text.startsWith('\ufeff'), tag + ': no BOM'); assert.match(out, new RegExp('ตั้งค่า ' + tool + ' ให้ใช้ Kyber แล้ว'), tag + ': says it is done\n' + out); assert.ok(out.includes(f), tag + ': names the file');
      seen[kind] = tool === 'Codex' ? text.replaceAll(d.key, 'KEY') : JSON.parse(text.replaceAll(d.key, 'KEY'));
      assert.equal(existsSync(f + '.bak'), !!old, tag + ': backup'); if (old) assert.equal(readFileSync(f + '.bak', 'utf8'), old, tag + ': backup is the original');
      if (old) { const e = (await ask(tool)).data; run(kind, await get(t, e, ext), home, path); assert.equal(readFileSync(f + '.bak', 'utf8'), old, tag + ': a second run keeps the original backup'); assert.equal(readFileSync(f, 'utf8'), text.replaceAll(d.key, e.key), tag + ': a second run only changes the key'); }
    }
    for (const k of Object.keys(seen)) assert.deepEqual(seen[k], seen.js, `${tool}: ${k} differs from Node`);
    const x = seen.js, keep = !!old;
    if (tool === 'Codex') {
      assert.match(x, /^model = "claude-opus-5\.5"\nmodel_provider = "astra"\n/); assert.match(x, /base_url = "https:\/\/t\.test\/v1"\nexperimental_bearer_token = "KEY"\nwire_api = "responses"/); assert.doesNotMatch(x, /profiles|gpt-old|old\.test|old-model/);
      assert.equal(x.split('[mcp_servers.kyber]\nurl = "https://t.test/v1/mcp"\nhttp_headers = { Authorization = "Bearer KEY" }').length, 2, 'our web search is there once');
      if (keep) { assert.match(x, /approval_policy = "never"/); assert.match(x, /\[mcp_servers\.x\]\ncommand = "y"\nmodel = "stays"/); assert.match(x, /notify = \[\n {2}\["a", "b"\],\n\]/); }
    } else if (tool === 'Claude Code') assert.deepEqual(x, { ...(keep ? { theme: 'dark', permissions: { allow: ['Bash(ls:*)'], deny: [] } } : {}), env: { ...(keep ? { FOO: '1' } : {}), ANTHROPIC_BASE_URL: 'https://t.test', ANTHROPIC_AUTH_TOKEN: 'KEY', ANTHROPIC_MODEL: 'claude-opus-5.5' }, autoCompactWindow: old === OWN ? 500000 : 200000 });
    else { assert.equal(x.model, 'astra/claude-opus-5.5'); assert.deepEqual(Object.keys(x.provider.astra.models), ['claude-opus-5.5', 'claude-sonnet-5.5', 'chatgpt-6.1-sol']); assert.equal(x.provider.astra.options.baseURL, 'https://t.test/v1'); assert.deepEqual([x.mcp.kyber.url, x.mcp.kyber.headers.Authorization], ['https://t.test/v1/mcp', 'Bearer KEY']); if (keep) { assert.equal(x.theme, 'a // b'); assert.deepEqual(x.provider.mine, { npm: 'x' }); } }
  }
  if (WIN) return;
  for (const tool of Object.keys(OLD)) { // ไม่มีทั้ง Node และ Python: เขียนไฟล์ใหม่ได้ แต่ไม่แตะไฟล์ที่มีอยู่
    const a = (await ask(tool, 'en')).data, [h1, f1] = homeWith(tool), out = execFileSync(where('sh'), ['-c', await get(t, a, '.sh')], { env: envOf(h1, bare), encoding: 'utf8' });
    assert.ok(readFileSync(f1, 'utf8').includes(a.key)); assert.match(out, /now uses Kyber/); assert.match(out, new RegExp(tool + ' was not found on this computer'));
    const b = (await ask(tool)).data, [h2, f2] = homeWith(tool, OLD[tool]), o = spawnSync(where('sh'), ['-c', await get(t, b, '.sh')], { env: envOf(h2, bare), encoding: 'utf8' });
    assert.equal(o.status, 1); assert.equal(readFileSync(f2, 'utf8'), OLD[tool]); assert.ok(o.stdout.includes(b.key) && o.stdout.includes(f2), 'prints what to add and where');
  }
});

test('setup scripts: other settings folders, a broken old file, and the tool\'s own install command when it is missing', async () => {
  const { t, ask } = await paid(), run = (s, home, extra = {}) => execFileSync(process.execPath, ['-e', s], { env: { ...envOf(home), ...extra }, encoding: 'utf8' });
  const home = mkdtempSync(join(tmpdir(), 'kyber-home-')), other = join(home, 'elsewhere');
  run(await get(t, (await ask('Codex')).data), home, { CODEX_HOME: other }); assert.ok(existsSync(join(other, 'config.toml')) && !existsSync(join(home, '.codex')), 'CODEX_HOME is respected');
  const [h, f] = homeWith('Claude Code', '{ broken'), out = run(await get(t, (await ask('Claude Code')).data), h); assert.equal(JSON.parse(readFileSync(f, 'utf8')).env.ANTHROPIC_BASE_URL, 'https://t.test'); assert.equal(readFileSync(f + '.bak', 'utf8'), '{ broken'); assert.match(out, /อ่านไฟล์เดิมไม่ออก/);
  for (const [tool, bin] of Object.entries(CMDS)) {
    const d = mkdtempSync(join(tmpdir(), 'kyber-bin-')), a = run(await get(t, (await ask(tool, 'en')).data), mkdtempSync(join(tmpdir(), 'kyber-home-')), { PATH: d }); assert.match(a, /was not found on this computer/);
    writeFileSync(join(d, bin + (WIN ? '.exe' : '')), ''); const b = run(await get(t, (await ask(tool, 'en')).data), mkdtempSync(join(tmpdir(), 'kyber-home-')), { PATH: d }); assert.doesNotMatch(b, /was not found/);
  }
});

test('setup script on Mac and Linux: a program that is installed but unknown to the terminal is added to PATH once', { skip: WIN }, async () => {
  const { t, ask } = await paid(), path = tools(...BASE, 'grep', 'node'), rc = { '/bin/zsh': '.zshrc', '/bin/bash': process.platform === 'darwin' ? '.bash_profile' : '.bashrc', '/usr/bin/other': '.profile' };
  const run = async (tool, home, SHELL) => execFileSync(where('sh'), ['-c', await get(t, (await ask(tool, 'en')).data, '.sh')], { env: { ...envOf(home, path), SHELL }, encoding: 'utf8' });
  for (const [tool, bin] of Object.entries(CMDS)) for (const [SHELL, file] of Object.entries(rc)) {
    const home = mkdtempSync(join(tmpdir(), 'kyber-home-')), dir = join(home, tool === 'OpenCode' ? '.opencode' : '.local', 'bin'), f = join(home, file); delete process.env.ZDOTDIR;
    mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, bin), '#!/bin/sh\necho fine\n', { mode: 0o755 }); writeFileSync(f, 'alias a=b');
    const a = await run(tool, home, SHELL); assert.match(a, /Added to PATH: /, tool + ' ' + SHELL); assert.match(a, new RegExp('Open a new terminal window before you use ' + tool)); assert.doesNotMatch(a, /was not found/);
    const text = readFileSync(f, 'utf8'); assert.ok(text.startsWith('alias a=b\nexport PATH='), text);
    assert.equal(execFileSync(where('sh'), ['-c', `. "${f}"; ${bin}`], { env: { HOME: home, PATH: path }, encoding: 'utf8' }).trim(), 'fine', 'a new terminal finds it');
    const b = await run(tool, home, SHELL); assert.doesNotMatch(b, /Added to PATH/); assert.match(b, /Open a new terminal window/); assert.equal(readFileSync(f, 'utf8'), text, 'only once');
  }
});
