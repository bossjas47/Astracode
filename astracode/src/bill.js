// บิลของหนึ่งคำตอบ (API 2.0 เฟส 2): คิดยอดเสร็จในหน่วยความจำก่อน บอกลูกค้าว่าจบ แล้วลงฐานข้อมูลทั้งชุดในรอบเดียว (สำเร็จทั้งชุดหรือไม่ลงเลย)
// หนึ่งรายการ = [ชื่อคำสั่ง, ...ค่า] · ชุดที่ลงไม่สำเร็จพักเป็นไฟล์ใน R2 จึงเก็บแค่ชื่อกับค่า ไม่เก็บ SQL: ไฟล์สั่งได้เฉพาะคำสั่งในตารางนี้
import { DAY, limited, ROUND_SQL } from './core.js';
import { notify } from './billing.js';

const ROWS = { // แถวใหม่: ค่าเป็นวัตถุตามชื่อคอลัมน์ (ไฟล์ที่พักไว้ยังลงได้แม้ลำดับคอลัมน์เปลี่ยนหลัง deploy)
  usage: 'user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,ms,ttft,src,charge,flag,pack,prep,ref,sub_id'.split(','),
  api_log: 'key_id,user_id,path,model,req_model,status,tin,tout,tcr,ttft,charge,units,ms,err,created_at,retries,pack_tok,effort,stream,body_ms,prep_ms,wait_ms,end_ms,finish,tool_bad'.split(','),
};
const SQL = {
  ...Object.fromEntries(Object.entries(ROWS).map(([t, c]) => [t, `INSERT INTO ${t} (${c}) VALUES (${c.map(() => '?')})`])),
  once: 'INSERT INTO rate (key,n,reset) VALUES (?,1,?)', // ลงครั้งเดียว: ถ้ารอบก่อนลงแล้วแต่คำตอบของฐานข้อมูลหายกลางทาง รอบใหม่ชนแถวนี้และไม่ลงทั้งชุด
  pay: 'UPDATE users SET balance=ROUND(balance+?1,4) WHERE id=?2',
  paid: 'INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) SELECT id,?1,balance,?3,?4,?5 FROM users WHERE id=?2',
  credit: 'UPDATE model_credits SET used=CASE WHEN amount-used>=?1 THEN used+?1 END WHERE id=?2', // ไม่พอ = ค่าว่าง ทั้งชุดล้ม (SHORT) แล้ว book ขอรายการชุดใหม่
  rest: 'UPDATE model_credits SET used=MIN(amount,used+?1) WHERE id=?2', // แบบในไฟล์ที่พักไว้: หักเท่าที่เหลือ
  // เครดิต Claude ที่แถม: หักจากแถวที่หมดอายุก่อน ต่อกันจนครบ · FROM อ่านยอดของทุกแถวก่อนเริ่มแก้
  claude: `UPDATE claude_credits SET used=MIN(amount,used+t.take) FROM (SELECT id, MIN(rem,?1-before) take FROM (SELECT id, amount-used rem,
    COALESCE(SUM(amount-used) OVER (ORDER BY expires_at,id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) before FROM claude_credits WHERE user_id=?2 AND expires_at>?3 AND used<amount)) t WHERE claude_credits.id=t.id AND t.take>0`,
  key: 'UPDATE api_keys SET spent=CASE WHEN spent_month=?1 THEN spent ELSE 0 END + ?2, spent_month=?1, last_used=?3 WHERE id=?4',
  free: 'DELETE FROM rate WHERE key=?', // คืนช่องที่จองไว้
};
export const payItems = (uid, amount, kind, ref, now) => [['pay', amount, uid], ['paid', amount, uid, kind, ref ?? null, now]];
// ROUND_SQL: เริ่มรอบลิมิต มาก่อนแถว usage เสมอเพื่อให้แถวนั้นนับอยู่ในรอบ
export const runItems = (env, items) => env.DB.batch(items.map(([q, ...a]) => env.DB.prepare(SQL[q] || ROUND_SQL[q]).bind(...(ROWS[q] ? ROWS[q].map(c => a[0][c] ?? null) : a))));

