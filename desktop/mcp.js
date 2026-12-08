// Windows: npx/npm เป็นไฟล์ .cmd ที่ spawn ตรงๆ ไม่ได้ (ENOENT) → เรียกผ่าน cmd.exe · ต่อแต่ละตัวไม่เกิน 3 นาที (npx -y ครั้งแรกต้องดาวน์โหลด)
const launch = c => process.platform === 'win32' && /^(npx|npm|pnpm|yarn|bunx|node)$/i.test(c.command) ? { command: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', c.command, ...(c.args || [])] } : { command: c.command, args: c.args || [] };
const within = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ' ช้าเกินไป')), ms))]);
// ลิงก์ MCP ที่รับ: https ที่ไหนก็ได้ · http เฉพาะเครื่องนี้และวงแลน (http ออกเน็ต = key ในลิงก์หรือ header รั่วระหว่างทาง)
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/i;
function mcpUrl(raw) {
  let u; try { u = new URL(String(raw || '').trim()); } catch { return null; }
  return u.protocol === 'https:' || (u.protocol === 'http:' && LOCAL_HOST.test(u.hostname)) ? u.href : null;
}
// MCP ผ่านลิงก์ (Streamable HTTP) เช่น http://localhost:3000/mcp ที่โปรแกรมในเครื่องเปิดไว้ · SDK รุ่นที่ใช้มีแค่ stdio จึงเขียน client เอง แบบเดียวกับฝั่งเว็บ (src/ai.js › mcpRpc)
// shortcut: ไม่รองรับ server แบบ SSE รุ่นเก่า (GET /sse), เพิ่มเมื่อมีผู้ใช้ต้องใช้
function httpClient(c, fetchFn = fetch) {
  const url = mcpUrl(c.url); let sid = null, n = 0;
  const rpc = async (method, params, ms, note) => {
    const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(c.headers || {}) }; if (sid) headers['mcp-session-id'] = sid;
    const id = ++n, r = await fetchFn(url, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', ...(note ? {} : { id }), method, params }), signal: AbortSignal.timeout(ms) });
    sid = r.headers.get('mcp-session-id') || sid;
    if (note) return null;
    if (!r.ok) throw Object.assign(new Error(`MCP ตอบ HTTP ${r.status} ${(await r.text().catch(() => '')).slice(0, 150)}`), { status: r.status });
    let data = null;
    if ((r.headers.get('content-type') || '').includes('text/event-stream')) { // อ่านทีละท่อน: บาง server ไม่ปิดสตรีมหลังตอบ รอจนจบจะค้าง
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (let done = false; !done && !data;) {
        const x = await rd.read(); done = x.done; buf += dec.decode(x.value || new Uint8Array(), { stream: !done });
        const lines = buf.split('\n'); buf = done ? '' : lines.pop();
        for (const l of lines) if (l.startsWith('data:')) try { const o = JSON.parse(l.slice(5)); if (o.id === id) data = o; } catch { /* บรรทัดที่ไม่ใช่ JSON */ }
      }
      rd.cancel().catch(() => {});
    } else data = await r.json().catch(() => null);
    if (!data) throw new Error('MCP ไม่ได้ส่ง JSON-RPC กลับมา');
    if (data.error) throw new Error('MCP error: ' + String(data.error.message || JSON.stringify(data.error)).slice(0, 300));
    return data.result;
  };
  const connect = async () => {
    if (!url) throw new Error('ลิงก์ต้องเป็น https:// หรือ http:// ของเครื่องนี้/วงแลน');
    sid = null; await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'kyber-desktop', version: '0.1.0' } }, 30e3);
    await rpc('notifications/initialized', {}, 10e3, true).catch(() => {});
  };
  return { connect, listTools: p => rpc('tools/list', p || {}, 30e3),
    // โปรแกรมปลายทางเปิดใหม่ = session เดิมใช้ไม่ได้ (404/400) → เริ่ม session ใหม่แล้วเรียกซ้ำครั้งเดียว
    callTool: async p => { try { return await rpc('tools/call', p, CALL_MS); } catch (e) { if (e.status !== 404 && e.status !== 400) throw e; await connect(); return rpc('tools/call', p, CALL_MS); } },
    close: async () => { if (sid) await fetchFn(url, { method: 'DELETE', headers: { ...(c.headers || {}), 'mcp-session-id': sid }, signal: AbortSignal.timeout(5e3) }).catch(() => {}); } };
}
const CALL_MS = 600e3; // เครื่องมือที่ทำงานนาน (เรนเดอร์ Blender, build) · ค่าเริ่มต้นของ SDK คือ 60 วินาทีแล้วตัดทิ้ง
// ต่อ MCP ตามค่าที่ผู้ใช้ตั้ง: รันคำสั่ง ({ "command": "uvx", "args": ["blender-mcp"] }) หรือลิงก์ ({ "url": "http://localhost:3000/mcp", "headers": {…} })
async function startMcp(cfg, log = () => {}) {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  const open = async c => {
    if (c.url) { const h = httpClient(c); await h.connect(); return h; }
    const client = new Client({ name: 'kyber-desktop', version: '0.1.0' }, { capabilities: {} });
    try { await within(client.connect(new StdioClientTransport({ ...launch(c), env: { ...process.env, ...(c.env || {}) } })), 180e3, 'เปิด MCP'); } catch (e) { client.close().catch(() => {}); throw e; } // เปิดไม่ทัน: ปิดโปรเซสที่ค้างไว้ด้วย
    return { listTools: p => client.listTools(p), callTool: p => client.callTool(p, undefined, { timeout: CALL_MS }), close: () => client.close() };
  };
  const tools = [], map = new Map(), servers = [];
  for (const [srv, c] of Object.entries(cfg?.mcpServers || {})) {
    try {
      const s = { c, client: await open(c) }; servers.push(s);
      for (let cursor, page = 0; page < 10; page++) { // server ที่มีเครื่องมือเยอะส่งมาทีละหน้า
        const r = await s.client.listTools(cursor ? { cursor } : undefined);
        for (const t of r.tools || []) {
          let name = `mcp_${srv}_${t.name}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
          for (let i = 2; map.has(name); i++) name = name.slice(0, 61) + '_' + i; // ชื่อยาวถูกตัดแล้วชนกัน: เดิมตัวหลังทับตัวแรก
          map.set(name, { s, name: t.name });
          tools.push({ type: 'function', function: { name, description: `[${srv}] ${t.description || t.name}`.slice(0, 1000), parameters: t.inputSchema || { type: 'object', properties: {} } } });
        }
        if (!(cursor = r.nextCursor)) break;
      }
      log(`ต่อ MCP "${srv}" แล้ว`);
    } catch (e) { log(`ต่อ MCP "${srv}" ไม่ได้: ${e.message === 'fetch failed' ? 'ไม่มีโปรแกรมเปิดรับที่ลิงก์นี้ (เปิดโปรแกรมนั้นก่อน)' : e.message}`); }
  }
  const call = async (name, args) => {
    const m = map.get(name); if (!m) throw new Error('ไม่พบเครื่องมือ ' + name);
    const run = () => m.s.client.callTool({ name: m.name, arguments: args });
    let r; try { r = await run(); } catch (e) { // โปรแกรม MCP ปิดตัวไปกลางทาง: เปิดใหม่แล้วเรียกซ้ำครั้งเดียว (เดิมใช้ไม่ได้จนกว่าจะบันทึกค่าใหม่)
      if (m.s.c.url || !/not connected|connection closed|EPIPE/i.test(e.message)) throw e;
      await m.s.client.close().catch(() => {}); m.s.client = await open(m.s.c); r = await run();
    }
    const text = (r.content || []).filter(x => x.type !== 'image').map(x => x.text ?? JSON.stringify(x)).join('\n');
    const images = (r.content || []).filter(x => x.type === 'image' && x.data).map(x => `data:${x.mimeType || 'image/png'};base64,${x.data}`);
    return { text: (r.isError ? 'Error: ' : '') + text, images };
  };
  const close = async () => { for (const s of servers) await Promise.resolve(s.client.close()).catch(() => {}); };
  return { tools, call, has: n => map.has(n), close };
}
// บรรทัดที่โชว์ให้ผู้ใช้ยืนยันก่อนบันทึก · ค่าที่ไม่ใช่ทั้งคำสั่งและลิงก์ = error (เดิมบันทึกได้แล้วโชว์ "undefined")
function describe(name, c) {
  if (c?.url) { if (!mcpUrl(c.url)) throw new Error(`MCP "${name}": ลิงก์ต้องเป็น https:// หรือ http:// ของเครื่องนี้/วงแลน`); return `เชื่อมต่อ ${c.url}${Object.keys(c.headers || {}).length ? ' (ส่ง header: ' + Object.keys(c.headers).join(', ') + ')' : ''}`; }
  if (typeof c?.command !== 'string' || !c.command.trim()) throw new Error(`MCP "${name}": ต้องมี command หรือ url`);
  return `${c.command} ${(c.args || []).join(' ')}`;
}
module.exports = { startMcp, launch, mcpUrl, httpClient, describe };
