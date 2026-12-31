// ยอดใช้จริงจากผู้ให้บริการหลัก (Management API, token ที่มีสิทธิ์ usage:read ชื่อ secret อยู่ใน settings.providers.token) เทียบกับต้นทุนที่ระบบเราบันทึก
// ใช้หาว่าเครดิตหายไปกับ key ไหน และเราบันทึกต้นทุนต่ำกว่าที่โดนเก็บจริงเท่าไร
// ตัวเลขเงินของเขาเป็น "เครดิต" ไม่ใช่ดอลลาร์ (฿1 = 3 เครดิตตามที่ตั้งใน key_funds)
import { BKK, DAY } from './core.js';
import { getSetting } from './billing.js';
import { providers } from './provider.js';

export const MP_PERIODS = ['1d', '7d', '30d'];
const num = v => (Number.isFinite(+v) ? +v : 0);
const listOf = j => (Array.isArray(j) ? j : j?.data || j?.keys || j?.api_keys || j?.items || []);
// รูปแบบตอบกลับของ usage ต่อ key ยังไม่มีตัวอย่างในเอกสาร: รับได้ทั้ง {totals:{...}} {usage:{...}} หรือฟิลด์ระดับบนสุด เหมือน /v1/usage
export const mpTotals = j => { const t = j?.totals || j?.usage || j?.data?.totals || j?.data || j || {}; return { requests: num(t.request_count ?? t.requests), cost: num(t.total_cost ?? t.cost ?? t.used_usd), tin: num(t.input_tokens), tout: num(t.output_tokens), tcache: num(t.cache_read_tokens), twrite: num(t.cache_creation_tokens) }; };
// key_preview เช่น "ab-1a2b3c4...5d6e7f" → จับคู่กับ secret ใน env ของเรา (ต้นตรง + ท้ายตรง) โดยไม่ต้องรู้ id ฝั่งเขา
export const previewMatch = (preview, secret) => { const m = /^(.+?)(?:\.\.\.|…)(.+)$/.exec(String(preview || '')); return !!(m && secret && secret.length > m[1].length + m[2].length && secret.startsWith(m[1]) && secret.endsWith(m[2])); };
// ช่วงวันแบบวันไทย (เหมือนฝั่งเขา): 1d = วันนี้, 7d = วันนี้ + 6 วันก่อน
export const bkkFrom = (period, now = Date.now()) => (Math.floor((now + BKK) / DAY) - ({ '1d': 1, '7d': 7, '30d': 30 }[period] || 7) + 1) * DAY - BKK;

export async function supplyReport(env, period = '7d', now = Date.now()) {
  const P = await providers(env), token = P.api && P.token && env[P.token];
  if (!token) return { configured: false };
  if (!MP_PERIODS.includes(period)) period = '7d';
  const get = async p => { const r = await fetch(P.api + p, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' } }); const tx = await r.text(); let j = null; try { j = JSON.parse(tx); } catch {} if (!r.ok) throw Object.assign(new Error(j?.error?.message || j?.error || j?.message || ('HTTP ' + r.status)), { status: r.status }); return j; };
  const names = [...new Set((await env.DB.prepare('SELECT DISTINCT key_name k FROM models WHERE key_name IS NOT NULL').all()).results.map(r => r.k))];
  let keys, note = null;
  try { keys = listOf(await get('/v1/api-keys')); } catch (e) {
    if (e.status !== 403) return { configured: true, error: e.status === 401 ? 'token ใช้ไม่ได้ (หมดอายุหรือถูกเพิกถอน)' : 'ติดต่อผู้ให้บริการไม่ได้: ' + e.message };
    // token ไม่มีสิทธิ์ keys:read: ถามหา id ของ key ที่เราใช้อยู่เองผ่าน /v1/me (ใช้ key ของเรา) แล้วอ่าน usage ด้วย token เดิม · key ที่เราไม่ได้ใช้ (เช่นของคนอื่นในบัญชี) จะไม่เห็น
    note = 'token ไม่มีสิทธิ์ keys:read จึงเห็นเฉพาะ key ที่ระบบเราใช้อยู่';
    keys = [];
    for (const k of names.filter(k => String(env[k] || '').startsWith(P.key || '\0'))) { const r = await fetch(P.api + '/v1/me', { headers: { authorization: 'Bearer ' + env[k] } }).then(r => (r.ok ? r.json() : null)).catch(() => null); if (r?.key?.id && !keys.some(x => x.id === r.key.id)) keys.push(r.key); }
  }
  // ทีละ 2 คำขอ (usage จำกัด 20 ครั้ง/นาที) · key ไหนอ่านไม่ได้ก็แสดงที่เหลือต่อ
  const rows = keys.slice(0, 40).map(k => ({ id: String(k.id ?? k._id ?? ''), name: k.name || '', preview: k.key_preview || k.preview || '', pool: k.pool || k.channel || '', active: k.active !== false, used_all: num(k.used_usd), limit: k.limit_usd ?? null }));
  let i = 0;
  await Promise.all([0, 1].map(async () => { while (i < rows.length) { const r = rows[i++]; if (!r.id) continue; try { r.usage = mpTotals(await get(`/v1/api-keys/${encodeURIComponent(r.id)}/usage?period=${period}`)); } catch (e) { r.err = e.status === 403 ? 'ไม่มีสิทธิ์ usage:read' : e.message; } } }));
  // ต้นทุนที่เราบันทึกในช่วงเดียวกัน แยกตามชื่อ secret (models.key_name) แล้วจับคู่กับ key ฝั่งเขาผ่าน key_preview
  const from = bkkFrom(period, now);
  const ours = (await env.DB.prepare('SELECT m.key_name k, COALESCE(SUM(g.cost),0) cost, COUNT(*) n, SUM(g.flag IS NOT NULL) flagged FROM usage g JOIN models m ON m.id=g.model_id WHERE g.created_at>=? GROUP BY m.key_name').bind(from).all()).results;
  const kf = await getSetting(env, 'key_funds').then(v => { try { return JSON.parse(v || '{}'); } catch { return {}; } });
  const rateOf = k => Object.values(kf).find(a => (a.keys || []).includes(k))?.rate || kf[P.main]?.rate || 3;
  for (const r of rows) {
    r.ours_key = names.find(k => typeof env[k] === 'string' && previewMatch(r.preview, env[k])) || null;
    const o = ours.find(x => x.k === r.ours_key);
    r.rate = rateOf(r.ours_key);
    r.ours = o ? { baht: o.cost, credits: o.cost * r.rate, n: o.n, flagged: o.flagged } : r.ours_key ? { baht: 0, credits: 0, n: 0, flagged: 0 } : null;
    r.gap = r.usage && r.ours ? r.usage.cost - r.ours.credits : null; // บวก = เขาเก็บมากกว่าที่เราบันทึก (รั่ว)
  }
  rows.sort((a, b) => (b.usage?.cost || 0) - (a.usage?.cost || 0));
  const sum = f => rows.reduce((a, r) => a + (f(r) || 0), 0);
  return { configured: true, period, from, note, keys: rows, total: { cost: sum(r => r.usage?.cost), ours: sum(r => r.ours?.credits), gap: sum(r => r.gap) } };
}
