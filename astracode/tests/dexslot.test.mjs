// ประกอบไฟล์จากชิ้นของ sub-agent: Dex เขียนโครงพร้อมป้าย slot · ผู้ช่วยเขียนทีละช่อง · เซิร์ฟเวอร์ใส่เอง · Dex แก้ด้วย find/replace
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { findSkeleton, fitCode, assemble, applyFixes, openSlots, rewrittenFile, slotContexts, codeOf } from '../src/dexslot.js';
import { planParts, assembleParts } from '../src/dex.js';
import { subEffort, SUB_PROMPT } from '../src/dexsub.js';

const SKEL = '<!doctype html>\n<html><head><style>\n:root{--ink:#123}\n/* slot:styles */\n</style></head>\n<body>\n<!-- slot:hero -->\n<!-- slot:cart -->\n<script>\nconst state = { cart: [] };\n/* slot:app */\n</script>\n</body></html>';
const reply = (body, block) => 'Here is the skeleton.\n```html file=index.html\n' + body + '\n```\n```dex\n' + JSON.stringify(block) + '\n```';

test('skeleton markers, their place in the page and part fitting', () => {
  const sk = findSkeleton(reply(SKEL, { subagents: [] }));
  assert.equal(sk.name, 'index.html'); assert.deepEqual(sk.slots, ['styles', 'hero', 'cart', 'app']);
  assert.deepEqual(slotContexts(sk), { styles: 'css', hero: 'html', cart: 'html', app: 'js' });
  assert.equal(findSkeleton('```html\n<p>no markers</p>\n```'), null);
  assert.equal(findSkeleton('```dex\n{"x":"<!-- slot:a -->"}\n```'), null, 'the dex block is never a skeleton');
  assert.deepEqual(fitCode('<style>.a{color:red}</style>', 'css'), { code: '.a{color:red}', note: 'unwrapped <style>' });
  assert.equal(fitCode('<div>page</div>', 'css').error, 'HTML in a CSS slot');
  assert.equal(fitCode('<script>let a = "</script>";</script>', 'js').code.includes('</script'), false, 'a closing script tag cannot end the page script early');
  assert.equal(fitCode('<!DOCTYPE html><html><head><title>x</title></head><body><section id="hero">Hi</section></body></html>', 'html').code, '<section id="hero">Hi</section>');
  assert.equal(fitCode('   ', 'html').error, 'no code');
  assert.equal(codeOf('Two blocks:\n```css\n.a{}\n```\n```css\n.longer{color:red}\n```'), '.longer{color:red}\n');
  assert.equal(codeOf('no code here'), null);
});

test('assembly fills each marker once, keeps empty markers and flags clashes', () => {
  const sk = findSkeleton(reply(SKEL + '\n<!-- slot:hero -->', {}));
  const a = assemble(sk, {
    styles: { code: '<style>.hero{color:red}</style>' },
    hero: { code: '<section id="hero">Call me <!-- slot:cart --> Ishmael</section><div id="hero"></div>' }, // ป้ายในโค้ดของผู้ช่วยไม่ถูกแทนซ้ำ
    app: { code: 'const state = 1;\nfunction go() {}' },
  });
  assert.deepEqual(a.filled, ['styles', 'hero', 'app']);
  assert.deepEqual(a.missing.map(m => m.slot), ['cart']);
  assert.ok(a.content.includes('.hero{color:red}') && !a.content.includes('<style><style>'));
  assert.equal(a.content.split('<section id="hero">').length, 2, 'a repeated marker is filled only once');
  assert.ok(a.warnings.some(w => /marker appears twice/.test(w)));
  assert.ok(a.warnings.some(w => /duplicate id: hero/.test(w)));
  assert.ok(a.warnings.some(w => /state \(skeleton, app\)/.test(w)), 'top-level names declared twice are reported');
  assert.deepEqual(openSlots(a.content), ['cart', 'cart'].slice(0, 1));
  assert.ok(a.content.includes('Call me <!-- slot:cart --> Ishmael'), 'text from a part is never re-filled');
  const odd = assemble(findSkeleton(reply(SKEL, {})), { styles: { code: '<div>wrong</div>' }, hero: { code: null, reason: 'sub-agent failed: 503' } });
  assert.deepEqual(odd.missing.map(m => [m.slot, m.reason]), [['styles', 'HTML in a CSS slot'], ['hero', 'sub-agent failed: 503'], ['cart', 'no sub-agent for this slot'], ['app', 'no sub-agent for this slot']]);
  assert.ok(odd.content.includes('/* slot:styles */'), 'a part in the wrong format leaves its marker for the fix');
});

