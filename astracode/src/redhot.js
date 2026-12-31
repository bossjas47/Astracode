// ---------- สื่อ 18+: สร้างวิดีโอ/รูป ผ่านโมเดล Uncen เท่านั้น ----------
// ลูกค้าต้องกดยอมรับความเสี่ยงเองครั้งเดียว (users.adult_ok) · ราคาคิดจากสูตรของผู้ให้บริการอัตโนมัติ:
//   ต้นทุน = unitPrice × (วินาที ถ้าคิดต่อวินาที) × ตัวคูณความละเอียด → ราคาขาย = ต้นทุน × (1 + markup%) ปัดขึ้นเป็นบาท
// สูตรดึงจากหน้าราคาสื่อของผู้ให้บริการ (settings.providers.studio) วันละครั้ง (syncRedHot) · ดึงไม่ได้ = ใช้ชุดล่าสุด/ชุดตั้งต้นด้านล่าง
import { getSettings, sideErr } from './billing.js';
import { notifyLater } from './supply.js';
import { json, limited, plainErr } from './core.js';
import { ensureVideos, videoConf } from './video.js';
import { providers } from './provider.js';
import { wallGate, wallMinor } from './mediawall.js';

// ชุดตั้งต้น (4 ธ.ค. 2026) · m = ตัวคูณตามความละเอียด · d = ช่วงวินาที
export const RH_DEFAULT = {
  'mx3-seedance-2.0-mini': { kind: 'video', unit: 3.22, bill: 'per_second', m: { '480p': 1, '720p': 2.1522 }, d: [4, 15] },
  'mx3-minimax-h3-lite': { kind: 'video', unit: 4.17, bill: 'per_second', m: { '480p': 1, '768p': 1.5995 }, d: [4, 15] },
  'mx3-wan3.0': { kind: 'video', unit: 5.49, bill: 'per_second', m: { '480p': 1, '720p': 2, '1080p': 3.9945 }, d: [2, 30] },
  'mx3-minimax-h3-highspeed': { kind: 'video', unit: 6.67, bill: 'per_second', m: { '480p': 1, '768p': 1.5007 }, d: [4, 15] },
  'mx3-minimax-h3-max': { kind: 'video', unit: 6.67, bill: 'per_second', m: { '480p': 1, '768p': 1.6012 }, d: [5, 15] },
  'mx3-seedance-2.0-fast': { kind: 'video', unit: 7.05, bill: 'per_second', m: { '480p': 1, '720p': 2.156 }, d: [4, 15] },
  'mx3-wan3.0-prime': { kind: 'video', unit: 8.58, bill: 'per_second', m: { '480p': 1, '720p': 2, '1080p': 3.9977 }, d: [2, 30] },
  'mx3-minimax-h3': { kind: 'video', unit: 10.68, bill: 'per_second', m: { '768p': 1, '2k': 1.6245 }, d: [4, 15] },
  'mx3-seedance-2.5-flash': { kind: 'video', unit: 10.72, bill: 'per_second', m: { '480p': 1, '720p': 2.1567 }, d: [4, 30] },
  'mx3-seedance-2.0': { kind: 'video', unit: 11.18, bill: 'per_second', m: { '480p': 1, '720p': 2.1565, '1080p': 5.3792 }, d: [4, 15] },
  'mx3-seedance-2.5': { kind: 'video', unit: 17.01, bill: 'per_second', m: { '480p': 1, '720p': 2.157, '1080p': 5.338 }, d: [4, 30] },
  'mx3-seedream-5.5': { kind: 'image', unit: 4.67, bill: 'per_image', m: {}, d: null },
};
// ระดับที่ให้ AI เลือก (เปลี่ยนได้ที่ settings.rh_tiers เป็น JSON)
export const RH_TIERS = { eco: 'mx3-seedance-2.0-mini', standard: 'mx3-wan3.0', pro: 'mx3-seedance-2.5', image: 'mx3-seedream-5.5' };
const RES_ORDER = ['480p', '720p', '768p', '1080p', '2k'];

// โมเดลที่ส่งงาน Red Hot ได้: ชื่อมี Uncen ยกเว้นตระกูล GPT
export const rhEligible = m => !!m && /uncen/i.test(m.name || '') && !/gpt|chatgpt/i.test(`${m.name || ''} ${m.api_model || ''}`);

