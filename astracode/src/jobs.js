import { capsStart, BKK, DAY, ensureSubs, mirrorPrimary, multiOn, ensureCols, roundFull, esc, limited, rand, unlimit } from './core.js';
import { SSE, callModel, ensureImgTable, downCheck, runChat } from './ai.js';
import { reapAgentJobs, runAgent } from './agent.js';
import { afterRun, cleanBg, needsAfter } from './bg.js';
import { event, getSetting, mail, mailBox, notify, origin, priceOf, siteUrl, walletAdd } from './billing.js';
import { sendPush } from './push.js';
import { cronSchedules } from './schedules.js';
import { remindClaudeCredits } from './credits.js';
import { trialOffers } from './trial.js';
import { lapsedReminders, renewLink, teamReminders } from './renew.js';
import { backupCron } from './backup.js';
import { dryModels, guardOn, laterDigest, notifyLater } from './supply.js';
import { cleanOrig, ensureWork } from './office.js';
import { cleanSets } from './quiz.js';
import { priceTick } from './planprice.js';
import { begin, finish, pruneWork } from './workstate.js';
export const RENEW_PCT = 10;
// ---------- งานอัตโนมัติ (Cron ทุกชั่วโมง) ----------
// KPI ของวันก่อนหน้า (ตามเวลาไทย) สำหรับแจ้งแอดมิน
// อีเมลเตือนต่ออายุ: เสนอรายปีถ้าแพลนมีราคารายปีที่ถูกกว่า 12 เดือน (ข้อมูล 4 ธ.ค.: มีรายปีทุกแพลนหลัก แต่ยังไม่มีใครซื้อ เพราะเห็นแค่ในหน้าแพลน)
export const yearLine = (env, u) => !u.once && u.price_year > 0 && u.plan_period !== 'year' && u.price * 12 > u.price_year
  ? `<br><br>หรือต่อเป็นรายปี ฿${Math.round(u.price_year).toLocaleString('en-US')} ประหยัด ฿${Math.round(u.price * 12 - u.price_year).toLocaleString('en-US')} เทียบกับจ่ายรายเดือน 12 เดือน ลิมิตยังรีเซ็ตทุกเดือนเหมือนเดิม <a href="${siteUrl(env)}/plans?plan=${u.plan_id}&period=year">ดูแพลนรายปี</a>` : '';