test('fixes apply only when the find text matches exactly once', () => {
  const files = [{ name: 'index.html', content: 'a <!-- slot:cart --> b b' }, { name: 'app.js', content: 'let x = 1;' }];
  const r = applyFixes(files, [{ find: '<!-- slot:cart -->', replace: '<aside id="cart"></aside>' }, { find: 'b', replace: 'c' }, { find: 'zzz', replace: 'y' }, { file: 'app.js', find: 'let x = 1;', replace: 'let x = 2;' }]);
  assert.equal(r.applied, 2);
  assert.deepEqual(r.failed.map(f => f.why), ['find matches more than once', 'find not found']);
  assert.equal(r.files[0].content, 'a <aside id="cart"></aside> b b'); assert.equal(r.files[1].content, 'let x = 2;');
  assert.equal(applyFixes(files, [{ find: 'a <!--', replace: '$&$& <!--' }]).files[0].content.startsWith('$&$& <!--'), true, 'replace text is literal');
  const whole = '<html>' + 'x'.repeat(40) + '</html>';
  assert.equal(rewrittenFile('```html\n' + whole + '\n```', { name: 'index.html', content: 'y'.repeat(60) }), whole + '\n');
  assert.equal(rewrittenFile('```html\n<p>short</p>\n```', { name: 'index.html', content: 'y'.repeat(60) }), null, 'a short snippet is not a rewrite');
});

test('parts map to real slots; a wrong slot name becomes an ordinary part', () => {
  const sk = findSkeleton(reply(SKEL, {}));
  const parts = planParts(sk, [{ task: 'css', slot: 'styles' }, { task: 'css again', slot: 'styles' }, { task: 'nav', slot: 'navbar' }, { task: 'data', file: 'books.json' }, { task: 'dup', file: 'index.html' }]);
  assert.deepEqual(parts, [{ task: 'css', slot: 'styles', ctx: 'css' }, { task: 'css again' }, { task: 'nav' }, { task: 'data', file: 'books.json' }, { task: 'dup' }]);
  const a = assembleParts(sk, [{ task: 'css', slot: 'styles', text: '```css\n.a{}\n```' }, { task: 'data', file: 'books.json', text: '```json\n[1]\n```' }, { task: 'x', file: 'more.js', text: 'sorry, no code' }]);
  assert.deepEqual(a.files.map(f => f.name), ['index.html', 'books.json']);
  assert.ok(a.warnings.includes('more.js: no code found'));
  const p = SUB_PROMPT({ name: 'Astra', goal: 'g' }, { task: 'Write the styles', slot: 'styles', ctx: 'css' }, { plan: { contract: 'Cart drawer id: #cart', skeleton: sk } });
  assert.match(p, /marker "slot:styles"/); assert.match(p, /write CSS only, without a <style> tag/); assert.match(p, /#cart/); assert.match(p, /<!-- slot:hero -->/);
  assert.equal(subEffort({ extra_json: '{"subEffort":"low"}' }, 'high'), 'low'); assert.equal(subEffort({ extra_json: '{}' }, 'high'), 'high'); assert.equal(subEffort({ extra_json: 'bad' }, null), null);
});

async function setup(tt, answer) {
  const seen = [], fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, answer(JSON.stringify(body.messages?.at(-1)?.content ?? ''), seen)); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  await j('/api/dex');
  return { t, u, m, seen, j };
}
const BLOCK = { cards: [], handoff: null, contract: 'Hero section id #hero. Cart drawer id #cart. Script uses state.cart.', subagents: [{ task: 'Write the page styles', slot: 'styles' }, { task: 'Draw the animated hero', slot: 'Hero' }, { task: 'Write the cart script', slot: 'app' }] };