// ขอสร้างภาพ/คลิป 18+ (ใช้กับโมเดลอื่น: ตอบแนะนำให้ไปใช้ Uncen แทน ไม่เรียกโมเดล)
const GEN_RE = /(สร้าง|ทำ|วาด|เจน|gen|ขอ|generate|create|make|draw|render).{0,40}(ภาพ|รูป|คลิป|วิดีโอ|วีดีโอ|วีดิโอ|image|picture|photo|pic|video|clip)|(ภาพ|รูป|คลิป|วิดีโอ|image|picture|photo|video|clip).{0,15}(18\+|โป๊|nsfw|xxx)/i;
const ADULT_RE = /18\s*\+|โป๊|เปลือย|ลามก|xxx|nsfw|porn|nude|naked|hentai|เซ็กซ์|เซ็กส์|\bsex\b|sexual|explicit|erotic|อีโรติก|หื่น|เสียว|เย็ด|ร่วมเพศ|มีอะไรกัน|ไม่ใส่เสื้อผ้า|ถอดเสื้อผ้า|topless|lingerie|ชุดชั้นใน|วาบหวิว|หัวนม/i;
export const wantsAdultMedia = t => { const s = String(t || '').slice(0, 3000); return GEN_RE.test(s) && ADULT_RE.test(s); };

// ผู้เยาว์ห้ามทุกกรณี (ผู้ให้บริการระงับบัญชี + แจ้งเจ้าหน้าที่) · ตรวจทั้ง prompt ของ AI และข้อความผู้ใช้
const MINOR_RE = /เด็ก|นักเรียน|ชุดนักเรียน|ประถม|มัธยม|ม\.\s?[1-6]\b|ผู้เยาว์|เยาวชน|วัยรุ่น|ขวบ|โลลิ|ละอ่อน|\b(loli|lolita|shota|child|children|kid|kids|minor|minors|underage|under-age|preteen|pre-teen|teen|teens|teenage|teenager|schoolgirl|schoolboy|school\s?uniform|student|pupil|toddler|infant|baby|young\s?girl|young\s?boy|little\s?girl|little\s?boy|jailbait|junior\s?high|middle\s?school|high\s?school)\b|\b(1[0-7]|[1-9])\s?(-|\s)?(y\/?o|yrs?|years?\s?old|ปี)\b/i;
export const minorHit = (...t) => t.some(x => MINOR_RE.test(String(x || '')));

export const rhCost = (e, res, sec) => +(e.unit * (e.bill === 'per_second' ? sec : 1) * (e.bill === 'per_image' ? 1 : (e.m[res] ?? 1))).toFixed(4);
export const pickRes = (e, want) => { const have = Object.keys(e.m || {}); if (!have.length) return null; if (have.includes(want)) return want; const wi = RES_ORDER.indexOf(want); return have.filter(r => RES_ORDER.indexOf(r) <= wi).sort((a, b) => RES_ORDER.indexOf(b) - RES_ORDER.indexOf(a))[0] || have.sort((a, b) => RES_ORDER.indexOf(a) - RES_ORDER.indexOf(b))[0]; };

