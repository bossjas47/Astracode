// Kyber TikTok Auto (Beta): โพสต์คลิปขายของลง TikTok ให้อัตโนมัติจากเครื่องลูกค้า
// - ใช้เบราว์เซอร์ที่ลูกค้าล็อกอินเอง (แยกโปรไฟล์ต่อบัญชี) · เราไม่เก็บรหัส/คุกกี้ไว้ที่เซิร์ฟเวอร์
// - ไม่หลบระบบตรวจจับ: เจอ CAPTCHA/ยืนยันตัวตน = หยุดบัญชีนั้นแล้วแจ้งให้ลูกค้ากดผ่านเอง
// - ขั้นตอน/ตัวเลือกปุ่ม (FLOW) แก้จากเซิร์ฟเวอร์ได้ (/api/tiktok/flow) เพื่อตามหน้า TikTok ที่เปลี่ยนบ่อย โดยไม่ต้องออกแอปใหม่
// ไฟล์นี้เป็นลอจิกล้วน: คุมเบราว์เซอร์ผ่าน driver ที่มี eval / click(x,y) / insertText / setFiles / screenshot / goto / url
const fs = require('fs'), path = require('path');

const VIDEO_RE = /\.(mp4|mov|m4v|webm)$/i;

// คำ/ตัวเลือกบนหน้า TikTok Studio (ไทย + อังกฤษ) · เป็นค่าเริ่มต้น เซิร์ฟเวอร์ส่งชุดใหม่มาทับได้
const FLOW = {
  version: 1,
  uploadUrl: 'https://www.tiktok.com/tiktokstudio/upload?from=upload',
  loginUrl: 'https://www.tiktok.com/login',
  fileInput: 'input[type=file][accept*="video"], input[type=file]',
  uploaded: [{ text: '^(อัปโหลดแล้ว|Uploaded)' }, { css: '[data-e2e="upload_status_success"]' }],
  caption: [{ css: '[data-e2e="caption_container"] [contenteditable="true"]' }, { css: '.public-DraftEditor-content[contenteditable="true"]' }, { css: '[contenteditable="true"]' }],
  addLink: [{ text: '^(เพิ่มลิงก์|Add link)$' }, { css: '[data-e2e="anchor_container"] button' }],
  linkTypeProduct: [{ text: '^(สินค้า|Products?)$' }],
  next: [{ text: '^(ถัดไป|Next)$' }],
  productSearch: [{ css: 'input[placeholder*="ค้นหา"]' }, { css: 'input[placeholder*="Search"]' }],
  productRow: { css: '[data-e2e="product_item"], .product-item, tr, li' },
  productPick: { css: 'input[type=radio], input[type=checkbox], [role=radio], [role=checkbox]' },
  addProduct: [{ text: '^(เพิ่ม|Add)$' }],
  post: [{ css: '[data-e2e="post_video_button"]' }, { text: '^(โพสต์|Post)$' }],
  posted: [{ text: 'โพสต์วิดีโอแล้ว|โพสต์แล้ว|Your video (has been|was) (posted|uploaded)|Video published' }, { urlRe: '/tiktokstudio/content' }],
  captcha: [{ css: '#captcha_container, #captcha-verify-image, .captcha_verify_container, [class*="captcha"]' }, { text: 'ยืนยันเพื่อดำเนินการต่อ|Verify to continue|ลากตัวเลื่อน|Drag the slider' }],
  loggedOut: [{ urlRe: '/login' }, { text: '^(เข้าสู่ระบบ|Log in)$' }],
  limits: { maxCaption: 2200, hashtagMax: 8 },
};