export async function kpiYesterday(env, now = Date.now()) {
  const day = Math.floor((now + BKK) / DAY) - 1, a = day * DAY - BKK, b = a + DAY, q = (sql, ...x) => env.DB.prepare(sql).bind(...x).first();
  const [su, rev, cost, top, act] = await Promise.all([q('SELECT COUNT(*) n FROM users WHERE created_at>=? AND created_at<?', a, b), q("SELECT COALESCE(SUM(amount),0) n FROM payments WHERE status='approved' AND slip_key NOT IN ('wallet','coupon') AND COALESCE(approved_at,created_at)>=? AND COALESCE(approved_at,created_at)<?", a, b),
    q('SELECT COALESCE(SUM(cost),0) n FROM usage WHERE created_at>=? AND created_at<?', a, b), q('SELECT m.name, COUNT(*) n FROM usage s JOIN models m ON m.id=s.model_id WHERE s.created_at>=? AND s.created_at<? GROUP BY s.model_id ORDER BY n DESC LIMIT 1', a, b), q('SELECT COUNT(DISTINCT user_id) n FROM usage WHERE created_at>=? AND created_at<?', a, b)]);
  const r = { day, signups: su.n, revenue: rev.n, cost: cost.n, active: act.n, top: top?.name || '-' };
  r.text = `📊 สรุปเมื่อวาน: สมัครใหม่ ${r.signups} · ผู้ใช้ที่ใช้งาน ${r.active} · รายได้ ฿${r.revenue.toFixed(0)} · ต้นทุน ฿${r.cost.toFixed(2)} · กำไรขั้นต้น ฿${(r.revenue - r.cost).toFixed(0)} · ใช้มากสุด ${r.top}`;
  // 7 วันล่าสุด: ต้นทุนเป็นกี่ % ของเงินที่เข้า (รายวันแกว่งมาก ดู 7 วันแทน) · เกินเกณฑ์ cost_alert_pct (ค่าเริ่มต้น 60%) ขึ้นเตือนบรรทัดแรก
  const a7 = b - 7 * DAY, [rev7, cost7, lim] = await Promise.all([q("SELECT COALESCE(SUM(amount),0) n FROM payments WHERE status='approved' AND slip_key NOT IN ('wallet','coupon') AND COALESCE(approved_at,created_at)>=? AND COALESCE(approved_at,created_at)<?", a7, b), q('SELECT COALESCE(SUM(cost),0) n FROM usage WHERE created_at>=? AND created_at<?', a7, b), q("SELECT value n FROM settings WHERE key='cost_alert_pct'").catch(() => null)]);
  r.revenue7 = rev7.n; r.cost7 = cost7.n; r.pct7 = rev7.n > 0 ? Math.round(cost7.n / rev7.n * 100) : null;
  const max = +lim?.n > 0 ? +lim.n : 60;
  r.text += `\n7 วัน: รายได้ ฿${r.revenue7.toFixed(0)} · ต้นทุน ฿${r.cost7.toFixed(0)}${r.pct7 != null ? ` (${r.pct7}% ของรายได้)` : ''}`;
  if (r.pct7 == null ? r.cost7 > 0 : r.pct7 > max) { r.alert = true; r.text = `⚠️ ต้นทุน 7 วันเกิน ${max}% ของรายได้ ตรวจโมเดลที่ใช้มากและแพ็กที่แถม\n` + r.text; }
  return r;
}
export async function cron(env) {
  const DB = env.DB, now = Date.now(), log = [];
  await ensureCols(env).catch(() => {}); // cron ไม่ผ่านเส้นทาง /api จึงต้องให้คอลัมน์ใหม่มีก่อนใช้
  const step = async (name, fn) => { try { await fn(); } catch (e) { console.log('cron ' + name, e.message); log.push('ERR ' + name); } }; // ขั้นหนึ่งพัง ขั้นอื่นต้องไปต่อ (โดยเฉพาะสำรองข้อมูลและล้างข้อมูลเก่า)
  await step('lane-times', async () => { await import('./lanex.js').then(L => L.laneCron(env, now)); }); // ตัวเลขบนปุ่ม Ultra fast = จำนวนเท่าที่หักลิมิตจริง
  await step('model-probe', async () => { const r = await import('./modeltest.js').then(T => T.probeQueued(env)); if (r) log.push('probe ' + r.map(x => x.id + ':' + (x.ok ? 'ok' : 'fail')).join(' ')); }); // ทดสอบโมเดลที่ตั้งคิวไว้ (settings.model_probe)
  await step('price', () => priceTick(env, now)); // ราคาที่ตั้งให้เปลี่ยนเอง: ต้องมาก่อนต่ออายุ
  // 1) ต่ออายุอัตโนมัติจากเครดิตเมื่อเหลือไม่ถึง 24 ชม.
  await step('renew', async () => { if (await multiOn(env)) return renewSubs(env, now, log); for (const u of (await DB.prepare('SELECT u.*,p.price,p.price_year,p.name pname,p.days pdays FROM users u JOIN plans p ON p.id=u.plan_id WHERE COALESCE(p.once,0)=0 AND u.auto_renew=1 AND u.banned=0 AND u.plan_expires BETWEEN ? AND ?').bind(now, now + DAY).all()).results) {
    const year = u.plan_period === 'year' && u.price_year, price = year ? u.price_year : u.price;
    // หักเงินกับขยายวันใน statement เดียว (atomic) · เงื่อนไขช่วง plan_expires ทำให้รันซ้ำ/cron ซ้อนกันก็หักได้ครั้งเดียว เพราะหลังขยายแล้วหลุดช่วง
    // ลิมิตเดือนเต็มอยู่ (รอบเริ่มช้ากว่าวันซื้อ จึงจบหลังแพลนหมด): จ่ายแล้วเริ่มรอบใหม่เลย ไม่ใช่รอรอบเก่าจบ
    const pl = await DB.prepare('SELECT * FROM plans WHERE id=?').bind(u.plan_id).first(), fresh = u.balance >= price && await roundFull(env, u, pl).catch(() => 0), caps = capsStart(u, pl, fresh ? now : u.plan_expires, now, now);
    const took = u.balance >= price && await DB.prepare(`UPDATE users SET balance=ROUND(balance-?1,4), plan_expires=plan_expires+?2, caps_at=?6${fresh ? ', usage_reset_at=?4, sess_start=NULL, week_start=NULL' : ''} WHERE id=?3 AND balance>=?1 AND plan_expires BETWEEN ?4 AND ?5 RETURNING balance`).bind(price, (year ? 365 : u.pdays || 30) * DAY, u.id, now, now + DAY, caps).first();
    if (took) {
      await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -price, took.balance, 'renew', u.pname, now).run();
      await DB.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at,approved_at) VALUES (?,?,?,'wallet','approved','plan',?,?,?)").bind(u.id, u.plan_id, price, year ? 'year' : 'month', now, now).run();
      await mail(env, u.email, 'Kyber: ต่ออายุแพลนแล้ว', mailBox('ต่ออายุแพลนแล้ว', `หักเครดิต ฿${price} ต่ออายุ ${u.pname} เรียบร้อย`)); log.push('renew ' + u.id);
    }
  } });
  // ค่าใช้จ่ายผิดปกติ: ต้นทุนวันนี้ (24 ชม.) เกิน 5 เท่าของเฉลี่ยรายวัน 7 วันก่อนหน้า และเกิน ฿20 → แจ้งแอดมิน คนละครั้งต่อวัน
  await step('anomaly', async () => {
    const rows = (await DB.prepare(`SELECT u.id, u.email, SUM(CASE WHEN s.created_at>?1 THEN s.cost END) today, SUM(CASE WHEN s.created_at<=?1 THEN s.cost END) / 7.0 avg
      FROM usage s JOIN users u ON u.id=s.user_id WHERE s.created_at>?2 AND u.role<>'admin' GROUP BY u.id HAVING today > 20 AND today > 5 * COALESCE(avg, 0)`).bind(now - DAY, now - 8 * DAY).all()).results;
    for (const r of rows) if (!await limited(env, 'anom:' + r.id, 1, DAY)) await notifyLater(env, `⚠️ ค่าใช้จ่ายผิดปกติ: ${r.email} ใช้ต้นทุน ฿${r.today.toFixed(2)} ใน 24 ชม. (เฉลี่ยเดิม ฿${(r.avg || 0).toFixed(2)}/วัน) ตรวจ API key หรือบัญชีที่หลังบ้าน`);
  });
  // ขาดทุนรายคน: ลูกค้าที่ต้นทุน 30 วันเกินเงินที่จ่าย (แพลน + ใช้ Wallet) → แจ้งแอดมินวันละครั้งต่อคน
  await step('loss', async () => {
    const rows = (await DB.prepare(`SELECT u.id, u.email, COALESCE((SELECT SUM(cost) FROM usage WHERE user_id=u.id AND created_at>?1),0) cost,
      COALESCE((SELECT SUM(amount) FROM payments WHERE user_id=u.id AND kind='plan' AND status='approved' AND COALESCE(approved_at,created_at)>?1),0)
      + COALESCE((SELECT -SUM(amount) FROM wallet_tx WHERE user_id=u.id AND kind IN ('api','overflow','agentpack','tokenpack','cut','wallet') AND created_at>?1),0) paid
      FROM users u WHERE u.role<>'admin' AND EXISTS (SELECT 1 FROM usage WHERE user_id=u.id AND created_at>?2)`).bind(now - 30 * DAY, now - 3600e3).all()).results.filter(r => r.cost > r.paid + 5);
    for (const r of rows) if (!await limited(env, 'loss:' + r.id, 1, DAY)) await notifyLater(env, `📉 ขาดทุน: ${r.email} ต้นทุน 30 วัน ฿${r.cost.toFixed(2)} แต่จ่าย ฿${r.paid.toFixed(2)} (ขาด ฿${(r.cost - r.paid).toFixed(2)}) · หลังบ้าน → กำไร`);
  });
  // context ยาวเกินเกณฑ์ราคาขั้นที่ 2 (เช่น 272K) บ่อยในชั่วโมงที่ผ่านมา: แจ้งแอดมินวันละครั้ง (คำขอแบบนี้แพงเป็น 2 เท่า)
  await step('long', async () => {
    const r = await DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(g.cost),0) cost FROM usage g JOIN models m ON m.id=g.model_id WHERE g.created_at>? AND m.long_k>0 AND g.tokens_in+g.tokens_cache>=m.long_k*1000').bind(now - 3600e3).first();
    if (r.n >= 5 && !await limited(env, 'longctx', 1, DAY)) await notifyLater(env, `📏 คำขอ context ยาวเกินเกณฑ์ราคาขั้นที่ 2 ${r.n} ครั้งในชั่วโมงที่ผ่านมา ต้นทุน ฿${r.cost.toFixed(2)} · หลังบ้าน → ต้นทุนสด`);
  });
  // สรุป KPI เมื่อวานให้แอดมิน (8 โมงเช้าไทย): สมัครใหม่, รายได้, ต้นทุน, กำไร, โมเดลยอดนิยม
  if (new Date(now + BKK).getUTCHours() === 8) await step('kpi', async () => { const k = await kpiYesterday(env, now); if (await limited(env, 'kpi:' + k.day, 1, 2 * DAY)) return; const d = await laterDigest(env, now).catch(() => ({ n: 0 })); await notify(env, k.text + (d.n ? `\n📋 เรื่องไม่ด่วน ${d.n} เรื่อง อ่านเต็มที่ หลังบ้าน › ระบบ\n${d.text}` : '')); });
  // ดึงคนกลับ (10 โมงเช้าไทย): ผู้ใช้ที่เคยใช้งานแต่หายไป 14 วัน → อีเมลบอกของใหม่ + เครดิต (winback_credit บาท, 0 = ไม่แจก) · คนละครั้งต่อ 60 วัน
  // เตือนแอดมินเมื่อราคาขายต่ำกว่าต้นทุน (เช่นต้นทางขึ้นราคาแต่ยังไม่ได้แก้ราคาขาย) วันละครั้ง
  if (new Date(now + BKK).getUTCHours() === 9) await step('margin', async () => { const bad = await lossModels(env); if (bad.length && !await limited(env, 'margin:' + Math.floor((now + BKK) / DAY), 1, 2 * DAY)) await notifyLater(env, '⚠️ ราคาขายต่ำกว่าต้นทุน (ขาดทุนทุกครั้งที่ใช้):\n' + bad.map(x => `• ${x.name}: ${x.parts.join(', ')}`).join('\n')); });
  if (new Date(now + BKK).getUTCHours() === 10) await step('winback', async () => {
    const credit = +(await getSetting(env, 'winback_credit')) || 0;
    const rows = (await DB.prepare("SELECT u.id,u.email,u.plan_expires,(SELECT p.id FROM plans p WHERE p.id=u.plan_id AND p.price>0 AND p.active=1 AND COALESCE(p.once,0)=0) pid,(SELECT p.name FROM plans p WHERE p.id=u.plan_id AND p.price>0) pname FROM users u WHERE u.banned=0 AND u.email_verified=1 AND COALESCE(u.digest_off,0)=0 AND (SELECT MAX(created_at) FROM usage s WHERE s.user_id=u.id) BETWEEN ?1 AND ?2 LIMIT 50").bind(now - 15 * DAY, now - 14 * DAY).all()).results;
    for (const r of rows) {
      if (await limited(env, 'winback:' + r.id, 1, 60 * DAY)) continue;
      if (credit > 0) await walletAdd(env, r.id, credit, 'winback', 'ดึงกลับ');
      const gone = r.pname && r.plan_expires < now; // เคยจ่ายแพลนแล้วหมด: บอกว่าของยังอยู่ และพาไปหน้าจ่ายเงิน (เดิมทุกคนได้ปุ่ม "เปิด Kyber" ไปหน้าแชตที่ใช้ไม่ได้แล้ว)
      const link = gone ? (r.pid ? renewLink(r.pid) : '/plans') : '/chat';
      const pushed = await sendPush(env, r.id, gone ? { title: `แพลน ${r.pname} หมดแล้ว`, body: 'แชต โปรเจกต์ และไฟล์ยังอยู่ครบ กลับมาใช้ต่อได้ทันที', url: link } : { title: 'Kyber มีของใหม่', body: `โมเดลใหม่ ทีม Agent ในโหมด Code และโหมดสร้างภาพ${credit > 0 ? ` · เติมเครดิต ฿${credit} ให้แล้ว` : ''}`, url: link });
      const mailed = await mail(env, r.email, gone ? `Kyber: แพลน ${r.pname} หมดแล้ว แชตของคุณยังอยู่ครบ` : 'Kyber: คิดถึงนะ มีของใหม่รออยู่', mailBox(gone ? 'กลับมาใช้ต่อได้ทันที' : 'กลับมาลองของใหม่กัน', `${gone ? `แพลน ${r.pname} ของคุณหมดอายุแล้ว แชต โปรเจกต์ และไฟล์ยังอยู่ครบ<br><br>` : ''}ช่วงที่ผ่านมาเราเพิ่มโมเดลใหม่ ระบบทีม Agent ในโหมด Code และโหมดสร้างภาพที่ AI ช่วยเขียน prompt${credit > 0 ? `<br><br>เราเติมเครดิต <b>฿${credit}</b> ให้แล้ว ใช้กับโมเดลไหนก็ได้` : ''}`, gone ? (r.pid ? 'Renew plan' : 'ดูแพลน') : 'เปิด Kyber', siteUrl(env) + link)).catch(() => false);
      // อีเมลกับ push ไม่ถึงทั้งคู่ (เช่นยังไม่ได้ตั้ง RESEND_KEY): คืนสิทธิ์ 60 วัน ให้แคมเปญดึงคนกลับในหลังบ้านส่งถึงคนนี้ได้ภายหลัง
      if (!pushed && !mailed && !credit) await unlimit(env, 'winback:' + r.id); // แจกเครดิตไปแล้วไม่คืนสิทธิ์ กันแจกซ้ำ
    }
  });
  // 2) เตือนแพลนใกล้หมด (3 วัน) ครั้งเดียวต่อรอบ
  if (new Date(now + BKK).getUTCHours() === 4) await step('cwclean', async () => { const { coworkCleanup } = await import('./cowork.js'); const n = await coworkCleanup(env, now); if (n) log.push('cwclean ' + n); }); // ตี 4: ลบวิดีโอต้นฉบับใน Harness ที่เกิน 7 วัน
  await step('remind', async () => { for (const u of (await DB.prepare('SELECT u.id,u.email,u.plan_expires,u.plan_id,u.auto_renew,u.balance,p.name pname,p.price,p.price_year,u.plan_period,COALESCE(p.once,0) once FROM users u JOIN plans p ON p.id=u.plan_id WHERE u.banned=0 AND u.plan_expires BETWEEN ? AND ? AND (u.reminded_at IS NULL OR u.reminded_at<>u.plan_expires)').bind(now, now + 3 * DAY).all()).results) {
    const when = new Date(u.plan_expires + BKK).toISOString().slice(0, 16).replace('T', ' ');
    // ส่วนลดต่ออายุ 10%: เฉพาะแพลนจ่ายเงินที่จะไม่ต่ออัตโนมัติ (ปิดไว้ หรือ Wallet ไม่พอ) · โค้ดส่วนตัว ใช้ได้ 1 ครั้ง หมดอายุหลังแพลนหมด 3 วัน
    const offer = u.price > 0 && !u.once && !(u.auto_renew && u.balance >= u.price);
    const code = offer ? 'RENEW' + u.id + Math.random().toString(36).slice(2, 6).toUpperCase() : null;
    if (code) await DB.prepare("INSERT INTO coupons (code,kind,value,max_uses,expires,note,active,created_at) VALUES (?,'percent',?,1,?,?,1,?)").bind(code, RENEW_PCT, u.plan_expires + 3 * DAY, 'ต่ออายุ ' + u.email, now).run();
    await mail(env, u.email, code ? `Kyber: ต่ออายุวันนี้ ลด ${RENEW_PCT}%` : 'Kyber: แพลนใกล้หมดอายุ', mailBox('แพลนใกล้หมดอายุ', `${u.pname} จะหมดอายุ ${when} (เวลาไทย)${code ? `<br><br>ต่ออายุตอนนี้ใช้โค้ด <b>${code}</b> ลด ${RENEW_PCT}% (ใช้ได้ถึง 3 วันหลังแพลนหมด) ลิงก์ด้านล่างใส่โค้ดให้แล้ว` : ' ต่ออายุได้ที่หน้าแพลน หรือเปิด "ต่ออายุอัตโนมัติจากเครดิต" ในหน้าบัญชี'}${yearLine(env, u)}`, u.price > 0 && !u.once ? 'Renew plan' : 'ดูแพลน', siteUrl(env) + (u.price > 0 && !u.once ? renewLink(u.plan_id, code) : '/plans'))); // ปุ่มไปหน้าจ่ายเงินตรงๆ (เดิมมีแค่ลิงก์ในข้อความ และไม่มีลิงก์เลยถ้าไม่ได้โค้ด)
    if (code) await sendPush(env, u.id, { title: `ต่ออายุ ${u.pname} ลด ${RENEW_PCT}%`, body: `แพลนหมด ${when} · ใช้โค้ด ${code}`, url: `/plans?plan=${u.plan_id}&coupon=${code}` });
    await DB.prepare('UPDATE users SET reminded_at=plan_expires WHERE id=?').bind(u.id).run();
  } });
  await step('media', () => import('./studio.js').then(S => S.remindStudio(env, now)).then(n => { if (n) log.push('media ' + n); })); // แพลนวิดีโอและรูปใกล้หมด
  await step('team', async () => { const n = await teamReminders(env, now); if (n) log.push('team ' + n); }); // แพลนทีมใกล้หมด
  await step('lapsed', async () => { const n = await lapsedReminders(env, now); if (n) log.push('lapsed ' + n); }); // แพลนหมดแล้วยังไม่ต่อ: เตือนอีกครั้งเดียว
  // 3) แจ้งเตือนต้นทุนวันนี้เกินกำหนด (วันละครั้ง)
  await step('alerts', async () => {
  const lim = +(await getSetting(env, 'cost_alert_daily')), dayStart = Math.floor((now + BKK) / DAY) * DAY - BKK;
  if (lim > 0 && (await getSetting(env, 'cost_alert_day')) !== String(dayStart)) {
    const c = (await DB.prepare('SELECT COALESCE(SUM(cost),0) c FROM usage WHERE created_at>=?').bind(dayStart).first()).c;
    if (c > lim) { await notify(env, `💸 ต้นทุน API วันนี้ ฿${c.toFixed(2)} เกินที่ตั้งไว้ ฿${lim}`); await DB.prepare("INSERT OR REPLACE INTO settings VALUES ('cost_alert_day',?)").bind(String(dayStart)).run(); }
  }
  // 3.2) เครดิตที่ผู้ให้บริการใกล้หมด (จากยอดที่แอดมินกรอกในหน้าต้นทุนสด · ผู้ให้บริการที่อ่านยอดจริงได้ เตือนจากงานทุก 5 นาทีใน supply.js): หักต้นทุนของทุกโมเดลที่ชี้ไปผู้ให้บริการนั้นอัตโนมัติ
  // เหลือต่ำกว่าที่ตั้ง หรือพอใช้ไม่ถึง ~3 วัน → แจ้ง Discord วันละครั้งต่อบัญชี พร้อมยอดที่ควรเติมให้พอ 7 วัน
  { const F = await import('./funds.js');
    for (const a of await F.fundAccounts(env, now)) { const msg = F.fundAlert(a); if (msg && !await limited(env, 'kf:' + a.name, 1, DAY)) await notify(env, msg); } }
  // 3.5) โมเดลที่ error ตั้งแต่ 10 ครั้งในชั่วโมงที่ผ่านมา: สรุปแจ้งแอดมิน (cron รายชั่วโมง = แจ้งไม่เกินชั่วโมงละครั้ง) · API 2.0: ไม่ส่งแล้ว เพราะสรุป 8 โมงเช้ามีรายชื่อโมเดลที่พังบ่อยสุดอยู่แล้ว
  const spike = (await DB.prepare("SELECT e.model_id, md.name, COUNT(*) n FROM events e LEFT JOIN models md ON md.id=e.model_id WHERE e.kind='error' AND e.created_at>? GROUP BY e.model_id HAVING n>=10 ORDER BY n DESC").bind(now - 3600e3).all()).results;
  if (spike.length && !await guardOn(env)) await notify(env, '🔥 error พุ่งในชั่วโมงที่ผ่านมา: ' + spike.map(s => `${s.name || 'ระบบ'} ${s.n} ครั้ง`).join(' · ') + ' (เช็คคีย์/เครดิต upstream)');
  // 3.6) โมเดลล่ม: error ตั้งแต่ 3 ครั้งและไม่มีคำตอบสำเร็จเลยในชั่วโมงที่ผ่านมา · เตือนซ้ำทุก 6 ชม. ต่อโมเดลจนกว่าจะกลับมา (โมเดลคนใช้น้อยไม่ถึงเกณฑ์ 10 ครั้งข้างบน เคยล่มเป็นวันโดยไม่มีใครรู้)
  const dead = (await DB.prepare("SELECT e.model_id id, md.name, fb.name fb, COUNT(*) n FROM events e JOIN models md ON md.id=e.model_id AND md.active=1 LEFT JOIN models fb ON fb.id=md.fallback_id AND fb.active=1 WHERE e.kind='error' AND e.created_at>?1 AND NOT EXISTS (SELECT 1 FROM usage u WHERE u.model_id=e.model_id AND u.created_at>?1 AND u.tokens_out>0) GROUP BY e.model_id HAVING n>=3").bind(now - 3600e3).all()).results;
  for (const d of dead) if (!await limited(env, 'down:' + d.id, 1, 6 * 3600e3)) await (d.n >= 10 ? notify : notifyLater)(env, `🛑 โมเดลล่ม: ${d.name} (#${d.id}) error ${d.n} ครั้ง ไม่มีคำตอบสำเร็จเลยใน 1 ชม. · ${d.fb ? 'ลูกค้าถูกสลับไป ' + d.fb : 'ไม่มีโมเดลสำรอง ลูกค้าเห็น error'} · ตรวจช่องทางกับผู้ขาย หรือปิดโมเดลไว้ก่อน`);
  });
  await reapAgentJobs(env).catch(e => console.log('agent reap', e.message));
  await import('./cloud.js').then(m => m.reapCloud(env)).catch(e => console.log('cloud reap', e.message));
  await import('./cowork.js').then(m => m.reapCowork(env)).catch(e => console.log('cowork reap', e.message));
  // สลิปค้างรออนุมัติเกิน 2 ชม.: เตือนแอดมินไม่เกินทุก 6 ชม. (ลูกค้าจ่ายแล้วรออยู่)
  const pend = await DB.prepare("SELECT COUNT(*) n, MIN(created_at) first FROM payments WHERE status='pending' AND created_at<?").bind(now - 2 * 3600e3).first();
  if (pend.n > 0 && now - (+(await getSetting(env, 'pend_alert_at')) || 0) > 6 * 3600e3) {
    await notify(env, `🧾 มีสลิปค้างรออนุมัติ ${pend.n} รายการ (เก่าสุด ${Math.round((now - pend.first) / 3600e3)} ชม.) · หน้าแอดมิน → ชำระเงิน`);
    await DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('pend_alert_at',?)").bind(String(now)).run();
  }
  // 4.3) สรุปการใช้รายเดือนทางอีเมล: วันที่ 1 ตั้งแต่ 10 โมง (เวลาไทย) ทีละ 40 คนต่อชั่วโมง จำคนล่าสุดไว้ไม่ส่งซ้ำ
  await step('digest', () => monthlyDigest(env, now));
  await step('schedules', () => cronSchedules(env, now));
  await step('opendex', () => import('./dex.js').then(m => m.cronDex(env, now))); // OpenDex: ตัวเฝ้าเว็บ/แอปที่ถึงรอบ + สรุปเช้า
  await step('claude-credit', () => remindClaudeCredits(env, now));
  await step('meetings', () => import('./meetings.js').then(m => m.meetCron(env, now, log))); // AI ประชุม: ถอดช่วงที่ค้าง สรุป ลบเสียงเก่า 30 วัน
  await step('videos', () => import('./video.js').then(m => m.cronVideos(env)));
  await step('media-wall', () => import('./mediawall.js').then(m => m.wallDaily(env))); // กำแพงกันสื่อ 18+: ทดสอบตัวเองวันละครั้ง ลบบันทึกเก่ากว่า 90 วัน
  await step('shield', () => import('./shield.js').then(m => m.shieldDaily(env))); // กันข้อความสั่ง AI: ลบบันทึกเก่ากว่า 90 วัน
  if (new Date(now + BKK).getUTCHours() === 5) await step('redhot-sync', () => import('./redhot.js').then(m => m.syncRedHot(env))); // สูตรราคาสื่อ 18+ จากผู้ให้บริการวันละครั้ง // วิดีโอที่ลูกค้าปิดหน้าไป: เก็บไฟล์/คืนเงินให้ครบ
  await step('trial-offers', () => trialOffers(env, now)); // คนทดลองใกล้หมด/หมดแล้ว: โค้ดอัปเกรดลด 15% (Pro ขึ้นไป 10%) // เตือนเครดิต Claude ที่แถมก่อนหมด 5 วัน // งานตามเวลาของลูกค้า
  // 4.5) เช็กสุขภาพโมเดลที่ไม่มีใครใช้ในชั่วโมงที่ผ่านมา (ยิงข้อความสั้นมาก) · แอดมินปิดได้ที่ health_check
  if ((await getSetting(env, 'health_check')) === '1') await healthCheck(env).catch(e => console.log('health', e.message)); // ปิดเป็นค่าเริ่มต้น: ยิงโมเดลจริงทุกชั่วโมงเสียเครดิต upstream
  if (new Date(now + BKK).getUTCHours() === 4) { await cleanImages(env).catch(e => console.log('cleanImages', e.message)); await step('bg-tasks', () => cleanBg(env)); await step('made3d', async () => (await import('./lib3d.js')).cleanMade(env)); await step('orig', () => cleanOrig(env)); await step('quiz-sets', async () => { await ensureWork(env); return cleanSets(env); }); await step('thai-law', async () => (await import('./thailaw.js')).refreshLaw(env, now)); } // ล้างรูปที่ไม่มีข้อความไหนอ้างถึงแล้ว และงานเบื้องหลังของแชตที่ลบถาวรแล้ว (วันละครั้ง)
  // 5) ล้างข้อมูลหมดอายุ
  await step('setup-tokens', () => DB.prepare('DELETE FROM setup_tokens WHERE expires_at<? OR uses>=3').bind(now).run().catch(e => { if (!/no such table/.test(e.message)) throw e; })); // payload มี API key ตัวเต็ม: ไม่เก็บค้างหลังลิงก์หมดอายุ
  await step('share-files', () => cleanShared(env, now)); // ไฟล์ที่แชร์จากแอปอื่น (ไม่ต้องล็อกอิน) ที่ไม่มีใครเปิด: ลบหลัง 1 วัน
  await DB.batch([DB.prepare('DELETE FROM rate WHERE reset<?').bind(now), DB.prepare('DELETE FROM tokens WHERE expires<?').bind(now), DB.prepare('DELETE FROM sessions WHERE expires<?').bind(now), DB.prepare('DELETE FROM events WHERE created_at<?').bind(now - 90 * DAY), DB.prepare('DELETE FROM api_log WHERE created_at<?').bind(now - 30 * DAY),
    DB.prepare('DELETE FROM messages WHERE chat_id IN (SELECT id FROM chats WHERE deleted_at<?)').bind(now - 30 * DAY), DB.prepare('DELETE FROM chats WHERE deleted_at<?').bind(now - 30 * DAY)]); // ถังขยะเก็บ 30 วัน
  await step('workstate', () => pruneWork(env));
  if (env.SLIPS) await step('backup', () => backupCron(env, now)); // สำรองข้อมูล ตี 3 · ไว้ท้ายสุด: งานใหญ่ ถ้าเกินเพดานของ Worker จะไม่พางานอื่นล้ม
  return log;
}
// ยิงข้อความสั้นๆ ไปโมเดลที่ไม่มีทั้งการใช้งานและ error ในชั่วโมงที่ผ่านมา · ล้มเหลว = บันทึก error (เข้าตัวตัดวงจร/หน้าสถานะ/แจ้งเตือนแอดมิน)
export async function healthCheck(env) {
  const now = Date.now(), ms = (await env.DB.prepare("SELECT * FROM models WHERE active=1 AND provider NOT IN ('image','embedding') ORDER BY id LIMIT 12").all()).results;
  for (const m of ms) {
    if (!env[m.key_name]) continue;
    const r = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM usage WHERE model_id=?1 AND created_at>?2) u, (SELECT COUNT(*) FROM events WHERE model_id=?1 AND created_at>?2) e').bind(m.id, now - 3000e3).first();
    if (r.u || r.e) continue;
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 25e3);
    try {
      let got = false;
      for await (const e of callModel(env, m, [{ role: 'user', content: 'hi' }], { system: 'Reply with one word.', maxTokens: 16, signal: ac.signal })) if (e.t || e.th || e.tc) { got = true; break; }
      if (!got) throw new Error('empty reply');
    } catch (x) { await event(env, 'error', m.id, 'health check: ' + String(x.message).slice(0, 200)); }
    finally { clearTimeout(to); }
  }
}
// รูปแชตที่ไม่มีข้อความไหนอ้างถึงแล้ว (เก่ากว่า 7 วัน): ลบจาก D1 และ R2
export const IMG_KEEP_DAYS = 30;
export async function cleanImages(env) { // รูปในแชตเก็บ 30 วัน: เก่ากว่านั้นลบทิ้ง (ข้อความยังอยู่ แต่รูปจะหาย)
  const cut = Date.now() - IMG_KEEP_DAYS * DAY;
  await ensureImgTable(env);
  await env.DB.prepare('DELETE FROM chat_images WHERE created_at<?').bind(cut).run();
  if (!env.SLIPS) return;
  let cursor;
  for (let page = 0; page < 10; page++) { // R2 ลิสต์ทีละ 1000 · วันละไม่เกิน 10 หน้า ที่เหลือลบรอบถัดไป
    const l = await env.SLIPS.list({ prefix: 'img/', limit: 1000, cursor });
    const old = l.objects.filter(o => !(o.uploaded?.getTime?.() > cut)).map(o => o.key);
    if (old.length) await env.SLIPS.delete(old);
    if (!l.truncated) break; cursor = l.cursor;
  }
}
export async function monthlyDigest(env, now = Date.now(), batch = 40) {
  const t = new Date(now + BKK); if (t.getUTCDate() !== 1 || t.getUTCHours() < 10) return 0;
  const start = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1) - BKK, end = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) - BKK, month = new Date(start + BKK).toISOString().slice(0, 7);
  const cur = String(await getSetting(env, 'digest_cursor') || ''), after = cur.startsWith(month + ':') ? +cur.split(':')[1] : 0;
  const users = (await env.DB.prepare(`SELECT u.id,u.email,p.name pname,p.price FROM users u JOIN plans p ON p.id=u.plan_id WHERE u.id>? AND u.banned=0 AND COALESCE(u.digest_off,0)=0 AND u.plan_expires>? AND p.price>0 AND EXISTS (SELECT 1 FROM usage g WHERE g.user_id=u.id AND g.created_at>=? AND g.created_at<?) ORDER BY u.id LIMIT ?`).bind(after, now, start, end, batch).all()).results;
  const models = new Map((await env.DB.prepare('SELECT * FROM models').all()).results.map(m => [m.id, m]));
  for (const u of users) {
    const rows = (await env.DB.prepare('SELECT model_id, COUNT(*) n, SUM(tokens_in) tin, SUM(tokens_out) tout, SUM(tokens_cache) tc FROM usage WHERE user_id=? AND created_at>=? AND created_at<? GROUP BY model_id ORDER BY n DESC').bind(u.id, start, end).all()).results;
    let payg = 0; const lines = [];
    for (const r of rows) { const m = models.get(r.model_id); if (!m) continue; const p = await priceOf(env, m); payg += p.req > 0 ? p.req * r.n : (r.tin * p.in + r.tout * p.out + r.tc * p.cache) / 1e6; lines.push(`${esc(m.name)} · ${r.n.toLocaleString('th-TH')} ครั้ง`); }
    const total = rows.reduce((a, r) => a + r.n, 0), save = payg - u.price;
    await mail(env, u.email, `Kyber: สรุปการใช้งานเดือน ${month}`, mailBox(`สรุปเดือน ${month}`, `แพลน ${esc(u.pname)} · ใช้ AI ไป <b>${total.toLocaleString('th-TH')}</b> ครั้ง<br><br>${lines.slice(0, 5).join('<br>')}<br><br>ถ้าจ่ายตามใช้จะเป็นประมาณ <b>฿${payg.toFixed(2)}</b>${save > 0 ? ` · แพลนช่วยประหยัด <b>฿${save.toFixed(2)}</b>` : ''}<br><br><small>ปิดอีเมลนี้ได้ที่หน้าบัญชี</small>`, 'ดูการใช้งาน', siteUrl(env) + '/account')).catch(() => {});
    await env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('digest_cursor',?)").bind(month + ':' + u.id).run();
  }
  return users.length;
}