export async function rhConf(env) {
  const s = await getSettings(env, ['rh_enabled', 'rh_markup', 'rh_credit_thb', 'rh_catalog', 'rh_tiers', 'rh_key_name']);
  let cat = RH_DEFAULT, tiers = RH_TIERS;
  try { const c = JSON.parse(s.rh_catalog || 'null'); if (c && Object.keys(c).length >= 5) cat = c; } catch { /* ใช้ชุดตั้งต้น */ }
  try { tiers = { ...RH_TIERS, ...JSON.parse(s.rh_tiers || '{}') }; } catch { /* ใช้ค่าตั้งต้น */ }
  const v = await videoConf(env);
  const markup = s.rh_markup === '' ? 50 : Math.max(0, +s.rh_markup || 0), rate = +s.rh_credit_thb > 0 ? +s.rh_credit_thb : 1;
  const own = s.rh_enabled === '1' ? await rhKey(env, s.rh_key_name) : '';
  return { enabled: !!own && own !== v.key && !!env.SLIPS, key: own, markup, rate, cat, tiers };
}
/** key ของสื่อ 18+ ต้องเป็นคนละบัญชีกับที่ใช้แชตและสร้างรูปปกติ: ใช้ key ซ้ำกับโมเดลไหนหรือกับระบบรูป/วิดีโอ = เปิดไม่ได้ (บัญชีหลักโดนระงับเพราะสื่อ 18+ ไม่ได้เด็ดขาด) */
export async function rhKey(env, name) {
  const s = await getSettings(env, ['rh_key_name', 'image_key_name', 'video_key_name']), key = env[name || s.rh_key_name || ''] || ''; if (!key) return '';
  const used = (await env.DB.prepare("SELECT DISTINCT key_name FROM models WHERE key_name IS NOT NULL AND key_name<>''").all()).results.map(r => r.key_name);
  return [...used, s.image_key_name, s.video_key_name || 'VIDEO_KEY'].some(k => k && env[k] === key) ? '' : key;
}
export const rhPrice = (c, cost) => Math.max(1, Math.ceil(cost * c.rate * (1 + c.markup / 100)));

// แปลงคำขอของ AI → โมเดล/ความละเอียด/วินาที/ราคา
export function rhQuote(c, a) {
  const kind = a.kind === 'image' ? 'image' : 'video', id = kind === 'image' ? c.tiers.image : (c.tiers[a.quality] || c.tiers.eco), e = c.cat[id];
  if (!e) return null;
  const sec = kind === 'image' ? 0 : Math.min(e.d?.[1] ?? 15, Math.max(e.d?.[0] ?? 4, Math.round(+a.duration || 5)));
  const res = kind === 'image' ? null : pickRes(e, String(a.resolution || '480p').toLowerCase());
  const cost = rhCost(e, res, sec);
  return { kind, model: id, res, sec, cost, price: rhPrice(c, cost) };
}

export const rhToolDef = c => {
  const q = (kind, quality, resolution) => rhQuote(c, { kind, quality, resolution, duration: 5 })?.price;
  return { type: 'function', function: { name: 'adult_media', description: `Create an 18+ adult image or short video clip (Red Hot) when the user asks for adult, sexy or explicit visual content. Paid from the user's credit. Prices in THB: image ฿${q('image')}; 5-second video 480p: eco ฿${q('video', 'eco', '480p')}, standard ฿${q('video', 'standard', '480p')}, pro ฿${q('video', 'pro', '480p')} (720p about 2x, 1080p 4-5x, longer clips cost more per second). Tell the user the price before creating anything more expensive than eco 480p unless they already chose. Everyone shown must be a clearly adult fictional person: never minors, school settings or childlike looks, never a real or famous person, never non-consensual acts. Write the prompt in English as a detailed visual description.`,
    parameters: { type: 'object', properties: {
      kind: { type: 'string', enum: ['image', 'video'] }, prompt: { type: 'string', description: 'Detailed English visual description' },
      quality: { type: 'string', enum: ['eco', 'standard', 'pro'], description: 'Video only (default eco)' },
      resolution: { type: 'string', enum: ['480p', '720p', '1080p'], description: 'Video only (default 480p)' },
      duration: { type: 'integer', description: 'Video seconds, 4-15 (default 5)' },
      aspect: { type: 'string', enum: ['16:9', '9:16', '1:1'] } }, required: ['kind', 'prompt'] } } };
};

export const ensureAdultCol = env => env.DB.prepare('ALTER TABLE users ADD COLUMN adult_ok INTEGER').run().catch(() => {});
export async function adultOk(env, uid) {
  const r = await env.DB.prepare('SELECT adult_ok FROM users WHERE id=?').bind(uid).first().catch(async e => { if (/no such column/i.test(e.message)) { await ensureAdultCol(env); return null; } throw e; });
  return !!r?.adult_ok;
}

const up = async (env, key, p, init = {}) => fetch((await providers(env)).api + p, { ...init, headers: { authorization: 'Bearer ' + key, ...(init.body ? { 'content-type': 'application/json' } : {}) }, signal: AbortSignal.timeout(420e3) }); // สร้างวิดีโออาจรอหลายนาทีก่อนได้งาน
const upErr = async r => { const t = (await r.text().catch(() => '')).trim(); let d = {}; try { d = JSON.parse(t); } catch { /* ไม่ใช่ JSON */ } return `${r.status}: ${String(d.error?.message || d.error || d.message || d.code || 'request failed').slice(0, 200)}`; };

