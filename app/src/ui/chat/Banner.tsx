import { useEffect } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';
import { type Act, type Banner as Item, bannersOf, plain } from '@/core/banners';
import { L, lang } from '@/i18n';
import { Button, IconButton, Txt } from '../bits';
import { Icon, type IconName } from '../Icon';
import { kyber, useKyber } from '../kyber';
import { bad } from '../load';
import { covered, openSheet, toast } from '../overlay';
import { prefs } from '../prefs';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { openWeb } from '../web';
import { openUpdates } from '../Updates';
import { openLimitDetails } from './Limits';
import { openModel } from './Model';
import { openWhy } from './Why';

const ICON: Record<Item['id'], IconName> = { start: 'wallet', full: 'alert', high: 'clock', money: 'wallet', first: 'sparkles', trial: 'sparkles', renew: 'refresh', topup: 'wallet', offer: 'tag', news: 'news' };
/** แถบเดียวเหนือช่องพิมพ์: ลิมิต เงิน แพลน โปร และประกาศ · fresh = หน้าแชตใหม่ */
export function Banner({ fresh, typing }: { fresh: boolean; /** มีข้อความในช่องพิมพ์อยู่ไหม: ไม่เปิดแผ่นขึ้นมาทับ */ typing: () => boolean }) {
  const big = useWindowDimensions().fontScale > 1.2;
  const { me, site } = useKyber(), { c } = useTheme(), shut = usePref('shut') ?? {}, chosen = usePref('sub') ?? 0, b = me ? bannersOf(me, site, { lang: lang(), chosen, fresh, shut })[0] : undefined;
  useEffect(() => { if (!site.popup || prefs.get('popup') === site.popup) return; const t = setTimeout(() => { if (!covered() && prefs.get('popup') !== site.popup) openPopup(); }, 1800); return () => clearTimeout(t); }, [site.popup]);
  const free = () => !covered() && !typing() && !Keyboard.isVisible(); // แตะช่องพิมพ์แล้วแต่ยังไม่ทันพิมพ์ ก็ไม่เปิดแผ่นทับ (ขึ้นตอนเปิดหน้านี้ครั้งถัดไป)
  const ended = fresh ? me?.first?.why?.end : 0; useEffect(() => { if (!ended) return; const t = setTimeout(() => { if (free()) openWhy(); }, 1500); return () => clearTimeout(t); }, [ended]);
  const fresher = me?.updates?.[0]?.v; useEffect(() => { if (!fresher) return; const t = setTimeout(() => { if (free()) openUpdates(free); }, 2200); return () => clearTimeout(t); }, [fresher]);
  if (!b) return null;
  const close = () => { prefs.set('shut', { ...prefs.get('shut'), [b.id]: b.key }); if (b.off) void kyber.api('/api/first-week', { method: 'PUT', body: { off: b.off } }).catch(() => {}); };
  const go = (a: Act) => {
    if (b.key && b.id !== 'high' && !b.off) close();
    if (a.to === 'web') openWeb(a.path, a.path.startsWith('/plans?topup') ? L('Top up', 'เติมเงิน') : a.path.startsWith('/plans') ? L('Plans', 'แพลน') : 'Kyber');
    else if (a.to === 'reset') openLimitDetails();
    else if (a.to === 'model') { kyber.pick(a.id); openModel(); }
    else { kyber.patchMe({ wallet_overflow: true }); kyber.api('/api/me', { method: 'PUT', body: { wallet_overflow: true } }).then(() => toast(L('On. What goes over your limit is paid from your Wallet.', 'เปิดแล้ว ส่วนที่เกินลิมิตจะตัดจาก Wallet')), e => { kyber.patchMe({ wallet_overflow: false }); bad(e); }); }
  };
  const inline = b.acts.length === 1 && !big, act = (a: Act) => <Button key={a.label} title={a.label} main={a.main} onPress={() => go(a)} testID={'banner-' + a.to} style={inline ? s.side : s.act} />; // ปุ่มเดียวอยู่ข้างข้อความ แถบเตี้ยลงเท่าตัว
  return (
    <View testID={'banner-' + b.id} accessibilityLiveRegion={b.bad ? 'assertive' : 'polite'} style={[s.box, { backgroundColor: c.solid, borderColor: b.bad ? c.red : c.line }]}>
      <View style={s.line}><Icon name={ICON[b.id]} size={18} color={b.bad ? c.red : c.accentText} /><Txt kind="small" numberOfLines={4} style={{ flex: 1 }}>{b.text}</Txt>{inline && b.acts.map(act)}{b.key ? <IconButton name="x" size={16} label={L('Close', 'ปิด')} onPress={close} testID="banner-close" style={s.x} /> : null}</View>
      {b.acts.length > 0 && !inline && <View style={s.acts}>{b.acts.map(act)}</View>}
    </View>
  );
}
/** ประกาศจากแอดมินแบบแผ่น: ขึ้นครั้งเดียวต่อข้อความ · มีสิทธิ์รีเซ็ตอยู่ = มีปุ่มไปใช้ */
function openPopup(): void {
  const { site, me } = kyber.snapshot(), text = site.popup; if (!text) return; prefs.set('popup', text);
  openSheet(site.popup_title || L('From Kyber', 'ประกาศ'), close => { const { text: body, link } = plain(text), then = (f: () => void) => () => { close(); setTimeout(f, 200); }; return <View style={{ gap: 14 }} testID="popup">{body.split(/\n+/).map((t, i) => <Txt key={i} tone="body">{t}</Txt>)}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{me?.reset_list?.length ? <Button main icon="refresh" title={L('Use a reset', 'ใช้สิทธิ์รีเซ็ต')} onPress={then(openLimitDetails)} /> : null}{link ? <Button title={link.label} onPress={then(() => openWeb(link.path, link.label))} /> : null}<Button title={L('OK', 'ตกลง')} main={!me?.reset_list?.length} onPress={close} testID="popup-ok" /></View></View>; });
}
const s = StyleSheet.create({ box: { borderRadius: 22, borderWidth: 1, paddingVertical: 10, paddingLeft: 14, paddingRight: 10, gap: 8, marginHorizontal: 10, marginBottom: 8 }, line: { flexDirection: 'row', alignItems: 'center', gap: 10 }, x: { marginVertical: -10, marginRight: -6, marginLeft: -8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, act: { flexGrow: 1, minHeight: 44, paddingHorizontal: 14 }, side: { minHeight: 44, paddingVertical: 6, paddingHorizontal: 14, maxWidth: 170 } });
