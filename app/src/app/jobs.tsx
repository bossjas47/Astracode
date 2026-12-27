import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { reversible, type Item } from '@/core/inbox';
import { L, time, until, useLang } from '@/i18n';
import { Button, Press, Txt } from '@/ui/bits';
import { Args, Detail, MoreButton, useWhole } from '@/ui/chat/Whole';
import { Busy } from '@/ui/chat/Busy';
import { Icon, type IconName } from '@/ui/Icon';
import { kyber, useInbox } from '@/ui/kyber';
import { lockedOut } from '@/ui/lock';
import { toast } from '@/ui/overlay';
import { back, Page } from '@/ui/Page';
import { prefs } from '@/ui/prefs';
import { useTheme } from '@/ui/theme';
import { openWeb } from '@/ui/web';

type Agent = { id: number; status: string; prompt: string; created_at: number; chat_id: number | null; project_id?: number | null; role?: string | null };
const LIVE = ['queued', 'running', 'stopping', 'waiting', 'plan', 'planned', 'team', 'reviewing'];

/** งาน: รอคุณอยู่บนสุด แล้วกำลังทำ แล้วเสร็จ */
export default function Jobs() {
  const inbox = useInbox(), { chat } = useLocalSearchParams<{ chat?: string }>(), items = [...inbox.items].sort((a, b) => +(b.chat_id === +(chat ?? 0)) - +(a.chat_id === +(chat ?? 0))), { c } = useTheme(), [jobs, set] = useState<Agent[] | null>(null), [pull, setPull] = useState(false), [stale, setStale] = useState(false);
  useLang();
  const load = () => Promise.all([kyber.inbox?.refresh(), kyber.api<Agent[]>('/api/agent').then(v => { set(Array.isArray(v) ? v : []); setStale(false); }, () => setStale(true))]);
  useEffect(() => { kyber.inbox?.watch(true); void load(); prefs.set('seenJobs', Date.now()); const t = setInterval(() => { void kyber.api<Agent[]>('/api/agent').then(v => { if (Array.isArray(v)) set(v); }, () => {}); }, 8000); return () => { clearInterval(t); kyber.inbox?.watch(false); }; }, []);
  const live = (jobs ?? []).filter(j => LIVE.includes(j.status)), done = (jobs ?? []).filter(j => !LIVE.includes(j.status)).slice(0, 20);
  const word = (st: string) => ({ queued: L('Waiting in line', 'รอคิว'), running: L('Working', 'กำลังทำ'), stopping: L('Stopping', 'กำลังหยุด'), waiting: L('Waiting for its turn', 'รอถึงตา'), plan: L('The plan is ready. Look at it to start', 'แผนพร้อมแล้ว เปิดดูเพื่อเริ่ม'), planned: L('Waiting for its turn', 'รอถึงตา'), team: L('The team is working', 'ทีมกำลังทำ'), reviewing: L('Checking the work', 'กำลังตรวจงาน'), done: L('Done', 'เสร็จแล้ว'), stopped: L('Stopped', 'หยุดแล้ว'), limit: L('Stopped by your limit', 'หยุดเพราะลิมิต'), failed: L('Did not work', 'ไม่สำเร็จ') })[st] ?? st;
  const job = (j: Agent, on: boolean) => <Press key={j.id} label={`${j.prompt.slice(0, 80)}. ${word(j.status)}`} onPress={() => { if (j.project_id) openWeb('/code?p=' + j.project_id, 'Code'); else if (j.chat_id) { kyber.open(j.chat_id); back(); } else toast(L('The result comes as a new chat when it is done.', 'เสร็จแล้วผลจะมาเป็นแชตใหม่')); }} style={[s.job, { borderColor: c.line }]}><View style={{ width: 26, alignItems: 'center' }}>{on ? <Busy /> : <Icon name={j.status === 'done' ? 'check' : j.status === 'failed' ? 'alert' : 'stop'} size={18} color={j.status === 'done' ? c.green : j.status === 'failed' ? c.red : c.muted} />}</View><View style={{ flex: 1 }}><Txt kind="row" numberOfLines={2}>{j.prompt}</Txt><Txt kind="small" tone="muted">{`${word(j.status)} · ${time(j.created_at)}`}</Txt></View></Press>;
  return (
    <Page title={L('Jobs', 'งาน')} refresh={<RefreshControl refreshing={pull} tintColor={c.accent} colors={[c.accent]} onRefresh={() => { setPull(true); void load().finally(() => setPull(false)); }} />}>
      {inbox.offline && <Txt kind="small" tone="muted" style={{ marginBottom: 10 }}>{L('Offline. Requests show here when the connection is back.', 'ไม่มีเน็ต คำขอจะขึ้นเมื่อเน็ตกลับมา')}</Txt>}
      <Txt kind="name" accessibilityRole="header" style={s.head}>{L('Waiting for you', 'รอคุณ')}</Txt>
      {items.length ? <View style={{ gap: 12 }}>{items.map(i => <Ask key={i.id} item={i} />)}</View> : <Txt tone="muted">{inbox.loading ? L('Loading…', 'กำลังโหลด…') : L('Nothing needs your answer. When a job asks for permission, it shows here and you get a notice.', 'ไม่มีอะไรรอคุณ เมื่องานไหนขออนุญาตจะขึ้นที่นี่และมีแจ้งเตือน')}</Txt>}
      {stale && !jobs && !inbox.offline && <Txt kind="small" tone="muted" style={{ marginTop: 14 }}>{L('Your jobs could not be loaded. Pull down to try again.', 'โหลดรายการงานไม่ได้ ดึงลงเพื่อลองใหม่')}</Txt>}
      {live.length > 0 && <><Txt kind="name" accessibilityRole="header" style={s.head}>{L('Working', 'กำลังทำ')}</Txt>{live.map(j => job(j, true))}</>}
      {done.length > 0 && <><Txt kind="name" accessibilityRole="header" style={s.head}>{L('Finished', 'เสร็จแล้ว')}</Txt>{done.map(j => job(j, false))}</>}
      <Button quiet title={L('Open OpenDex', 'เปิด OpenDex')} icon="users" style={{ marginTop: 20, alignSelf: 'flex-start' }} onPress={() => openWeb('/dex', 'OpenDex')} />
    </Page>
  );
}

