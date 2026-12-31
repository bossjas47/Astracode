import { baht, until, usageNow } from './limits.ts';
import { mostOf, type Me, type Round, type Usage } from './models.ts';
import { offerLine, offerNow, shortDay } from './offer.ts';
import type { Lang } from './steps.ts';

// แถบเหนือช่องพิมพ์ แสดงทีละอัน · เรื่องที่ทำให้ใช้ต่อไม่ได้มาก่อน แล้วจึงข่าวและโปร (เฉพาะหน้าแชตใหม่)
// ตาม notice() ใน astracode/public/chat.js และ trialStrip renewStrip promoStrip offerStrip banner ใน public/app.js
export type Act = { label: string; main?: boolean } & ({ to: 'web'; path: string } | { to: 'wallet' } | { to: 'reset' } | { to: 'model'; id: number });
/** key = จำว่าปิดไปแล้ว · '' = ปิดไม่ได้ */
export type Banner = { id: 'start' | 'full' | 'high' | 'money' | 'first' | 'trial' | 'renew' | 'topup' | 'offer' | 'news'; key: string; bad?: boolean; text: string; acts: Act[]; /** ปิดแล้วจำที่เซิร์ฟเวอร์ด้วย (เปลี่ยนเครื่องก็ไม่ขึ้นอีก) */ off?: 'ask' | 'sum' };
export type News = { announcement?: string; promo?: { until: number; x4h: number; xweek: number; label?: string } | null; topup_promo?: { label: string; pct: number; min: number; end: number } | null; popup?: string; popup_title?: string };

const DAY = 864e5;
/** ข้อความที่แอดมินเขียน: ตัดอีโมจินำหน้าและเครื่องหมาย Markdown ออก · ลิงก์ไปหน้าของเราอันแรกกลายเป็นปุ่ม */
export function plain(text: string): { text: string; link: { label: string; path: string } | null } {
  const l = /\[([^\]\n]+)\]\((\/(?!\/)[\w\-./?=&%]{1,200})\)/.exec(text);
  return { text: text.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1').replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/`([^`\n]+)`/g, '$1').trim(), link: l ? { label: l[1]!, path: l[2]! } : null };
}
/** ชื่อรอบลิมิต ใช้คำเดียวกับเว็บ */
export const roundName = (k: Round['k'], th: boolean) => ({ h4: th ? 'รอบ 4 ชม.' : '4-hour window', w7: th ? 'รอบสัปดาห์' : 'Weekly window', mo: th ? 'รอบเดือน' : 'Monthly window' })[k];
/** ลิมิตที่ใช้ตัดสินว่าเต็มหรือยัง: หลายแพลนแบบอัตโนมัติจะสลับใบให้เอง จึงดูใบที่ยังเหลือมากที่สุด */
function working(me: Me, chosen: number): Usage {
  const worst = (u: Usage) => mostOf(u).pct, many = (me.subs?.length ?? 0) > 1;
  return many && !me.subs!.some(x => x.id === chosen) ? [...me.subs!].sort((a, b) => worst(a) - worst(b))[0]! : usageNow(me, chosen)!;
}
/** แพลนถัดไปที่ลิมิตมากกว่า พร้อมโค้ดทดลองถ้ายังใช้ได้ */
function upgrade(me: Me, th: boolean): Act {
  const n = me.next_plan, o = me.trial_offer; if (!n) return { label: th ? 'อัปเกรด' : 'Upgrade', to: 'web', path: '/plans' };
  const pct = !o ? 0 : o.pct_high && n.price >= (o.high_from ?? Infinity) ? o.pct_high : o.pct;
  return { label: `${n.name} ${baht(Math.round(n.price * (100 - pct) / 100))}${pct ? ` (−${pct}%)` : ''}`, to: 'web', path: `/plans?plan=${n.id}${o ? '&coupon=' + encodeURIComponent(o.code) : ''}` };
}