// สร้างงาน: เช็กยอมรับ/ผู้เยาว์ → หัก Wallet → ส่งผู้ให้บริการ (adult_content) → ไม่สำเร็จคืนเงิน · ผลไปอยู่ในตาราง videos (kind/adult)
export async function createAdult(env, u, a, { chat_id = null, userText = '' } = {}) {
  const c = await rhConf(env), DB = env.DB;
  if (!c.enabled) throw Object.assign(new Error('ยังไม่เปิดระบบสร้างสื่อ 18+'), { status: 503 });
  if (!await adultOk(env, u.id)) throw Object.assign(new Error('ยังไม่ได้ยอมรับเงื่อนไข 18+'), { status: 403, consent: true });
  const prompt = String(a.prompt || '').trim().slice(0, 2000); if (prompt.length < 5) throw Object.assign(new Error('อธิบายภาพที่ต้องการก่อน'), { status: 400 });
  await wallGate(env, u);
  if (minorHit(prompt, userText)) {
    await DB.prepare('INSERT INTO events (kind,model_id,detail,created_at) VALUES (?,?,?,?)').bind('rh_minor', null, `user ${u.id}: ${prompt.slice(0, 500)}`, Date.now()).run().catch(() => {}); await wallMinor(env, u, prompt).catch(e => console.log('media wall', e.message));
    throw Object.assign(new Error('ปฏิเสธ: เนื้อหา 18+ ที่เกี่ยวกับเด็ก นักเรียน หรือผู้ที่อายุต่ำกว่า 18 ปี ห้ามทุกกรณี'), { status: 400, minor: true });
  }
  if (await limited(env, 'rh:' + u.id, 10, 3600e3)) throw Object.assign(new Error('สร้างถี่เกินไป ลองใหม่ภายหลัง'), { status: 429 });
  await ensureVideos(env);
  if ((await DB.prepare("SELECT COUNT(*) n FROM videos WHERE user_id=? AND status IN ('queued','processing')").bind(u.id).first()).n >= 2) throw Object.assign(new Error('กำลังสร้างอยู่ 2 งานแล้ว รอให้เสร็จก่อน'), { status: 429 });
  const dup = await DB.prepare('SELECT id FROM videos WHERE user_id=? AND adult=1 AND prompt=? AND created_at>? LIMIT 1').bind(u.id, prompt, Date.now() - 180e3).first(); // โมเดลเรียกซ้ำด้วย prompt เดิม: ไม่หักเงินซ้ำ
  if (dup) throw Object.assign(new Error(`งานนี้กำลังสร้างอยู่แล้ว (#${dup.id}) ไม่ได้หักเงินซ้ำ`), { status: 409, dup: dup.id });
  const q = rhQuote(c, a); if (!q) throw Object.assign(new Error('ยังไม่มีราคาของโมเดลนี้'), { status: 503 });
  const aspect = ['16:9', '9:16', '1:1'].includes(a.aspect) ? a.aspect : q.kind === 'image' ? '1:1' : '16:9';
  const now = Date.now(), took = await DB.prepare('UPDATE users SET balance=balance-?1 WHERE id=?2 AND balance>=?1 RETURNING balance').bind(q.price, u.id).first();
  if (!took) throw Object.assign(new Error(`เครดิตไม่พอ (งานนี้ ฿${q.price}) เติมเงินก่อน`), { status: 402 });
  const v = await DB.prepare("INSERT INTO videos (user_id,prompt,aspect,status,charged,cost,created_at,updated_at,chat_id,duration,model,kind,adult,res) VALUES (?,?,?,'queued',?,?,?,?,?,?,?,?,1,?) RETURNING *")
    .bind(u.id, prompt, aspect, q.price, +(q.cost * c.rate).toFixed(4), now, now, chat_id || null, q.sec || null, q.model, q.kind, q.res).first();
  await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -q.price, took.balance, 'video', (q.kind === 'image' ? 'สร้างรูป 18+ #' : 'สร้างคลิป 18+ #') + v.id, now).run();
  try {
    const body = q.kind === 'image' ? { async: true, model: q.model, prompt, n: 1, size: aspect, response_format: 'url', adult_content: true }
      : { model: q.model, prompt, duration: q.sec, aspect_ratio: aspect, resolution: q.res, adult_content: true };
    const r = await up(env, c.key, q.kind === 'image' ? '/v1/images/generations' : '/v1/videos', { method: 'POST', body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await upErr(r));
    const d = JSON.parse((await r.text()).trim()); if (!d.id) throw new Error('ไม่ได้รับรหัสงาน');
    await DB.prepare("UPDATE videos SET upstream_id=?, status='processing', updated_at=? WHERE id=?").bind(String(d.id), Date.now(), v.id).run();
  } catch (e) {
    await sideErr(env, null, 'adult media', e); const { refundVideo } = await import('./video.js'); await refundVideo(env, v, 'เริ่มสร้างไม่สำเร็จ: ' + plainErr(e));
    throw Object.assign(new Error('เริ่มสร้างไม่สำเร็จ (คืนเงินแล้ว): ' + plainErr(e)), { status: 502 });
  }
  return { id: v.id, ...q, aspect, balance: took.balance };
}

