import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Conversation } from '@/core/chat';
import type { Usage } from '@/core/models';
import { baht, L, until } from '@/i18n';
import { Button, Line, Row, Txt } from '../bits';
import { kyber, useChats, useKyber } from '../kyber';
import { openSheet } from '../overlay';
import { useTheme } from '../theme';
import { openWeb } from '../web';
import { chatSheet, shareChat } from './Menu';

/** ลิมิต Wallet และเรื่องของแชตนี้ (ปุ่มวงกลมมุมขวาบน) */
export const openLimits = (conv: Conversation) => { void kyber.refresh(); openSheet(L('Your limit', 'ลิมิตของคุณ'), close => <Limits conv={conv} close={close} />); };
/** หนึ่งจุด = 1% ของแพลน */
export function Meter({ label, used, reset }: { label: string; used: number; reset: number | null }) {
  const { c } = useTheme(), v = Math.min(100, Math.max(0, used)), left = 100 - v, show = (x: number) => x > 0 && x < 10 ? x.toFixed(1) : String(Math.round(x));
  return (
    <View style={[s.meter, { backgroundColor: c.fill }]} accessible accessibilityLabel={L(`${label}: ${show(left)}% left`, `${label}: เหลือ ${show(left)}%`)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}><Txt kind="label" tone="body">{label}</Txt><Txt kind="head" style={{ color: v >= 100 ? c.red : c.ink }}>{show(left)}%<Txt kind="small" tone="muted">{L(' left', ' เหลือ')}</Txt></Txt></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>{Array.from({ length: 50 }, (_, i) => <View key={i} style={{ width: `${100 / 25 - 1.2}%`, height: 6, borderRadius: 1.5, backgroundColor: i < Math.ceil(left / 2) ? (left <= 10 ? c.red : c.accent) : c.off }} />)}</View>
      <Txt kind="small" tone="muted">{!reset ? L('Starts counting with your first message', 'เริ่มนับเมื่อส่งข้อความแรก') : reset > Date.now() ? L(`Resets in ${until(reset)}`, `รีเซ็ตในอีก ${until(reset)}`) : L('Has been reset', 'รีเซ็ตแล้ว')}</Txt>
    </View>
  );
}
export function Meters({ usage: u }: { usage: Usage }) { return <View style={{ gap: 8 }}>{u.use4h !== false && <Meter label={L('This 4 hours', 'รอบ 4 ชั่วโมง')} used={u.pct4h} reset={u.reset4h} />}<Meter label={L('This month', 'เดือนนี้')} used={u.pctWeek} reset={u.resetWeek} /></View>; }
function Limits({ conv, close }: { conv: Conversation; close: () => void }) {
  const { me } = useKyber(), list = useChats(), [, draw] = useState(0), id = conv.snapshot().id, h = list.chats.find(x => x.id === id), go = (f: () => void) => () => { close(); setTimeout(f, 200); };
  useEffect(() => conv.subscribe(() => draw(x => x + 1)), [conv]);
  return (
    <View style={{ gap: 12 }}>
      {me ? <><Txt kind="small" tone="muted">{me.plan.name} · Wallet {baht(me.balance)}{me.wallet_overflow ? L(' · keeps going when the limit is used up', ' · ใช้ต่อเมื่อลิมิตเต็ม') : ''}</Txt><Meters usage={me.usage} /></> : <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt>}
      <View style={{ flexDirection: 'row', gap: 8 }}><Button title={L('Top up', 'เติมเงิน')} icon="wallet" style={{ flex: 1 }} onPress={go(() => openWeb('/plans?topup=1', L('Top up', 'เติมเงิน')))} /><Button title={L('Plans', 'แพลน')} icon="layers" style={{ flex: 1 }} onPress={go(() => openWeb('/plans', L('Plans', 'แพลน')))} /></View>
      {id ? <><Line /><View><Row icon="share" title={L('Share this chat', 'แชร์แชตนี้')} onPress={go(() => void shareChat(id))} />{h && <Row icon="more" title={L('Rename, move or delete', 'เปลี่ยนชื่อ ย้าย หรือลบ')} onPress={go(() => chatSheet(h))} testID="chat-options" />}</View></> : null}
    </View>
  );
}
const s = StyleSheet.create({ meter: { borderRadius: 18, padding: 14, gap: 8 } });