// ลงบัญชีหนึ่งคำตอบ: ลองซ้ำ 3 ครั้ง · ไม่ throw เพราะลูกค้าได้คำตอบไปแล้ว
// ล้มครั้งแรกหรือเงียบเกิน 2 วินาที = พักเป็นไฟล์ใน R2 ก่อน แล้วค่อยลองต่อ: Cloudflare ตัดงานเบื้องหลังที่ 30 วินาที ถ้ารอให้ลองครบก่อน ฐานข้อมูลที่ล้มช้าจะทำให้บิลหายเงียบๆ
// ลงได้แล้วลบไฟล์ · ลบไม่ทัน งานทุก 5 นาทีเจอแถว once แล้วลบให้ ไม่คิดซ้ำ · short() = เครดิตแพ็กถูกคำขออื่นใช้ไประหว่างตอบ: หักส่วนที่เหลือและ Wallet เอง แล้วคืนรายการชุดใหม่
const DUP = /UNIQUE constraint failed: rate\.key/i, SHORT = /NOT NULL constraint failed: model_credits\.used/i, PENDING = 'pending/', TRY = 2 * 864e5; // แถวกันลงซ้ำอยู่ 3 วัน นานกว่าเวลาที่ยังลองลง
export async function book(env, rid, items, { short = null, waits = [200, 1000, 4000], patience = 2000 } = {}) {
  const now = Date.now(), once = ['once', 'bill:' + rid, now + TRY + DAY], file = PENDING + rid + '.json'; let kept = null;
  const park = () => kept ||= Promise.resolve(env.SLIPS?.put(file, JSON.stringify({ at: now, items: [once, ...items].filter(x => x[0] !== 'free').map(x => x[0] === 'credit' ? ['rest', ...x.slice(1)] : x) }))).then(x => !!x, () => false); // ไม่คืนช่องย้อนหลัง: ตอนนั้นช่องอาจเป็นของคำขออื่นแล้ว (หมดอายุเองใน 3 นาที)
  const slow = setTimeout(park, patience), booked = async () => { clearTimeout(slow); if (await kept) await env.SLIPS.delete(file).catch(() => {}); return true; };
  for (let i = 0; ; i++) {
    try { await runItems(env, [once, ...items]); return await booked(); }
    catch (e) {
      if (DUP.test(e.message)) return booked(); // รอบก่อนลงครบแล้ว
      if (short && SHORT.test(e.message)) { items = await short(); short = null; if (await kept) { kept = null; park(); } i--; continue; }
      park(); if (i < waits.length) { await new Promise(r => setTimeout(r, waits[i])); continue; }
      clearTimeout(slow); console.log('bill', rid, await kept ? 'kept for the 5-minute job' : 'LOST', e.message); return false;
    }
  }
}
// งานทุก 5 นาที: ลงบิลที่พักไว้ · เกิน 2 วันไม่ลงแล้ว เพราะแถวกันลงซ้ำใกล้หมดอายุ (อาจคิดเงินสองครั้ง) เตือนแอดมินแทน
export async function sweepBills(env, now = Date.now()) {
  const list = (await env.SLIPS?.list({ prefix: PENDING, limit: 100 }))?.objects || []; let left = 0;
  for (const o of list) {
    const b = await env.SLIPS.get(o.key).then(x => x.json()).catch(() => null);
    const ok = b?.items && now - b.at < TRY && await runItems(env, b.items).then(() => true, e => DUP.test(e.message) || console.log('bill sweep', o.key, e.message));
    if (ok) await env.SLIPS.delete(o.key); else left++;
  }
  if (left && !await limited(env, 'bill:left', 1, DAY)) await notify(env, `🧾 บิล API ${left} รายการยังลงบัญชีไม่ได้ ลูกค้าได้คำตอบแล้วแต่ยังไม่ถูกหักยอด · ไฟล์อยู่ใน R2 โฟลเดอร์ ${PENDING}`);
  return list.length - left;
}
