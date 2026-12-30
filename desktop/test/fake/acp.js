// โปรแกรมจำลองที่พูด Agent Client Protocol (Grok, Kimi, Copilot …) · grok usage --json
'use strict';
const fs = require('fs'), path = require('path'), { S, args, note, out } = require('./said');
if (args[0] === 'usage') { note({}); out(S.usage || { status: 'error' }); process.exit(0); }
if (args[0] === 'logout' || args[0] === 'login') { note({}); process.exit(0); }
let buf = '', n = 0; const wait = new Map(), send = m => out({ jsonrpc: '2.0', ...m }), ask = (method, params) => new Promise(ok => { const id = 'p' + ++n; wait.set(id, ok); send({ id, method, params }); });
process.stdin.setEncoding('utf8'); process.stdin.on('data', d => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0;) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l.trim()) on(JSON.parse(l)); } }); process.stdin.on('end', () => process.exit(0));
let cwd = '', cancelled = null; const up = update => send({ method: 'session/update', params: { sessionId: 's1', update } }), say = t => { for (const p of t.match(/[\s\S]{1,7}/g) || []) up({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: p } }); };
async function on(m) {
  if (m.method === undefined) { wait.get(m.id)?.(m.result); return; }
  if (m.method === 'initialize') return send({ id: m.id, result: { protocolVersion: 1, agentCapabilities: {}, authMethods: [] } });
  if (m.method === 'session/new') { note({ acp: 1 }); if (S.in === false) return send({ id: m.id, error: { code: -32000, message: 'Authentication required' } }); cwd = m.params.cwd; return send({ id: m.id, result: { sessionId: 's1' } }); }
  if (m.method === 'session/cancel') { note({ cancel: 1 }); cancelled?.(); return; }
  if (m.method !== 'session/prompt') return send({ id: m.id, error: { code: -32601, message: 'no' } });
  note({ text: m.params.prompt[0].text }); let c = 0;
  for (const a of S.acts || []) {
    const toolCallId = 't' + ++c, call = { toolCallId, title: a.title || a.kind, kind: a.kind, status: 'pending', ...(a.path ? { locations: [{ path: path.resolve(cwd, a.path) }] } : {}), ...(a.command ? { rawInput: { command: a.command } } : {}) }; if (a.say) say(a.say); up({ sessionUpdate: 'tool_call', ...call }); let yes = true;
    if (a.ask) { const r = await ask('session/request_permission', { sessionId: 's1', toolCall: call, options: [{ optionId: 'always', kind: 'allow_always', name: 'Always' }, { optionId: 'yes', kind: 'allow_once', name: 'Yes' }, { optionId: 'no', kind: 'reject_once', name: 'No' }] }); note({ act: a.kind, got: r.outcome.optionId || r.outcome.outcome }); yes = r.outcome.optionId === 'yes'; }
    if (yes && a.content != null) fs.writeFileSync(path.resolve(cwd, a.path), a.content); up({ sessionUpdate: 'tool_call_update', toolCallId, status: yes ? 'completed' : 'failed', ...(yes && a.content != null ? { content: [{ type: 'diff', path: path.resolve(cwd, a.path), oldText: null, newText: a.content }] } : {}) });
  }
  if (S.hang) { say('Working on it'); await new Promise(ok => { cancelled = ok; }); return send({ id: m.id, result: { stopReason: 'cancelled' } }); }
  if (S.failed) return send({ id: m.id, error: { code: S.code || -32603, message: S.failed } });
  say(S.final ?? 'Done.'); send({ id: m.id, result: { stopReason: S.stop || 'end_turn' } });
}
