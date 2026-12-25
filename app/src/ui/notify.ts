import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { AppState, Linking, Platform } from 'react-native';
import { Enroll } from '@/core/enroll';
import { routeOf } from '@/core/links';
import { L, lang } from '@/i18n';
import { kyber } from './kyber';
import { closeAll, confirm, toast } from './overlay';
import { prefs } from './prefs';
import { session } from './session';
import { stats } from './stats';
import { openWeb } from './web';

/** ชื่อช่องต้องตรงกับ kind ที่เซิร์ฟเวอร์ส่ง (astracode/src/push.js) */
export const CHANNELS = (): { id: string; name: string; note: string; high?: boolean }[] => [
  { id: 'chat_done', name: L('Answer is ready', 'คำตอบเสร็จแล้ว'), note: L('When an answer took a while and you had left', 'เมื่อคำตอบใช้เวลานานและคุณออกไปแล้ว') },
  { id: 'needs_you', name: L('A job needs you', 'มีงานรอคุณ'), note: L('When something asks for your permission', 'เมื่อมีงานขออนุญาตจากคุณ'), high: true },
  { id: 'job_done', name: L('A job is finished', 'งานเสร็จแล้ว'), note: L('Agent, Dex, research and background work', 'Agent, Dex, ค้นคว้า และงานเบื้องหลัง') },
  { id: 'limit', name: L('Limit and money', 'ลิมิตและเงิน'), note: L('When your limit or Wallet is almost used up', 'เมื่อลิมิตหรือ Wallet ใกล้หมด') },
  { id: 'general', name: L('News and plans', 'ข่าวและแพลน'), note: '' },
];
type Data = { url?: unknown; kind?: string; chat_id?: string };
const dataOf = (n: Notifications.Notification): Data => { const d = n.request.content.data as (Data & { body?: unknown }) | null | undefined; if (d && d.url === undefined && typeof d.body === 'string') try { return JSON.parse(d.body) as Data; } catch { return {}; } return d ?? {}; };

// แชตที่เปิดอยู่และเห็นอยู่บนจอ: ไม่ต้องแจ้ง (เซิร์ฟเวอร์ส่งมาเผื่อเน็ตหลุด)
Notifications.setNotificationHandler({ handleNotification: async n => { const d = dataOf(n), here = AppState.currentState === 'active' && d.kind === 'chat_done' && !!d.chat_id && kyber.snapshot().conv?.snapshot().id === +d.chat_id; if (d.kind === 'needs_you') void kyber.inbox?.refresh(); return { shouldShowBanner: !here, shouldShowList: !here, shouldPlaySound: false, shouldSetBadge: false }; } });

export const notifyState = async (): Promise<boolean> => (await Notifications.getPermissionsAsync()).granted;
const enroll = new Enroll();
/** สร้างช่องตามภาษา แล้วลงทะเบียนเครื่องนี้กับบัญชี · ทำเฉพาะเมื่อผู้ใช้อนุญาตแล้ว */
export async function register(): Promise<void> {
  if (session.state.at !== 'in' || !await notifyState()) return;
  if (Platform.OS === 'android') for (const c of CHANNELS()) await Notifications.setNotificationChannelAsync(c.id, { name: c.name, importance: c.high ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.DEFAULT, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE });
  await Notifications.setNotificationCategoryAsync('needs_you', [{ identifier: 'open', buttonTitle: L('Open', 'เปิดดู'), options: { opensAppToForeground: true } }, { identifier: 'deny', buttonTitle: L('Do not allow', 'ไม่อนุญาต'), options: { opensAppToForeground: true } }]); // ห้ามมีปุ่มอนุญาต: ต้องเห็นรายละเอียดก่อน
  if (Platform.OS !== 'android') return;
  await tell(String((await Notifications.getDevicePushTokenAsync()).data));
}
/** บอกเซิร์ฟเวอร์ว่าเครื่องนี้ใช้โทเคนไหน · ห้ามเรียก getDevicePushTokenAsync ในนี้ (core/enroll.ts) */
function tell(token: string): Promise<void> {
  if (session.state.at !== 'in') return Promise.resolve();
  const body = { token, lang: lang(), mute: prefs.get('mute') ?? [] };
  return enroll.send(JSON.stringify([session.token?.slice(-8), body]), () => kyber.api('/api/push/fcm', { body }));
}
/** ปิดหรือเปิดหนึ่งชนิด: เซิร์ฟเวอร์ไม่ส่งชนิดที่ปิดไว้มาเครื่องนี้ */
export async function mute(id: string, off: boolean): Promise<void> {
  const was = prefs.get('mute') ?? [], next = off ? [...new Set([...was, id])] : was.filter(x => x !== id);
  prefs.set('mute', next);
  try { await register(); } catch (e) { prefs.set('mute', was); throw e; }
}
export async function askNotify(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted && !p.canAskAgain) { await Linking.openSettings(); return false; }
  const ok = p.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (ok) await register().catch(() => {});
  return ok;
}
/** ขอหลังข้อความแรกที่ใช้เวลานาน พร้อมบอกว่าเอาไปทำอะไร ไม่ขอตอนเปิดแอป และขอเองครั้งเดียว */
export async function offer(): Promise<void> {
  if (prefs.get('asked') || await notifyState()) return;
  prefs.set('asked', true);
  if (await confirm({ title: L('Tell you when answers are ready?', 'ให้แจ้งเมื่อคำตอบเสร็จไหม'), text: L('Long answers keep going when you close the app. Kyber can send a notice when one is ready or a job needs you. What the answer says is not shown on the lock screen.', 'คำตอบที่ใช้เวลานานทำต่อแม้ปิดแอป Kyber แจ้งได้เมื่อเสร็จหรือมีงานรอคุณ เนื้อหาคำตอบไม่ขึ้นบนหน้าจอล็อก'), ok: L('Yes, tell me', 'แจ้งด้วย') })) await askNotify();
}
/** อ่านแชตนี้แล้ว: แจ้งเตือนของแชตนี้ไม่ต้องค้าง */
export async function clearFor(chat: number): Promise<void> { for (const n of await Notifications.getPresentedNotificationsAsync().catch(() => [])) if (+(dataOf(n).chat_id ?? 0) === chat) await Notifications.dismissNotificationAsync(n.request.identifier); }

