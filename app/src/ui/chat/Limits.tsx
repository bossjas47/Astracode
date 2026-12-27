import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '@/core/api';
import type { Conversation } from '@/core/chat';
import { offers, packOf, pastWord, scope, subNow, tokens, usageNow, type Pack, type Past, type Quote, type Right, type Sub } from '@/core/limits';
import type { Me, Usage } from '@/core/models';
import { baht, day, L, lang, time, until } from '@/i18n';
import { Button, Line, Row, Txt } from '../bits';
import { kyber, useChats, useKyber } from '../kyber';
import { bad, useLoad } from '../load';
import { lockedOut } from '../lock';
import { confirm, openSheet, toast } from '../overlay';
import { prefs } from '../prefs';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { openWeb } from '../web';
import { chatSheet, shareChat } from './Menu';

/** ลิมิต Wallet และเรื่องของแชตนี้ (ปุ่มวงกลมมุมขวาบน) */
export const openLimits = (conv: Conversation) => { void kyber.refresh(); openSheet(L('Your limit', 'ลิมิตของคุณ'), close => <Limits conv={conv} close={close} />); };
/** หนึ่งจุด = 2% ของลิมิต · requests = แพลนที่นับเป็นจำนวนครั้ง บอกจำนวนที่เหลือแทน % */
export function Meter({ label, used, reset, requests }: { label: string; used: number; reset: number | null; requests?: number }) {
  const { c } = useTheme(), v = Math.min(100, Math.max(0, used)), left = 100 - v, show = (x: number) => x > 0 && x < 10 ? x.toFixed(1) : String(Math.round(x)), n = requests?.toLocaleString('en-US');
  return (
    <View style={[s.meter, { backgroundColor: c.fill }]} accessible accessibilityLabel={n ? L(`${label}: ${n} requests left`, `${label}: เหลือ ${n} request`) : L(`${label}: ${show(left)}% left`, `${label}: เหลือ ${show(left)}%`)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}><Txt kind="label" tone="body">{label}</Txt><Txt kind="head" style={{ color: v >= 100 ? c.red : c.ink }}>{n ?? show(left) + '%'}<Txt kind="small" tone="muted">{n ? L(' requests left', ' request ที่เหลือ') : L(' left', ' เหลือ')}</Txt></Txt></View>
      <Bar left={left} />
      <Txt kind="small" tone="muted">{!reset ? L('Starts counting with your first message', 'เริ่มนับเมื่อส่งข้อความแรก') : reset > Date.now() ? L(`Resets in ${until(reset)}`, `รีเซ็ตในอีก ${until(reset)}`) : L('Has been reset', 'รีเซ็ตแล้ว')}</Txt>
    </View>
  );
}
function Bar({ left }: { left: number }) { const { c } = useTheme(); return <View style={{ gap: 3 }}>{[0, 25].map(from => <View key={from} style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: 25 }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 1.5, backgroundColor: from + i < Math.ceil(left / 2) ? (left <= 10 ? c.red : c.accent) : c.off }} />)}</View>)}</View>; }
export function Meters({ usage: u }: { usage: Usage }) { return <View style={{ gap: 8 }}>{u.use4h !== false && <Meter label={L('This 4 hours', 'รอบ 4 ชั่วโมง')} used={u.pct4h} reset={u.reset4h} requests={u.req?.left4} />}<Meter label={L('This month', 'เดือนนี้')} used={u.pctWeek} reset={u.resetWeek} requests={u.req?.left} /></View>; }
const wallet = (me: Me) => `Wallet ${baht(me.balance)}${me.wallet_overflow ? L(' · keeps going when the limit is used up', ' · ใช้ต่อเมื่อลิมิตเต็ม') : ''}`;
/** ลิมิตเต็มและต่ออายุแพลนเดิมได้: จ่ายแล้วได้รอบใหม่ทันที (เงื่อนไขเดียวกับเว็บ) */
const renews = (me: Me) => me.plan.paid && !me.plan.once && !me.subs?.length && me.usage.pctWeek >= 100;
function Money({ me, close, up }: { me: Me | null; close: () => void; up?: boolean }) {
  const go = (path: string, title: string) => () => { close(); setTimeout(() => openWeb(path, title), 200); }, renew = !!me && renews(me);
  return <View style={{ flexDirection: 'row', gap: 8 }}><Button title={L('Top up', 'เติมเงิน')} icon="wallet" style={{ flex: 1 }} onPress={go('/plans?topup=1', L('Top up', 'เติมเงิน'))} /><Button title={renew ? L('Renew, new limit', 'ต่ออายุ เริ่มรอบใหม่') : up ? L('Upgrade', 'อัปเกรดแพลน') : L('Plans', 'แพลน')} icon="layers" main={up || renew} style={{ flex: 1 }} onPress={go(renew ? `/plans?plan=${me!.plan.id}` : '/plans', L('Plans', 'แพลน'))} /></View>;
}
/** แถวไปหน้ารายละเอียด บอกเมื่อมีสิทธิ์รีเซ็ตรอใช้ */
export function MoreLimits({ me, open }: { me: Me; open: () => void }) {
  const n = me.reset_credits ?? 0;
  return <Row icon="clock" title={L('Details and resets', 'รายละเอียดและรีเซ็ตลิมิต')} note={n > 0 ? L(`You have ${n} ${n === 1 ? 'reset' : 'resets'} to use`, `มีสิทธิ์รีเซ็ตให้ใช้ ${n} สิทธิ์`) : (me.subs?.length ?? 0) > 1 ? L(`${me.subs!.length} plans`, `มี ${me.subs!.length} แพลน`) : undefined} onPress={open} testID="limit-more" />;
}
function Limits({ conv, close }: { conv: Conversation; close: () => void }) {
  const { me } = useKyber(), list = useChats(), [, draw] = useState(0), id = conv.snapshot().id, h = list.chats.find(x => x.id === id), go = (f: () => void) => () => { close(); setTimeout(f, 200); }, chosen = usePref('sub');
  useEffect(() => conv.subscribe(() => draw(x => x + 1)), [conv]);
  return (
    <View style={{ gap: 12 }}>
      {me ? <><Txt kind="small" tone="muted">{subNow(me, chosen)?.name ?? me.plan.name} · {wallet(me)}</Txt><Meters usage={usageNow(me, chosen)!} /></> : <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt>}
      <Money me={me} close={close} />
      <View>
        {me && <MoreLimits me={me} open={go(openLimitDetails)} />}
        {id ? <><Row icon="share" title={L('Share this chat', 'แชร์แชตนี้')} onPress={go(() => void shareChat(id))} />{h && <Row icon="more" title={L('Rename, move or delete', 'เปลี่ยนชื่อ ย้าย หรือลบ')} onPress={go(() => chatSheet(h))} testID="chat-options" />}</> : null}
      </View>
    </View>
  );
}

