// บัญชี AI ของลูกค้าใน OpenDex (public/dexaccts.js): เวลา ลิมิต การจัดกลุ่ม ข้อความยินยอม และปุ่มของงานที่หยุดรอ ต้องบอกตรงกับข้อมูลที่แอปและเซิร์ฟเวอร์ส่งมา
process.env.TZ = 'Asia/Bangkok';
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../public/dexaccts.js', import.meta.url), 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const load = th => vm.runInContext(src + '\nDXA', vm.createContext({ L4: (a, b) => th ? a : b, esc }));
const EN = load(false), TH = load(true), plain = x => JSON.parse(JSON.stringify(x));
const MIN = 6e4, H = 60 * MIN, DAY = 24 * H, now = Date.parse('2030-06-04T14:35:00+07:00'); // วันอังคาร
const NAMES = { claude: ['Claude Code', 'Anthropic'], codex: ['Codex', 'OpenAI'], gemini: ['Gemini CLI', 'Google'], anti: ['Antigravity CLI', 'Google'], qwen: ['Qwen Code', 'Alibaba'], copilot: ['Copilot CLI', 'GitHub'], opencode: ['OpenCode', 'OpenCode'] };
const progs = Object.entries(NAMES).map(([id, [name, by]]) => ({ id, name, by, one: id === 'anti', has: id !== 'qwen', install: 'npm install -g ' + id }));
const win = (k, used, inMs, name) => ({ k, used, reset: inMs == null ? null : now + inMs, ...(name ? { name } : {}) });
const acc = (id, prog, label, o = {}) => ({ id, prog, name: NAMES[prog][0], by: NAMES[prog][1], label, st: 'in', busy: false, lim: [], at: now - 3 * MIN, tells: true, rest: null, one: prog === 'anti', here: true, dexes: [], ...o });
const btn = (act, icon, text = '', cls = '', title = '') => `<button class="${cls}" data-act="${act}" title="${esc(title)}">${text}</button>`;
const o = { btn, icon: n => `<svg data-i="${n}"></svg>`, face: d => `<i>${d.id}</i>`, signing: () => false, pcs: 1, now, who: 'Dex' };
// ข้อความที่คนอ่าน: เติมเวลาให้ครบเหมือน tick() แล้วตัดแท็ก
const seen = (X, html) => html.replace(/<time [^>]*data-aa="(\w+)" data-t="(\d+)"><\/time>/g, (_, k, t) => k === 'in' ? X.span(+t - now) : k === 'at' ? X.clock(+t, now) : X.ago(+t, now)).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const acts = html => [...html.matchAll(/data-act="([^"]*)"/g)].map(m => m[1]);

