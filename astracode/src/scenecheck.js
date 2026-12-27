// เครื่องมือ check_scene: ตรวจฉาก three.js จากของจริงในฉาก (scene3d.js) แล้วบอกเป็นข้อ ๆ พร้อมบรรทัดของโค้ดและระยะที่ต้องขยับ
// เปิดสองจอ (คอมและมือถือ) ในเบราว์เซอร์บนเซิร์ฟเวอร์ซึ่งไม่มี WebGL: three.js ทำงานกับตัวแทน แล้วเราอ่านฉากและวาดภาพเอง
import { limited, sha } from './core.js';
import { CAP_SEE, PHONE_UA, VIEWS, blockedSite, browserMs, runBrowser } from './browser.js';
import { safeUrl } from './dexwatch.js';
import { HOOK3D_CLOCK, KIT3D } from './scene3d.js';
import { HOME, openPage, remote, serveSet } from './usepage.js';

export const SCENE_HOUR = 15, SCENE_FREE = 5; // ครั้งต่อคนต่อชั่วโมง

/* global window, document, innerWidth, innerHeight, O_OPEN */
async function sceneRun(x, O) {
  const one = async view => { // เปิดหน้าหนึ่งขนาดจอ รอจนฉากวาดเฟรมแรก
    const S = await O_OPEN(x, { ...O, view: view.v, phone: view.phone, dpr: view.phone ? 3 : 1, init: O.hook }); if (S.err && !/^HTTP/.test(S.err)) return { dead: S.err, S };
    if (O.click) { for (const l of [S.pg.getByRole('button', { name: O.click }), S.pg.getByText(O.click)]) if (await l.first().isVisible().catch(() => false)) { await l.first().click({ timeout: 3000 }).catch(() => {}); break; } }
    await S.pg.waitForFunction(() => window.__ky3 && window.__ky3.seen.size, null, { timeout: 7000 }).catch(() => {}); await new Promise(r => setTimeout(r, 700)); return { S, ok: await S.pg.evaluate(O.kit).catch(e => (S.log.errs.push({ s: 'reader: ' + String(e.message).slice(0, 150) }), false)) };
  };
  const [pc, ph] = await Promise.all([one({ v: O.pcView }), one({ v: O.phoneView, phone: true })]), end = async r => { await Promise.all([pc, ph].map(p => p.S?.ctx.close().catch(() => {}))); return r; };
  if (pc.dead) return end({ dead: pc.dead }); const errs = pc.S.log.errs.map(e => e.s), bad = pc.S.log.bad.map(e => e.s); if (!pc.ok) return end({ none: true, errs, bad });
  const phone = ph.ok ? await ph.S.pg.evaluate(() => { const X = window.__ky3.check, s = X.scene({ ms: 4000, inst: 8 }); if (s.none) return null; const K = window.__ky3; K.hold(); K.tally = { calls: 0, tris: 0, passes: 0 }; K.step(16); return { frame: X.slim(s.frame), b64: X.eyes(innerWidth, innerHeight), w: innerWidth, h: innerHeight, calls: K.tally.calls, tris: K.tally.tris }; }).catch(() => null) : null;
  const d = await pc.S.pg.evaluate(async o => {
    const X = window.__ky3.check, K = window.__ky3; if (K.hold && K.waiting()) { K.hold(); for (let i = 0; i < 75; i++) K.step(1000 / 30); } /* ดูที่วินาทีเดียวกันของฉากทุกครั้ง: เทียบกับการตรวจครั้งก่อนได้จริง */
    const s = X.scene({ ms: 12000 }); if (s.none) return { none: true, scenes: s.scenes }; const f = X.facts(), top = X.fold(s.bad).slice(0, 9), pic = await X.sheet({ marks: X.marksOf(top), phone: o.phone }), rev = window.__THREE__ || ''; let m = null, strip = '';
    try { m = X.motion({ ms: 11000 }); if (m && m.shots && m.shots.length && o.move) strip = X.strip(m.shots, { marks: (m.apart || []).slice(0, 4).concat((m.roles || []).slice(0, 4)).map((a, i) => ({ n: i + 1, id: a.me.id })) }); } catch (e) { m = { failed: String(e && e.message).slice(0, 120) }; }
    const starts = m && m.still && !o.clicked ? [...document.querySelectorAll('button,a,[role=button],[onclick]')].filter(e => e.getClientRects().length).map(e => (e.innerText || '').trim().replace(/\s+/g, ' ')).find(t => t.length < 40 && /start|play|begin|launch|run\b|\bgo\b|เริ่ม|เล่น|ออก(?:ตัว|วิ่ง)/i.test(t)) : ''; return { rev, f, s: X.slim(s), m: X.slim(m), sp: X.slim(X.speed()), pic, strip, starts };
  }, { phone: phone && phone.b64 ? { b64: phone.b64, w: phone.w, h: phone.h } : null, move: O.move, clicked: O.click }).catch(e => ({ fail: String(e && e.message || e).slice(0, 200) }));
  if (phone) delete phone.b64; return end({ ...d, phone, errs, bad });
}

