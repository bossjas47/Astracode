import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { noticeText, type Notice } from '@/core/notices';
import { L, lang, time } from '@/i18n';
import { Row, Txt } from './bits';
import { kyber, useKyber } from './kyber';
import { useLoad } from './load';
import { openSheet } from './overlay';
import { prefs } from './prefs';
import { useTheme } from './theme';
import { showUpdates } from './Updates';
import { openWeb } from './web';

/** กระดิ่ง: การจ่ายเงิน แพลนใกล้หมด งบ API ลิมิตใกล้เต็ม และโมเดลที่ถูกสลับ (notifSheet ของเว็บ) */
export const openNotices = () => { openSheet(L('Notices', 'การแจ้งเตือน'), close => <Notices close={close} />); };
const TITLE: Record<string, () => string> = { '/account': () => L('Account', 'บัญชี'), '/plans': () => L('Plans', 'แพลน'), '/developers': () => 'API', '/status': () => L('System status', 'สถานะระบบ'), '/blog?c=1': () => L('What’s new', 'มีอะไรใหม่') };
function Notices({ close }: { close: () => void }) {
  const { notes } = useKyber(), { c } = useTheme(), [seen] = useState(() => prefs.get('notes') ?? 0), { data, wait } = useLoad(() => kyber.ring(true).then(() => true));
  useEffect(() => { if (data) prefs.set('notes', Date.now()); }, [data]); // อ่านถึงตรงนี้แล้ว จุดบนกระดิ่งหาย
  if (!data) return wait;
  const icon = (n: Notice) => n.kind === 'update' ? 'news' as const : n.kind === 'ok' ? 'check' as const : n.kind === 'bad' ? 'alert' as const : 'clock' as const;
  return <View testID="notices">{notes?.length ? notes.map((n, i) => <Row key={i} icon={icon(n)} danger={n.kind === 'bad'} lines={5} title={n.en && lang() === 'en' ? n.en : noticeText(n.text, lang())} note={time(n.t)} right={n.t > seen ? <View accessibilityLabel={L('New', 'ใหม่')} style={{ width: 9, height: 9, borderRadius: 2.5, backgroundColor: c.accent }} /> : undefined} onPress={() => { close(); setTimeout(() => n.v ? void showUpdates([n.v]).then(ok => { if (!ok) openWeb(n.href, TITLE[n.href]?.() ?? 'Kyber'); }) : openWeb(n.href, TITLE[n.href]?.() ?? 'Kyber'), 200); }} testID={'notice-' + i} />) : <Txt tone="body">{L('Nothing yet. Payments, your plan and your limit show up here.', 'ยังไม่มีการแจ้งเตือน เรื่องการจ่ายเงิน แพลน และลิมิตจะขึ้นที่นี่')}</Txt>}</View>;
}
