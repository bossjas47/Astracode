#!/usr/bin/env node
// astra: Agent ของ AstraCode ในเทอร์มินัล (ใช้ใน VS Code / terminal ไหนก็ได้) · เครื่องมือชุดเดียวกับแอป Desktop
// ใช้: ASTRA_KEY=sk-astra-... node cli.js "แก้บั๊กใน src/app.js" [--mode ask|edits|auto|plan] [--model claude-sonnet-5.5-pure] [--dir .]
// ไม่ใส่คำสั่ง = โหมดคุยต่อเนื่อง · คีย์สร้างที่ https://astracode.panderx.xyz/developers (หักลิมิตหรือเครดิตตามจริง)
const readline = require('readline');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { runAgent, newWatch } = require('./agent'), { doubtText } = require('./outside');
const { formatUsage, fetchUsage } = require('./usagecli');
const { promptSync } = require('./promptsync');
const { oldRules, AGENT_TOOLS, READ_ONLY, Workspace, agentSystem, projectRules, projectHooks, projectMap, toolsFor, toolFit, orderOf } = require('./agenttools');

const SITE = process.env.KYBER_SITE || process.env.ASTRA_SITE || 'https://kyber.hypatir.dev'; // โดเมนเดิม astracode.panderx.xyz ยังใช้ได้
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const keyFile = path.join(os.homedir(), '.astra', 'key');
let key = process.env.ASTRA_KEY || arg('key') || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : '');
let mode = ['ask', 'edits', 'auto', 'plan', 'yolo'].includes(arg('mode')) ? arg('mode') : 'ask';
const model = arg('model', 'claude-sonnet-5.5-pure'), root = path.resolve(arg('dir', '.'));
const flags = new Set(['--mode', '--model', '--dir', '--key']), task = process.argv.slice(2).filter((x, i, a) => !flags.has(x) && !flags.has(a[i - 1])).join(' ').trim();
const c = (n, s) => process.stdout.isTTY ? `\x1b[${n}m${s}\x1b[0m` : s, dim = s => c(2, s), red = s => c(31, s), green = s => c(32, s), yellow = s => c(33, s);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const q = s => new Promise(ok => rl.question(s, ok));
const NO_TOOLS = ['screenshot_url', 'task', 'browser', 'check_page']; // เครื่องมือที่ต้องมีหน้าต่างแอป: ให้ไปแล้วเรียกไม่ได้ ผลที่พังทำให้ด่านตรวจงานเปิดงานที่เสร็จแล้วขึ้นมาทำซ้ำ