test('time left, clock time and time ago, in both languages', () => {
  const T = [[6 * DAY + 15 * H, '6 d 15 h', '6 วัน 15 ชม.'], [2 * DAY, '2 d', '2 วัน'], [2 * DAY + 5 * MIN, '2 d', '2 วัน'], [H + 58 * MIN, '1 h 58 m', '1 ชม. 58 นาที'], [3 * H, '3 h', '3 ชม.'], [61e3, '2 min', '2 นาที'], [1, '1 min', '1 นาที'], [-5, '1 min', '1 นาที']];
  for (const [ms, en, th] of T) { assert.equal(EN.span(ms), en); assert.equal(TH.span(ms), th); }
  const at = s => Date.parse(s + '+07:00'), C = [['2030-06-04T22:05:00', '22:05', '22:05'], ['2030-06-05T00:07:00', 'Wed 00:07', 'พ. 00:07'], ['2030-06-10T07:07:00', 'Mon 07:07', 'จ. 07:07'], ['2030-06-11T07:07:00', '11 Jun 07:07', '11 มิ.ย. 07:07'], ['2030-06-03T09:00:00', '3 Jun 09:00', '3 มิ.ย. 09:00'], ['2031-01-12T07:07:00', '12 Jan 07:07', '12 ม.ค. 07:07']];
  for (const [t, en, th] of C) { assert.equal(EN.clock(at(t), now), en); assert.equal(TH.clock(at(t), now), th); }
  const A = [[20e3, 'just now', 'เมื่อสักครู่'], [3 * MIN, '3 min ago', '3 นาทีที่แล้ว'], [5 * H, '5 h ago', '5 ชม. ที่แล้ว'], [3 * DAY, '3 d ago', '3 วันที่แล้ว'], [-9e3, 'just now', 'เมื่อสักครู่']];
  for (const [ms, en, th] of A) { assert.equal(EN.ago(now - ms, now), en); assert.equal(TH.ago(now - ms, now), th); }
});
test('the clock ticks without a repaint, and says when a waited-for time has passed', () => {
  const el = (k, t) => ({ dataset: { aa: k, t: String(t) }, textContent: '', set: 0 }), a = el('in', now + 2 * MIN), b = el('at', now + 2 * MIN), c = el('ago', now - MIN), root = { querySelectorAll: () => [a, b, c] };
  assert.equal(EN.tick(root, now), false); assert.deepEqual([a, b, c].map(e => e.textContent), ['2 min', '14:37', '1 min ago']);
  assert.equal(EN.tick(root, now + MIN), false); assert.deepEqual([a, b, c].map(e => e.textContent), ['1 min', '14:37', '2 min ago']);
  assert.equal(EN.tick(root, now + 2 * MIN), true, 'the wait is over: draw again'); assert.equal(EN.tick(null, now), false);
});
test('what is left: never 0% while something is left, never 100% after the first use', () => {
  assert.deepEqual([0, .2, 9, 50.4, 99.7, 100, 130, -4, null].map(EN.leftOf), [100, 99, 91, 50, 1, 0, 0, 100, 100]);
  assert.deepEqual([0, 1, 20, 21, 100].map(EN.level), ['none', 'low', 'low', 'ok', 'ok']);
});
test('the short window is the ring, longer ones are bars from short to long', () => {
  const w = a => { const { ring, bars } = EN.windows(a, now); return [ring && EN.winName(ring) + ' ' + ring.left, bars.map(b => EN.winName(b) + ' ' + b.left)]; };
  assert.deepEqual(w(acc('a', 'claude', 'x', { lim: [win('month', 10, DAY), win('week', 3, 6 * DAY), win('5h', 9, H)] })), ['5 hours 91', ['Weekly 97', 'Monthly 90']]);
  assert.deepEqual(w(acc('a', 'gemini', 'x', { lim: [win('day', 40, H, 'Pro'), win('day', 70, H, 'Flash'), win('week', 1, DAY)] })), ['Daily · Flash 30', ['Daily · Pro 60', 'Weekly 99']], 'one limit per model: the ring is the one with the least left');
  assert.deepEqual(w(acc('a', 'claude', 'x', { lim: [win('5h', 80, H, 'Opus'), win('5h', 20, H), win('week', 20, DAY)] })), ['5 hours 80', ['5 hours · Opus 20', 'Weekly 80']], 'the limit of the whole account comes first');
  assert.deepEqual(w(acc('a', 'copilot', 'x', { lim: [win('month', 25, 9 * DAY)] })), [null, ['Monthly 75']], 'no short window: no ring');
  assert.deepEqual(w(acc('a', 'codex', 'x', { lim: [win('5h', 100, -MIN), { k: 'strange', used: 5, reset: null }, { k: 'week', used: 'x' }, null] })), ['5 hours 100', ['Limit 95']], 'a window whose reset has passed is full again');
});
test('limit reached: when it is back, and whether the company said so', () => {
  const f = x => plain(EN.full(acc('a', 'claude', 'x', x), now));
  assert.deepEqual(f({ lim: [win('5h', 100, H), win('week', 100, DAY)] }), { until: now + DAY, known: true }, 'both windows are full: the later one counts');
  assert.deepEqual(f({ lim: [win('5h', 100, null)] }), { until: null, known: false }); assert.equal(f({ lim: [win('5h', 100, -1)] }), null); assert.equal(f({ lim: [win('week', 100, DAY, 'Opus')] }), null, 'the limit of one model does not stop the account');
  assert.deepEqual(f({ rest: { until: now + 9 * MIN, known: false } }), { until: now + 9 * MIN, known: false }); assert.equal(f({ rest: { until: now - 1, known: true } }), null);
  const st = x => EN.state(acc('a', 'claude', 'x', x), now);
  assert.deepEqual([st({}), st({ st: 'out', lim: [win('5h', 100, H)] }), st({ st: 'missing' }), st({ lim: [win('5h', 100, H)] }), st({ st: 'unknown', busy: true }), st({ st: 'unknown' })], ['in', 'out', 'missing', 'full', 'check', 'ask']);
});
test('accounts of one company sit together, in the order of the app, and 2 comes before 10', () => {
  const list = [acc('1', 'codex', 'Client 10'), acc('2', 'anti', 'Main'), acc('3', 'claude', 'Work'), acc('4', 'codex', 'Client 2'), acc('5', 'gemini', 'Home'), acc('6', 'claude', 'Home')];
  assert.deepEqual(plain(EN.groups(list, progs)).map(g => [g.by, g.list.map(a => a.id).join('')]), [['Anthropic', '63'], ['OpenAI', '41'], ['Google', '52']]);
  assert.deepEqual(plain(EN.count([...list, acc('7', 'qwen', 'x', { st: 'missing' }), acc('8', 'qwen', 'y', { st: 'unknown' }), acc('9', 'codex', 'z', { lim: [win('5h', 100, H)] })], now)), { all: 9, in: 6, full: 1, out: 2 });
});
test('the app on this computer knows better than the server, and a removed account is gone at once', () => {
  const server = { agreed: { Anthropic: 5 }, list: [{ ...acc('1', 'claude', 'Old name'), here: undefined, pc: 'studio', online: false, dexes: [{ id: 3, name: 'Repo' }] }, { ...acc('2', 'codex', 'Laptop'), here: undefined, pc: 'laptop', online: true }] };
  const m = plain(EN.merge(server, { pc: 'studio', list: [acc('1', 'claude', 'New name'), acc('3', 'codex', 'Fresh'), acc('4', 'codex', 'Just removed')].map(({ dexes, here, ...a }) => a) }, new Set(['2', '4'])));
  assert.deepEqual(m.map(a => [a.id, a.label, a.pc, !!a.here, a.online, a.agreed, a.dexes.length]), [['1', 'New name', 'studio', true, true, true, 1], ['3', 'Fresh', 'studio', true, true, false, 0]]);
  assert.equal(EN.pcs(EN.merge(server, null)), 2); assert.equal(EN.merge(null, null).length, 0);
});
test('names: program and label, never twice, never empty', () => {
  assert.deepEqual([acc('1', 'claude', 'Work'), acc('1', 'claude', ''), acc('1', 'claude', 'Claude Code 2'), { id: '1', label: 'Work' }, { id: '1' }, null].map(EN.title), ['Claude Code · Work', 'Claude Code', 'Claude Code 2', 'Work', 'AI account', '']);
  assert.match(EN.card(acc('1', 'claude', '<b>x</b>"'), now, o), /&lt;b&gt;x&lt;\/b&gt;/); assert.doesNotMatch(EN.card(acc('1', 'claude', '<b>x</b>"'), now, o), /<b>x<\/b>/);
});
test('a card says what is left, when it is back, and what to press', () => {
  const say = (X, a, p = o) => seen(X, X.card(a, now, p)), full = acc('1', 'codex', 'Work', { lim: [win('5h', 100, 2 * H), win('week', 61, 3 * DAY)], dexes: [{ id: 1, name: 'Repo' }, { id: 2, name: 'Site' }, { id: 3, name: 'Shop' }] });
  assert.equal(say(EN, full), 'Codex Work Limit reached · back 16:35 (in 2 h) 0 % left 5 hours resets in 2 h 16:35 Weekly 39% left resets in 3 d Fri 14:35 Checked 3 min ago 1 2 3 Repo, Site +1');
  assert.match(say(TH, full), /^Codex Work ลิมิตเต็ม · กลับมา 16:35 \(อีก 2 ชม\.\) 0 % เหลือ 5 ชั่วโมง รีเซ็ตใน 2 ชม\. 16:35 รายสัปดาห์ เหลือ 39%/);
  assert.match(say(EN, acc('1', 'copilot', 'x', { tells: false })), /This company does not report limits/); assert.match(say(EN, acc('1', 'codex', 'x', { tells: false })), /after its first job/); assert.match(say(EN, acc('1', 'claude', 'x')), /No limit numbers yet/);
  const a = x => acts(EN.card(x, now, o)); assert.deepEqual(a(acc('1', 'claude', 'x', { st: 'out' })), ['aacheck:1', 'aamenu:1', 'aalogin:1']); assert.deepEqual(a(acc('1', 'claude', 'x', { st: 'missing' })), ['aacheck:1', 'aamenu:1', 'aainstall:claude']); assert.deepEqual(a(acc('1', 'claude', 'x')), ['aacheck:1', 'aamenu:1']);
  assert.deepEqual(a(acc('1', 'claude', 'x', { st: 'out', here: false, online: false })), ['aamenu:1'], 'another computer that is off: nothing to press'); assert.match(say(EN, acc('1', 'claude', 'x', { st: 'out', here: false })), /Sign in from the Kyber app on that computer/);
  assert.match(say(EN, acc('1', 'claude', 'x', { st: 'out' }), { ...o, signing: () => true }), /Waiting for you to finish in the window Open the window again/);
  assert.match(say(EN, acc('1', 'claude', 'x', { pc: 'studio' }), { ...o, pcs: 2 }), /· studio$/); assert.doesNotMatch(say(EN, acc('1', 'claude', 'x', { pc: 'studio' })), /studio/);
});
test('the ring and the bar have one point for each per cent', () => {
  const on = (html, cls) => [...html.slice(html.indexOf(cls)).split('</svg>')[0].matchAll(/class="on" stroke-dasharray="([^"]*)"/g)].reduce((n, m) => n + (m[1].trim().split(' ').length - 2) / 2, 0);
  for (const used of [0, 9, 50, 87, 99.9, 100]) { const left = EN.leftOf(used), h = EN.card(acc('1', 'claude', 'x', { lim: [win('5h', used, H), win('week', used, DAY)] }), now, o); assert.equal(on(h, 'aaDial'), left); assert.equal(on(h, 'aaBar'), left); assert.match(h, new RegExp(`aria-label="5 hours: ${left}% left"`)); }
});
test('the page: where accounts are added when this is not the app', () => {
  const v = { list: [], progs, desktop: null, here: false }, say = x => seen(EN, EN.page({ ...v, ...x }, now, o)), mine = [acc('1', 'claude', 'Work', { here: false })];
  assert.match(say({}), /Accounts are added in the Kyber app on your computer .* Get the desktop app/); assert.doesNotMatch(say({ phone: true }), /Get the desktop app/);
  assert.match(say({ desktop: { ok: false, online: true, pc: 'studio' } }), /needs an update The Kyber app on studio/); assert.match(say({ old: true }), /This version of the app has no AI accounts yet/);
  assert.match(say({ desktop: { ok: true, online: false, pc: 'studio', seen: now - 2 * H }, list: mine }), /is not running The Kyber app on studio was last seen 2 h ago ?\. The numbers below are from then/);
  assert.match(say({ desktop: { ok: true, online: true, pc: 'studio' }, list: mine }), /Read from the Kyber app on studio/); assert.doesNotMatch(EN.page({ ...v, list: mine, desktop: { ok: true, online: true } }, now, o), /aaadd|aacheck:"/, 'nothing to add from here');
  assert.match(say({ here: true }), /Choose a program to add Claude Code Anthropic Installed/); assert.match(say({ err: 'No network' }), /Could not load the accounts No network Try again/); assert.match(say({ loading: true }), /Loading…$/);
});
test('many accounts: filters with counts, and one heading for each company', () => {
  const list = Array.from({ length: 25 }, (_, i) => acc('id' + i, ['claude', 'codex', 'gemini'][i % 3], 'Client ' + i, i % 5 === 4 ? { st: 'out' } : i % 7 === 1 ? { lim: [win('5h', 100, H)] } : {})), v = { list, progs, here: true }, h = EN.page(v, now, o);
  assert.deepEqual(acts(h).filter(a => a.startsWith('aashow')), ['aashow:all', 'aashow:in', 'aashow:full', 'aashow:out']); assert.equal((h.match(/<li class="aaIt card"/g) || []).length, 25); assert.match(seen(EN, h), /All 25 Ready 16 Limit reached 4 Not ready 5 Anthropic 9 /);
  const n = f => (EN.page({ ...v, filter: f }, now, o).match(/<li class="aaIt card"/g) || []).length; assert.deepEqual([n('in'), n('full'), n('out')], [16, 4, 5]);
  assert.doesNotMatch(EN.page({ ...v, list: list.slice(0, 6) }, now, o), /aashow/, 'six cards need no filter'); assert.match(seen(EN, EN.page({ ...v, list: Array.from({ length: 8 }, (_, i) => acc('x' + i, 'claude', 'n' + i)), filter: 'out' }, now, o)), /No accounts in this group/);
});
test('consent: the ban risk first, then the rule of that company, in both languages', () => {
  for (const by of ['Anthropic', 'OpenAI', 'Google', 'GitHub', 'Alibaba', 'Moonshot AI']) for (const X of [EN, TH]) {
    const c = X.consent(by), t = seen(X, X.terms(by)); assert.ok(t.startsWith(c.risk), by); assert.match(c.risk, X === EN ? /can limit or ban this account.*cannot get it back/ : /จำกัดหรือระงับบัญชีนี้.*กู้คืนให้ไม่ได้/); assert.match(t, X === EN ? /you are responsible/ : /คุณเป็นผู้รับผิดชอบ/); assert.match(t, X === EN ? /does not see your password/ : /ไม่เห็นรหัสผ่าน/); assert.ok(c.rule.length > 20);
  }
  assert.match(EN.consent('OpenAI').rule, /API key does not have this rule/); assert.match(EN.consent('Anthropic').rule, /yours alone/); assert.match(EN.consent('Moonshot AI').rule, /terms of Moonshot AI/);
  const s = { step: 'terms', prog: progs[1], by: 'OpenAI', key: true }, [t, body] = EN.step(s, {}, o); assert.equal(t, 'Before you use your OpenAI account'); assert.match(body, /type="checkbox" name="ok" required/); assert.match(body, /value="login" disabled/); assert.match(body, /value="key" disabled>Use an API key instead/); assert.doesNotMatch(EN.step({ ...s, key: false, prog: progs[0], by: 'Anthropic' }, {}, o)[1], /API key/);
});
test('adding: the steps say what to do now, and nothing asks for a password', () => {
  const S = x => EN.step({ prog: progs[0], label: '', by: 'Anthropic', ...x }, { list: [acc('1', 'anti', 'Main'), acc('2', 'claude', 'Work')], progs }, { ...o, dexes: () => '' });
  const [, list] = S({ step: 'prog', prog: null }); assert.match(list, /data-act="aaprog:anti" disabled>.*one account per computer user, already added/); assert.match(seen(EN, list), /Claude Code Anthropic · 1 account Installed/); assert.match(seen(EN, list), /Qwen Code Alibaba Not installed yet/);
  assert.deepEqual(acts(S({ step: 'install', prog: progs[4] })[1]), ['aainstallgo', 'aacopy']); assert.match(S({ step: 'install', prog: progs[4] })[1], /npm install -g qwen/); assert.match(S({ step: 'install', prog: progs[4], sent: true })[1], /Waiting for the install/);
  assert.match(S({ step: 'install', prog: progs[4], err: 'Qwen Code needs Node.js. Install it from nodejs.org, then try again.' })[1], /<a href="https:\/\/nodejs\.org" target="_blank" rel="noopener">/);
  assert.match(S({ step: 'name' })[1], /maxlength="40"[^>]*>.*>Next</s); assert.match(S({ step: 'name', agreed: true })[1], />Open the Anthropic sign-in</);
  assert.deepEqual(acts(S({ step: 'wait', id: '9' })[1]), ['aalogin:9', 'close']); assert.deepEqual(acts(S({ step: 'wait', id: '9', prog: progs[1], how: 'key' })[1]), ['aakey:9', 'close']); assert.match(S({ step: 'wait', id: '9', prog: progs[2] })[1], /has started in a new window/);
  for (const step of ['prog', 'install', 'name', 'terms', 'wait']) assert.doesNotMatch(S({ step })[1], /type="password"|type="email"/);
});
test('the brain of a Dex: accounts with their state, and one that was removed is still named', () => {
  const list = [acc('1', 'claude', 'Work'), acc('2', 'codex', 'Home', { st: 'out' }), acc('3', 'codex', 'Lab', { lim: [win('5h', 100, H)] })], opt = (l, cur) => [...EN.options(l, progs, now, cur).matchAll(/<option value="([^"]*)"( selected)?>([^<]*)/g)].map(m => [m[1], !!m[2], m[3]]);
  assert.deepEqual(opt(list, { id: '2' }), [['acct:1', false, 'Claude Code · Work'], ['acct:2', true, 'Codex · Home (signed out)'], ['acct:3', false, 'Codex · Lab (limit reached)']]); assert.match(EN.options(list, progs, now), /<optgroup label="My AI accounts">/); assert.match(TH.options(list, progs, now), /<optgroup label="บัญชี AI ของฉัน">/);
  assert.deepEqual(opt([], { id: '9', label: 'Old', name: 'Codex', gone: true }), [['acct:9', true, 'Codex · Old (removed)']]); assert.equal(EN.options([], progs, now), '');
  assert.deepEqual(Object.keys(EN.FULL()), ['ask', 'wait', 'other', 'kyber']); assert.equal(EN.FULL().ask, 'Stop and ask me'); assert.deepEqual(Object.keys(EN.AMODEL()), ['', 'opus', 'sonnet', 'haiku']);
});
const who = (id, prog, label, more = {}) => ({ id, label, name: NAMES[prog][0], by: NAMES[prog][1], ...more });
const FULL = x => ({ run: 71, acct: who('a1', 'claude', 'Work'), until: now + 2 * H, known: true, others: [who('c1', 'codex', 'Personal', { same: false }), who('a2', 'claude', 'Spare', { same: true })], kyber: 'Flash', ...x });
test('limit card: what happened, when it is back, and the choices of the contract', () => {
  const h = EN.stop({ full: FULL() }, o); assert.equal(seen(EN, h).split(' Wait and go on')[0], 'Dex · Limit reached Claude Code · Work has reached its limit The job stopped here. The files made so far are kept. The limit is back at 16:35 (in 2 h).');
  assert.deepEqual(acts(h), ['aago:71:wait', 'aago:71:acct:c1', 'aago:71:kyber', 'aaothers:71', 'aago:71:stop']); assert.match(h, /data-aamem="71"/); assert.match(seen(EN, h), /Go on with Codex · Personal .*Go on with Flash on Kyber Another account…/);
  assert.match(seen(TH, TH.stop({ full: FULL({ kyber: 'Auto' }) }, o)), /ทำต่อด้วยโมเดล Kyber บัญชีอื่น…/); assert.match(seen(EN, EN.stop({ full: FULL({ started: false }) }, o)), /The job has not started yet\./);
  assert.deepEqual(acts(EN.stop({ full: FULL({ others: [], kyber: null }) }, o)), ['aago:71:wait', 'aago:71:stop']); assert.match(seen(EN, EN.stop({ full: FULL({ others: [], kyber: null }) }, o)), /For waiting and an account of another company\.$/);
  assert.equal(acts(EN.stop({ full: FULL({ until: now - 1 }) }, o))[0], 'aago:71:again', 'the limit is back: go on now'); assert.equal(acts(EN.choices(FULL(), { ...o, waits: true }))[0], 'aago:71:again'); assert.deepEqual(acts(EN.choices(FULL(), { ...o, brief: true })), ['aago:71:wait', 'aalist:71']);
  assert.match(seen(EN, EN.fullWhen(FULL({ known: false }), now)), /did not say when it is back\. If you wait, the job tries again at 16:35/); assert.match(EN.fullWhen(FULL({ until: null }), now), /did not say when the limit is back/);
});
test('the direct button takes an account that can start now', () => {
  const list = [who('c1', 'codex', 'A', { agreed: false }), who('g1', 'gemini', 'B', { online: false }), who('g2', 'gemini', 'C', { agreed: true, online: true })]; assert.equal(acts(EN.choices(FULL({ others: list }), o))[1], 'aago:71:acct:g2'); assert.equal(acts(EN.choices(FULL({ others: list.slice(0, 2) }), o))[1], 'aago:71:acct:c1', 'none is ready: the first, which asks for the terms');
});
test('another account of the same company is behind a second step that names the rule', () => {
  const main = EN.stop({ full: FULL() }, o); assert.doesNotMatch(main, /acct:a2/, 'never offered directly'); assert.deepEqual(acts(EN.stop({ full: FULL({ others: [who('a2', 'claude', 'Spare', { same: true })] }) }, o)), ['aago:71:wait', 'aago:71:kyber', 'aaothers:71', 'aago:71:stop'], 'also when it is the only other account'); const h = EN.others(FULL(), o), t = seen(EN, h);
  assert.deepEqual(acts(h), ['aago:71:acct:c1', 'aago:71:acct:a2']); assert.ok(t.indexOf('Codex · Personal') < t.indexOf('Using another account to work around a limit may break the terms of Anthropic, and the account can be limited or banned. You decide, and you are responsible.') && t.indexOf('may break the terms') < t.indexOf('Claude Code · Spare')); assert.doesNotMatch(t, /forbids/, 'only said of a company whose terms say so');
  const ai = FULL({ acct: who('c0', 'codex', 'Main'), others: [who('c1', 'codex', 'Spare', { same: true })] }); assert.match(seen(EN, EN.others(ai, o)), /OpenAI forbids working around its limits with another account, and can limit or ban it\. You decide, and you are responsible\./); assert.match(seen(TH, TH.others(ai, o)), /OpenAI ห้ามใช้อีกบัญชีเพื่อเลี่ยงลิมิต .*รับผิดชอบเอง/);
  assert.match(seen(TH, TH.others(FULL(), o)), /การใช้อีกบัญชีเพื่อเลี่ยงลิมิตอาจผิดข้อกำหนดของ Anthropic และบัญชีอาจถูกจำกัดหรือระงับ คุณเป็นคนตัดสินใจและรับผิดชอบเอง/); assert.match(seen(EN, EN.others(FULL({ others: [] }), o)), /No other account is ready right now/);
  const out = EN.others({ ...FULL(), kyber: 'Auto' }, { ...o, out: true }); assert.deepEqual(acts(out), ['aago:71:kyber', 'aago:71:acct:c1', 'aago:71:acct:a2']); assert.doesNotMatch(out, /forbids|may break/, 'no limit is worked around when the account is only signed out'); assert.match(seen(EN, out), /^Kyber Kyber model Takes from your Kyber limit/);
  assert.match(seen(EN, EN.others(FULL({ others: [who('c1', 'codex', 'A', { agreed: false }), who('c2', 'codex', 'B', { online: false })] }), o)), /OpenAI · read and accept its terms first .*OpenAI · that computer is off/);
});
test('signed out, program gone, account gone: the button that repairs it comes first', () => {
  const S = (st, x = {}) => EN.stop({ signin: { run: 72, acct: who('a1', 'claude', 'Work'), st } }, { ...o, here: true, prog: 'claude', ...x });
  assert.deepEqual(acts(S('out')), ['aalogin:a1', 'aago:72:again', 'aaothers:72', 'aago:72:stop']); assert.deepEqual(acts(S('missing')), ['aainstall:claude', 'aago:72:again', 'aaothers:72', 'aago:72:stop']); assert.deepEqual(acts(S('gone')), ['aaothers:72', 'aago:72:stop']);
  assert.deepEqual(acts(S('out', { here: false })), ['aago:72:again', 'aaothers:72', 'aago:72:stop'], 'another computer: nothing to sign in to from here'); assert.match(seen(EN, S('out', { here: false })), /Sign in again in the Kyber app on your computer/); assert.match(seen(EN, S('gone')), /Account not available Claude Code · Work is not on your computer any more/);
  assert.match(seen(EN, S('out', { signing: true })), /Waiting for you to finish in the window Open the window again/);
});
test('a paused run says why, and when it goes on', () => {
  const P = (X, r) => X.paused(r, now); assert.equal(P(EN, { why: 'limit' }), 'Paused: limit reached'); assert.equal(P(EN, { why: 'limit', resume_at: now + 2 * H }), 'Paused: limit reached · goes on by itself at 16:35'); assert.equal(P(TH, { why: 'limit', resume_at: now + 2 * H }), 'พักไว้: ลิมิตเต็ม · ทำต่อเอง 16:35'); assert.equal(P(EN, { why: 'limit', resume_at: now - 1 }), 'Paused: limit reached · about to go on');
  assert.deepEqual(['out', 'missing', 'gone', undefined].map(st => P(EN, { why: 'signin', lim: { st } })), ['Paused: sign-in needed', 'Paused: the program is not installed any more', 'Paused: the account was removed', 'Paused: sign-in needed']);
});
test('a limit of one model only names that model', () => {
  const acct = { id: 'a1', name: 'Claude Code', label: 'Work', by: 'Anthropic' }; assert.equal(EN.fullTitle({ acct, name: 'Opus' }), 'Claude Code · Work has reached its Opus limit'); assert.equal(TH.fullTitle({ acct, name: 'Opus' }), 'Claude Code · Work ใช้ลิมิตของ Opus ครบแล้ว'); assert.equal(EN.fullTitle({ acct }), 'Claude Code · Work has reached its limit');
  const html = EN.stop({ full: { run: 7, acct, name: '<b>x</b>', until: now + H, known: true, others: [], kyber: 'Auto' } }, { btn: () => '', icon: () => '', who: '', now }); assert.match(html, /reached its &lt;b&gt;x&lt;\/b&gt; limit/);
});
test('no company logo, no link to a company, no long dash in what customers read', () => {
  assert.doesNotMatch(src.replace(/^\s*\/\/.*$/gm, ''), /—|–|<img|https?:\/\/(?!nodejs\.org)/);
});
const page = readFileSync(new URL('../public/dex.js', import.meta.url), 'utf8'), cut = (a, b) => { const i = page.indexOf(a), j = page.indexOf(b, i); assert.ok(i > 0 && j > i, a); return page.slice(i, j); };
test('every way a job on the computer can end is said in Thai, and the English stays as it was sent', () => { // ประโยคจาก src/dexaccts.js src/dex.js และ desktop/cliruns.js dexjobs.js
  const code = cut('  const ENDS = ', '  function planCard(') + cut('  const few = ', '  // เครื่องมือล่าสุดของงานบนเครื่อง') + cut('  const RUN_DO = ', '  const logBox') + cut('  const noteTalk = ', '  const soFar') + cut('  const runBody = ', '  const RUN_ST = '), get = th => new Function('window', 'L4', code + '\nreturn { said, endSaid, runBody, runTalk, logTalk };')({ LANG: th ? 'th' : 'en' }, (a, b) => th ? a : b), T = get(true), E = get(false);
  for (const s of ['Timed out after 3 hours.', 'Stopped after 3 hours.', 'The desktop app did not pick this up within a day. Turn on "Let OpenDex use this computer" in the Kyber desktop app.', 'The Kyber app on your computer did not pick this up within a day. Open the app on the computer that has this account, then ask again.', 'The Kyber app on your computer did not pick this up within 14 days. Open the app on the computer that has this account, then ask again.', 'no answer', 'The files of this job could not be sent to your computer. Check the connection and ask again.', 'The Kyber app on the computer was closed before this job finished. Ask again to run it from the start.', 'This version of the Kyber app cannot use AI accounts. Update the app and ask again.', 'No sign of life from Claude Code for 45 minutes, so it was stopped.', 'The program ended without an answer.', 'Codex ended without an answer (code 1).', 'The program stopped.', 'The model declined this job.', 'This account is not on this computer any more.', 'Gemini CLI is not installed on this computer any more.', 'Claude Code is signed out.', 'The limit of this account is full.', 'This job was stopped.', 'This job contains words that are not allowed on Kyber.']) {
    const n = 'This run failed: ' + s; assert.equal(E.said(n), n); assert.match(T.said(n), /^ทำไม่สำเร็จ: [^]*[ก-๙]/); assert.doesNotMatch(T.said(n).replace(/Kyber|OpenDex|AI|Claude Code|Codex|Gemini CLI/g, ''), /[A-Za-z]{2}/, s); }
  // หมายเหตุเรื่องโฟลเดอร์ต่อท้ายเหตุ: แปลได้ทั้งสองส่วน และไม่แตะข้อความที่ลูกค้าพิมพ์เอง
  const kept = ' Your folder was not changed. The unfinished files are in .kyber/dex-12.';
  assert.equal(T.said('This run failed: Claude Code is signed out.' + kept), 'ทำไม่สำเร็จ: Claude Code หลุดล็อกอิน โฟลเดอร์ของคุณไม่เปลี่ยน งานที่ทำค้างไว้อยู่ใน .kyber/dex-12'); assert.equal(E.said('This run failed: Claude Code is signed out.' + kept), 'This run failed: Claude Code is signed out.' + kept);
  assert.equal(E.said('This run failed: upstream 504.' + kept), 'This run failed: The model provider took too long to answer\u00a0(504). Try again.' + kept, 'the note about the folder is not lost'); assert.equal(T.said('Stopped by you.' + kept), 'คุณกดหยุด โฟลเดอร์ของคุณไม่เปลี่ยน งานที่ทำค้างไว้อยู่ใน .kyber/dex-12'); assert.equal(T.said('Stopped. Your folder was not changed.'), 'หยุดแล้ว โฟลเดอร์ของคุณไม่เปลี่ยน');
  assert.match(T.said("This run failed: The program stopped. a.html, b.css and 2 more were also changed by someone else meanwhile, so your version stays and this job's version is in .kyber/dex-3."), /^ทำไม่สำเร็จ: โปรแกรมหยุดกลางคัน ลองใหม่ได้ a\.html, b\.css และอีก 2 ไฟล์ ถูกแก้จากที่อื่น/); assert.equal(T.said('Please check this. Your folder was not changed.'), 'Please check this. Your folder was not changed.');
  assert.equal(T.endSaid('This run failed: Claude Code is signed out.'), 'ทำไม่สำเร็จ: Claude Code หลุดล็อกอิน'); assert.equal(T.endSaid('Nobody answered for 14 days, so this job was stopped.'), 'ไม่มีคำตอบมา 14 วัน งานนี้จึงหยุด'); assert.equal(T.endSaid('The program stopped.'), 'โปรแกรมหยุดกลางคัน ลองใหม่ได้');
  // ท้ายรายงานที่เซิร์ฟเวอร์เขียนเอง · รูปกับไฟล์มีลิงก์ใต้ข้อความแล้ว จึงไม่บอกซ้ำ
  const made = [{ name: 'a.docx', url: '/api/dex/run/9/file?name=a.docx' }, { name: 'p.png', url: '/api/img/1/x.png' }], done = 'All good.\n\n4 files changed: x.js, y.js and 2 more.\nNew packages: run npm install in the folder.\nNot kept because of the size limit (12 files, 300 KB each, 1.2 MB together): big.txt.\nImage: https://kyber.example/api/img/1/x.png\nFiles: a.docx.';
  assert.equal(T.runBody(done, made), 'All good.\n\nแก้ 4 ไฟล์: x.js, y.js และอีก 2 ไฟล์\nมีแพ็กเกจใหม่: รัน npm install ในโฟลเดอร์\nไม่ได้เก็บเพราะเกินขนาด (ไม่เกิน 12 ไฟล์ ไฟล์ละ 300 KB รวม 1.2 MB): big.txt'); assert.equal(E.runBody(done, made), done.split('\nImage:')[0]); assert.equal(E.runBody('See Files: a.docx for more', made), 'See Files: a.docx for more');
  assert.equal(E.runBody('Step 1 · read the page. Step 2 · fix it.', []), 'Step 1 · read the page. Step 2 · fix it.', 'a report that starts like a step keeps its words'); assert.match(T.runBody('Done.\nMost of the files disappeared from the working copy, so nothing was deleted in your folder.', []), /ไม่ได้ลบอะไรในโฟลเดอร์ของคุณ$/);
  assert.equal(T.said('This run failed: API Error: 12'), 'ทำไม่สำเร็จ: API Error: 12', 'the program\'s own words stay'); assert.equal(T.runTalk('Step 5 · delete_file tmp.txt'), 'ขั้นที่ 5 · ลบ tmp.txt'); assert.equal(E.logTalk('move_file a.css css/a.css'), 'Moving a.css css/a.css'); assert.equal(E.logTalk('Thinking about the footer'), 'Thinking about the footer');
});
test('what the server writes about jobs on accounts has Thai words, wherever it is shown', () => {
  const say = new Function('let thai;\n' + cut('    const TH = {', '    const own = ') + '\nreturn say;')();
  for (const [en, th] of [['The Kyber app on your computer did not pick this up within 14 days. Open the app on the computer that has this account, then ask again.', 'แอป Kyber ในคอมไม่ได้รับงานนี้ภายใน 14 วัน เปิดแอปบนเครื่องที่มีบัญชีนี้แล้วสั่งใหม่'],
    ['1 file changed: a.txt.', 'แก้ 1 ไฟล์: a.txt'], ['8 files changed: a.txt, b.txt and 6 more.', 'แก้ 8 ไฟล์: a.txt, b.txt และอีก 6 ไฟล์'], ['Files: report.docx, data v1.2.xlsx.', 'ไฟล์: report.docx, data v1.2.xlsx'], ['Image: https://kyber.example/api/img/ab12.png', 'รูป: https://kyber.example/api/img/ab12.png'],
    ['Not kept because of the size limit (12 files, 300 KB each, 1.2 MB together): big.zip and 3 more.', 'ไม่ได้เก็บเพราะเกินขนาด (ไม่เกิน 12 ไฟล์ ไฟล์ละ 300 KB รวม 1.2 MB): big.zip และอีก 3 ไฟล์'], ['This file is not here any more.', 'ไฟล์นี้ไม่อยู่แล้ว'], ['Unknown company', 'ไม่รู้จักค่ายนี้'],
    ['The limit of Work is full: Fix the shop', 'ลิมิตของ Work เต็ม: Fix the shop'], ['Work cannot be used: Fix the shop', 'ใช้ Work ไม่ได้: Fix the shop'], ['Goes on: Fix the shop', 'ทำต่อ: Fix the shop'], ['Goes on with Main (Gemini CLI): Fix: the shop.', 'ทำต่อด้วย Main (Gemini CLI): Fix: the shop.'], ['Goes on with a Kyber model: Fix the shop', 'ทำต่อด้วยโมเดล Kyber: Fix the shop'], ['Goes on with Main (Gemini CLI).', 'ทำต่อด้วย Main (Gemini CLI)'], ['Goes on with a Kyber model.', 'ทำต่อด้วยโมเดล Kyber'],
    ['Finished with Work: Fix the shop', 'ทำเสร็จด้วย Work: Fix the shop'], ['Stopped with Work: Fix the shop', 'หยุดงานของ Work: Fix the shop'], ['Failed with AI account: Fix the shop', 'ทำไม่สำเร็จด้วย AI account: Fix the shop']]) assert.equal(say(en), th);
});