// ---------- หน้าสถานะระบบ ----------
export async function status(env) {
  const now = Date.now(), from = now - 30 * DAY, day = c => `CAST((${c}+${BKK})/${DAY} AS INTEGER)`;
  const [models, ok, bad, recent] = await Promise.all([
    env.DB.prepare('SELECT id,name,key_name FROM models WHERE active=1 AND public=1 ORDER BY sort').all().then(r => ({ results: r.results.filter(m => env[m.key_name]) })), // โมเดลที่ยังไม่มีคีย์ไม่ได้เปิดขาย จึงไม่นับเป็น "ปกติ"
    env.DB.prepare(`SELECT model_id, ${day('created_at')} d, COUNT(*) n FROM usage WHERE created_at>=? GROUP BY model_id, d`).bind(from).all(),
    env.DB.prepare(`SELECT model_id, ${day('created_at')} d, COUNT(*) n, MAX(created_at) last FROM events WHERE kind='error' AND created_at>=? GROUP BY model_id, d`).bind(from).all(),
    env.DB.prepare("SELECT model_id, COUNT(*) n FROM events WHERE kind='error' AND created_at>? GROUP BY model_id").bind(now - 300e3).all(),
  ]);
  // 24 ชม.: ความเร็วเริ่มตอบ (เฉลี่ย) · สำเร็จกี่ % · ตัวไหนระบบกำลังส่งไปตัวสำรองอัตโนมัติ
  const [sp, ok24, bad24] = await Promise.all([
    env.DB.prepare('SELECT model_id, CAST(AVG(ttft) AS INT) ttft, COUNT(*) n FROM usage WHERE created_at>? AND ttft>0 GROUP BY model_id').bind(now - DAY).all().then(r => r.results).catch(() => []),
    env.DB.prepare('SELECT model_id, COUNT(*) n FROM usage WHERE created_at>? GROUP BY model_id').bind(now - DAY).all().then(r => r.results).catch(() => []),
    env.DB.prepare("SELECT model_id, COUNT(*) n FROM events WHERE kind='error' AND created_at>? GROUP BY model_id").bind(now - DAY).all().then(r => r.results).catch(() => []),
  ]);
  const isDown = await downCheck(env).catch(() => () => false), routed = new Set(models.results.map(m => m.id).filter(isDown));
  const today = Math.floor((now + BKK) / DAY);
  return { updated: now, models: models.results.map(m => {
    const days = Array.from({ length: 30 }, (_, i) => { const d = today - 29 + i, o = ok.results.find(x => x.model_id === m.id && x.d === d)?.n || 0, e = bad.results.find(x => x.model_id === m.id && x.d === d)?.n || 0; return { d: d * DAY, ok: o, err: e }; });
    const last = Math.max(0, ...bad.results.filter(x => x.model_id === m.id).map(x => x.last)), n5 = recent.results.find(x => x.model_id === m.id)?.n || 0;
    const o = days.reduce((a, x) => a + x.ok, 0), e = days.reduce((a, x) => a + x.err, 0);
    const g = ok24.find(x => x.model_id === m.id)?.n || 0, b = bad24.find(x => x.model_id === m.id)?.n || 0, s = sp.find(x => x.model_id === m.id);
    return { id: m.id, name: m.name, ok24: g + b ? Math.round(g / (g + b) * 1000) / 10 : null, n24: g, ttft: s?.n >= 5 ? s.ttft : null, routed: routed.has(m.id), uptime: o + e ? Math.round(o / (o + e) * 1000) / 10 : 100, down: now - last < 900e3, state: n5 >= 3 ? 'down' : now - last < 900e3 ? 'degraded' : 'ok', days }; // down = ผิดพลาด ≥3 ครั้งใน 5 นาที (ระบบสลับไปโมเดลสำรองเอง) · degraded = มี error ใน 15 นาที
  }) };
}

