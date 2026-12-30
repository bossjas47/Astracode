// GET /v1/agent/prompts: ชิ้นข้อความระบบของ Agent ที่แก้จากหลังบ้าน ไปถึงแอปคอม เทอร์มินัล และเครื่องคลาวด์
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEnv, sha } from './helpers.mjs';
import { PIECES, pieceOf } from '../src/layers.js';
const req = createRequire(import.meta.url), { promptSync } = req('../../desktop/promptsync.js'), { agentSystem } = req('../../desktop/agenttools.js');

const PATH = '/v1/agent/prompts', EDITS = {
  'place.agent.team': { text: '- Work alone on this one.', at: 5, was: 'abc' }, 'place.agent.craft': { off: 1, at: 6 }, 'core.reader': { text: 'Readers: edited.', at: 7 }, // ชิ้นหลังใช้ร่วมกับหน้าแชต
  'core.reader@uncen': { text: 'Readers of the other line.', at: 8 }, 'place.chat.draw': { text: 'chat only', at: 9 }, 'gone.piece': { text: 'x', at: 1 }, 'core.hard': { off: 1, at: 2 }, 'core.hard@uncen': { off: 1, at: 2 },
};
/** เว็บหนึ่งชุดที่แก้ข้อความไว้แล้ว + ลูกค้าหนึ่งคนที่มี key แต่ไม่มีแพลนและเครดิต */
async function world({ edits, uncen } = {}) {
  const t = await makeEnv(), u = await t.user(), key = 'sk-astra-' + Math.random().toString(36).slice(2, 14), put = (k, v) => t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now());
  if (edits) put('prompt_edits', JSON.stringify(edits)); if (uncen) put('uncen_layers', '1');
  const auth = { authorization: 'Bearer ' + key }; return { t, u, key, get: (headers = {}) => t.call(PATH, { headers: { ...auth, ...headers } }) };
}

test('agent prompts: a key is needed, plan and credit are not', async () => {
  const w = await world(); assert.equal((await w.t.call(PATH)).status, 401); assert.equal((await w.t.call(PATH, { headers: { authorization: 'Bearer sk-astra-wrong' } })).status, 401);
  const r = await w.get(); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { v: 1, uncen: false, edits: {} }, 'nothing edited: nothing to send');
  w.t.DB.raw.prepare('UPDATE users SET banned=1 WHERE id=?').run(w.u.id); assert.equal((await w.get()).status, 401);
});

test('agent prompts: only edited pieces the agent uses, never a locked one, Uncen texts only with the switch on', async () => {
  assert.ok(pieceOf('core.hard').lock && pieceOf('core.reader').u); assert.ok(!pieceOf('place.chat.draw').at.includes('agent'));
  const off = await (await (await world({ edits: EDITS })).get()).json();
  assert.deepEqual(off, { v: 1, uncen: false, edits: { 'place.agent.team': { text: '- Work alone on this one.' }, 'place.agent.craft': { off: 1 }, 'core.reader': { text: 'Readers: edited.' } } });
  const on = await (await (await world({ edits: EDITS, uncen: true })).get()).json(); assert.equal(on.uncen, true);
  assert.deepEqual(on.edits, { ...off.edits, 'core.reader@uncen': { text: 'Readers of the other line.' } });
});

test('agent prompts: the same answer is not sent twice (etag, also after compression adds W/)', async () => {
  const w = await world({ edits: EDITS }), tag = (await w.get()).headers.get('etag'); assert.match(tag, /^"[0-9a-f]{24}"$/);
  for (const h of [tag, 'W/' + tag]) { const r = await w.get({ 'if-none-match': h }); assert.equal(r.status, 304); assert.equal(await r.text(), ''); assert.equal(r.headers.get('etag'), tag); }
  assert.equal((await w.get({ 'if-none-match': '"other"' })).status, 200); assert.notEqual((await (await world()).get()).headers.get('etag'), tag);
});