test('a Studio Dex builds one page from sub-agent slots, fixes the gap, and the file is downloadable', async tt => {
  const { t, u, m, seen, j } = await setup(tt, msg => {
    if (msg.includes('[OpenDex sub-agent')) {
      if (msg.includes('marker \\"slot:styles')) return 'Styles.\n```css\n<style>#hero{animation:rise 1s}</style>\n```';
      if (msg.includes('marker \\"slot:hero')) return '```html\n<!DOCTYPE html><html><body><section id="hero">Call me Ishmael</section></body></html>\n```';
      return '```js\nfunction add(b) { state.cart.push(b); }\nconst tag = "</script>";\n```';
    }
    if (msg.includes('Kyber assembled your files')) return 'Checked the page and filled the cart.\n```dex\n{"cards":[],"fixes":[{"find":"<!-- slot:cart -->","replace":"<aside id=\\"cart\\">Cart</aside>"}]}\n```';
    return reply(SKEL, BLOCK);
  });
  const studio = await j('/api/dex/studio', { method: 'POST', body: { config: { name: 'Astra', goal: 'Build pages', model: String(m.id), custom: 'Be exact.', subagents: 4, budget: 40 } } });
  assert.equal(studio.status, 201, JSON.stringify(studio.data));
  const r = await j(`/api/dex/${studio.data.id}/run`, { method: 'POST', body: { text: 'Build the shop page with 3 sub-agents' } });
  assert.ok(r.status < 300, JSON.stringify(r.data));
  await Promise.all(t.ctx.pending);
  const { drain } = await import('../src/dex.js'); await drain(t.env, u.id);
  const msgs = seen.map(b => JSON.stringify(b.messages?.at(-1)?.content ?? ''));
  assert.equal(msgs.filter(x => x.includes('[OpenDex sub-agent')).length, 3);
  assert.equal(msgs.length, 5, 'plan, three parts, one check: the Dex never rewrites the page');
  const check = msgs.find(x => x.includes('Kyber assembled your files'));
  assert.match(check, /Missing slots \(marker still in the file\): cart/); assert.match(check, /Do not rewrite the files/);
  const task = t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='task'").get();
  assert.equal(task.status, 'done');
  const [file] = JSON.parse(task.files);
  assert.equal(file.name, 'index.html');
  for (const s of ['#hero{animation:rise 1s}', '<section id="hero">Call me Ishmael</section>', '<aside id="cart">Cart</aside>', 'state.cart.push(b)', '<\\/script>']) assert.ok(file.content.includes(s), s);
  assert.deepEqual(openSlots(file.content), []); assert.ok(!/<!DOCTYPE html><html><body><section/.test(file.content));
  const rows = t.DB.raw.prepare("SELECT title FROM dex_items WHERE kind='sub' ORDER BY id").all().map(x => x.title);
  assert.deepEqual(rows.map(x => x.slice(0, 13)), ['[slot:styles]', '[slot:hero] D', '[slot:app] Wr']);
  const report = t.DB.raw.prepare("SELECT data FROM dex_msgs WHERE kind='report'").get();
  assert.deepEqual(JSON.parse(report.data).files, ['index.html']);
  const list = await j(`/api/dex/item/${task.id}/files`);
  assert.deepEqual(list.data.files.map(f => f.name), ['index.html']);
  const dl = await j(`/api/dex/item/${task.id}/file?name=index.html`);
  assert.equal(dl.status, 200); assert.equal(dl.data, file.content);
  assert.match(dl.res.headers.get('content-type'), /^text\/plain/); assert.match(dl.res.headers.get('content-disposition'), /^attachment; filename="index.html"/);
  assert.equal(dl.res.headers.get('x-content-type-options'), 'nosniff');
  const other = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(t.DB.raw.prepare('SELECT plan_id FROM users WHERE id=?').get(u.id).plan_id, Date.now() + 864e5, other.id);
  assert.equal((await t.json(`/api/dex/item/${task.id}/file?name=index.html`, { cookie: other.cookie })).status, 404, 'only the owner gets the file');
  assert.equal((await j(`/api/dex/item/${task.id}/file?name=../x`)).status, 404);
});