// ---- ค้นหาองค์ประกอบบนหน้า (รันในหน้าเว็บผ่าน driver.eval) ----
// คืนตำแหน่งกลางขององค์ประกอบแรกที่ตรง cand ({css} | {text: regex ของข้อความปุ่ม/ป้าย} | {urlRe}) ที่มองเห็นได้
const FIND_JS = `(cands, within) => {
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
  const root = within ? document.querySelector(within) || document : document;
  for (const c of cands) {
    if (c.urlRe) { if (new RegExp(c.urlRe).test(location.href)) return { ok: true, url: true }; continue; }
    let els = [];
    if (c.css) { try { els = [...root.querySelectorAll(c.css)]; } catch { els = []; } }
    else if (c.text) { const re = new RegExp(c.text, 'i'); els = [...root.querySelectorAll('button, [role=button], a, span, div, label, p, h1, h2, h3, li')].filter(e => re.test((e.innerText || '').trim()) && [...e.children].every(k => !re.test((k.innerText || '').trim()))); }
    const e = els.find(vis);
    if (e) { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { ok: true, x: r.left + r.width / 2, y: r.top + r.height / 2, tag: e.tagName, text: (e.innerText || e.value || '').trim().slice(0, 80), disabled: !!(e.disabled || e.getAttribute('aria-disabled') === 'true' || /disabled/i.test(e.className || '')) }; }
  }
  return { ok: false };
}`;

// รายการปุ่ม/ช่องที่กดได้บนหน้า (ให้ AI เลือก) · id = ลำดับ · ไม่รวมปุ่มอันตราย
const LIST_JS = `() => { const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && s.visibility !== 'hidden' && s.display !== 'none'; };
  const els = [...document.querySelectorAll('button, [role=button], a, input, textarea, [contenteditable=true], [role=tab], [role=radio], [role=checkbox], [role=menuitem], [role=option], label, li')].filter(vis).slice(0, 150);
  window.__kyEls = els; return els.map((e, i) => { const r = e.getBoundingClientRect(); return { id: i, tag: e.tagName.toLowerCase(), type: e.type || e.getAttribute('role') || '', text: (e.innerText || e.value || e.placeholder || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 60), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), disabled: !!(e.disabled || e.getAttribute('aria-disabled') === 'true') }; }); }`;
const DANGER_RE = /ลบ|delete|remove|log ?out|sign ?out|ออกจากระบบ|ชำระ|payment|pay now|ตั้งค่าบัญชี|account settings|privacy|ความเป็นส่วนตัว|report|รายงาน|block|บล็อก/i;
const ASSIST_SYS = 'You help a browser automation post a video on TikTok Studio. You see a screenshot and a numbered list of clickable elements. Choose ONE next action that moves toward the goal. Reply with JSON only: {"action":"click","id":<n>,"final":true|false} to click (final=true when this click completes the goal), {"action":"type","id":<n>,"text":"..."} to focus a field and type, {"action":"locate","id":<n>} when the goal is to find a field (do not type), or {"action":"fail","why":"..."} if it cannot be done. Never choose delete, log out, payment, privacy or account-settings elements. Never try to solve a CAPTCHA.';
function makeScreenAssist({ post, model }) {
  if (!post || !model) return null;
  return async ({ goal, shot, elements, tried = [] }) => {
    const list = elements.map(e => `${e.id}. <${e.tag}${e.type ? ' ' + e.type : ''}> "${e.text}"${e.disabled ? ' (disabled)' : ''}`).join('\n');
    const r = await post({ model, stream: false, max_tokens: 300, messages: [{ role: 'system', content: ASSIST_SYS }, { role: 'user', content: [{ type: 'text', text: `Goal: ${goal}\n${tried.length ? 'Already tried (did not finish the goal): ' + tried.join('; ') + '\n' : ''}Elements:\n${list}` }, ...(shot ? [{ type: 'image_url', image_url: { url: 'data:image/png;base64,' + shot } }] : [])] }] });
    if (!r.ok) throw new Error('AI ' + r.status);
    const t = String((await r.json()).choices?.[0]?.message?.content || '');
    try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return { action: 'fail', why: 'AI ตอบไม่ใช่ JSON' }; }
  };
}
const GOALS = {
  caption: 'Find the caption/description text box of the video (do not type).',
  addLink: 'Open the panel to add a link / product (shopping basket) to this video.',
  productSearch: 'Find the search box for products inside the add-product panel (do not type).',
  addProduct: 'Confirm adding the selected product link to the video (the final Add/Confirm button).',
  post: 'Publish the video now (the main Post/Publish button, not Save draft).',
};
const escRe = t => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