// status() สแกน 30 วันจึงเก็บแคชไว้ แต่เรื่องเงินหมดต้องบอกทันทีและหายทันทีที่เติม: ใส่ตอนส่งทุกครั้ง (อ่านจากค่าที่จำไว้ 15 วินาที)
export async function statusNow(env, body) {
  const dry = await dryModels(env).catch(() => new Map()); if (!dry.size) return body;
  const d = JSON.parse(body);
  for (const m of d.models) { const v = dry.get(m.id); if (v) Object.assign(m, { state: v === 'part' ? 'degraded' : 'down', down: true, paused: v === 'paused', part: v === 'part', routed: v === 'backup' }); }
  return JSON.stringify(d);
}

// ---------- SEO: robots, sitemap, meta ของบทความ ----------
// /admin, /account ไม่ใส่ใน robots.txt: หน้าเหล่านี้มี meta noindex และข้อมูลจริงอยู่หลัง /api ที่ตรวจสิทธิ์ฝั่งเซิร์ฟเวอร์ (robots.txt บอกที่อยู่หน้าภายในให้คนนอกเห็นเปล่า ๆ)
export function robots(req, env) { return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin(req, env)}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain' } }); }
export async function sitemap(req, env) {
  const base = origin(req, env), posts = (await env.DB.prepare('SELECT slug,created_at FROM posts WHERE published=1').all()).results;
  const studio = (await getSetting(env, 'studio_on')) === '1' ? ['/studio'] : []; // หน้าวิดีโอและรูป เฉพาะตอนเปิดขาย
  const urls = ['/', '/kyber35', '/kyber25', '/pricing', '/plans', '/try', '/coding', '/developers', '/gallery', '/security', '/blog', '/status', '/terms', ...studio].map(p => `<url><loc>${base}${p}</loc></url>`)
    .concat(posts.map(p => `<url><loc>${base}/blog/${encodeURIComponent(p.slug)}</loc><lastmod>${new Date(p.created_at).toISOString().slice(0, 10)}</lastmod></url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
}
// Markdown ย่อส่วนฝั่งเซิร์ฟเวอร์ (หัวข้อ ย่อหน้า รายการ ตาราง โค้ด รูป ตัวหนา ลิงก์) ให้ Google อ่านเนื้อบทความได้โดยไม่ต้องรัน JavaScript · escape ก่อนเสมอ
const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inl = t => escH(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
export function mdHtml(src) {
  const out = []; let list = null, para = [];
  const flush = () => { if (para.length) { out.push('<p>' + inl(para.join(' ')) + '</p>'); para = []; } if (list) { out.push(`<${list.t}>` + list.items.map(x => '<li>' + inl(x) + '</li>').join('') + `</${list.t}>`); list = null; } };
  let code = null, tbl = null; const row = (l, t) => '<tr>' + l.replace(/^\||\|$/g, '').split('|').map(c => `<${t}>${inl(c.trim())}</${t}>`).join('') + '</tr>', endTbl = () => { if (tbl) out.push('<table>' + tbl.join('') + '</table>'); tbl = null; };
  for (const raw of String(src || '').split('\n')) {
    if (/^```/.test(raw)) { flush(); endTbl(); if (code) { out.push('<pre>' + escH(code.join('\n')) + '</pre>'); code = null; } else code = []; continue; }
    if (code) { code.push(raw); continue; }
    const pic = raw.match(/^!\[([^\]]*)\]\((\/[\w./-]+\.(?:webp|png|jpg))\)$/); if (pic) { flush(); out.push(`<p><img src="${pic[2]}" alt="${escH(pic[1])}"></p>`); continue; }
    if (/^\|.*\|\s*$/.test(raw)) { flush(); if (!/^\|[\s:|-]+\|\s*$/.test(raw)) (tbl = [...(tbl || []), row(raw.trim(), tbl ? 'td' : 'th')]); continue; }
    endTbl();
    const l = raw.trim(), h = l.match(/^(#{2,4})\s+(.*)$/), ul = l.match(/^[-*]\s+(.*)$/), ol = l.match(/^\d+\.\s+(.*)$/);
    if (!l) { flush(); continue; }
    if (h) { flush(); out.push(`<h${h[1].length}>${inl(h[2])}</h${h[1].length}>`); continue; }
    if (ul || ol) { if (para.length || (list && list.t !== (ul ? 'ul' : 'ol'))) flush(); list ||= { t: ul ? 'ul' : 'ol', items: [] }; list.items.push((ul || ol)[1]); continue; }
    if (list) flush(); para.push(l);
  }
  flush(); endTbl(); return out.join('\n');
}
const seoMain = html => ({ element(e) { e.setInnerContent(`<main class="seo-static">${html}</main>`, { html: true }); } });
export async function blogPage(req, env, slugQ) { // ใส่ title/description/og + เนื้อบทความจริงลงหน้า HTML ให้ Google และ social เห็น
  const res = await env.ASSETS.fetch(new Request(new URL('/blog', req.url), req)); // /blog.html จะถูก redirect
  const p = await env.DB.prepare('SELECT title,summary,body,cover,created_at FROM posts WHERE slug=? AND published=1').bind(slugQ).first();
  if (!p || typeof HTMLRewriter === 'undefined') return res;
  const base = origin(req, env), url = `${base}/blog/${encodeURIComponent(slugQ)}`, img = p.cover ? (p.cover.startsWith('/') ? base + p.cover : p.cover) : base + '/og.png';
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.summary || p.title, image: img, datePublished: new Date(p.created_at).toISOString(), author: { '@type': 'Organization', name: 'Hypatia' }, publisher: { '@type': 'Organization', name: 'Kyber', logo: { '@type': 'ImageObject', url: base + '/icon-512.png' } }, mainEntityOfPage: url }).replace(/</g, '\\u003c');
  const set = (sel, attr, v) => ({ element(e) { e.setAttribute(attr, v); } });
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(p.title + ' · Kyber'); } })
    .on('meta[name="description"]', set(0, 'content', p.summary || p.title))
    .on('meta[property="og:title"]', set(0, 'content', p.title))
    .on('meta[property="og:description"]', set(0, 'content', p.summary || p.title))
    .on('meta[property="og:image"]', set(0, 'content', img))
    .on('meta[property="og:type"]', set(0, 'content', 'article'))
    .on('meta[property="og:url"]', set(0, 'content', url))
    .on('link[rel="canonical"]', set(0, 'href', url))
    .on('head', { element(e) { e.append(`<script type="application/ld+json">${ld}</script>`, { html: true }); } })
    .on('#app', seoMain(`<article><h1>${escH(p.title)}</h1>${p.summary ? `<p><strong>${escH(p.summary)}</strong></p>` : ''}${mdHtml(p.body)}<p><a href="/plans">ดูแพลนและราคา Kyber</a> · <a href="/blog">บทความทั้งหมด</a></p></article>`))
    .transform(new Response(res.body, res));
}
// หน้า /blog: รายชื่อบทความเป็น HTML จริง (เดิมโหลดด้วย JavaScript อย่างเดียว Google เห็นหน้าว่าง)
export async function blogIndex(req, env) {
  const res = await env.ASSETS.fetch(new Request(new URL('/blog', req.url), req));
  const posts = (await env.DB.prepare('SELECT slug,title,summary FROM posts WHERE published=1 ORDER BY created_at DESC LIMIT 100').all()).results;
  if (!posts.length || typeof HTMLRewriter === 'undefined') return res;
  return new HTMLRewriter().on('#app', seoMain(`<h1>บทความ Kyber: ใช้ AI ให้คุ้ม</h1><ul>${posts.map(p => `<li><a href="/blog/${encodeURIComponent(p.slug)}">${escH(p.title)}</a>${p.summary ? ' — ' + escH(p.summary) : ''}</li>`).join('')}</ul>`)).transform(new Response(res.body, res));
}