const ICON: Record<Item['kind'], IconName> = { tool: 'plug', computer: 'laptop', dex: 'users', publish: 'globe', plan: 'layers', cap: 'wallet' };
/** การ์ดหนึ่งเรื่อง: ใครขอ จะทำอะไร กับอะไร ย้อนได้ไหม · อนุญาตได้เฉพาะเมื่อเห็นรายละเอียดครบ */
function Ask({ item: i }: { item: Item }) {
  const { c } = useTheme(), whole = useWhole(), [busy, wait] = useState<'yes' | 'no' | null>(null), hasArgs = !!i.args && Object.keys(i.args).length > 0, safe = reversible(i);
  const mem = i.remember === true, say = mem ? L('found something worth keeping. Should Kyber remember this?', 'เจอเรื่องที่น่าจำไว้ ให้ Kyber จำเรื่องนี้ไหม') : i.kind === 'plan' ? L('has a plan ready. Look at the steps and the cost, then start it.', 'วางแผนเสร็จแล้ว ดูขั้นตอนกับค่าใช้จ่ายก่อนเริ่ม') : i.kind === 'cap' ? L('stopped at its budget. Decide if it may go on.', 'หยุดเพราะถึงงบ ตัดสินใจว่าจะให้ทำต่อไหม') : i.kind === 'publish' ? L('wants to publish', 'ขอเผยแพร่') : L('wants to use', 'ขอใช้');
  const go = async (yes: boolean) => {
    if (yes && !safe && prefs.get('lock') && await lockedOut(L('Allow this action', 'อนุญาตงานนี้'))) return; // ล็อกแอปเปิดอยู่: งานที่ย้อนไม่ได้ต้องยืนยันตัวก่อน
    wait(yes ? 'yes' : 'no');
    try {
      const box = kyber.inbox!, r = await box.answer(i, yes);
      if (box !== kyber.inbox) return; // เปลี่ยนบัญชีระหว่างรอ: ผลของบัญชีเดิมต้องไม่ถูกส่งด้วยบัญชีใหม่
      const told = r.tell && i.chat_id ? kyber.tell(i.chat_id, r.tell) : null; // เครื่องมือในแชต: AI ทำต่อได้เมื่อแอปส่งผลกลับไปให้
      void told?.then(ok => { if (!ok) toast(L('It was done, but the AI has not heard back yet. Open the chat and tap Try again.', 'ทำแล้ว แต่ผลยังไปไม่ถึง AI เปิดแชตนั้นแล้วกดลองใหม่'), true); });
      toast(r.result === 'full' ? L('Memory is full. Remove something in Memory first.', 'ความจำเต็มแล้ว ลบเรื่องเก่าในหน้าความจำก่อน') : r.result === 'taken' ? L('Someone already answered this on another device.', 'มีคนตอบเรื่องนี้จากเครื่องอื่นไปแล้ว') : r.result === 'gone' ? L('This can no longer be done. The request is too old, or its connection was removed.', 'ทำไม่ได้แล้ว คำขอเก่าเกินไป หรือเลิกเชื่อมต่อแอปนั้นไปแล้ว') : r.result === 'failed' ? L('Allowed, but it did not work.', 'อนุญาตแล้ว แต่ทำไม่สำเร็จ') : mem ? (yes ? L('Kyber will remember this.', 'Kyber จำไว้แล้ว') : L('Not kept.', 'ไม่ได้จำ')) : yes ? L('Allowed. The job goes on.', 'อนุญาตแล้ว งานเดินต่อ') : L('Not allowed.', 'ไม่อนุญาตแล้ว'), ['failed', 'gone', 'full'].includes(r.result));
      if (r.result === 'full') wait(null);
      if (!told && i.chat_id && kyber.snapshot().conv?.snapshot().id === i.chat_id) void kyber.snapshot().conv?.reload();
    } catch { wait(null); toast(L('The answer did not get through. Check the connection and try again.', 'คำตอบไปไม่ถึง ตรวจอินเทอร์เน็ตแล้วลองใหม่'), true); }
  };
  return (
    <View testID={'ask-' + i.id} style={[s.card, { backgroundColor: c.solid, borderColor: c.line }]}>
      <View style={{ flexDirection: 'row', gap: 12 }}><View style={[s.icon, { backgroundColor: c.wash }]}><Icon name={mem ? 'bulb' : ICON[i.kind]} size={20} color={c.accentText} /></View><View style={{ flex: 1 }}><Txt kind="name">{i.from}</Txt><Txt kind="small" tone="body">{say}{!mem && ['tool', 'computer', 'dex', 'publish'].includes(i.kind) ? <Txt kind="small" style={{ fontFamily: 'KyberSans-SemiBold' }}>{' ' + [i.app, i.action].filter(Boolean).join(' · ')}</Txt> : null}</Txt></View></View>
      {i.title && !mem ? <Txt kind="label">{i.title}</Txt> : null}
      {i.detail ? <Detail text={i.detail} mono={i.kind === 'computer'} whole={whole} /> : null}
      {hasArgs && <Args args={i.args!} whole={whole} />}
      <MoreButton whole={whole} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}><Icon name={safe ? 'undo' : 'alert'} size={16} color={safe ? c.muted : c.amber} /><Txt kind="small" tone="muted" style={{ flex: 1 }}>{i.cut ? L('Part of this request is not shown here. Look at it on your computer before you allow it.', 'คำขอนี้แสดงที่นี่ได้ไม่ครบ ดูที่คอมก่อนอนุญาต') : mem ? L('Used in Chat, Code and OpenDex. You can remove it later in Memory.', 'ใช้ในแชต Code และ OpenDex ลบได้ภายหลังในหน้าความจำ') : safe ? L('Only reads. Nothing is changed.', 'อ่านอย่างเดียว ไม่มีอะไรเปลี่ยน') : L('May not be undone.', 'อาจย้อนกลับไม่ได้')}{i.expires ? ' ' + L(`Expires in ${until(i.expires)}.`, `หมดอายุในอีก ${until(i.expires)}`) : ''}</Txt></View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {i.deny && <Button title={mem ? L('No', 'ไม่ต้อง') : i.kind === 'plan' || i.kind === 'cap' ? L('Drop it', 'ไม่ทำแล้ว') : L('Do not allow', 'ไม่อนุญาต')} busy={busy === 'no'} disabled={!!busy} onPress={() => void go(false)} style={{ flex: 1 }} testID={mem ? 'forget' : 'deny'} />}
        {i.allow && whole.hidden ? <Button main title={L('Show everything', 'ดูทั้งหมด')} onPress={whole.show} style={{ flex: 1 }} testID="see-first" /> : i.allow ? <Button main title={mem ? L('Remember', 'จำไว้') : L('Allow once', 'อนุญาตครั้งนี้')} busy={busy === 'yes'} disabled={!!busy} onPress={() => void go(true)} style={{ flex: 1 }} testID={mem ? 'remember' : 'allow'} /> : <Button main title={L('Open it', 'เปิดดู')} onPress={() => openWeb(i.url, i.from)} style={{ flex: 1 }} testID="open" />}
      </View>
    </View>
  );
}
const s = StyleSheet.create({ head: { marginTop: 22, marginBottom: 8 }, card: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 12 }, icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, job: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 60 } });
