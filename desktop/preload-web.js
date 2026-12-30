// สะพานให้หน้าเว็บ AstraCode ทำงานกับเครื่องนี้ · main ตรวจว่าเรียกจาก astracode.panderx.xyz เท่านั้น
// หน้าเว็บอ้างโฟลเดอร์ด้วยชื่อช่อง (p:<id> / chat) ที่ผู้ใช้เลือกเองผ่านหน้าต่าง Windows · รันคำสั่ง, ตั้งค่า MCP, ให้ AI คุมจอ ต้องกดอนุญาตในหน้าต่าง Windows
const { contextBridge, ipcRenderer } = require('electron');
const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
const outs = new Map(), subs = { changed: new Set(), serve: new Set(), agent: new Set(), tt: new Set(), quick: new Set(), accts: new Set() };
ipcRenderer.on('desk:out', (_, d) => outs.get(d.id)?.(d));
ipcRenderer.on('desk:changed', (_, k) => subs.changed.forEach(f => f(k)));
ipcRenderer.on('desk:serveOut', (_, d) => subs.serve.forEach(f => f(d)));
ipcRenderer.on('desk:agentEv', (_, d) => subs.agent.forEach(f => f(d)));
ipcRenderer.on('desk:ttEv', (_, d) => subs.tt.forEach(f => f(d)));
ipcRenderer.on('desk:quick', () => subs.quick.forEach(f => f()));
ipcRenderer.on('desk:acctsEv', (_, d) => subs.accts.forEach(f => f(d)));
const on = (set, f) => { set.add(f); return () => set.delete(f); };
contextBridge.exposeInMainWorld('astraDesktop', {
  version: () => inv('desk:version'),
  notify: (title, body) => inv('desk:notify', String(title || ''), String(body || '')),
  fs: {
    link: k => inv('desk:link', k), linked: k => inv('desk:linked', k), unlink: k => inv('desk:unlink', k), autoOff: k => inv('desk:autoOff', k),
    scan: k => inv('desk:scan', k), write: (k, files) => inv('desk:write', k, files), remove: (k, p) => inv('desk:remove', k, p),
    rename: (k, a, b) => inv('desk:rename', k, a, b), read: (k, p) => inv('desk:read', k, p), list: (k, p) => inv('desk:list', k, p), open: k => inv('desk:open', k),
    grep: (k, q) => inv('desk:grep', k, String(q)), edit: (k, p, edits) => inv('desk:edit', k, p, edits),
    watch: k => inv('desk:watch', k), unwatch: k => inv('desk:unwatch', k), onChanged: f => on(subs.changed, f),
    // onOut(d): d.out / d.err = ผลระหว่างทาง
    run: async (k, cmd, onOut) => { const id = Math.random().toString(36).slice(2); if (onOut) outs.set(id, onOut); try { return await inv('desk:run', k, String(cmd), id); } finally { outs.delete(id); } },
    kill: () => { for (const id of outs.keys()) inv('desk:kill', id); },
    // dev server เบื้องหลัง: onServe(d) ได้ { k, out | err | port | exit }
    isServer: cmd => inv('desk:isServer', String(cmd)), serve: (k, cmd) => inv('desk:serve', k, String(cmd)), serveStop: k => inv('desk:serveStop', k), serveInfo: k => inv('desk:serveInfo', k), onServe: f => on(subs.serve, f),
    preview: port => inv('desk:preview', port),
  },
  // Agent แบบ Claude Code: run({ sid, text, model, mode, maxRounds, slot, history }) · เหตุการณ์มาทาง onEvent
  setupTool: (tool, key, model) => inv('desk:setupTool', String(tool), String(key), String(model)),
  agent: { needKey: () => inv('desk:agentNeedKey'), setKey: k => inv('desk:agentSetKey', String(k)), clearKey: () => inv('desk:agentClearKey'), run: o => inv('desk:agentRun', o), live: sid => inv('desk:agentLive', String(sid)), stop: sid => inv('desk:agentStop', sid), steer: (sid, t, imgs) => inv('desk:agentSteer', sid, String(t), Array.isArray(imgs) ? imgs.slice(0, 4) : []), undo: (sid, step) => inv('desk:agentUndo', sid, step ?? null), reset: sid => inv('desk:agentReset', sid), commands: k => inv('desk:agentCommands', k), git: (k, action, msg) => inv('desk:agentGit', k, action, msg), answer: (sid, id, t) => inv('desk:agentAnswer', sid, id, String(t)), open: (k, p) => inv('desk:agentOpen', k, String(p)), schedules: () => inv('desk:schedules'), setSchedules: list => inv('desk:setSchedules', list), onEvent: f => on(subs.agent, f) },
  screen: { on: () => inv('desk:screenOn'), off: () => inv('desk:screenOff'), state: () => inv('desk:screenState'), batch: acts => inv('desk:screenBatch', acts) },
  bar: { open: () => inv('desk:barOpen') }, // แถบสั่งงานลอย (Windows)
  plugins: { list: () => inv('desk:plugins'), install: (src, env) => inv('desk:pluginInstall', src, env || {}), remove: n => inv('desk:pluginRemove', String(n)) },
  roblox: { state: () => inv('desk:robloxState'), install: () => inv('desk:robloxInstall') },
  // TikTok Auto (Beta): บัญชีแยกโปรไฟล์ · คิวคลิปจากโฟลเดอร์ · AI แคปชัน/เดาสินค้า · โพสต์ตามเวลา
  tiktok: { state: () => inv('desk:ttState'), models: () => inv('desk:ttModels'), consent: () => inv('desk:ttConsent'), add: label => inv('desk:ttAddAccount', String(label || '')), login: id => inv('desk:ttLogin', id), show: id => inv('desk:ttShow', id), folder: id => inv('desk:ttPickFolder', id), update: (id, p) => inv('desk:ttUpdate', id, p), remove: id => inv('desk:ttRemove', id), importClip: (id, name, data, caption) => inv('desk:ttImport', id, String(name || ''), data, String(caption || '')), run: on => inv('desk:ttRun', !!on), now: id => inv('desk:ttNow', id), onEvent: f => on(subs.tt, f) },
  // ถามด่วน (หน้า /quick ในกล่องลอย): ข้อความที่เลือก · ภาพจอ · วางกลับ · เปิดเป็นแชต
  quick: { ctx: () => inv('desk:quickCtx'), shot: () => inv('desk:quickShot'), size: h => inv('desk:quickSize', +h || 0), close: () => inv('desk:quickClose'), open: id => inv('desk:quickOpen', +id || 0), paste: t => inv('desk:quickPaste', String(t || '')), onShow: f => on(subs.quick, f) },
  // OpenDex ใช้เครื่องนี้: เปิด/ปิดได้จากหน้า /dex (เปิด = หน้าต่างยืนยัน + เลือกโฟลเดอร์ของแอป)
  dex: { state: () => inv('desk:dexState'), setup: on => inv('desk:dexSetup', !!on), slots: n => inv('desk:dexSlots', +n || 0) },
  // บัญชี AI ของลูกค้าเอง (Claude Code, Codex …): ล็อกอินและรันด้วยโปรแกรมของค่ายนั้นในเครื่องนี้ · ทุกคำสั่งตอบกลับเสมอ พลาด = { error }
  accts: { state: () => inv('desk:accts'), add: (prog, label) => inv('desk:acctAdd', String(prog), String(label || '')), login: id => inv('desk:acctLogin', String(id)), key: id => inv('desk:acctKey', String(id)), openProgram: id => inv('desk:acctOpen', String(id)), rename: (id, label) => inv('desk:acctRename', String(id), String(label || '')), remove: id => inv('desk:acctRemove', String(id)), check: id => inv('desk:acctCheck', id == null ? null : String(id)), install: prog => inv('desk:acctInstall', String(prog)), on: f => on(subs.accts, f) },
  mcp: { get: () => inv('desk:mcpGet'), set: t => inv('desk:mcpSet', String(t ?? '')), tools: () => inv('desk:mcpTools'), call: (n, a) => inv('desk:mcpCall', n, a) },
});