// คำตอบในแชตและหน้า Code อยู่รอดเมื่อ Cloudflare ปิดตัวรันกลางทาง (ปล่อยรุ่นใหม่ หน่วยความจำเต็ม): งานอยู่ในที่เก็บจนส่ง done แล้ว on = { run, n ครั้งที่, at, acted } บอกว่ารอบนี้เริ่มไปแล้ว
// งานชนิดอื่น (OpenDex Agent งานเบื้องหลัง) มีตารางและทางกลับมาทำต่อของตัวเอง · acted = ทำสิ่งที่ทำซ้ำไม่ได้ไปแล้ว (สั่งแอปข้างนอก สร้างรูปหรือคลิป) ไม่เริ่มใหม่เอง
const keeps = J => !!J.cid && !(J.dex_user || J.agent_id || J.bg || J.bgTurn || J.studio || J.dex || J.dexPolicy || J.sub || J.eph);
const ONCE = new Set(['app', 'image', 'video', 'make3d', 'bg', 'tool']), OURS = new Set(['ไฟล์', 'เว็บ', 'zip']);
const heavy = o => !!(o.step && ONCE.has(o.step.k) || o.mcp && !OURS.has(o.mcp.server));
export const CUT_ACTED = 'งานนี้หยุดกลางทางเพราะระบบเพิ่งอัปเดต และมีบางขั้นทำไปแล้ว จึงยังไม่ทำซ้ำให้ ตรวจผลก่อนแล้วค่อยกดลองใหม่', CUT_TWICE = 'งานนี้หยุดกลางทางเพราะระบบเพิ่งอัปเดต กดลองใหม่เพื่อให้ AI ตอบอีกครั้ง';
// Durable Object: ทำงานตอบแชตต่อจนเสร็จ แม้ผู้ใช้ปิดจอ (ใช้ alarm เพราะไม่ถูกตัดตามคำขอ) · เก็บ event ไว้ในหน่วยความจำให้ต่อสตรีมกลับมาดูได้
export class ChatRun {
  constructor(state, env) { this.s = state; this.env = env; this.ev = []; this.done = true; this.ended = false; this.wake = []; this.st = { gone: false }; this.run = ''; this.seen = false; this.at = 0; this.on = null; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/start') {
      const J = { ...await req.json(), run: rand(8) }; // run = รหัสของคำตอบรอบนี้: แอปส่งกลับมาตอนต่อสตรีม จะได้รู้ว่ายังเป็นคำตอบเดิมไหม
      const sid = req.headers.get('x-sid'), until = +req.headers.get('x-until'); // wakeRun ใน core.js: คำขอที่มาถึงช้าจนผู้เรียกเลิกรอแล้ว หรือซ้ำของรอบที่รับไปแล้ว ไม่เริ่มงานอีก
      if (until && Date.now() > until) return new Response('late', { status: 409 });
      if (sid && sid === await this.s.storage.get('sid')) return new Response('ok');
      J.by = +req.headers.get('x-by') || 0; J.at = Date.now(); await this.s.storage.put('job', J);
      this.ev = []; this.done = false; this.ended = false; this.st = { gone: false }; this.run = J.run; this.at = J.at; this.seen = this.read = false;
      await this.s.storage.setAlarm(Date.now());
      if (sid) await this.s.storage.put('sid', sid);
      return new Response('ok');
    }
    if (url.searchParams.has('live')) return new Response((this.done ? await this.s.storage.get('job') : !this.ended && !this.st.gone) ? '1' : '0'); // ข้อความใหม่ในแชตเดิม: รอเฉพาะคำตอบที่ยังพิมพ์อยู่
    if (url.pathname === '/busy') return new Response(!this.done || await this.s.storage.get('job') ? '1' : '0'); // กำลังตอบแชตนี้อยู่ไหม (bg.js ส่งผลงานเบื้องหลังเข้าแชตที่ว่างเท่านั้น)
    if (url.pathname === '/stop') { this.st.gone = true; try { this.st.abort?.(); } catch {} if (this.on && this.on === this.run) await this.drop(this.run); /* หยุดแล้ว: ถูกปิดกลางทางก็ไม่เริ่มใหม่ */ return new Response('ok'); }
    this.read = true; let i = Math.max(0, Math.floor(+url.searchParams.get('from')) || 0); const enc = new TextEncoder();
    // DO อาจถูกปลุกใหม่หลังเริ่มงาน (ev ว่าง แต่ยังมีงานค้างใน storage) → ต้องรอ ไม่ใช่ปิดสตรีมทันที
    // ไม่งั้นผู้ใช้จะเห็น 200 แต่ไม่มี event เลย = หน้าจอเงียบไม่มีคำตอบ
    if (this.done && !this.ev.length) { const J = await this.s.storage.get('job'); if (J) { this.done = false; this.run = J.run || ''; this.at = J.at || 0; if (await this.s.storage.get('on') && !await this.s.storage.getAlarm?.()) await this.s.storage.setAlarm(Date.now()); } } // ถูกปิดกลางคำตอบ: ปลุกให้ทำต่อ
    const want = url.searchParams.get('run'); // แอปบอกว่าค้างอยู่ที่รอบไหน: คนละรอบ (ตอบใหม่ หรือแก้ข้อความไปแล้ว) = เล่นจากต้น แอปเห็นรหัสในหัวคำตอบเปลี่ยนแล้วล้างของเดิม
    if ((want && want !== this.run) || i > this.ev.length) i = 0;
    const head = { 'x-kyber-run': this.run, 'x-kyber-from': String(i), 'x-kyber-len': String(this.ev.length), 'x-kyber-age': String(this.at ? Math.max(0, Date.now() - this.at) : 0), ...(this.done && !this.ev.length ? { 'x-kyber-idle': '1' } : {}) }; // idle = จบไปนานแล้วและจำไม่ได้: อ่านคำตอบจากแชตแทน
    return new Response(new ReadableStream({ async pull(c) {
      const o = this.o;
      // ปิดสตรีมทันทีที่ส่ง done: งานหลังตอบ (ย่อแชตซึ่งเรียกโมเดลอีกรอบ, อีเมลแจ้งลิมิต) ทำต่อเบื้องหลังได้ แต่หน้าเว็บต้องรู้ว่าจบแล้ว
      // เดิมสตรีมค้างจนงานเหล่านั้นเสร็จ → ปุ่ม Stop ค้าง, การ์ดไฟล์/Apply ไม่ขึ้น, ต้องรีเฟรชถึงเห็นผล
      // ช่วงโมเดลคิดนาน (xhigh หลายนาที) ไม่มี event: ส่ง SSE comment ทุก 15 วิ (SSE_PING_MS ใช้ในเทสต์) ให้การเชื่อมต่อไม่ถูก proxy/เบราว์เซอร์ตัดเพราะเงียบ (ตัวอ่านทุกตัวข้ามบรรทัดที่ไม่ใช่ data:)
      // pull ต้อง enqueue หรือ close ทุกครั้ง (จบเปล่าๆ = สตรีมค้าง) จึงวนรอในนี้
      while (i >= o.ev.length && !o.done && !o.ended) {
        let t; const woke = await Promise.race([new Promise(r => o.wake.push(() => r(true))), new Promise(r => { t = setTimeout(() => r(false), +o.env.SSE_PING_MS || 15e3); })]); clearTimeout(t);
        if (!woke) { c.enqueue(enc.encode(': ping\n\n')); return; }
      }
      if (i < o.ev.length) c.enqueue(enc.encode('data: ' + JSON.stringify(o.ev[i++]) + '\n\n')); else { if (o.ended) o.seen = true; c.close(); } // seen = มีคนอ่านถึงเหตุการณ์สุดท้ายแล้ว
    }, o: this }), { headers: { ...SSE.headers, ...head } });
  }
  push(o) { if (this.ended) return; this.ev.push(o); if (o.done) this.ended = true; this.wake.splice(0).forEach(r => r()); } // หลัง done ไม่ส่งอะไรเข้าสตรีมอีก
  /** จบรอบนี้แล้ว: เลิกจำงาน (ข้อความใหม่ที่เพิ่งเข้ามาเป็นคนละรอบ ไม่แตะ) */
  async drop(run) { if ((await this.s.storage.get('job'))?.run !== run) return; await this.s.storage.delete('job'); await this.s.storage.delete('on'); }
  /** ตัวรันถูกปิดกลางคำตอบแล้วเปิดใหม่ · true = จบแล้ว ไม่ต้องตอบอีก */
  async back(J, was) {
    const over = async (events, failed) => { begin(this.env, J); events.forEach(o => this.push(o)); await this.drop(J.run); await unlimit(this.env, J.lock).catch(() => {}); this.done = true; this.wake.splice(0).forEach(r => r()); await this.tell(J, Date.now() - was.at, failed); return true; };
    const saved = await this.env.DB.prepare("SELECT 1 FROM messages WHERE chat_id=? AND role='assistant' AND created_at>=? LIMIT 1").bind(J.cid, was.at).first();
    if (saved) return over([], false); // บันทึกคำตอบไปแล้ว: หน้าเว็บอ่านจากแชต
    if (this.st.gone) return over([{ done: true }], false);
    if (was.acted || was.n > 1) return over([{ error: was.acted ? CUT_ACTED : CUT_TWICE }, { done: true }], true);
    await this.drop(J.run); J.run = rand(8); J.at = Date.now(); await this.s.storage.put('job', J); return false; // รหัสรอบใหม่: หน้าที่ค้างดูอยู่ล้างของเดิมแล้วรับตั้งแต่ต้น
  }
  async alarm() {
    const J = await this.s.storage.get('job'); if (!J || this.on && this.on === J.run) return; // this.on = รอบที่ตัวนี้กำลังทำอยู่
    const keep = keeps(J), was = keep && await this.s.storage.get('on'), again = !!was && was.run === J.run;
    if (!keep) await this.s.storage.delete('job'); // alarm ที่ถูกลองซ้ำจะไม่ตอบซ้ำ
    this.done = false; this.run = J.run || ''; this.at = J.at || Date.now();
    if (again) { if (await this.back(J, was)) return; this.run = J.run; this.at = J.at; this.push({ again: true }); }
    if (J.dex_user) { // OpenDex: ทำงานในคิวของผู้ใช้คนนี้ทีละงาน (ไม่มีสตรีม หน้าเว็บอ่านผลจากตาราง)
      // alarm หนึ่งครั้งอยู่ได้ไม่เกิน 15 นาที: ไม่เริ่มงานใหม่หลัง 7 นาที แล้วตั้ง alarm ใหม่ให้งานที่เหลือ (นิยายหลายตอน แปลเอกสารยาว)
      try {
        const dex = await import('./dex.js');
        if (await dex.drain(this.env, J.dex_user, { talk: !!J.talk, until: Date.now() + 7 * 60e3 }) && await dex.runnable(this.env, J.dex_user, !!J.talk) && !await this.s.storage.get('job')) { await this.s.storage.put('job', J); await this.s.storage.setAlarm(Date.now()); }
      } catch (e) { console.log('dex drain', e.message); }
      this.done = true; this.wake.splice(0).forEach(r => r()); return;
    }
    if (J.agent_id) { // งาน Agent เบื้องหลัง (ไม่มีสตรีมให้หน้าเว็บ)
      try { await runAgent(this.env, J.agent_id, this.st); } catch (e) { console.log('agent run', e.message); }
      this.done = true; this.wake.splice(0).forEach(r => r()); return;
    }
    if (!again && J.by && Date.now() > J.by && !this.read) { console.log('run dropped: nobody waited'); if (keep) await this.drop(J.run); this.done = true; return; } // wakeRun เลิกรอแล้ว คำตอบมาจากคำขอนั้นเอง
    const on = { run: J.run, n: again ? was.n + 1 : 1, at: Date.now(), acted: false }; if (keep) { this.on = J.run; await this.s.storage.put('on', on); }
    const t0 = Date.now(), st = this.st, mine = () => this.st === st; let failed = false, told = null; // mine: กดหยุดแล้วส่งข้อความใหม่ทันที รอบเก่าที่กำลังปิดตัวต้องไม่เขียนลงสตรีมของรอบใหม่
    const send = async o => {
      if (!mine()) return; if (o.error) failed = true; const last = o.done && !this.ended; this.push(o); if (last) told = this.tell(J, Date.now() - t0, failed);
      if (keep && (last || !on.acted && heavy(o))) await (last ? this.drop(J.run) : this.s.storage.put('on', Object.assign(on, { acted: true }))).catch(() => {});
    };
    try { await runChat(this.env, J, send, st); }
    catch (e) { console.log('run', e.message); await unlimit(this.env, J.lock).catch(() => {}); await send({ error: 'โมเดลตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง' }); await send({ done: true }); }
    if (keep) { await this.drop(J.run); if (this.on === J.run) this.on = null; }
    if (mine()) { this.done = true; this.wake.splice(0).forEach(r => r()); }
    await Promise.all([told, needsAfter(J, st) && afterRun(this.env, J, st)]); // DO ต้องอยู่จนแจ้งเสร็จ และส่งผลงานเบื้องหลังต่อแล้ว
  }
  async tell(J, ms, failed) { // จบแล้ว: ต้องแจ้งแอปมือถือไหม (เงื่อนไขอยู่ใน push.js)
    if (this.st.gone) return finish(this.env, J, { seen: true }); // ผู้ใช้กดหยุดเอง
    let look; const seen = () => look ||= new Promise(r => setTimeout(() => r(this.seen), +this.env.NOTICE_MS || 2000)); // ให้เวลาหน้าที่เปิดอยู่อ่านเหตุการณ์สุดท้ายก่อน
    const state = seen().then(s => finish(this.env, J, { failed, seen: s }));
    await import('./push.js').then(p => p.chatNotice(this.env, J, { ms, failed, seen, ask: this.st.ask })).catch(e => console.log('notice', e.message)); await state;
  }
}