class StepError extends Error { constructor(step, msg, extra = {}) { super(msg); this.step = step; Object.assign(this, extra); } }

function makeFlowRunner(driver, flow = FLOW, { sleep = ms => new Promise(r => setTimeout(r, ms)), log = () => {}, jitter = (a, b) => a + Math.random() * (b - a), assist = null, learned = {}, onLearn = () => {}, onAssist = () => {} } = {}) {
  const find = (cands, within = null) => driver.eval(FIND_JS, cands, within);
  const waitFor = async (cands, ms, step, { enabled = false } = {}) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if ((await find(flow.captcha)).ok && !cands.some(c => flow.captcha.includes(c))) throw new StepError(step, 'captcha', { captcha: true });
      const r = await find(cands); if (r.ok && !(enabled && r.disabled)) return r;
      await sleep(700);
    }
    throw new StepError(step, `ไม่เจอ ${JSON.stringify(cands).slice(0, 160)} ภายใน ${Math.round(ms / 1000)} วินาที`);
  };
  const humanPause = () => sleep(jitter(600, 1600)); // เว้นจังหวะแบบคนใช้งานปกติ (ไม่ใช่การปลอมตัวหลบระบบ: แค่ไม่กดรัว)
  const click = async (cands, step, ms = 20000, opts) => { const r = await waitFor(cands, ms, step, opts); await humanPause(); await driver.click(r.x, r.y); return r; };
  // หาองค์ประกอบตามขั้นตอนก่อน (รวมปุ่มที่เคยเรียนรู้) · ไม่เจอ = ให้ AI ดูหน้าจอแล้วเลือกเอง (สูงสุด 5 การกระทำ) · สำเร็จ = จำไว้ใช้ครั้งหน้า
  // kind: 'click' (กดให้ด้วย) | 'locate' (คืนตำแหน่งช่อง ไม่กด)
  const need = async (key, kind, step, ms = 20000, opts = {}) => {
    const cands = [...(learned[key] || []), ...flow[key]];
    try { const r = await waitFor(cands, assist && GOALS[key] ? Math.min(ms, 12000) : ms, step, opts); if (kind === 'click') { await humanPause(); await driver.click(r.x, r.y); } return r; }
    catch (e) { if (e.captcha || !assist || !GOALS[key]) throw e; }
    const tried = [];
    for (let i = 0; i < 5; i++) {
      if ((await find(flow.captcha)).ok) throw new StepError(step, 'captcha', { captcha: true });
      const elements = (await driver.eval(LIST_JS)).filter(x => !DANGER_RE.test(x.text));
      let shot = null; try { shot = Buffer.from(await driver.screenshot()).toString('base64'); } catch { /* ไม่มีภาพ */ }
      const a = await assist({ goal: GOALS[key], shot, elements, tried }).catch(err => ({ action: 'fail', why: err.message }));
      const el = elements.find(x => x.id === a.id);
      onAssist({ key, action: a.action, text: el?.text || '', why: a.why || '' });
      if (a.action === 'fail' || !el) throw new StepError(step, `AI หาทางไปต่อไม่ได้: ${a.why || 'ไม่ได้เลือกองค์ประกอบ'}`, { assisted: true });
      if (DANGER_RE.test(el.text)) throw new StepError(step, `AI เลือกปุ่มอันตราย "${el.text}" ระบบไม่กด`, { assisted: true });
      const learn = () => { if (el.text) { const c = { text: '^' + escRe(el.text) + '$' }; learned[key] = [c]; onLearn(key, c); } };
      if (a.action === 'locate') { learn(); return { ok: true, x: el.x, y: el.y, text: el.text }; }
      await humanPause(); await driver.click(el.x, el.y);
      if (a.action === 'type') { await driver.insertText(String(a.text || '').slice(0, 200)); }
      tried.push(`${a.action} "${el.text}"`);
      if (kind === 'locate' && a.action === 'type') { learn(); return { ok: true, x: el.x, y: el.y, typed: true }; }
      if (a.final !== false && kind === 'click') { learn(); await sleep(1200); return { ok: true, x: el.x, y: el.y, text: el.text, assisted: true }; }
      await sleep(1200);
      const again = await find(cands); if (again.ok) { if (kind === 'click') { await humanPause(); await driver.click(again.x, again.y); } return again; }
    }
    throw new StepError(step, 'AI ลองครบ 5 ครั้งแล้วยังไปต่อไม่ได้', { assisted: true });
  };

  async function post({ file, caption, product = null }) {
    const steps = [];
    const mark = s => { steps.push(s); log(s); };
    mark('open');
    await driver.goto(flow.uploadUrl);
    await sleep(2500);
    if ((await find(flow.loggedOut)).ok && !(await find([{ css: flow.fileInput }])).ok) throw new StepError('open', 'ยังไม่ได้ล็อกอินบัญชีนี้', { loggedOut: true });
    mark('upload');
    await waitFor([{ css: flow.fileInput }], 30000, 'upload');
    await driver.setFiles(flow.fileInput, [file]);
    await waitFor(flow.uploaded, 10 * 60000, 'upload');
    mark('caption');
    const ed = await need('caption', 'locate', 'caption', 30000);
    await driver.click(ed.x, ed.y); await driver.selectAll(); await driver.press('Backspace'); await humanPause();
    await driver.insertText(String(caption || '').slice(0, flow.limits.maxCaption));
    if (product) {
      mark('product');
      await need('addLink', 'click', 'product');
      const typ = await find(flow.linkTypeProduct); if (typ.ok) { await humanPause(); await driver.click(typ.x, typ.y); }
      const nx = await find(flow.next); if (nx.ok && !nx.disabled) { await humanPause(); await driver.click(nx.x, nx.y); }
      const s = await need('productSearch', 'locate', 'product', 20000);
      await driver.click(s.x, s.y); await driver.insertText(String(product).slice(0, 80)); await driver.press('Enter'); await sleep(2500);
      const pick = await driver.eval(`(row, pickSel, name) => { const re = new RegExp(name.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&').split(/\\s+/).slice(0, 4).join('.*'), 'i');
        const rows = [...document.querySelectorAll(row)].filter(e => re.test(e.innerText || ''));
        for (const r of rows) { const p = r.querySelector(pickSel); if (p) { p.scrollIntoView({ block: 'center' }); const b = p.getBoundingClientRect(); return { ok: true, x: b.left + b.width / 2, y: b.top + b.height / 2, text: (r.innerText || '').trim().slice(0, 80) }; } }
        return { ok: false, rows: rows.length }; }`, flow.productRow.css, flow.productPick.css, String(product));
      if (!pick.ok) throw new StepError('product', `ไม่เจอสินค้า "${product}" ในรายการ`, { productMissing: true });
      await humanPause(); await driver.click(pick.x, pick.y);
      const nx2 = await find(flow.next); if (nx2.ok) { await humanPause(); await driver.click(nx2.x, nx2.y); }
      await need('addProduct', 'click', 'product', 20000, { enabled: true });
      await sleep(1500);
    }
    mark('post');
    await need('post', 'click', 'post', 60000, { enabled: true });
    await waitFor(flow.posted, 120000, 'post');
    mark('done');
    return { ok: true, steps };
  }
  return { post, find, waitFor };
}

