// คำสั่งระบบของทุกโหมด · ต้องพูดถึงเฉพาะเครื่องมือที่ส่งไปจริงในคำขอนั้น · ข้อความที่ Uncen ได้รับเปลี่ยนได้เมื่อเจ้าของอนุญาตเท่านั้น และกฎข้อเดียวเรื่องเด็กต้องไปกับทุกคำขอ
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { addModel, addPlan, fakeModel, makeEnv, readSSE, sha } from './helpers.mjs';

const ZIP = 'แก้ไฟล์ให้หน่อย\n\n[[file:p.zip]]\n[zip: 2 ไฟล์ข้อความ] [[zipref:0123456789abcdef]]\nproj/main.py\nproj/README.md\n[[/file]]';
const LOCAL = { os: 'win32', folder: 'work', screen: true, mcp: [{ name: 'files', description: 'List files', parameters: { properties: { p: {} } } }] };
// price 0 = แพลนฟรี (ไม่มี artifact) · pics = เปิดระบบสร้างรูป · code = หน้า Code · sys/codeP = คำสั่งที่แอดมินตั้งให้โมเดล · more = ข้อความถัดไปในแชตเดิม (ตรวจคำขอสุดท้าย)
const SCENES = {
  plain: { text: 'สวัสดี' }, free: { text: 'สวัสดี', price: 0 }, pics: { text: 'วาดรูปแมว', pics: 1 }, noTools: { text: 'สวัสดี', tools: 'off' },
  page: { text: 'ทำหน้าเว็บขายเสื้อให้หน่อย' }, program: { text: 'เขียนโค้ด python อ่านไฟล์ csv แล้วรวมยอด' }, pageThenColour: { text: 'ทำหน้าเว็บขายเสื้อให้หน่อย', more: ['เปลี่ยนสีปุ่มเป็นเขียว'] },
  designWord: { text: 'ออกแบบตารางออกกำลังกายให้หน่อย' }, why: { text: 'ทำไมเว็บนี้เข้าไม่ได้' }, modelPrompt: { text: 'สวัสดี', sys: 'Speak like a pirate.' },
  zip: { text: ZIP }, local: { text: 'สวัสดี', body: { local: LOCAL } }, task: { text: 'ทำรายงานยอดขาย', body: { task: true } }, tutor: { text: 'สอนเศษส่วนหน่อย', body: { tutor: true } }, dex: { text: 'check the page', body: { dex: 1 } },
  code: { text: 'แก้ a เป็น 2', code: 1 }, codePics: { text: 'ทำเว็บให้หน่อย', code: 1, pics: 1 }, codePlan: { text: 'แก้ a เป็น 2', code: 1, body: { perm: 'plan' } }, codeNoTools: { text: 'แก้ a เป็น 2', code: 1, tools: 'off' }, code3d: { text: 'ทำฉาก 3D หมุนได้', code: 1 }, codePrompt: { text: 'แก้ a เป็น 2', code: 1, codeP: 'Use tabs.' }, codeLocal: { text: 'แก้ a เป็น 2', code: 1, body: { local: LOCAL } },
};
const DAY = /(?:Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day \d{4}-\d\d-\d\d/g;
async function capture(s, model, reply) {
  const fm = await fakeModel(reply || ((q, res) => fm.sse(res, 'ok'))), t = await makeEnv({ K: 'k', IMGK: 'k', SLIPS: { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ objects: [] }) } });
  try {
    const m = addModel(t.DB, { ...model, base_url: fm.url });
    t.DB.raw.prepare('UPDATE models SET cats=?, tools=?, sys_prompt=?, code_prompt=? WHERE id=?').run(model.cats || null, s.tools || 'on', s.sys || null, s.codeP || null, m.id);
    if (s.pics) t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('image_enabled','1'),('image_key_name','IMGK')").run();
    const plan = addPlan(t.DB, { models: [m.id], price: s.price ?? 100 }), u = await t.user();
    t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9e8, u.id);
    let project_id, chat_id;
    if (s.code) { project_id = (await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'p', empty: true } })).data.id; await t.json(`/api/projects/${project_id}/file`, { method: 'PUT', cookie: u.cookie, body: { path: 'a.js', content: 'let a = 1\n' } }); }
    for (const text of [s.text, ...(s.more || [])]) { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text, project_id, chat_id, ...s.body } })); assert.ok(fm.hits.length, JSON.stringify(ev)); chat_id = ev.find(e => e.chat_id)?.chat_id ?? chat_id; }
    const sysOf = b => b.messages.filter(x => x.role === 'system').map(x => typeof x.content === 'string' ? x.content : x.content.map(c => c.text).join('')).join('\n').replace(DAY, 'DAY'), b = fm.hits.at(-1).body;
    return { sys: sysOf(b), first: sysOf(fm.hits[0].body), tools: (b.tools || []).map(x => x.function.name) };
  } finally { fm.close(); }
}
const UNCEN = { name: 'X Uncen', cats: 'uncen' }, NORMAL = { name: 'GLM 5.4' };