// โมเดลที่ราคาขาย (หลังโปร) ต่ำกว่าต้นทุนในช่องใดช่องหนึ่ง · คืน [{ id, name, parts: ['input ฿x < ทุน ฿y', ...] }]
export async function lossModels(env) {
  const out = [];
  for (const m of (await env.DB.prepare("SELECT * FROM models WHERE active=1 AND provider<>'embedding'").all()).results) {
    const p = await priceOf(env, m), parts = [];
    for (const [k, c, l] of [['in', 'cost_in', 'input'], ['out', 'cost_out', 'output'], ['cache', 'cost_cache', 'cache'], ['write', 'cost_cache_write', 'cache write']]) if (m[c] > 0 && p[k] < m[c] - 1e-9) parts.push(`${l} ฿${p[k]} < ทุน ฿${m[c]}`);
    if (p.req > 0 && m.req_cost > 0 && p.req < m.req_cost) parts.push(`ต่อครั้ง ฿${p.req} < ทุน ฿${m.req_cost}`);
    if (parts.length) out.push({ id: m.id, name: m.name, parts });
  }
  return out;
}

// ไฟล์ share/<token>/<i> ใน R2 ที่ไม่ถูกเปิด (เปิดแล้วลบเอง) ลบเมื่อเก่ากว่า 1 วัน · ทำทีละไม่เกิน 10 หน้า (10,000 ไฟล์) ต่อรอบ
export async function cleanShared(env, now = Date.now()) {
  if (!env.SLIPS?.list) return 0;
  let cursor, n = 0;
  for (let page = 0; page < 10; page++) {
    const r = await env.SLIPS.list({ prefix: 'share/', cursor, limit: 1000 });
    const old = r.objects.filter(o => +new Date(o.uploaded) < now - DAY).map(o => o.key);
    if (old.length) { await env.SLIPS.delete(old); n += old.length; }
    if (!r.truncated) break; cursor = r.cursor;
  }
  return n;
}