export function bannersOf(me: Me, news: News, o: { lang: Lang; chosen?: number; now?: number; /** หน้าแชตใหม่: แสดงข่าวและโปรด้วย */ fresh: boolean; shut: Record<string, string> }): Banner[] {
  const th = o.lang === 'th', now = o.now ?? Date.now(), out: Banner[] = [], web = (label: string, path: string, main = false): Act => ({ label, to: 'web', path, main }), topup = web(th ? 'เติมเงิน' : 'Top up', '/plans?topup=1');
  const u = working(me, o.chosen ?? 0), most = mostOf(u), used = most.pct, short = most.k !== 'mo', name = roundName(most.k, th), money = +me.balance || 0;
  if (me.starter) out.push({ id: 'start', key: '', text: th ? `เริ่มใช้ AI ได้ 2 แบบ เติมเครดิต จ่ายตามที่ใช้จริง หรือสมัคร ${me.starter.name} ${baht(me.starter.price)} ต่อเดือน` : `Two ways to start: top up credit and pay for what you use, or get ${me.starter.name} for ${baht(me.starter.price)} a month`, acts: [web(th ? 'ดูงานจริง' : 'Real jobs', '/try'), topup, web(`${me.starter.name} ${baht(me.starter.price)}`, `/plans?plan=${me.starter.id}`, true)] });
  else if (used >= 100) {
    const back = most.reset, going = money >= 1 && !!me.wallet_overflow;
    out.push({ id: 'full', key: going ? `w${back}` : '', bad: !going, text: (short ? th ? `${name}เต็มแล้ว` : `${name} is full` : th ? 'ลิมิตเต็มแล้ว' : 'Your limit is used up') + (back && back > now ? short ? th ? ` ใช้ต่อได้ในอีก ${until(back, o.lang, now)}` : `. You can continue in ${until(back, o.lang, now)}` : th ? ` รีเซ็ตในอีก ${until(back, o.lang, now)}` : `. It resets in ${until(back, o.lang, now)}` : '') + (going ? th ? ` กำลังใช้เครดิตต่อ (${baht(money)})` : `. Using your credit now (${baht(money)})` : ''),
      acts: [money >= 1 && !me.wallet_overflow ? { label: th ? `ใช้เครดิตต่อ (${baht(money)})` : `Use my credit (${baht(money)})`, to: 'wallet', main: true } : topup, ...(me.plan.reset_buy ? [{ label: th ? 'ซื้อรีเซ็ต' : 'Buy a reset', to: 'reset' } as Act] : []), ...(short ? [] : [upgrade(me, th)])] });
  } else if (!me.plan.paid && money > 0 && money < 10) out.push({ id: 'money', key: new Date(now).toDateString(), text: th ? `เครดิตเหลือ ${baht(money)}` : `${baht(money)} of credit left`, acts: [topup] });
  else if (used >= 80) out.push({ id: 'high', key: `${u.sub_id ?? 0}:${most.reset}`, text: short ? th ? `${name}ใช้ไปแล้ว ${Math.round(used)}%` : `${name}: ${Math.round(used)}% used` : th ? `ใช้ลิมิตไปแล้ว ${Math.round(used)}%` : `You have used ${Math.round(used)}% of your limit`, acts: short ? [] : [upgrade(me, th)] });
  if (o.fresh) {
    const t = me.trial_offer, r = me.renew, p = news.topup_promo, boost = news.promo && news.promo.until > now ? news.promo : null;
    const w = me.first; // firstStrip() ของเว็บ · ขึ้นสรุปแล้วไม่ต้องขึ้นแถบทดลองอีก
    if (w && !w.why) {
      const [text, label, off] = w.sum ? [th ? 'ครบสัปดาห์แรกแล้ว ดูว่าใช้ไปเท่าไรและแพลนไหนพอดี' : 'Your first week is up. See what you used and which plan fits', th ? 'ดูสรุป' : 'See it', 'sum' as const] : w.ask ? [th ? 'จ่ายเงินเรียบร้อย ให้เราพาทำงานแรกจนเสร็จ' : 'You are all set. Let us walk you through your first job', th ? 'เริ่มเลย' : 'Start', 'ask' as const]
        : [w.goal === 'tool' ? th ? 'ยังต่อโปรแกรมเขียนโค้ดไม่เสร็จ' : 'Your coding tool is not connected yet' : th ? 'งานแรกของคุณยังไม่เสร็จ' : 'Your first job is not finished yet', th ? 'ทำต่อ' : 'Continue', 'ask' as const];
      out.push({ id: 'first', key: `${me.id}:${off}`, text, off, acts: [web(label, '/start' + (w.sum ? '?sum=1' : ''), true)] });
    }
    if (t && !w?.sum) { const left = Math.ceil((t.trial_end - now) / DAY), high = t.pct_high ? th ? ` (Pro ขึ้นไปลด ${t.pct_high}%)` : ` (${t.pct_high}% from Pro up)` : ''; out.push({ id: 'trial', key: new Date(now).toDateString(), text: (left > 0 ? th ? `แพลนทดลองเหลือ ${left} วัน` : `Your trial ends in ${left} day${left > 1 ? 's' : ''}` : th ? 'แพลนทดลองหมดแล้ว' : 'Your trial has ended') + (th ? ` อัปเกรดลด ${t.pct}%${high} ด้วยโค้ด ${t.code}` : `. Upgrade and save ${t.pct}%${high} with code ${t.code}`), acts: [web(th ? 'เลือกแพลน' : 'Choose a plan', '/plans?coupon=' + encodeURIComponent(t.code), true)] }); }
    if (r) { const left = Math.ceil((r.exp - now) / DAY); out.push({ id: 'renew', key: `${r.plan_id}:${r.exp}:${r.lapsed ? 1 : 0}`, text: (r.lapsed ? th ? `${r.name} หมดอายุแล้ว แชตและไฟล์ยังอยู่ครบ` : `${r.name} has ended. Your chats and files are still here` : left <= 1 ? th ? `${r.name} หมดอายุภายในวันนี้` : `${r.name} ends today` : th ? `${r.name} หมดอายุในอีก ${left} วัน` : `${r.name} ends in ${left} days`) + (r.code ? th ? ` ต่ออายุลด ${r.pct}% ด้วยโค้ด ${r.code}` : `. Renew and save ${r.pct}% with code ${r.code}` : ''), acts: [web(th ? 'ต่ออายุ' : 'Renew', `/plans?plan=${r.plan_id}${r.code ? '&coupon=' + encodeURIComponent(r.code) : ''}`, true)] }); }
    if (p && p.end > now) out.push({ id: 'topup', key: String(p.end), text: th ? `แถม ${p.pct}% เมื่อเติมเครดิต ${baht(p.min)} ขึ้นไป จบในอีก ${until(p.end, o.lang, now)}` : `${p.pct}% extra when you top up ${baht(p.min)} or more. Ends in ${until(p.end, o.lang, now)}`, acts: [{ ...topup, main: true }] });
    // โปรของโมเดล: รวมรุ่นที่ลดเท่ากันและหมดวันเดียวกัน · มีแถบอื่นอยู่แล้วไม่ต้อง หน้าเลือกโมเดลมีป้ายบอกอยู่
    const on = me.models.filter(m => !m.wallet && !m.locked && offerNow(m, now)), best = Math.max(...on.map(m => m.offer!.less)), first = on.find(m => m.offer!.less === best);
    if (first && !out.some(b => b.key !== o.shut[b.id])) { const same = on.filter(m => m.offer!.less === best && m.offer!.until === first.offer!.until), names = same.slice(0, 3).map(m => m.name.replace(/^Claude /, '')), many = names.length > 1, who = many ? names.slice(0, -1).join(', ') + (th ? ' และ ' : ' and ') + names.at(-1) : names[0]!; out.push({ id: 'offer', key: `${same.map(m => m.id)}:${best}:${first.offer!.until}`, text: `${who} ${offerLine(first, o.lang, now).replace(/^Uses /, many ? 'use ' : 'uses ')}`, acts: [{ label: th ? 'ลองใช้' : 'Try it', to: 'model', id: first.id, main: true }] }); }
    const said = boost ? (boost.label || (th ? `โปรเดือนนี้: ลิมิตเดือนเท่าเดิม ใช้ได้มากขึ้นในแต่ละรอบ (รอบ 4 ชม. x${boost.x4h} รอบสัปดาห์ x${boost.xweek})` : `This month: the same monthly limit with more room in each window (4-hour x${boost.x4h}, weekly x${boost.xweek})`)) + (th ? ` ถึง ${shortDay(boost.until, o.lang)}` : ` until ${shortDay(boost.until, o.lang)}`) : news.announcement?.trim() ?? '';
    if (said) { const { text, link } = plain(said); out.push({ id: 'news', key: said, text, acts: link ? [web(link.label, link.path)] : [] }); }
  }
  return out.filter(b => !b.key || o.shut[b.id] !== b.key);
}