// Ctrl+F: แถบค้นหาในหน้า (สร้างในโลกแยกของ preload หน้าเว็บแตะไม่ได้)
ipcRenderer.on('desk:find', () => {
  let bar = document.getElementById('__desk_find');
  if (!bar) {
    bar = document.createElement('div'); bar.id = '__desk_find';
    bar.style.cssText = 'position:fixed;top:10px;right:16px;z-index:2147483647;display:flex;gap:6px;align-items:center;background:#222;border:1px solid #444;border-radius:10px;padding:6px 8px;box-shadow:0 6px 24px rgba(0,0,0,.4);font:13px system-ui,sans-serif';
    const i = document.createElement('input'); i.placeholder = 'ค้นหาในหน้า'; i.style.cssText = 'background:#111;color:#eee;border:1px solid #444;border-radius:6px;padding:5px 8px;width:200px;font:inherit';
    const x = document.createElement('button'); x.textContent = '✕'; x.style.cssText = 'background:none;border:0;color:#aaa;cursor:pointer;font-size:14px';
    const close = () => { ipcRenderer.send('desk:findq', {}); bar.remove(); };
    i.oninput = () => ipcRenderer.send('desk:findq', { text: i.value });
    i.onkeydown = e => { if (e.key === 'Enter') ipcRenderer.send('desk:findq', { text: i.value, next: true, back: e.shiftKey }); if (e.key === 'Escape') close(); };
    x.onclick = close; bar.append(i, x); document.body.append(bar);
  }
  bar.querySelector('input').focus(); bar.querySelector('input').select();
});
