// Claude Code จำลอง: auth status/logout · /usage · งานหนึ่งงานแบบ stream-json ที่ถามอนุญาตผ่านเครื่องมือ MCP จริง
'use strict';
const fs = require('fs'), path = require('path'), { S, args, note, input, out } = require('./said');
const arg = n => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
(async () => {
  if (args[0] === 'auth') { note({}); if (args[1] === 'status') { out({ loggedIn: S.in !== false, authMethod: S.in === false ? 'none' : 'claude.ai' }); process.exit(S.in === false ? 1 : 0); } process.exit(0); }
  const text = await input(); if (text.trim() === '/usage') { note({ usage: 1 }); out({ type: 'system', subtype: 'init' }); out({ type: 'assistant', message: { content: [{ type: 'text', text: 'usage' }] }, ...(S.usage ? { usage_report: { rate_limits: { limits: S.usage } } } : {}) }); return out({ type: 'result', subtype: 'success', is_error: false, result: 'usage' }); }
  note({ text }); out({ type: 'system', subtype: 'init', cwd: process.cwd() }); let id = 0; const srv = JSON.parse(fs.readFileSync(arg('--mcp-config'), 'utf8')).mcpServers.kyber, gate = arg('--permission-prompt-tool').split('__').pop();
  const rpc = async (method, params, note2) => { const r = await fetch(srv.url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...srv.headers }, body: JSON.stringify({ jsonrpc: '2.0', ...(note2 ? {} : { id: ++id }), method, params }) }); return note2 ? r.status : (await r.json()).result; };
  if (S.key) { const r = await fetch(srv.url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer wrong' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' }); out({ type: 'system', subtype: 'x', wrongKey: r.status }); note({ wrongKey: r.status }); }
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } }); await rpc('notifications/initialized', {}, true); if (!(await rpc('tools/list', {})).tools.some(t => t.name === gate)) process.exit(9);
  for (const [name, inp, ask] of S.acts || []) {
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't' + id, name, input: inp }] } }); let v = { behavior: 'allow' }; if (ask) v = JSON.parse((await rpc('tools/call', { name: gate, arguments: { tool_name: name, input: inp, tool_use_id: 't' + id } })).content[0].text); note({ act: name, ...v });
    if (v.behavior === 'allow' && name === 'Bash' && inp.makes) fs.writeFileSync(inp.makes, 'made by a command\n'); // คำสั่งแก้ไฟล์เอง ไม่มีเหตุการณ์แก้ไฟล์ให้เห็น
    if (v.behavior === 'allow' && name === 'Write') { fs.mkdirSync(path.dirname(path.resolve(inp.file_path)), { recursive: true }); fs.writeFileSync(inp.file_path, inp.content); } out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't' + id, content: v.message || 'ok' }] } });
  }
  if (S.hang) { out({ type: 'assistant', message: { content: [{ type: 'text', text: 'Working on it' }] } }); return setInterval(() => {}, 1000); }
  if (S.event) out({ type: 'rate_limit_event', rate_limit_info: S.event });
  if (S.error) { out({ type: 'assistant', error: S.error, message: { content: [{ type: 'text', text: S.final }] }, ...(S.limit ? { usage_limit: S.limit } : {}) }); out({ type: 'result', subtype: 'success', is_error: true, result: S.final }); return process.exit(1); }
  out({ type: 'assistant', message: { content: [{ type: 'text', text: S.final ?? 'Done.' }] } }); out({ type: 'result', subtype: 'success', is_error: false, result: S.final ?? 'Done.' });
})();