// ---------- แพลนหมดแล้วไม่ต่อ ----------
/** เหตุผลหนึ่งข้อ และทางไปต่อที่ตรงกับเหตุผลนั้น (whySheet() ของเว็บ) */
export const WHYS: { why: string; th: string; en: string; next?: { path: string; th: string; en: string } }[] = [
  { why: 'price', th: 'ราคาสูงไปสำหรับที่ใช้', en: 'It costs too much for what I use', next: { path: '/plans?topup=1', th: 'เติมเครดิต จ่ายเท่าที่ใช้', en: 'Top up and pay for what you use' } },
  { why: 'limit', th: 'ลิมิตหมดเร็ว', en: 'The limit ran out too fast', next: { path: '/start?sum=1', th: 'ดูแพลนที่พอดีกับที่ใช้จริง', en: 'See the plan that fits your use' } },
  { why: 'unused', th: 'แทบไม่ได้ใช้', en: 'I hardly used it', next: { path: '/start', th: 'ดูงานที่ลองทำได้เลย', en: 'See jobs to try' } },
  { why: 'setup', th: 'ต่อโปรแกรมไม่ได้หรือใช้ยาก', en: 'I could not connect it, or it was hard to use', next: { path: '/coding#steps', th: 'ให้หน้าเว็บช่วยดูว่าติดตรงไหน', en: 'Let the page find where it stops' } },
  { why: 'quality', th: 'คำตอบไม่ตรงกับที่ต้องการ', en: 'The answers were not what I needed', next: { path: '/support', th: 'ส่งตัวอย่างให้ทีมงานดู', en: 'Send us an example' } },
  { why: 'once', th: 'มีงานให้ทำแค่ช่วงนั้น', en: 'I only needed it for a while' },
  { why: 'other', th: 'เรื่องอื่น', en: 'Something else' },
];
