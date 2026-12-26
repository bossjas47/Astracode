import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { advisers, advisorSkip, maxOf, money, type Adviser, type AdvisorLive } from '@/core/advisor';
import { L, lang, useLang } from '@/i18n';
import { IconButton, Press, Txt } from '../bits';
import { Icon } from '../Icon';
import { kyber, useKyber } from '../kyber';
import { openSheet, toast } from '../overlay';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { Busy } from './Busy';
import { Logo } from './Logo';

// ที่ปรึกษา: หน้าตาและคำตาม astracode/public/advisor.js · กติกาอยู่ใน core/advisor.ts
const WHY: Record<string, () => string> = {
  strong: () => L('The model you chose is already this strong, so it is not used', 'โมเดลที่เลือกเก่งระดับที่ปรึกษาอยู่แล้ว รอบนี้จึงไม่ถาม'),
  uncen: () => L('Not available for Uncen models', 'ใช้กับโมเดล Uncen ไม่ได้'),
  kind: () => L('Not used when making pictures', 'โมเดลสร้างภาพใช้ที่ปรึกษาไม่ได้'),
  plan: () => L('Your plan has no advisor model. Top up your Wallet to use one', 'แพลนนี้ไม่มีโมเดลที่ปรึกษา เติม Wallet แล้วใช้ได้'),
  limit: () => L('Limit reached. The advisor rests until it resets', 'ลิมิตเต็ม ที่ปรึกษาพักจนกว่าลิมิตจะคืน'),
  none: () => L('No advisor model is available right now', 'ตอนนี้ไม่มีโมเดลที่ปรึกษาให้ใช้'),
};
const why = (k: string): string => (WHY[k] ?? WHY.none!)();
function Seconds({ from }: { from: number }) { const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []); return <>{`${Math.max(0, Math.round((Date.now() - from) / 1000))} ${L('s', 'วิ')}`}</>; }