test('a fix that does not apply gets one more check, then the report says what is unfinished', async tt => {
  let checks = 0;
  const { t, u, seen, j, m } = await setup(tt, msg => {
    if (msg.includes('[OpenDex sub-agent')) return msg.includes('marker \\"slot:hero') ? 'I could not do it.' : '```css\n.a{}\n```';
    if (msg.includes('Kyber assembled your files')) { checks++; return 'Tried.\n```dex\n{"cards":[],"fixes":[{"find":"not in the file","replace":"x"}]}\n```'; }
    return reply(SKEL, BLOCK);
  });
  const id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Coder', 'Build pages', 'apps', '', '[]', 20, String(m.id), 1).id;
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Build it with sub-agents' } });
  await Promise.all(t.ctx.pending);
  const { drain } = await import('../src/dex.js'); await drain(t.env, u.id);
  assert.equal(checks, 2, 'a second check, never a third');
  const second = seen.map(b => JSON.stringify(b.messages?.at(-1)?.content ?? '')).filter(x => x.includes('Kyber assembled your files'))[1];
  assert.match(second, /did not apply: \\"not in the file\\" \(find not found\)/);
  const task = t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='task'").get();
  assert.equal(task.status, 'done');
  assert.match(task.report, /Not finished: slot hero, slot cart, fix "not in the file" \(find not found\)/);
  assert.ok(JSON.parse(task.files)[0].content.includes('<!-- slot:hero -->'), 'the unfinished file is still kept');
  const note = t.DB.raw.prepare("SELECT body FROM dex_msgs WHERE kind='note' AND body LIKE 'Kyber assembled%'").get();
  assert.match(note.body, /still missing: hero, cart/);
});

test('Studio keeps a separate helper effort and checks it against the model', async tt => {
  const { t, j, m } = await setup(tt, () => 'ok');
  t.DB.raw.prepare("UPDATE models SET effort_levels='low,medium,high' WHERE id=?").run(m.id);
  const bad = await j('/api/dex/studio', { method: 'POST', body: { config: { name: 'A', goal: 'g', model: String(m.id), subEffort: 'turbo' } } });
  assert.equal(bad.status, 400); assert.match(JSON.stringify(bad.data), /subEffort/);
  const ok = await j('/api/dex/studio', { method: 'POST', body: { config: { name: 'A', goal: 'g', model: String(m.id), effort: 'high', subEffort: 'low' } } });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  assert.equal(JSON.parse(t.DB.raw.prepare('SELECT extra_json FROM dexes WHERE id=?').get(ok.data.id).extra_json).subEffort, 'low');
});