export const CONSENT_MARK = '\n\n[[adult-consent]]\n';
// เรียกจากลูปเครื่องมือของแชต / Code / Agent
export async function adultTool(env, u, cid, a, userText) {
  const label = a.kind === 'image' ? 'สร้างรูป 18+' : 'สร้างคลิป 18+';
  try {
    const r = await createAdult(env, u, a, { chat_id: cid, userText });
    return { result: `${r.kind === 'image' ? 'Image' : `Video (${r.sec}s, ${r.res})`} #${r.id} is being created; ฿${r.price} was taken from the user's credit (given back automatically if it fails). It appears under your answer when ready${r.kind === 'video' ? ' (usually 1-5 minutes)' : ''}. Tell the user briefly in their language; do not call adult_media again in this answer.`, emit: `\n\n[[vid:${r.id}]]\n`, label };
  } catch (e) {
    if (e.consent) return { result: 'The user has not accepted the 18+ terms yet. A card with an accept button is now shown under your answer. Ask them in the language of the user only (no Chinese or other foreign words) to read it, press accept, then ask again. Do not call adult_media again in this answer.', emit: CONSENT_MARK, ok: false, label };
    return { result: 'Error: ' + e.message + (e.minor ? ' Refuse this request and do not try to rephrase it.' : ''), ok: false, label };
  }
}

// ตอบแทนโมเดลที่ทำสื่อ 18+ ไม่ได้: ชี้ไปโมเดล Uncen (ไม่เรียกโมเดล ไม่คิดเงิน)
export async function adultRedirectText(env, models) {
  const c = await rhConf(env).catch(() => null); if (!c?.enabled) return '';
  const names = (models || []).filter(rhEligible).map(m => m.name).slice(0, 6);
  if (!names.length) return '';
  return `โมเดลนี้สร้างรูปหรือคลิป 18+ ไม่ได้ครับ ถ้าต้องการ ให้เปลี่ยนไปใช้โมเดล Uncen ที่สร้างได้: **${names.join('**, **')}** แล้วพิมพ์สั่งอีกครั้ง\n\nรูปหรือคลิปหักจากเครดิตต่องาน (ระบบแจ้งราคาก่อนสร้าง) ใช้ครั้งแรกต้องกดยอมรับเงื่อนไข 18+ ก่อน`;
}

