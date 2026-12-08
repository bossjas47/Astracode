// แคมเปญดึงลูกค้าเก่ากลับ (แอดมินกดเอง): เลือกกลุ่ม → ดูตัวอย่างอีเมลและรายชื่อ → สร้างโค้ดส่วนลดส่วนตัว (ใช้ได้ครั้งเดียว) แล้วส่ง
// ค่าเริ่มต้นเป็น "ทดลอง" (dry run): ไม่เขียน DB ไม่ส่งอีเมล · ส่งจริงต้องส่ง dry_run:false และ confirm:'SEND'
// คนละครั้งต่อ 60 วัน ใช้กุญแจเดียวกับงานดึงกลับอัตโนมัติ (winback:<id>) จึงไม่โดนซ้ำจากทั้งสองทาง
import { DAY, limited } from './core.js';
import { mail, mailBox } from './billing.js';

const PAID = "(SELECT COALESCE(SUM(amount),0) FROM payments x WHERE x.user_id=u.id AND x.status='approved' AND x.slip_key NOT IN ('wallet','coupon'))";
export const SEGMENTS = {
  paid_lapsed: { label: 'เคยจ่ายเงิน แพลนหมดแล้วไม่ต่อ', where: `${PAID} > 0 AND COALESCE(u.plan_expires,0) < ?1` },
  free_gone: { label: 'ใช้ฟรี ไม่เคยจ่าย แล้วหายไป', where: `${PAID} = 0` },
};
const mask = e => String(e || '').replace(/^(.{2}).*(@.*)$/, '$1***$2');

export async function winbackCandidates(env, segment, { now = Date.now(), minDays = 14, maxDays = 90, limit = 300 } = {}) {
  const s = SEGMENTS[segment]; if (!s) return [];
  return (await env.DB.prepare(`SELECT u.id, u.email, ${PAID} paid, (SELECT MAX(created_at) FROM usage g WHERE g.user_id=u.id) last_use
    FROM users u WHERE u.banned=0 AND u.email_verified=1 AND COALESCE(u.digest_off,0)=0 AND u.role NOT IN ('admin','support','viewer') AND ${s.where}
    AND (SELECT MAX(created_at) FROM usage g WHERE g.user_id=u.id) BETWEEN ?2 AND ?3 ORDER BY paid DESC, last_use DESC LIMIT ?4`).bind(now, now - maxDays * DAY, now - minDays * DAY, limit).all()).results;
}

export const winbackMail = (pct, days, code = 'BACKXXXX') => ({
  subject: `Kyber: ส่วนลด ${pct}% สำหรับแพลนถัดไปของคุณ`,
  html: mailBox('กลับมาลอง Kyber 2.5 กัน', `ช่วงที่ผ่านมาเราอัปเดต Kyber 2.5: Agent ที่ทำงานต่อแม้สลับแชต, AI จำหัวข้อเดิมได้แม้สลับโมเดลกลางแชต และหน้าสถานะระบบที่เปิดตัวเลขจริงให้ดู<br><br>ใช้โค้ด <b>${code}</b> ลด ${pct}% ตอนซื้อแพลน ใช้ได้ 1 ครั้ง ภายใน ${days} วัน<br><br>ไม่อยากรับอีเมลแบบนี้ ปิดได้ที่หน้าบัญชี`),
});

export async function winbackPreview(env, now = Date.now()) {
  const out = {};
  for (const k of Object.keys(SEGMENTS)) { const rows = await winbackCandidates(env, k, { now }); out[k] = { label: SEGMENTS[k].label, count: rows.length, paid: rows.reduce((a, r) => a + (r.paid || 0), 0), sample: rows.slice(0, 8).map(r => ({ id: r.id, email: mask(r.email), paid: r.paid, last_use: r.last_use })) }; }
  return { segments: out, mail: winbackMail(15, 14) };
}

export async function winbackRun(env, b, now = Date.now()) {
  const seg = String(b.segment || ''), pct = Math.round(+b.percent || 0), days = Math.round(+b.days || 14), max = Math.min(200, Math.max(1, Math.round(+b.max || 50)));
  if (!SEGMENTS[seg]) throw new Error('ไม่รู้จักกลุ่มนี้');
  if (!(pct >= 5 && pct <= 50)) throw new Error('ส่วนลดต้องอยู่ระหว่าง 5-50%');
  if (!(days >= 3 && days <= 60)) throw new Error('อายุโค้ดต้องอยู่ระหว่าง 3-60 วัน');
  const rows = (await winbackCandidates(env, seg, { now })).slice(0, max);
  const live = b.dry_run === false && b.confirm === 'SEND';
  if (!live) return { dry_run: true, segment: seg, would_send: rows.length, sample: rows.slice(0, 8).map(r => mask(r.email)), mail: winbackMail(pct, days) };
  if (!env.RESEND_KEY) throw new Error('ยังส่งอีเมลไม่ได้: Worker ยังไม่มี RESEND_KEY'); // กันออกโค้ดและใช้สิทธิ์ 60 วันของลูกค้าไปกับอีเมลที่ไม่ออก
  let sent = 0, skipped = 0;
  for (const r of rows) {
    if (await limited(env, 'winback:' + r.id, 1, 60 * DAY)) { skipped++; continue; }
    const code = 'BACK' + r.id + Math.random().toString(36).slice(2, 6).toUpperCase();
    await env.DB.prepare("INSERT INTO coupons (code,kind,value,max_uses,expires,note,active,created_at) VALUES (?,'percent',?,1,?,?,1,?)").bind(code, pct, now + days * DAY, 'winback ' + seg + ' user ' + r.id, now).run();
    const m = winbackMail(pct, days, code);
    if (await mail(env, r.email, m.subject, m.html)) sent++;
  }
  return { dry_run: false, segment: seg, sent, skipped, total: rows.length };
}