// รอบทดสอบจริง: Dex สั่ง "ส่งโค้ดดิบ" ผู้ช่วยทั้ง 4 ตัวจึงตอบโค้ดโดยไม่มี ``` แล้วถูกนับว่าไม่ส่งทั้งหมด
test('unfenced code is taken when it is clearly code for its slot; prose never is', async () => {
  const { assembledSection } = await import('../src/dexslot.js');
  const html = '<!--\n- Pair an introduction with an engraving.\n-->\n<style>\n.hero{position:relative}\n</style>\n<section class="hero"></section>';
  const css = '/* • Establish the press typography. */\n:root{\n  --rule:rgba(130,95,42,.38);\n}\nhtml{scroll-behavior:smooth}';
  const js1 = "(() => {\n  'use strict';\n  const byId = id => document.getElementById(id);\n})();";
  const js2 = "/*\n * Build each edition.\n */\nconst createCover = (() => { let serial = 0; return () => serial++; })();";
  assert.equal(codeOf(html, 'html'), html); assert.equal(codeOf(css, 'css'), css); assert.equal(codeOf(js1, 'js'), js1); assert.equal(codeOf(js2, 'js'), js2);
  for (const ctx of ['html', 'css', 'js']) assert.equal(codeOf('I could not finish this part because the contract was unclear.', ctx), null, ctx);
  assert.equal(codeOf('Sure! Here is the CSS: body { color: red }', 'css'), null);
  assert.equal(codeOf(css), null, 'without a slot context only fenced code counts');
  const sk = findSkeleton(reply(SKEL, {}));
  const a = assembleParts(sk, [{ task: 'h', slot: 'hero', text: html }, { task: 's', slot: 'styles', text: css }, { task: 'a', slot: 'app', text: js1 }, { task: 'c', slot: 'cart', text: 'Sorry, I could not do it.' }]);
  assert.deepEqual(a.filled, ['styles', 'hero', 'app']);
  assert.deepEqual(a.missing.map(m => [m.slot, m.reason]), [['cart', 'no code found']]);
  const sec = assembledSection(a);
  assert.match(sec, /output of the sub-agent for slot cart \(not inserted: no code found\) ---\nSorry, I could not do it\./);
  assert.match(SUB_PROMPT({ name: 'A', goal: 'g' }, { task: 'Return raw CSS', slot: 'styles', ctx: 'css' }, {}), /one fenced block even when your part says raw code/);
});

// รอบทดสอบจริง: Dex เขียนโครง 4 ช่องและแผนเป็นข้อความ แต่ไม่มีบล็อก dex (ไม่มีรายการ subagents) งานจึงไม่ถูกแตก
test('a skeleton without a subagents list still gets one sub-agent per slot when the task asks for sub-agents', async tt => {
  const { autoParts } = await import('../src/dexslot.js');
  const text = 'I will coordinate four components.\n```html file=index.html\n' + SKEL + '\n```\n\n**Component plan**\n\n- **Hero:** Original animated literary landscape with motion controls.\n- **Styles:** Responsive editorial layout, warm ivory paper.\n- **App:** Cart logic with state.cart and demo checkout.\n\nNo sub-agent execution has occurred.';
  const a = autoParts(findSkeleton(text), text, 4);
  assert.deepEqual(a.tasks.map(t => t.slot), ['styles', 'hero', 'cart', 'app']);
  assert.match(a.tasks[0].task, /^Write the "styles" part: Styles: Responsive editorial layout/);
  assert.match(a.tasks[1].task, /Original animated literary landscape/);
  assert.match(a.tasks[2].task, /^Write the "cart" part of index.html/);
  assert.match(a.contract, /Component plan/); assert.doesNotMatch(a.contract, /slot:styles/);
  assert.equal(autoParts(findSkeleton(text), text, 2).tasks.length, 2);
  const { t, u, seen, j, m } = await setup(tt, msg => {
    if (msg.includes('[OpenDex sub-agent')) return '```css\n.x{color:red}\n```';
    if (msg.includes('Kyber assembled your files')) return 'Checked.\n```dex\n{"cards":[]}\n```';
    return text;
  });
  const id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Coder', 'Build pages', 'apps', '', '[]', 20, String(m.id), 1).id;
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Build the page with four sub-agents' } });
  await Promise.all(t.ctx.pending);
  const { drain } = await import('../src/dex.js'); await drain(t.env, u.id);
  assert.equal(seen.filter(b => JSON.stringify(b.messages?.at(-1)?.content ?? '').includes('[OpenDex sub-agent')).length, 4);
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM dex_items WHERE kind='sub'").get().n, 4);
  // ไม่ได้สั่งให้แตกงาน: โครงอย่างเดียวไม่เปิดผู้ช่วย
  seen.length = 0;
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Build the page' } });
  await Promise.all(t.ctx.pending); await drain(t.env, u.id);
  assert.equal(seen.length, 1);
});