/** แถบในช่องพิมพ์: ถามใคร ถามไปกี่ครั้ง จ่ายเท่าไร หรือทำไมรอบนี้ไม่ถาม */
export function AdvisorBar({ live: v }: { live: AdvisorLive | null }) {
  useLang(); useKyber(); usePref('advM'); usePref('model'); const n = maxOf(usePref('advN')), on = usePref('adv') === true, { c } = useTheme();
  if (!on) return null;
  const ask = v?.ask ?? 0, pick = kyber.adviser(), name = (ask && v?.name) || pick?.name || '', off = advisorSkip(kyber.model()) || (!ask && v?.off) || (name ? '' : 'none'), paid = money(v, lang());
  const sub = ask ? L('Asking now', 'กำลังถาม') : off ? why(off) : v?.n ? L(`Asked ${v.n === 1 ? 'once' : v.n + ' times'} in the last answer`, `คำตอบล่าสุดถาม ${v.n} ครั้ง`) + (paid ? ` · ${paid}` : '') : L(`Asked on hard points, up to ${n} ${n === 1 ? 'time' : 'times'} per answer`, `ถามเมื่อเจอจุดยาก สูงสุด ${n} ครั้งต่อคำตอบ`);
  return (
    <View style={[s.bar, { backgroundColor: ask ? c.wash : c.fill }]} testID="advisor-bar">
      <Press onPress={openAdvisor} testID="advisor-open" label={`${L('Advisor', 'ที่ปรึกษา')} ${name}. ${sub}`} accessibilityHint={L('Opens the settings', 'เปิดการตั้งค่า')} style={s.main}>
        <View style={s.lead}>{ask ? <Busy /> : name ? <Logo name={name} size={20} color={off ? c.muted : c.body} /> : <Icon name="bulb" size={20} color={c.muted} />}</View>
        <View style={{ flex: 1, minWidth: 0 }}><Txt kind="small" numberOfLines={1} style={{ fontFamily: 'KyberSans-SemiBold' }}>{L('Advisor', 'ที่ปรึกษา')}<Txt kind="small" tone={off ? 'muted' : 'ink'} style={{ fontFamily: 'KyberSans-Medium' }}>{name ? ' ' + name : ''}</Txt></Txt><Txt kind="tiny" tone={ask ? 'ink' : 'body'} numberOfLines={2} accessibilityLiveRegion={ask ? 'polite' : 'none'}>{sub}{ask ? <> · <Seconds from={ask} /></> : null}</Txt></View>
      </Press>
      <IconButton name="x" size={16} color={c.quiet} label={L('Turn the advisor off', 'ปิดที่ปรึกษา')} onPress={() => turn(false)} testID="advisor-off" style={{ marginRight: 4 }} />
    </View>
  );
}
/** เปิดแล้วแถบขึ้นในช่องพิมพ์ให้เห็นเอง ไม่ต้องแจ้งซ้ำทับแถบ */
function turn(on: boolean, quiet = false): void { kyber.advisor({ adv: on }); if (!on && !quiet) toast(L('Advisor off', 'ปิดที่ปรึกษาแล้ว')); }
/** เปิด หรือเปิดหน้าตั้งค่าถ้าเปิดอยู่แล้ว (เหมือน /advisor บนเว็บ) */
export function advisorDo(off = false): void {
  if (off) return turn(false);
  if (kyber.advising) return openAdvisor();
  if (!kyber.adviser()) return toast(why('plan'), true);
  turn(true);
}
export const openAdvisor = (): void => { openSheet(L('Advisor', 'ที่ปรึกษา'), () => <Settings />); };
let known: Adviser[] | null = null;
function Settings() {
  const { me } = useKyber(), { c } = useTheme(), on = usePref('adv') === true, most = maxOf(usePref('advN')), id = usePref('advM'), [list, set] = useState(known), own = advisers(me?.models ?? []), l: Adviser[] = list ?? own.map(m => ({ id: m.id, name: m.name })), cur = kyber.adviser()?.id ?? id;
  useEffect(() => { kyber.api<Adviser[]>('/api/advisors').then(v => { known = v; set(v); }, () => set(x => x ?? own)); }, []);
  return (
    <View style={{ gap: 4 }}>
      <Txt tone="body">{L('The model you chose still does all the work. When it meets a hard point it asks a stronger model one question, then goes on. If the job is code, the advisor also reads the finished work before you get it. You see the cost every time.', 'โมเดลที่คุณเลือกยังทำงานเองทั้งหมด พอเจอจุดยากจะส่งคำถามไปถามโมเดลที่เก่งกว่า แล้วทำต่อเอง ถ้าเป็นงานเขียนโค้ด ที่ปรึกษาจะอ่านงานที่เสร็จให้อีกรอบก่อนส่งถึงคุณ ค่าใช้จ่ายขึ้นให้เห็นทุกครั้ง')}</Txt>
      <View style={s.flag}><Txt kind="label" style={{ flex: 1 }}>{L('Use an advisor', 'ใช้ที่ปรึกษา')}</Txt><Switch style={{ minHeight: 48 }} testID="advisor-switch" value={on} onValueChange={v => turn(v, true)} accessibilityLabel={L('Use an advisor', 'ใช้ที่ปรึกษา')} trackColor={{ true: c.accent, false: c.fill2 }} thumbColor={c.dark ? '#f7f5ef' : '#ffffff'} /></View>
      <Txt kind="label" accessibilityRole="header" style={s.head}>{L('Which model to ask', 'ถามโมเดลไหน')}</Txt>
      <View accessibilityRole="radiogroup" style={{ gap: 2 }}>{l.length ? l.map(m => { const mine = m.id === cur, cost = m.est ? L(`About ${money(m.est, 'en')} per question`, `ประมาณ ${money(m.est, 'th')} ต่อคำถาม`) : list ? '' : L('Working out the cost…', 'กำลังคิดราคา…'); return (
        <Press key={m.id} onPress={() => kyber.advisor({ advM: m.id })} accessibilityRole="radio" state={{ checked: mine, selected: mine }} label={[m.name, cost].filter(Boolean).join('. ')} testID={'adviser-' + m.id} style={[s.row, mine && { backgroundColor: c.wash }]}>
          <View style={s.lead}><Logo name={m.name} size={20} /></View><View style={{ flex: 1, minWidth: 0 }}><Txt kind="label">{m.name}</Txt>{cost ? <Txt kind="small" tone="body">{cost}</Txt> : null}</View>{mine && <Icon name="check" size={18} color={c.accentText} />}
        </Press>); }) : <Txt tone="body">{why('plan')}</Txt>}</View>
      <Txt kind="label" accessibilityRole="header" style={s.head}>{L('Most questions per answer', 'ถามได้มากสุดต่อคำตอบ')}</Txt>
      <View accessibilityRole="radiogroup" style={[s.seg, { backgroundColor: c.fill }]}>{([[1, L('Once', '1 ครั้ง')], [3, L('3 times', '3 ครั้ง')], [5, L('5 times', '5 ครั้ง')]] as const).map(([n, t]) => <Press key={n} onPress={() => kyber.advisor({ advN: n })} accessibilityRole="radio" state={{ checked: n === most, selected: n === most }} label={t} testID={'advisor-max-' + n} style={[s.segOne, n === most && { backgroundColor: c.pill }]}><Txt kind="label" maxFontSizeMultiplier={1.3}>{t}</Txt></Press>)}</View>
      <Txt kind="small" tone="body" style={{ marginTop: 14 }}>{L('To ask before the work starts, type /advisor and the task, for example: /advisor design a booking system that cannot double book', 'อยากให้ถามก่อนเริ่มงาน พิมพ์ /advisor ตามด้วยงาน เช่น /advisor ออกแบบระบบจองคิวที่กันจองซ้ำ')}</Txt>
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderRadius: 21, marginHorizontal: 8, marginTop: 8 }, main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 52, paddingLeft: 12, paddingVertical: 6, borderRadius: 21 }, lead: { width: 24, alignItems: 'center' },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, marginTop: 6 }, head: { marginTop: 16, marginBottom: 6, fontFamily: 'KyberSans-SemiBold' }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  seg: { flexDirection: 'row', borderRadius: 24, padding: 3 }, segOne: { flex: 1, minHeight: 46, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