// ---------- ดึงสูตรราคาสื่อ 18+ จากหน้าราคาของผู้ให้บริการ (วันละครั้ง) ----------
export function parseRedHot(js) {
  const out = {};
  for (const seg of String(js).split(/(?=\{"id":"mx3-)/).slice(1)) {
    const id = seg.match(/^\{"id":"(mx3-[a-z0-9.-]+)"/)?.[1]; if (!id || !/"adultCapable":true/.test(seg.slice(0, 1500))) continue;
    const unit = +seg.match(/"unitPrice":([\d.]+)/)?.[1], bill = seg.match(/"billingMode":"([a-z_]+)"/)?.[1];
    if (!(unit > 0) || !bill) continue;
    const m = {}; for (const [, k, x] of (seg.match(/"priceMultipliers":\{([^}]*)\}/)?.[1] || '').matchAll(/"([^"]+)":([\d.]+)/g)) m[k.toLowerCase()] = +(+x).toFixed(4);
    const d = (seg.match(/"durations":\[([^\]]*)\]/)?.[1] || '').split(',').map(Number).filter(n => n > 0);
    out[id] = { kind: bill === 'per_image' ? 'image' : 'video', unit, bill, m, d: d.length ? [Math.min(...d), Math.max(...d)] : null };
  }
  return out;
}
export async function syncRedHot(env) {
  const STUDIO = (await providers(env)).studio; if (!STUDIO) return { ok: false };
  const html = await fetch(STUDIO + '/dashboard/gen?mode=video', { signal: AbortSignal.timeout(30e3) }).then(r => r.ok ? r.text() : '').catch(() => '');
  const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/[A-Za-z0-9/_.-]+\.js/g) || [])].slice(0, 40);
  let cat = {};
  for (const p of chunks) {
    const js = await fetch(STUDIO + p, { signal: AbortSignal.timeout(20e3) }).then(r => r.ok ? r.text() : '').catch(() => '');
    if (js.includes('adultCapable')) { cat = parseRedHot(js); if (Object.keys(cat).length) break; }
  }
  const DB = env.DB, now = Date.now();
  if (Object.keys(cat).length < 5) { if (!await limited(env, 'rhsync-fail', 1, 86400e3)) await notifyLater(env, '⚠️ ดึงราคาสื่อ 18+ จากผู้ให้บริการไม่ได้ (หน้าเว็บเปลี่ยน?) ระบบใช้ราคาชุดล่าสุดต่อไป ตรวจด้วย'); return { ok: false }; }
  const old = (await rhConf(env)).cat, moved = Object.entries(cat).filter(([id, e]) => old[id] && Math.abs(e.unit / old[id].unit - 1) > 0.1).map(([id, e]) => `${id} ${old[id].unit}→${e.unit}`);
  await DB.batch([['rh_catalog', JSON.stringify(cat)], ['rh_synced', String(now)]].map(([k, v]) => DB.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, v)));
  if (moved.length) await notifyLater(env, `💱 ราคาต้นทุนสื่อ 18+ เปลี่ยนเกิน 10%: ${moved.join(', ')} · ราคาขายปรับตามอัตโนมัติแล้ว`);
  return { ok: true, n: Object.keys(cat).length, moved };
}

// POST /v1/adult: เครื่อง Kyber Harness ส่งงาน (key ชั่วคราว Cloud Agent เท่านั้น) · สถานะ/ไฟล์ใช้ /v1/videos/:id เดิม
export async function adultV1(req, env, k) {
  const { V1_CORS } = await import('./api.js'), out = (d, st = 200) => json(d, st, V1_CORS);
  if (req.method !== 'POST') return out({ error: { message: 'method not allowed' } }, 405);
  const { dayCapHit } = await import('./billing.js');
  // ชื่อ key อย่างเดียวปลอมได้: ต้องเป็น key ของงาน Harness ที่ระบบสร้างเองด้วย
  if (!/^Cloud Agent/.test(k.kname || '') || !await env.DB.prepare('SELECT 1 FROM cowork_tasks WHERE key_id=? AND user_id=?').bind(k.kid, k.id).first()) return out({ error: { message: 'Adult media is available only inside Kyber Harness tasks that use an Uncen model.', type: 'permission_error' } }, 403);
  if (await dayCapHit(env, k.id)) return out({ error: { message: 'Daily credit limit reached (set on the account page).', type: 'insufficient_quota' } }, 429);
  const b = await req.json().catch(() => ({}));
  try { const r = await createAdult(env, { id: k.id }, b, { userText: b.user_text || '' }); return out({ id: String(r.id), object: r.kind, status: 'processing', duration: r.sec, resolution: r.res, charged_thb: r.price }); }
  catch (x) { return out({ error: { message: x.message, type: x.consent ? 'consent_required' : x.minor ? 'content_policy' : 'adult_error' } }, x.status || 500); }
}