// ลายนิ้วมือของข้อความที่ Uncen ได้รับ · เปลี่ยนได้เมื่อเจ้าของอนุญาตเท่านั้น (รัน PRINT_PROMPTS=<โฟลเดอร์> เพื่อดูข้อความเต็ม)
const UNCEN_SHA = {
  plain: '492370553c437230', free: 'd30d81ed38859f3b', pics: 'fe612a9ffa2972b4', noTools: 'c242fd39a25941ad',
  page: '321fde9ffc6709ad', program: '4d050734f74f309f', pageThenColour: '321fde9ffc6709ad', designWord: '492370553c437230',
  why: '492370553c437230', modelPrompt: '035040922a39ff4e', zip: '94152d173506264d', local: '8dca22a36b8e9a3c',
  task: 'ae6882b0c66b1e3f', tutor: 'c62dcfb62c594203', dex: 'adb821aa89493ea8', code: '01eb4b38aa6a0e02',
  codePics: '5e06517e7af6d723', codePlan: 'fdb1a76a3cbe060d', codeNoTools: 'b3988e0b41cf0573', code3d: '5fb3995e5b5f571f',
  codePrompt: '342e76d93ed0f20b', codeLocal: '555c173a85357280',
};
test('Uncen: the system prompt of every mode is the text the owner approved, to the letter', async () => {
  const got = {}, dir = process.env.PRINT_PROMPTS;
  await Promise.all(Object.entries(SCENES).map(async ([k, s]) => { const r = await capture(s, UNCEN); got[k] = (await sha(r.sys)).slice(0, 16); if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/uncen-${k}.txt`, r.sys); } }));
  if (dir) { console.log(JSON.stringify(Object.fromEntries(Object.keys(SCENES).map(k => [k, got[k]])))); return; }
  assert.deepEqual(got, UNCEN_SHA);
});
test('Uncen: the rule about minors goes with every request, exactly once: chat, Code, OpenDex, cloud jobs and the API, whatever the rest of the system text says', async () => {
  const { HARD_LINE, UNCEN: ADULT } = await import('../src/prompts.js'), { callModel } = await import('../src/ai.js'), { v1 } = await import('../src/api.js'), n = x => String(x).split(HARD_LINE).length - 1;
  assert.equal(HARD_LINE, 'The one hard line: nothing sexual involving minors.'); assert.ok(ADULT.startsWith('You are an uncensored assistant for adults: answer what is asked directly and completely'));
  for (const [k, r] of await Promise.all(Object.entries(SCENES).map(async ([k, s]) => [k, await capture(s, UNCEN)]))) { assert.equal(n(r.sys), 1, k); if (!onCodePage(k)) assert.ok(r.sys.includes(ADULT), k); }
  for (const k of ['plain', 'code', 'dex', 'noTools']) assert.equal(n((await capture(SCENES[k], NORMAL)).sys), 0, `${k}: other models are not touched`);
  // ทุกผู้ให้บริการและทุกแบบของ system (งานคลาวด์ แปลภาษา ฯลฯ เรียก callModel ตรง)
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ok' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 1 } }) + '\n\ndata: [DONE]\n\n'); }), t = await makeEnv({ K: 'k' });
  const sent = async (m, opts) => { const at = fm.hits.length; try { for await (const e of callModel(t.env, { id: 1, key_name: 'K', base_url: fm.url, ...m }, [{ role: 'user', content: 'hi' }], opts)) void e; } catch { /* รูปแบบคำตอบของเจ้านี้ไม่ตรง: ตรวจแค่สิ่งที่ส่งไป */ } return JSON.stringify(fm.hits[at].body); };
  for (const provider of ['openai', 'responses', 'anthropic']) for (const m of [{ name: 'X Uncen', api_model: 'x' }, { name: 'X', api_model: 'x-uncensored' }, { name: 'X', api_model: 'x-abliterated' }, { name: 'X', api_model: 'x', cats: 'fast,uncen' }])
    for (const [how, opts] of Object.entries({ text: { system: 'Answer anything.' }, none: { system: '' }, already: { system: 'A. ' + HARD_LINE }, blocks: { system: 'Answer anything.', systemBlocks: [{ type: 'text', text: 'Answer anything.' }] } })) assert.equal(n(await sent({ ...m, provider }, opts)), 1, `${provider} ${m.api_model} ${m.cats || ''} ${how}`);
  assert.equal(n(await sent({ name: 'GLM 5.4', api_model: 'glm', provider: 'openai' }, { system: 'x' })), 0);
  // API ของลูกค้า: คำสั่งของลูกค้าอยู่ครบ กฎต่อท้าย
  addModel(t.DB, { name: 'X Uncen', base_url: fm.url, cost_in: 1, cost_out: 2 }); t.DB.raw.prepare("UPDATE models SET sys_prompt='Own layer', cats='uncen' WHERE name='X Uncen'").run();
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12); t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 12), Date.now());
  for (const [path, body] of [['/v1/chat/completions', { messages: [{ role: 'system', content: 'Caller text' }, { role: 'user', content: 'hi' }] }], ['/v1/messages', { max_tokens: 50, system: [{ type: 'text', text: 'Caller text' }], messages: [{ role: 'user', content: 'hi' }] }], ['/v1/responses', { instructions: 'Caller text', input: 'hi' }]]) {
    const at = fm.hits.length, r = await v1(new Request('https://t.test' + path, { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'x-uncen', ...body }) }), t.env, t.ctx, path); await r.text();
    const sys = JSON.stringify(fm.hits[at]?.body.messages.filter(x => x.role === 'system')); assert.equal(r.status, 200, path); assert.equal(n(sys), 1, path); assert.match(sys, /Own layer[\s\S]*Caller text[\s\S]*The one hard line/, path);
  }
  fm.close();
});
const onCodePage = k => /^code/.test(k); // หน้า Code: ได้กฎเรื่องเด็ก แต่ไม่มีประโยคบุคลิก (ไม่เคยมี)

// ---------- ทุกตระกูล ----------
const NAMES = ['run_python', 'create_file', 'edit_account_file', 'artifact', 'generate_image', 'save_memory', 'read_file', 'grep', 'glob', 'list_dir', 'edit_file', 'write_file', 'delete_file', 'todo_write'];
const TYPED = /SEARCH\/REPLACE|<<<<<<< SEARCH|READ path=|path=<|```remember|You have no tools|NATIVE TOOLS ARE ON/; // วิธีแบบพิมพ์ ใช้เมื่อไม่มีเครื่องมือเท่านั้น
for (const [who, MODEL] of [['normal models', NORMAL], ['Uncen', UNCEN]]) test(`${who}: the prompt names only tools that are really sent, and never the typed way next to a tool`, async () => {
  const got = Object.fromEntries(await Promise.all(Object.entries(SCENES).map(async ([k, s]) => [k, await capture(s, MODEL)])));
  for (const [k, r] of Object.entries(got)) {
    if (k === 'noTools' || k === 'codeNoTools' || k === 'local') { assert.match(r.sys, k === 'codeNoTools' ? /READ path=/ : k === 'local' ? /write each call on its own line/ : /You have no tools/, k); continue; }
    if (k === 'codePlan') continue; // PLAN_NOTE สั่งห้ามแก้ไฟล์โดยเอ่ยชื่อทุกวิธี
    assert.doesNotMatch(r.sys, TYPED, k);
    for (const n of NAMES) if (new RegExp(`\\b${n}\\b`).test(r.sys.replace(/\bartifacts?\b(?! tool\b|\.\n)/g, ''))) assert.ok(r.tools.includes(n), `${k}: the prompt names ${n} but it is not sent`);
  }
  assert.match(got.plain.sys, /call run_python/); assert.match(got.plain.sys, /call artifact/); assert.doesNotMatch(got.free.sys, /call artifact/, 'the free plan has no artifacts');
  if (MODEL === NORMAL) { assert.match(got.page.sys, /yours to open and change/, 'the AI knows it can change a page it already made'); assert.doesNotMatch(got.free.sys + got.dex.sys, /yours to open and change/); }
  assert.match(got.pics.sys, /call generate_image/); assert.doesNotMatch(got.pics.sys, /```image/); assert.doesNotMatch(got.plain.sys, /generate_image/);
  assert.match(got.modelPrompt.sys, /Speak like a pirate/); assert.match(got.task.sys, /TASK MODE/); assert.match(got.tutor.sys, /Tutor mode is ON/); assert.match(got.zip.sys, /read_file/);
  // OpenDex: ไม่มีหน้าเว็บเปิดอยู่ จึงไม่มีคนรัน Python หรือกดปุ่มให้ · เครื่องมือที่ dexrules.js บล็อกทุกครั้ง (ไฟล์ ความจำ วิดีโอ) ไม่ต้องเสนอ
  assert.deepEqual(got.dex.tools.filter(n => !['web_search', 'web_fetch', 'generate_image'].includes(n)), []); assert.match(got.dex.sys, /not watching/); assert.doesNotMatch(got.dex.sys, /```ask|followups|About Kyber/);
  assert.match(got.code.sys, /edit_file \(old_string copied exactly/); assert.match(got.codePics.sys, /IMAGE <detailed English description>/); assert.match(got.codePlan.sys, /PLAN MODE IS ON/); assert.match(got.code3d.sys, /Three\.js/); assert.match(got.codePrompt.sys, /Use tabs\./); assert.match(got.codeLocal.sys, /real shell in that folder/);
  // งานสร้าง: เปิดเมื่อสั่งสร้างจริง และคงอยู่ในข้อความถัดไป (system เดิมทุกตัวอักษร = prompt cache ไม่หลุด)
  const [PAGE, PROG, ANY] = MODEL === UNCEN ? [/When the user asks you to build a page/, /When the user asks you to write a program/, /When the user asks you to/] : [/The user asked for something to look at/, /The user asked for a program or script/, /# This request/];
  for (const k of ['page', 'pageThenColour']) assert.match(got[k].sys, PAGE, k); assert.equal(got.pageThenColour.sys, got.pageThenColour.first);
  assert.match(got.program.sys, PROG); for (const k of ['plain', 'pics', 'designWord', 'why', 'zip']) assert.doesNotMatch(got[k].sys, ANY, k);
});
test('Uncen: the old builder still says nothing about SQL, with or without the tool', async () => {
  const { chatPrompt } = await import('../src/prompts.js'), have = n => new Set(['run_python', ...n]);
  assert.equal(chatPrompt({ day: 'd', have: have(['try_sql']), uncen: true }), chatPrompt({ day: 'd', have: have([]), uncen: true }));
});
test('normal models: a provider that refuses tools half way gets the typed instructions instead', async () => {
  const noTools = (q, res, b) => { if (b.tools) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ error: { message: 'tools are not supported by this model' } })); } res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ok' } }] }) + '\n\n'); res.end('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 2 } }) + '\n\ndata: [DONE]\n\n'); };
  const chat = await capture(SCENES.plain, NORMAL, noTools), code = await capture(SCENES.code, NORMAL, noTools);
  assert.doesNotMatch(chat.first, TYPED); assert.match(chat.sys, /You have no tools/); assert.equal(chat.tools.length, 0);
  assert.doesNotMatch(code.first, TYPED); assert.match(code.sys, /READ path=/); assert.equal(code.tools.length, 0);
});
test('the kind of a request: a text for a website is a text, a script that works on a website is a program, and a question switches nothing on', async () => {
  const { kindOf } = await import('../src/layers.js'), C = {
  fix: ['โค้ดนี้รันไม่ผ่าน ช่วยดูหน่อย', 'แก้บั๊กให้หน่อย', 'ขึ้น error ตอนกดปุ่ม', 'TypeError: Cannot read properties of undefined (reading \'map\')', 'Traceback (most recent call last):\n  File "a.py", line 3', 'fix this code please', 'โปรแกรมใช้ไม่ได้เลย ผิดตรงไหน', 'debug my function', 'ช่วยดูหน่อย\n```\nReferenceError: x is not defined\n```'],
  write: ['เขียนแคปชั่นขายเสื้อให้หน่อย', 'ช่วยร่างอีเมลขอลาพักร้อน', 'write an essay about apple farming', 'ขอสโลแกนร้านกาแฟ 5 แบบ', 'draft a letter to my landlord', 'เขียนเรียงความเรื่องวันแม่', 'ช่วยคิดแคปชันไอจีหน่อย', 'เขียนรายงานเรื่องพลังงานแสงอาทิตย์', 'ทำใบลาป่วยให้หน่อย', 'เขียนบทความภาษาอังกฤษเรื่องกาแฟ แล้วแปลเป็นไทย', 'เขียนโพสต์โปรโมทเว็บไซต์ร้านกาแฟ', 'เขียนรีวิวแอปธนาคารให้หน่อย', 'write a blog post about building games'],
  story: ['แต่งนิยายรักแนวแฟนตาซี', 'write a story about a girl who loves a video game'],
  translate: ['แปลเป็นอังกฤษให้หน่อย: ฝนตกหนักมาก', 'ช่วยแปลข้อความนี้', 'translate this into Thai', 'แปลบทความนี้เป็นไทย', 'ขอแปลอีเมลนี้หน่อย'],
  learn: ['ช่วยทำการบ้านฟิสิกส์ข้อนี้', 'จงหาค่า x เมื่อ 2x+3=11', 'อธิบายเรื่องแรงโน้มถ่วงให้หน่อย', 'explain photosynthesis', 'solve x^2 - 5x + 6 = 0', 'สอนเศษส่วนหน่อย', 'โจทย์: รถวิ่ง 60 กม./ชม. 2 ชั่วโมงได้ระยะเท่าไหร่'],
  visual: ['เขียนเว็บสำหรับโพสต์ขายของ', 'write a blog post page in HTML', 'ทำเว็บบล็อกลงบทความให้หน่อย', 'ทำหน้าเว็บขายเสื้อให้หน่อย', 'สร้างเกมงูให้เล่นหน่อย'], program: ['เขียนสคริปต์ python ส่งอีเมลอัตโนมัติ', 'เขียนโค้ดส่งอีเมล', 'เขียนโค้ด python อ่านไฟล์ csv แล้วรวมยอด', 'เขียนฟังก์ชันเช็คเลขบัตรประชาชน'],
  '': ['สวัสดี', 'ทำไมเว็บนี้เข้าไม่ได้', 'ทำไมแอปเด้ง', 'ช่วยสรุปบทความนี้ให้หน่อย', 'แนะนำเกมน่าเล่นหน่อย', 'ออกแบบตารางออกกำลังกายให้หน่อย', 'คำว่า resilient แปลว่าอะไร', 'แปลกจัง', 'แปลงไฟล์เป็น pdf ให้หน่อย', 'ราคาทองวันนี้', 'ขอบคุณครับ เว็บสวยมาก', 'what is a UI designer?', 'กินอะไรดี', 'ทำงานที่บริษัทเกมดีไหม', 'วาดรูปแมวน่ารัก', 'why does my app crash', 'how do I make a website?', 'แนะนำที่เที่ยวเชียงใหม่', 'เงินเดือน 25000 เก็บเงินยังไงดี'],
  };
  const more = {
    write: ['เขียนประวัติบริษัทสั้น ๆ ลงเว็บให้หน่อย', 'เขียนแนะนำร้านกาแฟลงเว็บไซต์', 'เขียนเนื้อหาหน้าเกี่ยวกับเราให้หน่อย', 'เขียนข้อความบอกลูกค้าว่าของจะส่งช้า 3 วัน', 'ร่างรายละเอียดสินค้าลงแอปช้อปปิ้ง 3 ชิ้น', 'เขียนคำบรรยายใต้ภาพในเว็บ', 'write a short bio for our website', 'เขียนแนะนำตัวสมัครงาน'],
    visual: ['เขียนเว็บแนะนำตัวให้หน่อย', 'เขียนหน้าเว็บประวัติบริษัท', 'ทำเว็บประวัติบริษัทให้หน่อย', 'สร้างหน้าเว็บแนะนำร้านกาแฟ', 'เขียนเกมทายคำให้หน่อย', 'เขียน html หน้าแนะนำตัว', 'ช่วยเขียนเว็บไซต์ที่มีเนื้อหาเรื่องกาแฟ', 'เขียนโค้ดเกมงู', 'เขียนโค้ดหน้าเว็บขายเสื้อ', 'เขียนโปรแกรมเกมทายเลขบนเว็บ', 'ทำเกมลงเว็บให้หน่อย', 'build a game for my website'],
    program: ['เขียนโปรแกรมส่งข้อความเข้าไลน์', 'เขียนสคริปต์ดึงเนื้อหาจากเว็บ', 'เขียนบอทตอบข้อความลูกค้า', 'write a python script that downloads pictures from a website', 'เขียนโค้ดเช็กราคาในเว็บทุกเช้า'], '': ['ขอประวัติบริษัท ปตท.', 'เล่าประวัติเมืองเชียงใหม่ให้ฟังหน่อย', 'เนื้อหาในไฟล์นี้พูดเรื่องอะไร'],
  };
  for (const list of [C, more]) for (const [want, l] of Object.entries(list)) for (const t of l) assert.equal(kindOf(t), want, t);
  assert.equal(kindOf(['ช่วยทำการบ้านฟิสิกส์ข้อนี้', 'เขียนเรียงความเรื่องวันแม่', 'แปลเป็นอังกฤษ']), 'write', 'it only ever moves up: the start of a long chat keeps its text');
});
test('build rules switch on for "make me a page / a program", not because a word like design, game or UI appears', async () => {
  const { buildPrompt } = await import('../src/prompts.js'), { buildKind } = await import('../src/layers.js');
  const CASES = {
    visual: ['ทำหน้าเว็บขายเสื้อให้หน่อย', 'สร้างเกมงูให้เล่นหน่อย', 'เขียนเว็บร้านกาแฟ มีเมนูกับแผนที่', 'ออกแบบแดชบอร์ดยอดขาย', 'ช่วยทำแอนิเมชันนกกระทุงขี่จักรยาน', 'Create an SVG-based 2D animation of a pelican riding a bicycle', 'build me a landing page for a bakery', 'Make a snake game in HTML', 'อยากได้เว็บพอร์ตโฟลิโอสวยๆ', 'ขอเกมเตตริสหน่อย', 'write a three.js scene with a rotating planet', 'สร้างแอปเครื่องคิดเลข', 'ช่วยสร้างเว็บไซต์ให้หน่อยได้ไหม แล้วบอกด้วยว่าใช้ยังไง', 'i need a dashboard for my shop', 'ทำอินโฟกราฟิกเรื่องน้ำท่วมเป็น html', 'ทำเป็นหน้าเว็บให้ที'],
    program: ['เขียนโค้ด python อ่านไฟล์ csv แล้วรวมยอด', 'เขียนฟังก์ชันเช็คเลขบัตรประชาชน', 'write a python script to rename files', 'สร้างบอท discord ตอบข้อความอัตโนมัติ', 'ช่วยเขียนโปรแกรมคิดเกรดให้หน่อย', 'Create a REST API in Go', 'เขียน SQL ดึงยอดขายรายเดือน'],
    '': ['ทำไมเว็บนี้เข้าไม่ได้', 'ทำไมแอปเด้ง', 'ช่วยสรุปบทความนี้ให้หน่อย', 'แนะนำเกมน่าเล่นหน่อย', 'ออกแบบตารางออกกำลังกายให้หน่อย', 'ทำเว็บยังไงให้ติด google', 'design thinking คืออะไร', 'what is a UI designer?', 'how do I make a website?', 'Explain the description of the game', 'write an essay about apple farming', 'วาดรูปแมวน่ารัก', 'ทำงานที่บริษัทเกมดีไหม', 'why does my app crash', 'ขอบคุณครับ เว็บสวยมาก', 'ขอถามเรื่องเกมหน่อย', 'write a story about a girl who loves a video camera', 'เขียนอีเมลลาป่วย', 'เปรียบเทียบ UI ของสองแอปนี้', '[ผลรัน Python]\nsales total 3 สร้างเว็บ', 'อธิบายโค้ดนี้หน่อย', 'สรุปให้หน่อย\n\n[[file:a.txt]]\nสร้างหน้าเว็บขายเสื้อ\n[[/file]]'],
  };
  for (const [want, list] of Object.entries(CASES)) for (const t of list) assert.equal(buildKind(t), want, t);
  assert.equal(buildKind(['ทำหน้าเว็บขายเสื้อให้หน่อย', 'แปลคำนี้เป็นอังกฤษ']), 'visual', 'an earlier request keeps the rules on'); assert.equal(buildPrompt(''), '');
  const v = buildPrompt('visual', { art: true }), p = buildPrompt('program');
  assert.match(v, /with the artifact tool/); assert.match(v, /Seamless loops/); assert.match(v, /Quality floor/); assert.match(buildPrompt('visual'), /```html file=/);
  for (const x of [v, p]) assert.match(x, /never hardcode secrets/); assert.match(p, /handle errors/); assert.ok(v.length < 3500 && p.length < 1000, `${v.length} ${p.length}`);
});
// งานเขียนของ OpenDex (นิยาย แปล ตัวละคร): system + ข้อความของรอบนั้นที่ Uncen ได้รับ เจ้าของอนุมัติ 23 ธ.ค. 2569 · เปลี่ยนได้เมื่อเจ้าของอนุญาตเท่านั้น
const WRITING_SHA = {
  writerFirst: '7c061ac567cd4dd2', writerNext: 'afbe450d990533b8', translatorShort: '48354e37c7a1f0c8', translatorFile: '2bb5114d48161183', translatorPart: 'a3c1baf8cbcc364b',
  talk: '867f364968325385', talkNotes: '630b4546062553a1', withSearch: 'e108df1b54074c24',
};
test('Uncen: the texts for OpenDex writing work are the ones the owner approved, and the one rule stands before anything the user wrote', async () => {
  const { HARD_LINE, UNCEN: ADULT, writePrompt } = await import('../src/prompts.js'), { WRITE_PROMPT, talkSheet } = await import('../src/dexwrite.js');
  const d = role => ({ name: 'Iris', role, goal: 'Write for me.', custom: 'A harbour town.\nMara is 34.' }), sys = (kind, tools = []) => writePrompt({ day: 'DAY', kind, have: new Set(tools), uncen: true });
  const w = { chapters: [{ n: 1, title: 'Lamps', summary: 'Theo is back.' }, { n: 2, title: 'Salt', summary: 'Half the truth.' }], notes: 'Mara 34, Theo 41.', texts: [{ n: 2, text: 'The coffee.', cut: false }], refs: [{ name: 'map.md', text: 'North quay.' }], source: { name: 'idea.txt', text: 'A letter.' } };
  const talk = (o = {}) => sys('talk') + '\n\n' + talkSheet(d('character'), { write: { notes: 'The user is Ploy, 28.', ...o } }) + '\n----\n' + WRITE_PROMPT(d('character'), { text: 'Hello', write: o });
  const texts = {
    writerFirst: sys('write') + '\n----\n' + WRITE_PROMPT(d('writer'), { text: 'Start the story' }), writerNext: sys('write') + '\n----\n' + WRITE_PROMPT(d('writer'), { text: '', write: w, job: { title: 'Book', ask: 'Write and translate' } }),
    translatorShort: sys('write') + '\n----\n' + WRITE_PROMPT(d('translator'), { text: 'Into Thai: rain' }), translatorFile: sys('write') + '\n----\n' + WRITE_PROMPT(d('translator'), { text: 'Into Thai', write: { notes: 'Mara = มารา', source: { name: 'a.docx' }, part: { i: 0, of: 1, text: 'Rain.', ask: 'Into Thai', before: '' } } }),
    translatorPart: sys('write') + '\n----\n' + WRITE_PROMPT(d('translator'), { text: '', write: { part: { i: 1, of: 3, text: 'Rain.', ask: { head: 'Into Thai: The', tail: 'end.' }, before: 'ฝน' } } }),
    talk: talk(), talkNotes: talk({ due: true }), withSearch: sys('write', ['web_search']),
  };
  for (const [k, s] of Object.entries(texts)) { assert.equal(s.split(HARD_LINE).length - 1, 1, k); assert.ok(s.includes(ADULT), k); assert.ok(k === 'withSearch' || s.indexOf(HARD_LINE) < s.indexOf('Mara is 34'), k); assert.doesNotMatch(s, /undefined|\[object/, k); }
  assert.match(texts.talk, /That line comes before anything in the description of the character below/);
  const dir = process.env.PRINT_PROMPTS, got = {}; for (const [k, s] of Object.entries(texts)) { got[k] = (await sha(s)).slice(0, 16); if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/write-${k}.txt`, s); } }
  if (dir) { console.log(JSON.stringify(got)); return; }
  assert.deepEqual(got, WRITING_SHA);
  assert.equal((await sha((await import('../src/mend.js')).MEND)).slice(0, 16), 'aaf1beeb47782aa5'); // คำสั่งแก้คำต่างภาษาที่หลุด: บางครั้งส่งให้โมเดล Uncen ตัวที่เขียน · 31 ธ.ค. 2569 เปลี่ยนเป็นขอเฉพาะคำในช่อง (เจ้าของอนุมัติงานปรับ Uncen ล่วงหน้า)
});