(async () => {
  if (!key) { key = (await q('ใส่ API key (สร้างที่ ' + SITE + '/developers): ')).trim(); if (!/^sk-(astra|kyber)-/.test(key)) { console.log(red('key ไม่ถูกต้อง')); process.exit(1); } fs.mkdirSync(path.dirname(keyFile), { recursive: true }); fs.writeFileSync(keyFile, key, { mode: 0o600 }); }
  const texts = promptSync({ site: SITE, key, file: path.join(path.dirname(keyFile), 'agent-prompts.json') })(); // ข้อความระบบที่แก้จากหลังบ้าน (โหลดไปพร้อมกับอ่านโปรเจกต์)
  const allow = new Set();
  const ask = async r => {
    if (mode === 'yolo') return true; // --mode yolo: ไม่ถามอะไรเลย
    const auto = mode === 'auto', edits = mode === 'edits' || auto;
    if (['read', 'net', 'none'].includes(r.kind) && !r.outside) return true;
    if (!r.outside && !r.danger && ((r.kind === 'edit' && edits) || (r.kind === 'bash' && auto) || allow.has(r.kind))) return true;
    console.log(yellow(`\n${r.danger ? '⚠ คำสั่งอันตราย ' : r.outside ? '⚠ นอกโฟลเดอร์งาน ' : ''}ขออนุญาต: ${r.name} ${r.args.command || r.args.path || r.args.url || ''}`));
    if (r.diff) console.log(r.diff.split('\n').slice(0, 40).map(l => l.startsWith('+ ') ? green(l) : l.startsWith('- ') ? red(l) : dim(l)).join('\n'));
    const a = (await q(r.danger || r.outside ? '[y]อนุญาต / [n]ไม่: ' : '[y]อนุญาต / [a]ทั้งงานนี้ / [n]ไม่: ')).trim().toLowerCase();
    if (a === 'a' && !r.danger && !r.outside) allow.add(r.kind);
    return a === 'y' || a === 'a';
  };
  const ws = new Workspace(root, { ask, kyber: { site: SITE, key }, hooks: await projectHooks(root), onTodos: t => console.log(dim(t.map(x => (x.status === 'completed' ? '☑ ' : x.status === 'in_progress' ? '▶ ' : '☐ ') + x.content).join('\n'))),
    search: async query => { const r = await fetch(SITE + '/v1/web_search', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ query }) }); return (await r.json()).results || []; } });
  if (ws.hooks) { const a = (await q(yellow(`โปรเจกต์นี้มี hook: ${[ws.hooks.after_edit && 'หลังแก้ไฟล์ ' + ws.hooks.after_edit, ws.hooks.before_bash && 'ก่อนรันคำสั่ง ' + ws.hooks.before_bash].filter(Boolean).join(' · ')}\nอนุญาตให้รันเอง? [y/n]: `))).trim(); if (a !== 'y') ws.hooks = null; }
  const pmap = await projectMap(root).catch(() => ({ text: '', checks: [] })); // แผนที่โปรเจกต์ + คำสั่งตรวจงาน
  const messages = [{ role: 'system', content: agentSystem({ root, os: `${process.platform} ${os.release()}`, rules: await projectRules(root), map: pmap.text, ...(oldRules(model) ? { old: true } : { model }), without: NO_TOOLS, prompts: await texts, extra: await require('./deeptools').readNote(ws).then(n => n.text ? 'Notebook of this project (project_notes):\n' + n.text : '').catch(() => '') }) }]; let fit = {};
  const watch = newWatch(); let ac = null; process.on('SIGINT', () => { if (ac) { ac.abort(); ws.stopAll(); console.log(red('\n(หยุดแล้ว)')); } else process.exit(0); });
  const run = async text => {
    if (/^\/mode\s+(ask|edits|auto|plan|yolo)$/.test(text)) { mode = text.split(/\s+/)[1]; return console.log(dim('โหมด: ' + mode)); }
    const um = /^\/usage(?:\s+(7|30|all))?$/i.exec(text); // /usage: ภาพรวม · ลิมิต · โมเดล (ชุดเดียวกับหน้าเว็บ)
    if (um) { try { console.log(formatUsage(await fetchUsage(SITE, key, (um[1] || '7').toLowerCase()), { bold: s => c(1, s), dim, red, green, yellow, blue: s => c(34, s) })); } catch (e) { console.log(red('ดูการใช้งานไม่ได้: ' + e.message)); } return; }
    if (text === '/undo') return console.log(dim('ย้อน: ' + ((await ws.undo()).join(', ') || 'ไม่มี')));
    fit = await toolFit(root, text, fit).catch(() => fit); ws.hear(text); text = orderOf(text).text;
    messages.push({ role: 'user', content: text + (mode === 'plan' ? '\n\n[โหมดวางแผน] ห้ามแก้ไฟล์หรือรันคำสั่ง เขียนแผนให้อนุมัติก่อน' : '') });
    ws.runFrom = ws.step + 1; ac = new AbortController(); ws.signal = ac.signal; let cost = 0;
    try {
      await runAgent({ watch, doubt: async (h, n, a) => { const d = doubtText(h, n, a); return (await q(yellow(`${d.title}\n${d.detail}\n[y/n]: `))).trim() === 'y'; }, base: SITE + '/v1', key, model, messages, tools: mode === 'plan' ? AGENT_TOOLS.filter(t => READ_ONLY.has(t.function.name)) : toolsFor({ android: true, plan: false, ...fit }).filter(t => !NO_TOOLS.includes(t.function.name)), signal: ac.signal, onStep: () => ++ws.step, spill: (t, i) => ws.spill(t, i), checks: pmap.checks, verifyGate: mode !== 'plan', holes: () => ws.holes(), recall: oldRules(model) ? null : t => require('./deeptools').recallRecipe(ws, t),
        callTool: (n, a) => ws.call(n, a),
        onEvent: e => {
          if (e.type === 'delta') process.stdout.write(e.text);
          if (e.type === 'text_end') process.stdout.write('\n');
          if (e.type === 'tool') console.log(dim(`\n⚙ ${e.name} ${e.args.title || e.args.command || e.args.path || e.args.pattern || e.args.url || e.args.query || ''}`));
          if (e.type === 'sub') console.log(dim(`  ↳ ${e.name} ${e.args?.path || e.args?.command || e.args?.pattern || ''}`));
          if (e.type === 'tool_result') console.log(e.ok ? dim('  ' + e.preview.split('\n').slice(0, 6).join('\n  ')) : red('  ' + e.preview.slice(0, 300)));
          if (e.type === 'usage' && e.usage.astra) cost += e.usage.astra.charge_thb || 0;
          if (e.type === 'info') console.log(dim(e.text));
        } });
      const ch = ws.changed(); console.log(dim(`\n— เสร็จ${ch.length ? ' · แก้ ' + ch.join(', ') + ' (/undo เพื่อย้อน)' : ''}${cost ? ` · ฿${cost.toFixed(2)}` : ''}`));
    } catch (x) { console.log(red('\n' + x.message)); } finally { ac = null; }
  };
  console.log(dim(`Kyber Agent · ${root} · โหมด ${mode} · ${model} · Ctrl+C = หยุด · /mode auto|edits|ask|plan · /undo`));
  const bye = () => { const on = [...ws.bg.values()].filter(j => j.done == null).map(j => String(j.cmd || '').slice(0, 80)).filter(Boolean); if (on.length) console.log(dim(`หยุดโปรแกรมที่เปิดไว้เบื้องหลัง: ${on.join(' · ')}`)); ws.stopAll(); rl.close(); setTimeout(() => process.exit(process.exitCode || 0), 300); }; // เซิร์ฟเวอร์ที่ AI เปิดค้างไว้ทำให้โปรแกรมไม่ยอมจบ
  if (task) { await run(task); return bye(); }
  for (;;) { const t = (await q(green('\n> '))).trim(); if (t === 'exit' || t === 'quit') break; if (t) await run(t); }
  bye();
})();