// หลายแพลน: ต่ออายุอัตโนมัติรายใบ (เปิดที่หน้าบัญชี) · จองการต่ออายุก่อน (ขยายวันแบบมีเงื่อนไข) แล้วค่อยหักเงิน ถ้าเงินไม่พอ คืนวันกลับ → รันซ้ำ/cron ซ้อนก็หักครั้งเดียว
async function renewSubs(env, now, log) {
  const DB = env.DB; await ensureSubs(env);
  const rows = (await DB.prepare("SELECT s.id, s.user_id, s.plan_id, s.period, s.expires_at, u.email, u.primary_sub_id, p.price, p.price_year, p.name pname, p.days pdays FROM subscriptions s JOIN users u ON u.id=s.user_id JOIN plans p ON p.id=s.plan_id WHERE s.status='active' AND s.auto_renew=1 AND COALESCE(p.once,0)=0 AND p.price>0 AND u.banned=0 AND s.expires_at BETWEEN ? AND ?").bind(now, now + DAY).all()).results;
  for (const s of rows) {
    const year = s.period === 'year' && s.price_year, price = year ? s.price_year : s.price, add = (year ? 365 : s.pdays || 30) * DAY;
    if (!(await DB.prepare('UPDATE subscriptions SET expires_at=expires_at+?1 WHERE id=?2 AND expires_at BETWEEN ?3 AND ?4').bind(add, s.id, now, now + DAY).run()).meta.changes) continue;
    const took = await DB.prepare('UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 RETURNING balance').bind(price, s.user_id).first();
    if (!took) { await DB.prepare('UPDATE subscriptions SET expires_at=expires_at-? WHERE id=?').bind(add, s.id).run(); continue; } // เงินไม่พอ: คืนวัน (ระบบเตือนเติมเงินแยกอยู่แล้ว)
    await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(s.user_id, -price, took.balance, 'renew', s.pname, now).run();
    await DB.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at,approved_at,sub_id) VALUES (?,?,?,'wallet','approved','plan',?,?,?,?)").bind(s.user_id, s.plan_id, price, year ? 'year' : 'month', now, now, s.id).run();
    if (s.id === s.primary_sub_id) await mirrorPrimary(env, s.user_id, { sid: s.id, plan_id: s.plan_id, expires_at: s.expires_at + add, period: s.period });
    await mail(env, s.email, 'Kyber: ต่ออายุแพลนแล้ว', mailBox('ต่ออายุแพลนแล้ว', `หักเครดิต ฿${price} ต่ออายุ ${s.pname} (ใบนี้) เรียบร้อย`)); log.push('renew sub ' + s.id);
  }
}
