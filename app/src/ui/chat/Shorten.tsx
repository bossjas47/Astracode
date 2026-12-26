import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { parseSize, REC, short, sizeOk, STEPS, windowOf, type Shorten as Body } from '@/core/compact';
import type { Me } from '@/core/models';
import { L } from '@/i18n';
import { Button, Press, Txt } from '../bits';
import { kyber, useKyber } from '../kyber';
import { bad } from '../load';
import { openSheet, toast } from '../overlay';
import { useTheme } from '../theme';

// ย่อแชตอัตโนมัติ: หน้าตาและคำตาม astracode/public/autocompact.js · กติกาอยู่ใน core/compact.ts
const range = (): string => L('Choose from 50k to 1M', 'ใส่ได้ตั้งแต่ 50k ถึง 1M');
/** ตอนนี้ตั้งไว้อย่างไร (แถวในหน้าฉันและในเมนู /) */
export const shortenState = (me: Me | null): string => me?.auto_compact === false ? L('Off', 'ปิดอยู่') : me?.compact_at ? L(`At ${short(me.compact_at)}`, `เมื่อถึง ${short(me.compact_at)}`) : L('Standard', 'ค่าปกติ');
export async function saveShorten(b: Body): Promise<void> {
  await kyber.shorten(b);
  toast('auto_compact' in b ? L('Chats no longer shorten by themselves', 'ปิดการย่อแชตอัตโนมัติแล้ว') : b.compact_at ? L(`Set. Chats shorten when the context reaches ${short(b.compact_at)}`, `ตั้งแล้ว จะย่อแชตเมื่อ context ถึง ${short(b.compact_at)}`) : L('Back to the standard setting', 'กลับไปใช้ค่าปกติแล้ว'));
}
export const openShorten = (wrong = false): void => { if (wrong) toast(range(), true); openSheet(L('Shorten long chats', 'ย่อแชตอัตโนมัติ'), close => <Size close={close} />); };
type Est = { pct: number; name: string };
function Size({ close }: { close: () => void }) {
  const { me } = useKyber(), { c } = useTheme(), [n, set] = useState(me?.compact_at || REC), [text, setText] = useState(''), [typing, setTyping] = useState(false), [est, setEst] = useState<Record<number, Est>>({}), [used, setUsed] = useState(0), [busy, wait] = useState(false), input = useRef<ComponentRef<typeof TextInput>>(null);
  const m = kyber.model(), named = m.id > 0 && m.provider !== 'image', win = windowOf(m), top = Math.round(win * 0.75), ok = sizeOk(n), chat = kyber.snapshot().conv?.snapshot().id;
  useEffect(() => { if (chat) kyber.api<{ tokens?: number }>(`/api/context?chat_id=${chat}&model_id=${m.id || ''}`).then(r => setUsed(r.tokens ?? 0), () => {}); }, []);
  useEffect(() => { if (!named || !ok || n > top || est[n]) return; const t = setTimeout(() => kyber.api<Est>(`/api/estimate?model_id=${m.id}&at=${n}`).then(r => setEst(o => ({ ...o, [n]: r })), () => {}), typing ? 400 : 0); return () => clearTimeout(t); }, [n]);
  const type = (v: string) => { const t = v.trim(); setText(v); setTyping(true); set(/^[\d.]+$/.test(t) ? Math.round(parseFloat(t) * 1e3) : parseSize(t)); };
  const act = async (b: Body) => { wait(true); try { await saveShorten(b); close(); } catch (e) { wait(false); bad(e); } };
  const lines = !ok ? [] : [
    named && n > top ? L(`${m.name} holds ${short(win)}, so it shortens at ${short(top)}`, `${m.name} รับได้ ${short(win)} จึงย่อที่ ${short(top)}`) : (est[n]?.pct ?? 0) > 0 ? L(`At this size one message uses about ${est[n]!.pct}% of your limit with ${est[n]!.name}`, `ตอนแชตยาวเท่านี้ หนึ่งข้อความใช้ลิมิตราว ${est[n]!.pct}% กับ ${est[n]!.name}`) : '',
    n > REC ? L('Higher keeps more detail, but late messages get slower and use more of your limit', 'ตั้งสูงขึ้น AI จำรายละเอียดได้มากขึ้น แต่ยิ่งคุยนานยิ่งช้าลงและกินลิมิตมากขึ้น') : n < 200e3 ? L('Lower saves your limit, but the AI loses early details sooner', 'ตั้งต่ำประหยัดลิมิต แต่ AI จะลืมรายละเอียดช่วงต้นเร็วขึ้น') : L('The AI keeps early details for long and still has room for long work', 'AI จำรายละเอียดช่วงต้นได้นาน และยังเหลือที่ให้งานใหญ่'),
    used > 0 ? L(`This chat is at ${short(used)}`, `แชตนี้ใช้อยู่ ${short(used)}`) : ''].filter(Boolean);
  const same = me?.compact_at === n && me.auto_compact !== false, off = me?.auto_compact === false;
  const quiet = (title: string, id: string, b: Body) => <Press onPress={() => void act(b)} disabled={busy} label={title} testID={id} style={s.quiet}><Txt kind="label" maxFontSizeMultiplier={1.4}>{title}</Txt></Press>;
  return (
    <View style={{ gap: 12 }}>
      <Txt tone="body">{L('When a chat reaches this size, the older part is summed up and you go on. Every message stays in the chat.', 'พอแชตยาวถึงจำนวนนี้ ระบบจะสรุปส่วนเก่าให้แล้วคุยต่อได้เลย ข้อความเดิมยังอยู่ในแชตครบ')}</Txt>
      <Press onPress={() => input.current?.focus()} accessible={false} style={[s.size, { backgroundColor: c.fill }]}>
        <Txt kind="label" style={{ flex: 1 }}>{L('Shorten at', 'ย่อเมื่อ context ถึง')}</Txt>
        <TextInput ref={input} testID="shorten-size" value={typing ? text : String(Math.round(n / 100) / 10)} onChangeText={type} keyboardType="decimal-pad" maxLength={7} selectTextOnFocus maxFontSizeMultiplier={1.2} accessibilityLabel={L('Size in thousands', 'จำนวน context หน่วยพัน')} underlineColorAndroid="transparent" style={[s.number, { color: c.ink }]} /><Txt maxFontSizeMultiplier={1.2} style={s.k} tone="body">k</Txt>
      </Press>
      <View accessibilityRole="radiogroup" style={[s.seg, { backgroundColor: c.fill }]}>{STEPS.map(x => <Press key={x} onPress={() => { set(x); setTyping(false); }} accessibilityRole="radio" state={{ checked: n === x, selected: n === x }} label={short(x) + (x === REC ? `, ${L('suggested', 'แนะนำ')}` : '')} testID={'shorten-' + short(x)} style={[s.segOne, n === x && { backgroundColor: c.pill }]}><Txt kind="label" maxFontSizeMultiplier={1.3}>{short(x)}</Txt>{x === REC && <Txt kind="tiny" tone="body" maxFontSizeMultiplier={1.2} style={{ lineHeight: 16 }}>{L('Best', 'แนะนำ')}</Txt>}</Press>)}</View>
      <View accessibilityLiveRegion="polite" style={{ minHeight: 92, gap: 4 }}>{ok ? lines.map(x => <Txt key={x} kind="small" tone="body">{x}</Txt>) : <Txt kind="small" tone="red">{range()}</Txt>}</View>
      <Button main busy={busy} disabled={!ok} title={!ok ? L('Use this size', 'ใช้จำนวนนี้') : same ? L(`Keep ${short(n)}`, `ใช้ ${short(n)} ต่อ`) : L(`Use ${short(n)}`, `ใช้ ${short(n)}`)} onPress={() => void act({ compact_at: n })} testID="shorten-save" />
      <View><Txt kind="small" tone="body">{off ? L('Off right now', 'ตอนนี้ปิดอยู่') : me?.compact_at ? L(`Now shortens at ${short(me.compact_at)}`, `ตอนนี้ย่อที่ ${short(me.compact_at)}`) : L('Now on the standard setting: shortens after 20 messages', 'ตอนนี้ใช้ค่าปกติ ย่อเมื่อคุยเกิน 20 ข้อความ')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -12 }}>{(!!me?.compact_at || off) && quiet(L('Use standard', 'ใช้ค่าปกติ'), 'shorten-normal', { compact_at: null })}{!off && quiet(L('Turn off', 'ปิด'), 'shorten-off', { auto_compact: false })}</View></View>
    </View>
  );
}
const s = StyleSheet.create({ size: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, paddingHorizontal: 18, minHeight: 76 }, number: { width: 132, textAlign: 'right', padding: 0, fontFamily: 'KyberSans-SemiBold', fontSize: 42, lineHeight: 54 }, k: { fontFamily: 'KyberSans-Medium', fontSize: 25, lineHeight: 34, marginLeft: 3, marginTop: 10 }, seg: { flexDirection: 'row', borderRadius: 26, padding: 3 }, segOne: { flex: 1, minHeight: 52, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, quiet: { minHeight: 48, paddingHorizontal: 12, borderRadius: 14, justifyContent: 'center' } });