const opened = new Set<string>();
async function open(r: Notifications.NotificationResponse): Promise<void> {
  const key = r.notification.request.identifier + r.actionIdentifier;
  if (opened.has(key)) return; // ระบบส่งการแตะเดิมซ้ำได้ (ตอนเปิดแอปและตอนฟัง)
  opened.add(key);
  stats.add('notice');
  await session.start();
  if (session.state.at !== 'in') return;
  const d = dataOf(r.notification), to = routeOf(d.url);
  void Notifications.dismissNotificationAsync(r.notification.request.identifier).catch(() => {});
  closeAll(); // แผ่นที่เปิดค้างไว้ต้องไม่บังแชตที่แตะมาดู
  if (r.actionIdentifier === 'deny') { // ไม่อนุญาตจากการแจ้งเตือน: ทำเมื่อรู้แน่ว่าหมายถึงคำขอไหน ไม่งั้นเปิดหน้างานให้เลือก
    await kyber.inbox?.refresh();
    const mine = kyber.inbox?.snapshot().items.filter(i => i.deny && String(i.chat_id ?? '') === String(d.chat_id ?? '')) ?? [];
    if (d.chat_id && mine.length === 1) { try { const x = await kyber.inbox!.answer(mine[0]!, false); toast(['taken', 'gone'].includes(x.result) ? L('This was already answered or is too old.', 'เรื่องนี้ตอบไปแล้ว หรือหมดเวลาแล้ว') : L('Not allowed.', 'ไม่อนุญาตแล้ว')); return; } catch { /* เปิดหน้างานแทน */ } }
    return router.push('/jobs');
  }
  if (d.kind === 'needs_you') { if (to.screen === 'chat') { router.dismissTo('/'); kyber.open(to.id); } void kyber.inbox?.refresh(); return router.navigate({ pathname: '/jobs', params: to.screen === 'chat' ? { chat: String(to.id) } : {} }); } // เห็นรายละเอียดและปุ่มทันที กดกลับแล้วอยู่ที่แชตนั้น
  if (to.screen === 'chat') { router.dismissTo('/'); kyber.open(to.id); } else if (to.screen === 'jobs') router.navigate('/jobs'); else if (to.screen === 'web') openWeb(to.path);
}
/** เรียกครั้งเดียวที่รากของแอป */
export function listen(): () => void {
  let said = lang();
  const last = Notifications.getLastNotificationResponse();
  if (last) void open(last);
  const a = Notifications.addNotificationResponseReceivedListener(r => void open(r)), b = Notifications.addPushTokenListener(t => { void notifyState().then(ok => ok && t.data ? tell(String(t.data)) : undefined).catch(() => {}); }), c = session.subscribe(() => { if (session.state.at === 'in') void register().catch(() => {}); else enroll.reset(); }), d = AppState.addEventListener('change', s => { if (s === 'active') void register().catch(() => {}); }), e = prefs.subscribe(() => { if (lang() !== said) { said = lang(); void register().catch(() => {}); } }); // เปิดสิทธิ์ในการตั้งค่าเครื่อง หรือเปลี่ยนภาษา: ลงทะเบียนใหม่เอง
  void register().catch(() => {});
  return () => { a.remove(); b.remove(); c(); d.remove(); e(); };
}
