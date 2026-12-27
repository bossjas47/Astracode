import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { L } from '@/i18n';
import { Press, Txt } from '../bits';
import { useTheme } from '../theme';

/** สิ่งที่ผู้ใช้ต้องได้เห็นครบก่อนกดอนุญาต · hidden = ยังมีส่วนที่ถูกย่อและยังไม่เคยเปิดดู */
export function useWhole() {
  const [long, setLong] = useState(false), [open, setOpen] = useState(false), seen = useRef(false);
  return { long, open, hidden: long && !seen.current, cut: () => setLong(true), show: () => { seen.current = true; setOpen(true); }, less: () => setOpen(false) };
}
export type Whole = ReturnType<typeof useWhole>;
/** วัดจากจำนวนบรรทัดที่วาดจริง ไม่เดาจากจำนวนตัวอักษร: จอแคบหรือตัวอักษรใหญ่ตัดก่อน และส่วนท้ายที่หายไปอาจเป็นส่วนที่อันตราย */
export function Clip({ whole: w, max, text, mono = false }: { whole: Whole; max: number; text: string; mono?: boolean }) {
  return <Txt kind={mono ? 'mono' : 'small'} selectable numberOfLines={w.long && !w.open ? max : undefined} onTextLayout={e => { if (!w.long && e.nativeEvent.lines.length > max) w.cut(); }}>{text}</Txt>;
}
export function MoreButton({ whole: w }: { whole: Whole }) {
  if (!w.long) return null;
  const t = w.open ? L('Show less', 'ย่อ') : L('Show everything', 'ดูทั้งหมด');
  return <Press onPress={w.open ? w.less : w.show} label={t} testID="show-all" style={{ minHeight: 44, justifyContent: 'center' }}><Txt kind="small" tone="accent">{t}</Txt></Press>;
}
/** จะทำอะไรกับอะไร: ทุกช่อง ยาวแค่ไหนก็เปิดอ่านได้ก่อนกดอนุญาต */
export function Args({ args, whole }: { args: Record<string, unknown>; whole: Whole }) {
  const { c } = useTheme(), rows = Object.entries(args).map(([k, v]) => [k.replace(/_/g, ' '), typeof v === 'string' ? v : JSON.stringify(v, null, 1)] as const);
  if (!rows.length) return <Txt kind="small" tone="muted">{L('There are no details for this request.', 'คำขอนี้ไม่มีรายละเอียด')}</Txt>;
  return <View style={[s.box, { backgroundColor: c.fill }]}>{rows.map(([k, v]) => <View key={k}><Txt kind="tiny" tone="muted">{k}</Txt><Clip whole={whole} max={6} text={v} /></View>)}</View>;
}
export function Detail({ text, mono, whole }: { text: string; mono: boolean; whole: Whole }) { const { c } = useTheme(); return <View style={[s.box, { backgroundColor: c.fill }]}><Clip whole={whole} max={9} text={text} mono={mono} /></View>; }
const s = StyleSheet.create({ box: { borderRadius: 14, padding: 12, gap: 8 } });
