// Codex จำลอง: login status/--with-api-key/logout · exec --json · ไฟล์ประวัติงานที่มีลิมิต
'use strict';
const fs = require('fs'), path = require('path'), { S, args, note, input, out } = require('./said');
(async () => {
  if (args[0] === 'login' && args[1] === 'status') { note({}); process.stderr.write(S.in === false ? 'Not logged in\n' : 'Logged in using ChatGPT\n'); process.exit(S.in === false ? 1 : 0); }
  if (args[0] === 'login' && args[1] === '--with-api-key') { const k = (await input()).trim(); note({ got: k.length }); if (k.includes('bad')) { process.stderr.write(`Error: the key ${k} was refused\n`); process.exit(1); } process.exit(0); }
  if (args[0] !== 'exec') { note({}); process.exit(0); }
  const text = await input(); note({ text }); process.stderr.write('WARNING: something harmless\n'); out({ type: 'thread.started', thread_id: 'x' }); out({ type: 'turn.started' });
  for (const [cmd, f, content] of S.acts || []) { if (cmd) { out({ type: 'item.started', item: { id: 'c', type: 'command_execution', command: `/bin/bash -lc '${cmd}'`, status: 'in_progress' } }); out({ type: 'item.completed', item: { id: 'c', type: 'command_execution', command: cmd, exit_code: 0, status: 'completed' } }); } if (f) { fs.writeFileSync(path.resolve(f), content); out({ type: 'item.completed', item: { id: 'f', type: 'file_change', changes: [{ path: path.resolve(f), kind: 'add' }], status: 'completed' } }); } }
  if (S.rate) { const d = path.join(process.env.CODEX_HOME, 'sessions', '2026', '12', '30'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `rollout-${Date.now()}.jsonl`), JSON.stringify({ type: 'event_msg', payload: { type: 'token_count', rate_limits: S.rate } }) + '\n'); }
  if (S.failed) { out({ type: 'error', message: S.failed }); out({ type: 'turn.failed', error: { message: S.failed } }); return process.exit(1); }
  out({ type: 'item.completed', item: { id: 'm', type: 'agent_message', text: S.final ?? 'Done.' } }); out({ type: 'turn.completed', usage: {} });
})();
