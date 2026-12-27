import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Switch, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { baht, day, L, lang, time, useLang } from '@/i18n';
import { Button, Line, Press, Row, Txt } from '@/ui/bits';
import { usageNow } from '@/core/limits';
import { Meters, MoreLimits, openLimitDetails } from '@/ui/chat/Limits';
import { openShorten, shortenState } from '@/ui/chat/Shorten';
import { openSkills } from '@/ui/chat/Slash';
import type { IconName } from '@/ui/Icon';
import { kyber, useKyber } from '@/ui/kyber';
import { bad, useLoad } from '@/ui/load';
import { canLock, lockedOut } from '@/ui/lock';
import { openMemory } from '@/ui/Memory';
import { confirm, openSheet, toast } from '@/ui/overlay';
import { Page } from '@/ui/Page';
import { prefs, type Prefs } from '@/ui/prefs';
import { session } from '@/ui/session';
import { stats } from '@/ui/stats';
import { useTheme } from '@/ui/theme';
import { usePref } from '@/ui/usePref';
import { BETA } from '@/ui/update';
import { openWeb } from '@/ui/web';
import { CHANNELS, mute, notifyState, askNotify } from '@/ui/notify';

/** ฉัน: ลิมิต เงิน แพลน แล้วค่าตั้งของเครื่องนี้ แล้วบัญชี */
export default function Me() {
  const { me } = useKyber(), { c } = useTheme(), theme = usePref('theme') ?? 'system', lock = usePref('lock') === true, off = usePref('mute') ?? [], pet = usePref('pet') !== false, calm = usePref('calm') === true, share = usePref('stats') !== false, sub = usePref('sub'), [allowed, setAllowed] = useState<boolean | null>(null);
  useLang();
  useEffect(() => { void kyber.refresh(); const look = () => void notifyState().then(setAllowed); look(); const a = AppState.addEventListener('change', s => { if (s === 'active') look(); }); return () => a.remove(); }, []); // เปิดสิทธิ์ในการตั้งค่าเครื่องแล้วกลับมา: ต้องเห็นทันที
  const flag = (title: string, note: string | undefined, on: boolean, f: (v: boolean) => void, id?: string) => <View key={title} style={s.flag}><View style={{ flex: 1 }}><Txt kind="row">{title}</Txt>{note ? <Txt kind="small" tone="muted">{note}</Txt> : null}</View><Switch style={{ minHeight: 48 }} testID={id} value={on} onValueChange={f} accessibilityLabel={title} trackColor={{ true: c.accent, false: c.fill2 }} thumbColor={c.dark ? '#f7f5ef' : '#ffffff'} /></View>;
  const seg = <K extends 'theme' | 'lang'>(k: K, now: Prefs[K], list: [Prefs[K], string][]) => <View style={[s.seg, { backgroundColor: c.fill }]} accessibilityRole="radiogroup">{list.map(([v, t]) => <Press key={v} accessibilityRole="radio" state={{ checked: v === now, selected: v === now }} label={t} testID={`${k}-${v}`} onPress={() => prefs.set(k, v)} style={[s.segOne, v === now && { backgroundColor: c.pill }]}><Txt kind="label" maxFontSizeMultiplier={1.3}>{t}</Txt></Press>)}</View>;
  const web = (icon: IconName, title: string, path: string, note?: string) => <Row key={title} icon={icon} title={title} note={note} onPress={() => openWeb(path, title)} />;
  const lockIt = async (v: boolean) => { if (v && !await canLock()) return toast(L('Set a screen lock on this phone first.', 'ตั้งล็อกจอของเครื่องก่อน'), true); if (await lockedOut(v ? L('Turn on the app lock', 'เปิดล็อกแอป') : L('Turn off the app lock', 'ปิดล็อกแอป'))) return; prefs.set('lock', v); };
  return (
    <Page title={L('You', 'ฉัน')}>
      <Txt kind="label" tone="body">{me?.email ?? ''}</Txt>
      {me && <View style={{ marginTop: 12, gap: 10 }}>
        <Meters usage={usageNow(me, sub)!} />
        <View style={[s.money, { backgroundColor: c.fill }]}><View style={{ flex: 1 }}><Txt kind="small" tone="muted">Wallet</Txt><Txt kind="title">{baht(me.balance)}</Txt></View><Button main title={L('Top up', 'เติมเงิน')} onPress={() => openWeb('/plans?topup=1', L('Top up', 'เติมเงิน'))} testID="topup" /></View>
        <MoreLimits me={me} open={openLimitDetails} />
        <Row icon="layers" title={me.plan.name} note={me.plan.expires ? L(`Until ${day(me.plan.expires)}`, `ถึง ${day(me.plan.expires)}`) : L('See what the plans include', 'ดูว่าแต่ละแพลนมีอะไร')} onPress={() => openWeb('/plans', L('Plans', 'แพลน'))} testID="plan" />
        {flag(L('Keep going when the limit is used up', 'ใช้ต่อเมื่อลิมิตเต็ม'), L('The rest is paid from your Wallet.', 'ส่วนที่เกินตัดจาก Wallet'), !!me.wallet_overflow, v => { kyber.patchMe({ wallet_overflow: v }); kyber.api('/api/me', { method: 'PUT', body: { wallet_overflow: v } }).catch(e => { kyber.patchMe({ wallet_overflow: !v }); bad(e); }); })}
      </View>}

      <Txt kind="name" accessibilityRole="header" style={s.head}>{L('The AI', 'AI')}</Txt>
      <Row icon="bulb" title={L('Memory', 'ความจำ')} note={me?.auto_memory === -1 ? L('Off', 'ปิดอยู่') : me?.auto_memory === 0 ? L('Asks before it remembers', 'ถามก่อนจำ') : L('Remembers by itself', 'จำเอง')} onPress={openMemory} testID="memory" />
      <Row icon="layers" title={L('Shorten long chats', 'ย่อแชตอัตโนมัติ')} note={shortenState(me)} onPress={() => openShorten()} testID="shorten" />
      <Row icon="plug" title="Connectors" onPress={() => openWeb('/chat?open=connectors', 'Connectors')} />
      <Row icon="wrench" title={L('My tools', 'เครื่องมือของฉัน')} note={L('Tools the AI made for you', 'เครื่องมือที่ AI เขียนให้')} onPress={() => openWeb('/chat', L('My tools', 'เครื่องมือของฉัน'), 'tools')} testID="my-tools" />
      <Row icon="sparkles" title="Skills" onPress={openSkills} testID="skills" />

      <Txt kind="name" accessibilityRole="header" style={s.head}>{L('Kyber on the web, in this app', 'หน้าเว็บของ Kyber ในแอป')}</Txt>
      {web('code', 'Code', '/code')}{web('users', 'OpenDex', '/dex')}{web('globe', L('My sites', 'เว็บของฉัน'), '/sites')}{web('star', 'Arena', '/arena')}{web('mic', L('Meeting notes', 'AI ประชุม'), '/meetings')}{web('file', L('My files', 'ไฟล์ของฉัน'), '/chat?open=files')}{web('play', L('Create video', 'สร้างวิดีโอ'), '/chat?open=video')}{me?.plan.artifacts ? web('clock', L('Scheduled tasks', 'งานตามเวลา'), '/chat?open=sched') : null}{web('trash', L('Archive and bin', 'ที่เก็บถาวรและถังขยะ'), '/chat?open=bin')}{web('key', 'API', '/developers')}{web('terminal', L('Coding tools', 'ต่อเครื่องมือเขียนโค้ด'), '/coding')}{web('tag', L('Model prices', 'ราคาโมเดล'), '/pricing')}

      <Txt kind="name" accessibilityRole="header" style={s.head}>{L('This phone', 'เครื่องนี้')}</Txt>
      <Txt kind="small" tone="muted" style={s.sub}>{L('Language', 'ภาษา')}</Txt>{seg('lang', lang(), [['en', 'English'], ['th', 'ไทย']])}
      <Txt kind="small" tone="muted" style={s.sub}>{L('Look', 'หน้าตา')}</Txt>{seg('theme', theme, [['system', L('Same as phone', 'ตามเครื่อง')], ['light', L('Light', 'สว่าง')], ['dark', L('Dark', 'มืด')]])}
      {flag(L('Show the crystal', 'แสดงผลึก'), undefined, pet, v => prefs.set('pet', v))}
      {flag(L('Less movement', 'ลดการเคลื่อนไหว'), L('Lights and the crystal stand still. Easier on the battery.', 'แสงและผลึกอยู่นิ่ง ประหยัดแบต'), calm, v => prefs.set('calm', v))}
      {flag(L('Lock the app', 'ล็อกแอป'), L('Asks for your fingerprint, face or screen lock when the app opens, and before you allow something that cannot be undone.', 'ถามลายนิ้วมือ ใบหน้า หรือรหัสล็อกจอเมื่อเปิดแอป และก่อนอนุญาตงานที่ย้อนไม่ได้'), lock, v => void lockIt(v), 'lock')}
      {flag(L('Help improve the app', 'ช่วยให้แอปดีขึ้น'), L('Sends daily totals: how often the app was opened, messages sent, notices tapped and crashes. Never what you write, and not tied to your account.', 'ส่งยอดรวมต่อวัน: เปิดแอป ส่งข้อความ แตะแจ้งเตือน และแอปล้มกี่ครั้ง ไม่มีข้อความของคุณ และไม่ผูกกับบัญชี'), share, v => { prefs.set('stats', v); if (!v) stats.off(); }, 'stats')}

      <Txt kind="name" accessibilityRole="header" style={s.head}>{L('Notices', 'แจ้งเตือน')}</Txt>
      {allowed === false ? <View style={{ gap: 10 }}><Txt kind="small" tone="body">{L('Notices are off for Kyber on this phone. Turn them on to hear when an answer is ready or a job needs you.', 'เครื่องนี้ปิดแจ้งเตือนของ Kyber อยู่ เปิดแล้วจะรู้เมื่อคำตอบเสร็จหรือมีงานรอคุณ')}</Txt><Button title={L('Turn on notices', 'เปิดแจ้งเตือน')} icon="bell" onPress={() => void askNotify().then(setAllowed)} style={{ alignSelf: 'flex-start' }} testID="notify-on" /></View>
        : CHANNELS().filter(x => x.id !== 'general').map(x => flag(x.name, x.note, !off.includes(x.id), v => void mute(x.id, !v).catch(bad), 'ch-' + x.id))}

      <Txt kind="name" accessibilityRole="header" style={s.head}>{L('Account', 'บัญชี')}</Txt>
      <Row icon="smartphone" title={L('Devices signed in', 'อุปกรณ์ที่ล็อกอินอยู่')} onPress={() => openSheet(L('Devices signed in', 'อุปกรณ์ที่ล็อกอินอยู่'), () => <Devices />, { tall: true })} testID="devices" />
      {web('user', L('Email, password and team', 'อีเมล รหัสผ่าน และทีม'), '/account')}{web('shield', L('Privacy and terms', 'ความเป็นส่วนตัวและเงื่อนไข'), '/terms')}{web('msg', L('Contact us', 'ติดต่อเรา'), '/support')}{web('news', L("What's new", 'มีอะไรใหม่'), '/blog?c=1')}{web('activity', L('System status', 'สถานะระบบ'), '/status')}
      <Line style={{ marginVertical: 8 }} />
      <Row icon="logout" title={L('Log out', 'ออกจากระบบ')} testID="logout" onPress={() => void confirm({ title: L('Log out?', 'ออกจากระบบไหม'), text: L('The chats stored on this phone are removed. They stay in your account.', 'แชตที่เก็บในเครื่องนี้จะถูกล้าง แต่ยังอยู่ในบัญชี'), ok: L('Log out', 'ออกจากระบบ') }).then(y => { if (y) void session.logout(); })} />
      <Row icon="trash" danger title={L('Delete account', 'ลบบัญชี')} testID="delete-account" onPress={() => openSheet(L('Delete account', 'ลบบัญชี'), close => <Delete close={close} />)} />
      <Txt kind="tiny" tone="muted" style={{ textAlign: 'center', marginTop: 20 }}>Kyber {Constants.expoConfig?.version ?? ''}{BETA ? L(' beta', ' รุ่นทดลอง') : ''} ({Constants.expoConfig?.android?.versionCode ?? ''})</Txt>
    </Page>
  );
}
type Device = { id: string; created_at: number; ua: string; current: boolean; app?: boolean };
const nameOf = (d: Device) => d.app ? d.ua.replace(/^Kyber app · ?/, '') || 'Kyber app' : [/Edg\//.test(d.ua) ? 'Edge' : /Chrome\//.test(d.ua) ? 'Chrome' : /Firefox\//.test(d.ua) ? 'Firefox' : /Safari\//.test(d.ua) ? 'Safari' : L('Browser', 'เบราว์เซอร์'), /Android/.test(d.ua) ? 'Android' : /iPhone|iPad/.test(d.ua) ? 'iPhone' : /Windows/.test(d.ua) ? 'Windows' : /Mac OS/.test(d.ua) ? 'Mac' : /Linux/.test(d.ua) ? 'Linux' : ''].filter(Boolean).join(' · ');
function Devices() {
  const { data: list, wait, load } = useLoad(() => kyber.api<Device[]>('/api/sessions'));
  const drop = (d: Device) => void confirm({ title: L('Log this device out?', 'ให้เครื่องนี้ออกจากระบบไหม'), text: nameOf(d), ok: L('Log it out', 'ให้ออกจากระบบ') }).then(y => { if (y) kyber.api('/api/sessions/' + d.id, { method: 'DELETE' }).then(load, bad); });
  if (!list) return wait;
  return <View>{list.map(d => <Row key={d.id} icon={d.app || /Android|iPhone/.test(d.ua) ? 'smartphone' : 'monitor'} title={nameOf(d)} note={d.current ? L('This phone', 'เครื่องนี้') : L(`Signed in ${time(d.created_at)}. Tap to log it out`, `ล็อกอินเมื่อ ${time(d.created_at)} แตะเพื่อให้ออก`)} onPress={d.current ? undefined : () => drop(d)} />)}</View>;
}
/** ลบบัญชีจริง: ต้องพิมพ์อีเมลของตัวเอง */
function Delete({ close }: { close: () => void }) {
  const { me } = useKyber(), { c } = useTheme(), [t, set] = useState(''), [busy, wait] = useState(false), ok = !!me && t.trim().toLowerCase() === me.email.toLowerCase();
  const go = () => { wait(true); kyber.api('/api/me/delete', { method: 'POST', body: { confirm: t.trim() } }).then(() => { close(); void session.logout(); }, e => { wait(false); if ((e as { code?: string }).code === 'use_browser') openWeb('/account', L('Account', 'บัญชี')); bad(e); }); };
  return <View style={{ gap: 12 }}><Txt tone="body">{L('Your chats, files, sites and what is left in your Wallet are deleted. This cannot be undone.', 'แชต ไฟล์ เว็บ และเงินที่เหลือใน Wallet จะถูกลบ ย้อนกลับไม่ได้')}</Txt><Txt kind="small" tone="muted">{L('Type your email to confirm.', 'พิมพ์อีเมลของคุณเพื่อยืนยัน')}</Txt><TextInput value={t} onChangeText={set} autoCapitalize="none" autoComplete="off" keyboardType="email-address" accessibilityLabel={L('Your email', 'อีเมลของคุณ')} style={[s.input, { color: c.ink, backgroundColor: c.fill }]} /><Button danger title={L('Delete my account', 'ลบบัญชีของฉัน')} disabled={!ok} busy={busy} onPress={go} /></View>;
}
const s = StyleSheet.create({ head: { marginTop: 28, marginBottom: 6 }, sub: { marginTop: 10, marginBottom: 6 }, flag: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 8 }, seg: { flexDirection: 'row', borderRadius: 24, padding: 3 }, segOne: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }, money: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 14 }, input: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, fontFamily: 'KyberSans-Regular', fontSize: 16 } });