// ---------- รายละเอียด: แพ็ก ทุกแพลน สิทธิ์รีเซ็ต ซื้อรีเซ็ต ประวัติ (limitSheet ของเว็บ) ----------
export const openLimitDetails = () => { void kyber.refresh(); openSheet(L('Limits and resets', 'ลิมิตและการรีเซ็ต'), close => <Details close={close} />, { tall: true }); };
function Details({ close }: { close: () => void }) {
  const { me } = useKyber(), chosen = usePref('sub') ?? 0, [busy, wait] = useState(''), past = useLoad(() => kyber.api<Past[]>('/api/limits/history')), [old, setOld] = useState(false);
  if (!me) return <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt>;
  const many = (me.subs?.length ?? 0) > 1, now = subNow(me, chosen), picked = many && me.subs!.some(x => x.id === chosen), packs = (me.model_credits ?? []).filter(x => x.pack), rights = me.reset_list ?? [];
  const act = async (key: string, f: () => Promise<void>) => { wait(key); try { await f(); } finally { wait(''); } };
  const use = (r: Right) => act(r.k, async () => {
    if (!await confirm({ title: L('Reset your limit?', 'รีเซ็ตลิมิตไหม'), text: L(`This uses 1 of your ${r.n}: ${scope(r.label, 'en')}.`, `จะใช้ 1 สิทธิ์จาก ${r.n}: ${r.label}`), ok: L('Reset', 'รีเซ็ต') })) return;
    try { const d = await kyber.api<{ credits: Right[]; left: number; usage: Usage }>('/api/limits/reset', { body: { k: r.k } }); kyber.patchMe({ reset_list: d.credits, reset_credits: d.left }); kyber.setUsage(d.usage); toast(L('Your limit has been reset', 'รีเซ็ตลิมิตแล้ว')); } catch (e) { bad(e); }
    void kyber.refresh(); past.load();
  });
  const main = (x: Sub) => act('sub' + x.id, async () => { try { await kyber.api(`/api/subs/${x.id}/primary`, { method: 'POST' }); await kyber.refresh(); toast(L(`${x.name} is your main plan now`, `ตั้ง ${x.name} เป็นใบหลักแล้ว`)); } catch (e) { bad(e); } });
  return (
    <View style={{ gap: 14 }}>
      {packs.map((x, i) => <PackCard key={i} pack={x} open={() => { close(); setTimeout(() => openWeb('/plans?packs=1', L('Token packs', 'แพ็ก Token')), 200); }} />)}
      <Txt kind="small" tone="muted">{many ? L(`${me.subs!.length} plans`, `แพลนของคุณ ${me.subs!.length} ใบ`) : me.plan.name} · {wallet(me)}</Txt>
      {many ? <>
        <Button title={L('Automatic: the main plan first, then the next one', 'อัตโนมัติ: ใบหลักก่อน เต็มแล้วสลับใบถัดไป')} icon={picked ? undefined : 'check'} main={!picked} onPress={() => kyber.useSub(0)} testID="sub-auto" />
        {me.subs!.map(x => <SubCard key={x.id} sub={x} on={x.id === now?.id} picked={picked && x.id === chosen} busy={busy === 'sub' + x.id} pick={() => kyber.useSub(x.id)} main={() => void main(x)} />)}
      </> : <Meters usage={me.usage} />}
      <Txt kind="small" tone="muted">{(now ?? me.usage).req ? L('This plan counts requests: one message is one request with every model, however many tools the AI uses.', 'แพลนนี้นับเป็นจำนวน request: ส่ง 1 ครั้ง = 1 request ทุกโมเดล AI เรียกเครื่องมือกี่รอบก็นับเท่านั้น') : L('The limit follows the real cost of each message. Stronger models use it up faster.', 'ลิมิตคิดตามต้นทุนจริงของแต่ละข้อความ โมเดลที่เก่งกว่าใช้ลิมิตเร็วกว่า')}</Txt>
      {rights.length > 0 && <View style={{ gap: 8 }}><Txt kind="name" accessibilityRole="header">{L('Resets you can use', 'สิทธิ์รีเซ็ตที่ใช้ได้')}</Txt>{rights.map(r => <Row key={r.k} icon="refresh" title={L(`Reset ${scope(r.label, 'en')}`, `รีเซ็ต ${r.label}`)} note={L(`${r.n} left`, `เหลือ ${r.n} สิทธิ์`) + (r.exp ? L(` · use before ${day(r.exp)}`, ` · ใช้ก่อน ${day(r.exp)}`) : '')} onPress={busy ? undefined : () => void use(r)} testID={'reset-' + r.k} />)}</View>}
      {me.plan.reset_buy && <Buy done={() => past.load()} topup={() => { close(); setTimeout(() => openWeb('/plans?topup=1', L('Top up', 'เติมเงิน')), 200); }} />}
      {!!past.data?.length && <View><Row icon="activity" title={L('Reset history', 'ประวัติรีเซ็ตลิมิต')} right={<Txt kind="small" tone="muted">{old ? L('Hide', 'ซ่อน') : String(past.data.length)}</Txt>} onPress={() => setOld(!old)} testID="reset-history" />{old && past.data.map((r, i) => <View key={i} style={s.past}><Txt kind="small" style={{ flex: 1 }}>{pastWord(r, lang())}</Txt><Txt kind="small" tone="muted">{time(r.created_at)}</Txt></View>)}</View>}
      <Line />
      <Money me={me} close={close} up />
    </View>
  );
}
function SubCard({ sub: x, on, picked, busy, pick, main }: { sub: Sub; on: boolean; picked: boolean; busy: boolean; pick: () => void; main: () => void }) {
  const { c } = useTheme();
  return (
    <View style={[s.sub, { borderColor: on ? c.accent : c.line }]} testID={'sub-' + x.id}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}><Txt kind="name" style={{ flexGrow: 1 }}>{x.name}{x.primary ? <Txt kind="small" tone="accent">{L('  Main plan', '  ใบหลัก')}</Txt> : null}</Txt><Txt kind="small" tone="muted">{L(`Until ${day(x.expires)}`, `ถึง ${day(x.expires)}`)}</Txt></View>
      <Meters usage={x} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button title={picked ? L('In use', 'ใช้ใบนี้อยู่') : L('Use this plan', 'ใช้ใบนี้')} icon={picked ? 'check' : undefined} main={picked} onPress={pick} testID={'sub-use-' + x.id} />{!x.primary && <Button title={L('Make it the main plan', 'ตั้งเป็นใบหลัก')} busy={busy} onPress={main} testID={'sub-main-' + x.id} />}</View>
    </View>
  );
}
function PackCard({ pack, open }: { pack: Pack; open: () => void }) {
  const p = packOf(pack), n = (v: number) => p.tok ? `${tokens(v)} token` : baht(v);
  return <View style={{ gap: 6 }}><Row icon="tag" title={L(`Pack ${pack.pack}`, `แพ็ก ${pack.pack}`)} note={L(`${n(p.left)} left of ${n(p.total)} · ends in ${p.ends} days`, `เหลือ ${n(p.left)} จาก ${n(p.total)} · อีก ${p.ends} วันหมด`)} onPress={open} testID="pack" /><View style={{ paddingHorizontal: 10, gap: 6 }}><Bar left={p.pct} /><Txt kind="small" tone="muted">{p.days === 0 ? L('Not used yet', 'ยังไม่ได้ใช้') : L(`About ${n(p.daily)} a day · `, `ใช้เฉลี่ยวันละ ~${n(p.daily)} · `) + (p.days === null ? L('lasts until the pack ends', 'พอใช้จนแพ็กหมดอายุ') : L(`lasts about ${p.days} more days`, `ถ้าใช้แบบนี้พออีก ~${p.days} วัน`))}</Txt></View></View>;
}
/** ซื้อรีเซ็ตจาก Wallet · ราคาและจำนวนที่คืนมาจากเซิร์ฟเวอร์ ส่งราคาที่เห็นกลับไปด้วย ราคาเปลี่ยนไปแล้ว = เซิร์ฟเวอร์ไม่ตัดเงิน */
function Buy({ done, topup }: { done: () => void; topup: () => void }) {
  const { me } = useKyber(), q = useLoad(() => kyber.api<Quote>('/api/limits/buy')), [busy, wait] = useState(false), list = q.data ? offers(q.data) : [], money = me?.balance ?? 0;
  const buy = async (x: { pct: number; back: number; price: number }) => {
    if (money < x.price) { if (await confirm({ title: L('Not enough in your Wallet', 'ยอดใน Wallet ไม่พอ'), text: L(`This costs ${baht(x.price)} and you have ${baht(money)}.`, `ต้องใช้ ${baht(x.price)} มีอยู่ ${baht(money)}`), ok: L('Top up', 'เติมเงิน') })) topup(); return; }
    if (!await confirm({ title: L(`Get ${x.back}% of your limit back for ${baht(x.price)}?`, `คืนลิมิต ${x.back}% ราคา ${baht(x.price)} ไหม`), text: L('It is paid from your Wallet right away and cannot be undone.', 'ตัดจาก Wallet ทันที ย้อนกลับไม่ได้'), ok: L('Buy', 'ซื้อ') })) return;
    if (prefs.get('lock') && await lockedOut(L('Buy a limit reset', 'ซื้อรีเซ็ตลิมิต'))) return;
    wait(true);
    try { const r = await kyber.api<{ restore_pct: number; balance: number; usage: Usage }>('/api/limits/buy', { body: { pct: x.pct, price: x.price } }); kyber.patchMe({ balance: r.balance }); kyber.setUsage(r.usage); toast(L(`${r.restore_pct}% of your limit is back`, `คืนลิมิต ${r.restore_pct}% แล้ว`)); }
    catch (e) { if (e instanceof ApiError && e.status === 0) toast(L('The connection dropped. Check your Wallet before you buy again.', 'สายหลุดระหว่างซื้อ ดูยอดใน Wallet ก่อนซื้ออีกครั้ง'), true); else if (e instanceof ApiError && e.status === 409) toast(L('The price has changed. Nothing was charged. Look at the new price and try again.', 'ราคาเปลี่ยนแล้ว ยังไม่ได้ตัดเงิน ดูราคาใหม่แล้วลองอีกครั้ง'), true); else bad(e); }
    await kyber.refresh(); q.load(); done(); wait(false);
  };
  return (
    <View style={{ gap: 8 }} testID="reset-buy">
      <Txt kind="name" accessibilityRole="header">{L('Buy a reset', 'ซื้อรีเซ็ตลิมิต')}</Txt>
      <Txt kind="small" tone="muted">{L('Your limit comes back right away, paid from your Wallet. You only pay for the part you have used.', 'คืนลิมิตรอบนี้ทันที จ่ายจาก Wallet คิดเงินเฉพาะส่วนที่ใช้ไปแล้วจริง')}</Txt>
      {!q.data ? q.wait : !list.length ? <Txt kind="small" tone="body">{L('You have not used your limit yet, so there is nothing to reset.', 'ยังไม่ได้ใช้ลิมิตรอบนี้ ยังไม่ต้องรีเซ็ต')}</Txt> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{list.map(x => <Button key={x.pct} title={L(`${x.back}% back · ${baht(x.price)}`, `คืน ${x.back}% · ${baht(x.price)}`)} disabled={busy} onPress={() => void buy(x)} style={{ flexGrow: 1, flexBasis: '46%' }} testID={'buy-' + x.pct} />)}</View>}
    </View>
  );
}
const s = StyleSheet.create({ meter: { borderRadius: 18, padding: 14, gap: 8 }, sub: { borderRadius: 22, borderWidth: 1.5, padding: 14, gap: 10 }, past: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 10, paddingVertical: 6 } });