// ---- AI: ดูภาพจากคลิป → เดาสินค้าจากรายการในร้าน + เขียนแคปชันขายของ ----
const CAPTION_SYS = 'You write TikTok Shop captions in Thai for short product videos. Look at the frames, decide which product from the shop list is shown, and write a short selling caption. Reply with JSON only: {"product":"<exact name from the list, or empty if none fits>","confidence":0-1,"caption":"<1-3 short lines in Thai, natural, with a clear reason to buy, no fake claims, no prices unless visible>","hashtags":["#tag", ...up to 6]}';
async function aiCaption({ post, model, frames = [], products = [], fileName = '', style = '' }) {
  const list = products.filter(Boolean).slice(0, 200).map((p, i) => `${i + 1}. ${p}`).join('\n') || '(no product list given)';
  const content = [{ type: 'text', text: `Shop products:\n${list}\n\nVideo file name: ${fileName}${style ? `\nSeller's style notes: ${style}` : ''}` }, ...frames.slice(0, 3).map(u => ({ type: 'image_url', image_url: { url: u } }))];
  const r = await post({ model, stream: false, max_tokens: 700, messages: [{ role: 'system', content: CAPTION_SYS }, { role: 'user', content }] });
  if (!r.ok) throw new Error('AI ' + r.status + ': ' + (await r.text().catch(() => '')).slice(0, 160));
  const d = await r.json(), t = String(d.choices?.[0]?.message?.content || '');
  const j = (() => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; } })();
  if (!j) throw new Error('AI ตอบไม่ใช่ JSON');
  const exact = products.find(p => p === j.product) || products.find(p => j.product && p.toLowerCase().includes(String(j.product).toLowerCase())) || '';
  const tags = (Array.isArray(j.hashtags) ? j.hashtags : []).map(h => '#' + String(h).replace(/^#+/, '').replace(/\s+/g, '')).filter(h => h.length > 1).slice(0, FLOW.limits.hashtagMax);
  return { product: exact, confidence: +j.confidence || 0, caption: [String(j.caption || '').trim(), tags.join(' ')].filter(Boolean).join('\n\n') };
}

// ---- คิวและตั้งเวลา (หลายบัญชี) · เก็บสถานะเป็นไฟล์ JSON ในเครื่อง ----
const DEFAULTS = { perDay: 6, gapMin: 45, from: '09:00', to: '22:00', autoPost: true };
function makeStore(file) {
  const blank = { accounts: [], posted: {}, queue: [], log: [], consent: false };
  const load = () => { try { return { ...blank, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { return { ...blank }; } };
  let st = load();
  const save = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(st, null, 1)); fs.renameSync(file + '.tmp', file); };
  return { get: () => st, set: f => { f(st); save(); return st; }, save };
}
const minutes = hhmm => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

// บัญชีไหนถึงคิวโพสต์ได้ตอนนี้ (อยู่ในช่วงเวลา, ไม่เกินจำนวน/วัน, เว้นระยะครบ, ไม่ถูกพักเพราะ CAPTCHA)
function dueAccount(st, now = Date.now()) {
  const d = new Date(now), nowMin = d.getHours() * 60 + d.getMinutes();
  for (const a of st.accounts) {
    const s = { ...DEFAULTS, ...a.settings };
    if (a.paused || !a.folder) continue;
    if (nowMin < minutes(s.from) || nowMin > minutes(s.to)) continue;
    const today = (a.history || []).filter(h => h.ok && sameDay(h.at, now));
    if (today.length >= s.perDay) continue;
    if (a.nextAt && now < a.nextAt) continue;
    return a;
  }
  return null;
}
const nextGap = (s, rnd = Math.random) => Math.round(({ ...DEFAULTS, ...s }.gapMin * (0.8 + rnd() * 0.5)) * 60000); // เว้น 80–130% ของระยะที่ตั้ง

function pendingVideos(account, posted, listDir = d => fs.readdirSync(d)) {
  let names = []; try { names = listDir(account.folder).filter(n => VIDEO_RE.test(n)).sort(); } catch { return []; }
  const done = new Set(posted[account.id] || []);
  return names.filter(n => !done.has(n)).map(n => path.join(account.folder, n));
}

module.exports = { makeScreenAssist, LIST_JS, DANGER_RE, GOALS, FLOW, FIND_JS, StepError, makeFlowRunner, aiCaption, makeStore, dueAccount, nextGap, pendingVideos, DEFAULTS, VIDEO_RE };
