import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WHYS } from '@/core/banners';
import { L, lang } from '@/i18n';
import { Button, Press, Txt } from '../bits';
import { Area } from '../Inputs';
import { kyber } from '../kyber';
import { bad } from '../load';
import { openSheet, toast } from '../overlay';
import { useTheme } from '../theme';
import { openWeb } from '../web';

/** แพลนหมดแล้วไม่ต่อ: ถามเหตุผลหนึ่งข้อ ครั้งเดียวต่อรอบแพลน (จำที่เซิร์ฟเวอร์) · ปิดโดยไม่ตอบ = ไม่ถามซ้ำ (whySheet() ของเว็บ) */
export const openWhy = (): void => { openSheet(L('Your plan has ended. What kept you from renewing?', 'แพลนหมดแล้ว ยังไม่ต่อเพราะอะไร'), close => <Why close={close} />); };
function Why({ close }: { close: () => void }) {
  const { c } = useTheme(), [why, pick] = useState(''), [t, set] = useState(''), [busy, wait] = useState(false), sent = useRef(false), of = WHYS.find(w => w.why === why), th = lang() === 'th';
  const send = (w: string, text?: string) => { sent.current = true; kyber.patchMe({ first: null }); return kyber.api('/api/first-week', { method: 'PUT', body: { why: w, ...(text ? { text } : {}) } }); };
  useEffect(() => () => { if (!sent.current) void send('skip').catch(() => {}); }, []);
  if (!of) return (
    <View style={{ gap: 14 }} testID="why">
      <Txt kind="small" tone="body">{L('One answer is enough. It tells us what to fix. Your chats and files are all still here.', 'ตอบข้อเดียว เราใช้แก้ระบบให้ตรงจุด แชตและไฟล์ของคุณยังอยู่ครบ')}</Txt>
      <View style={{ gap: 8 }}>{WHYS.map(w => <Press key={w.why} label={th ? w.th : w.en} onPress={() => { pick(w.why); void send(w.why).catch(() => {}); }} testID={'why-' + w.why} style={[s.row, { backgroundColor: c.fill }]}><Txt kind="row">{th ? w.th : w.en}</Txt></Press>)}</View>
    </View>
  );
  const done = () => { const text = t.trim(); if (!text) { toast(L('Thank you. We have it', 'ขอบคุณครับ ทีมงานได้รับแล้ว')); return close(); } wait(true); send(of.why, text).then(() => { toast(L('Thank you. We have it', 'ขอบคุณครับ ทีมงานได้รับแล้ว')); close(); }, e => { wait(false); bad(e); }); };
  return (
    <View style={{ gap: 12 }} testID="why-more">
      <Txt kind="small" tone="body">{L('Anything to add? (optional)', 'อยากบอกเพิ่มไหม (ไม่บังคับ)')}</Txt>
      <Area value={t} onChangeText={set} maxLength={300} accessibilityLabel={L('Anything to add? (optional)', 'อยากบอกเพิ่มไหม (ไม่บังคับ)')} testID="why-text" />
      <Button main busy={busy} title={L('Send', 'ส่ง')} onPress={done} testID="why-send" />
      {of.next && <Button title={th ? of.next.th : of.next.en} onPress={() => { close(); setTimeout(() => openWeb(of.next!.path), 200); }} testID="why-next" />}
    </View>
  );
}
const s = StyleSheet.create({ row: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center' } });