test('agent prompts: the loader of the app reads this answer, and the text of the agent follows it', async () => {
  const load = async o => { const w = await world(o); return promptSync({ site: 'https://t.test', key: w.key, fetchImpl: (url, x) => w.t.call(new URL(url).pathname, { headers: x.headers }) })(); };
  const sys = (model, prompts) => agentSystem({ root: '/p', os: 'x', rules: '', model, prompts }), P = await load({ edits: EDITS }), s = sys('claude-opus-5.6', P);
  assert.match(s, /- Work alone on this one\./); assert.match(s, /Readers: edited\./); assert.doesNotMatch(s, /helpers \(task\)|Craft: UI/);
  assert.equal(sys('deepseek-uncen-1214', P), sys('deepseek-uncen-1214', null), 'switch off: the Uncen text is the old one, letter by letter');
  const u = sys('deepseek-uncen-1214', await load({ edits: EDITS, uncen: true })); assert.match(u, /Readers of the other line\./); assert.ok(u.includes(pieceOf('core.hard').u));
});

test('agent prompts: every piece of the agent can be edited and still reach the app', async () => {
  const mine = PIECES.filter(p => p.at.includes('agent') && !p.lock && p.t), edits = Object.fromEntries(mine.map(p => [p.id, { text: 'E:' + p.id + (p.v || []).map(v => ` {{${v}}}`).join('') }]));
  const w = await world({ edits }), got = await promptSync({ site: 'https://t.test', key: w.key, fetchImpl: (url, x) => w.t.call(new URL(url).pathname, { headers: x.headers }) })();
  assert.equal(Object.keys(got.edits).length, mine.length); const s = agentSystem({ root: '/p', os: 'x', rules: '', model: 'claude-opus-5.6', prompts: got }); assert.match(s, /E:place\.agent\.where \/p x/); assert.doesNotMatch(s, /- Look before you change/);
});

test('agent prompts: a job on the cloud machine gets the edited text, an Uncen job keeps the old one', { timeout: 60e3 }, async () => {
  const seen = [], asked = [], here = p => fileURLToPath(new URL(p, import.meta.url)), listen = s => new Promise(ok => s.listen(0, '127.0.0.1', () => ok(s.address().port)));
  const site = createServer((q, res) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => {
    if (q.url === PATH) { asked.push(q.headers.authorization); return res.end(JSON.stringify({ v: 1, uncen: false, edits: { 'place.agent.craft': { text: '- Craft: edited.' } } })); }
    if (q.url === '/v1/chat/completions') { seen.push(JSON.parse(b)); res.writeHead(200, { 'content-type': 'text/event-stream' }); return res.end('data: {"choices":[{"delta":{"content":"เสร็จแล้ว"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'); }
    res.writeHead(404); res.end('{}');
  }); }), at = await listen(site), free = createServer(), port = await listen(free); await new Promise(ok => free.close(ok));
  const work = mkdtempSync(join(tmpdir(), 'kybox-')), box = spawn(process.execPath, [here('../container/server.js')], { env: { ...process.env, PORT: String(port), WORK: join(work, 'job'), AGENT_LIB: here('../../desktop'), NODE_OPTIONS: '', NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((ok, no) => { box.stdout.on('data', d => String(d).includes('ready') && ok()); box.on('exit', c => no(new Error('exit ' + c))); });
    const job = async (model, key) => {
      const n = seen.length, u = 'http://127.0.0.1:' + port, r = await fetch(u + '/run', { method: 'POST', body: JSON.stringify({ site: 'http://127.0.0.1:' + at, key, model, prompt: 'สวัสดี', files: [{ path: 'a.js', content: '1' }] }) }); assert.equal(r.status, 200);
      for (let i = 0; i < 200 && (await (await fetch(u + '/events?from=0')).json()).status === 'running'; i++) await new Promise(ok => setTimeout(ok, 50));
      return seen[n].messages[0].content;
    };
    const s = await job('claude-opus-5.6', 'k1'); assert.match(s, /cloud machine of Kyber/); assert.match(s, /- Craft: edited\./); assert.match(s, /saved back to the user's project/); assert.doesNotMatch(s, /coding discipline|\(task\)|Desktop app|\{\{/);
    const o = await job('deepseek-uncen-1214', 'k2'); assert.match(o, /coding discipline \(follow on every coding task\)[\s\S]*coding \(coding discipline/); assert.match(o, /Model note/); assert.doesNotMatch(o, /cloud machine of Kyber|edited/);
    assert.deepEqual(asked, ['Bearer k1'], 'two jobs within ten minutes ask once');
  } finally { box.removeAllListeners('exit'); box.kill('SIGKILL'); site.closeAllConnections(); site.close(); rmSync(work, { recursive: true, force: true }); }
});