const n2 = x => { const v = Math.abs(+x); return v >= 100 ? (+x).toFixed(0) : v >= 10 ? (+x).toFixed(1) : (+x).toFixed(v >= .1 ? 2 : 3); }, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** ที่อยู่ในโค้ด: ไฟล์:บรรทัด ของคำสั่งที่สร้างชิ้นนี้ · บรรทัดเดียวใช้สร้างหลายชิ้นก็บอกไว้ */
export const lineOf = (at, start = 'index.html', home = HOME) => { if (!at) return ''; let f = at.f; try { f = decodeURIComponent(f.startsWith(home) ? f.slice(home.length) : f.replace(/^kp:\//, '')); } catch { /* ใช้ตามเดิม */ } f = f.split(/[?#]/)[0] || start; return `[${f}:${at.n}${at.c > 3 ? `, this line makes ${at.c} parts` : ''}]`; };
const move = (v, d) => { if (!v) return ''; const k = (d + Math.min(.02, d * .15)) / (Math.hypot(...v) || 1), m = v.map(x => -x * k), s = m.map(x => (Math.abs(x) < d * .04 ? 0 : x)); return `move it by (${s.map(n2).map(x => (+x === 0 ? '0' : x)).join(', ')})`; };
/** หนึ่งบรรทัดของปัญหาหนึ่งข้อ */
export function sayBad(e, at) {
  const who = e.me.name + (e.n > 1 ? ` and ${plural(e.n - 1, 'part')} joined to it` : ''), ln = at(e.me.at);
  if (e.kind === 'loose') return `${who}: touches nothing. Gap of ${n2(e.d)}, ${e.dir} ${e.to.name}. To join them, ${move(e.v, e.d)}. ${ln}`;
  if (e.kind === 'hangs') return `${who}: hangs ${n2(e.d)} ${e.ground ? 'above the ground' : `${e.dir} ${e.to?.name}`} and touches nothing. ${e.v ? `To set it down, ${move(e.v, e.d)}. ` : ''}${ln}`;
  if (e.kind === 'sunk') return `${who}: goes ${n2(e.d)} into the ground${e.share > .3 ? ` (${Math.round(e.share * 100)}% of it is below)` : ''}. Raise it by ${n2(e.d)}. ${ln}`;
  if (e.kind === 'buried') return `${who}: completely under the ground, nobody can see it. ${ln}`; return `${who}: ${e.kind}. ${ln}`;
}
/** ข้อเหมือนกันจากบรรทัดเดียวกันรวมเป็นข้อเดียว */
const fold = l => { const out = []; for (const e of l) { const k = [e.kind, e.me.at?.f, e.me.at?.n, e.me.name.replace(/[#\d]+/g, '')].join(), o = out.find(x => x.k === k); if (o && e.me.at) { o.more++; continue; } out.push({ k, e, more: 0 }); } return out; };
const cutText = (f, name) => { if (!f) return ''; const p = Math.round(f.off * 100), h = Math.round(f.tall * 100), w = Math.round(f.wide * 100); if (f.behind > .5) return `${name}: the camera looks away from it, or stands inside it.`; return p >= 4 && !f.whole ? `${name}: ${p}% of the subject is cut off (${f.sides.join(' and ') || 'edge'}). Move the camera back or widen the view when the screen is narrow.` : `${name}: ${f.whole ? 'the view covers the scene' : `the whole subject is on the screen, ${h}% of its height and ${w}% of its width${h < (f.game ? 10 : 25) && w < 25 ? ', which is small: move the camera closer' : ''}`}.`; };

export function sceneText(d, { name, start, home }) {
  const at = x => lineOf(x, start, home), { f, s, m, sp, phone } = d, bad = fold(s.bad), out = [], sub = f.subject;
  out.push(`${name}: three.js${d.rev ? ' r' + d.rev : ''}, ${plural(f.parts, 'part')}, ${f.named === f.parts ? 'all named' : f.named ? `${f.parts - f.named} without a name` : 'none of them named'}. ${sub ? `Main subject: ${sub.name} (${plural(sub.n, 'part')})` : 'The whole scene is the subject'}, ${f.size.map(n2).join(' x ')} (x, y, z). World axes: +y is up; "front" in the picture is seen from +z.`);
  const list = bad.slice(0, 9).map((b, i) => `${i + 1}. ${sayBad(b.e, at)}${b.more ? ` The same for ${plural(b.more, 'more part')} from this line.` : ''}`); for (const x of s.fight || []) list.push(`${list.length + 1}. ${x.a.name} and ${x.b.name}: two surfaces in exactly the same place, so they flicker (${Math.max(1, Math.round(x.n * 100))}% of the screen). Lift one by about ${n2(Math.max(.01, Math.max(...f.size) * .004))} or use polygonOffset. ${at(x.a.at)} ${at(x.b.at)}`);
  for (const x of f.nan) list.push(`${list.length + 1}. ${x}: its coordinates are not numbers (NaN), so it is not drawn.`); if (s.dark) list.push(`${list.length + 1}. There is no light, and the materials need one: everything is black.`);
  const mv = []; if (m && !m.failed) {
    if (m.still) mv.push('Nothing moved in 4 seconds.' + (!m.waits ? ' The animation loop does not run.' : d.starts ? ` To see it move, call again with click: ${JSON.stringify(d.starts)}.` : '')); else {
      mv.push(`${plural(m.moves, 'part')} move${m.moves === 1 ? 's' : ''}${m.period ? `, the movement repeats every ${n2(m.period)} s` : ''}.`);
      for (const a of m.apart || []) mv.push(`- ${a.me.name}${a.n > 1 ? ` and ${plural(a.n - 1, 'part')} joined to it` : ''}: comes off while moving, up to ${n2(a.d)} away from ${a.to?.name} (at ${n2(a.t)} s). ${at(a.me.at)}`);
      for (const r of m.roles || []) mv.push(r.to ? `- ${r.say}: ${r.me.name} is ${r.lo > r.tol ? `never on ${r.to.name}, ${n2(r.lo)} to ${n2(r.hi)} away` : `up to ${n2(r.hi)} away from ${r.to.name}`}. Let it follow the position of ${r.to.name} in every frame. ${at(r.me.at)}` : `- ${r.say}: ${r.me.name} ${r.hi > r.tol ? `is up to ${n2(r.hi)} above` : `goes ${n2(-r.lo)} into`} the ground. ${at(r.me.at)}`);
      for (const w of m.tumble || []) mv.push(`- ${w}: turns about the wrong axis, so it tumbles. It should turn about its own thin axis.`); if (mv.length === 1) mv.push(`Checked at 8 moments: nothing comes off${m.fine?.length ? `; ${m.fine.join(', ')}: correct all the time` : ''}.`);
    }
  }
  const calls = phone?.calls || m?.calls || 0, tris = phone?.tris || m?.tris || sp.tris, many = calls <= 150 && sp.meshes > 500, sm = [`${calls} draw calls (${calls > 300 ? 'too many: under 150 is comfortable' : calls > 150 ? 'a lot: under 150 is comfortable' : many ? `fine from this view, but ${sp.meshes} when everything is in view` : 'fine'}), ${Math.round(tris / 1000)}k triangles (${tris > 6e5 ? 'too many' : tris > 3e5 ? 'a lot' : 'fine'})${sp.tex > 6e7 ? `, ${Math.round(sp.tex / 1048576)} MB of textures in memory (${sp.tex > 1.5e8 ? 'too much' : 'a lot'})` : ''}.`];
  if (phone?.frame?.dpr > 2.01) sm.push(`- It draws at ${n2(phone.frame.dpr)}x on phones: setPixelRatio(Math.min(devicePixelRatio, 2)).`); if (calls > 150 || many) { let left = 0; for (const c of sp.copies) if (left++ < 3) sm.push(`- ${c.of?.length > 1 ? `${c.n} parts of the same shape and material (${c.of.slice(0, 3).join(', ')}${c.of.length > 3 ? ', …' : ''})` : `${c.n} copies of ${c.me.name.replace(/ #\d+$/, '')}`} are drawn one by one: one InstancedMesh saves ${c.n - 1} draw calls. ${at(c.me.at)}`); for (const c of sp.merge) if (left++ < 3 && !sp.copies.some(q => q.me.at?.n === c.me.at?.n)) sm.push(`- ${c.n} still parts share the material of ${c.me.name}: mergeGeometries saves ${c.n - 1} draw calls. ${at(c.me.at)}`); }
  if (sp.shadow > 1) sm.push(`- ${sp.shadow} lights cast shadows: each one draws the scene again. Keep one.`); if (sp.glass) sm.push(`- ${plural(sp.glass, 'part')} with transmission: the whole scene is drawn one more time for it.`); if (m?.js > 6) sm.push(`- The code of one frame takes ${n2(m.js)} ms here, about ${Math.round(m.js * 4)} ms on a phone (16 ms is the limit).`); if (m?.grow > 20) sm.push(`- ${m.grow} new geometries appeared in 4 seconds and were not disposed: memory grows until the page dies.`); for (const x of sp.files) sm.push(`- ${x.u} is ${(x.b / 1048576).toFixed(1)} MB: shrink it with shrink_model or smaller textures.`);
  out.push(list.length ? `To fix, worst first (the numbers are the red circles in the picture):\n${list.join('\n')}` : 'No part floats, sinks or flickers.');
  if (s.air?.length) { const l = fold(s.air); out.push(`In the air, fine if meant: ${l.slice(0, 5).map(x => `${x.e.me.name}${x.more ? ` (${x.more + 1})` : ''}, ${n2(x.e.d)} up`).join('; ')}.`); } if (s.hid?.length) out.push(`Hidden inside another part, so nobody sees it (fine for joints): ${s.hid.slice(0, 4).map(x => `${x.me.name} in ${x.to.name} ${at(x.me.at)}`).join('; ')}${s.hid.length > 4 ? ` and ${s.hid.length - 4} more` : ''}.`);
  out.push(['On the screen:', cutText(s.frame, 'PC 1280x800'), cutText(phone?.frame, 'Phone 390x844')].filter(Boolean).join('\n')); if (mv.length) out.push(`Movement: ${mv.join('\n')}`); out.push(`Smoothness on a phone: ${sm.join('\n')}`);
  if (d.errs?.length) out.push(`JavaScript errors:\n${d.errs.slice(0, 6).map(e => '- ' + e).join('\n')}`); if (d.bad?.length) out.push(`Files that did not load:\n${d.bad.slice(0, 6).map(e => '- ' + e).join('\n')}`);
  if (f.named < f.parts * .5) out.push('Give every part a name (mesh.name = "beak", group.name = "head"): then this check can also follow feet, hands and wheels, and the user can point at a part.'); if (s.cut) out.push('The scene is very large: only part of it was compared.');
  return { text: out.filter(Boolean).join('\n\n'), n: list.length + (m?.apart?.length || 0) + (m?.roles?.length || 0) + (m?.tumble?.length || 0) };
}

/** เทียบกับการตรวจครั้งก่อนของหน้านี้ (ไม่เกิน 2 ชั่วโมง): แก้แล้วกี่ข้อ เหลืออะไร มีอะไรพังใหม่ */
export function sinceLast(was, now) {
  const count = l => l.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map()), a = count(was.l), b = count(now.l), say = k => k.split('|')[1], done = [], neu = []; let left = 0; for (const [k, n] of a) { const m = b.get(k) || 0; left += Math.min(n, m); if (m < n) done.push(k); } for (const [k, n] of b) if (n > (a.get(k) || 0)) neu.push(k);
  if (!a.size && !b.size) return ''; const l = (x, w) => `${x.length} ${w} (${x.slice(0, 5).map(say).join(', ')}${x.length > 5 ? ', …' : ''})`; return `Since the last check: ${[done.length && l(done, 'fixed'), left && `${left} still there`, neu.length && l(neu, 'new, so your last change caused ' + (neu.length > 1 ? 'them' : 'it'))].filter(Boolean).join('; ') || 'no change'}.${was.calls && now.calls && Math.abs(was.calls - now.calls) > was.calls * .1 ? ` Draw calls ${was.calls} → ${now.calls}.` : ''}\n\n`;
}

export async function checkScene(a, { env, who, paid, files, sees, pid }) {
  const no = result => ({ ok: false, result, label: 'check the 3D scene', q: String(a.url || '').slice(0, 80) }); if (!env.BROWSER) return no('Error: the browser is not available now.');
  const o = { home: HOME, pcView: VIEWS.pc, phoneView: VIEWS.phone, ua: PHONE_UA, hook: HOOK3D_CLOCK, kit: KIT3D, click: String(a.click || '').slice(0, 80), move: a.movement !== false }; let name = '';
  if (/^https?:\/\//i.test(String(a.url || '')) || (a.url && !files?.size)) { const u = safeUrl(/^https?:\/\//i.test(a.url) ? a.url : 'https://' + a.url); if (!u) return no('Error: this is not a public web address. Give a full http(s) URL without a port, IP address or login.'); if (await blockedSite(u.hostname)) return no('Error: this site is on the filter for adult content or malware, so the browser does not open it.'); o.url = u.href; name = u.host + u.pathname.replace(/\/$/, ''); }
  else { const s = serveSet(files, a.url); if (s.why) return no(s.why); Object.assign(o, { files: s.files, start: s.start }); name = s.start; }
  if (who && await limited(env, 'scene:' + who, paid ? SCENE_HOUR : SCENE_FREE, 3600e3)) return no(`Error: limit reached (${paid ? SCENE_HOUR : SCENE_FREE} scene checks an hour). Go on with what you know.`); if (await browserMs(env) > CAP_SEE) return no('Error: the browser has used its time for this month.');
  const r = await runBrowser(env, remote(sceneRun, o).replaceAll('O_OPEN', () => `(${openPage.toString()})`), { timeout: 75e3 }), d = r.result; if (!d || d.dead || d.fail) return no(`Error: the scene could not be checked: ${String(d?.dead || d?.fail || r.error || 'no answer').replace(/^page\.goto: /, '')}`);
  if (d.none) return no(`Error: no three.js scene was drawn on this page.${d.errs?.length ? ` JavaScript errors:\n${d.errs.slice(0, 6).map(e => '- ' + e).join('\n')}` : ' When the scene starts after a click, give click: the text on that button. Only three.js scenes can be read.'}${d.bad?.length ? `\nFiles that did not load:\n${d.bad.slice(0, 6).map(e => '- ' + e).join('\n')}` : ''}`);
  const t = sceneText(d, { name, start: o.start || 'index.html', home: o.url ? new URL('.', o.url).href : HOME }), pics = [d.pic && { view: 'six sides and the phone', b64: d.pic }, d.strip && { view: 'eight moments', b64: d.strip }].filter(Boolean);
  const now = { at: Date.now(), l: d.s.bad.concat(d.m?.apart?.map(x => ({ kind: 'off', me: x.me })) || [], d.m?.roles?.map(x => ({ kind: 'role', me: x.me })) || []).map(e => `${e.kind}|${e.me.name.replace(/ ?#\d+$/, '')}`), calls: d.phone?.calls || d.m?.calls || 0 }, key = env.SLIPS && `up/s-${who || 'x'}/${(await sha('scene:' + (pid || '') + name)).slice(0, 24)}`, was = key ? await env.SLIPS.get(key).then(x => x && x.json()).catch(() => null) : null; if (key) await env.SLIPS.put(key, JSON.stringify(now), { httpMetadata: { contentType: 'application/json' } }).catch(() => {});
  const since = was && was.at > Date.now() - 2 * 3600e3 ? sinceLast(was, now) : '';
  return { ok: true, n: t.n, q: name, label: t.n ? `${t.n} to fix in the scene` : 'the scene is in order', step: { of: d.f.parts }, pics, result: `${since}${t.text}${sees && pics.length ? `\n\nPictures: six sides of the subject${d.phone ? ' and the phone screen' : ''}${d.strip ? '; eight moments of the movement' : ''}.` : ''}${t.n ? '\n\nFix these, then call check_scene once more.' : ''}` };
}
