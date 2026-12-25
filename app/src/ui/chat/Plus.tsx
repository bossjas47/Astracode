import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Conversation } from '@/core/chat';
import type { PictureSize } from '@/core/marks';
import { imageModel } from '@/core/models';
import { L, time, useLang } from '@/i18n';
import { Button, Line, Press, Row, Txt } from '../bits';
import type { IconName } from '../Icon';
import { kyber } from '../kyber';
import { openSheet, Pop, show, toast } from '../overlay';
import { camera, chooseFiles, MAX_PICTURES, photos, readFile } from '../pick';
import { prefs } from '../prefs';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { openWeb } from '../web';
import type { ComposerRef } from './Composer';
import { openExport } from './Export';

/** เมนู + : รูป กล้อง ไฟล์ แล้วเครื่องมือ · รายการเดียวกับเว็บ */
export const openPlus = (box: ComposerRef, dock: number) => { show((close, closing) => <Plus box={box} dock={dock} close={close} closing={closing} />); };
function Plus({ box, dock, close, closing }: { box: ComposerRef; dock: number; close: () => void; closing: boolean }) {
  useLang();
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets(), { me, site, conv } = kyber.snapshot(), [more, set] = useState(false), sees = !!kyber.model().vision, id = conv?.snapshot().id;
  const row = (icon: IconName, title: string, f: () => void, o: { on?: boolean; testID?: string } = {}) => <Row key={title} icon={icon} title={title} lines={1} on={o.on} testID={o.testID} onPress={() => { close(); setTimeout(f, 220); }} />; // รอแผ่นปิดก่อน ไม่งั้นตัวเลือกรูปของระบบเปิดซ้อน
  const pictures = (f: () => void) => () => sees ? f() : toast(L('This model cannot read pictures. Choose another model first.', 'โมเดลนี้อ่านรูปไม่ได้ เลือกโมเดลอื่นก่อน'), true);
  return (
    <Pop close={close} closing={closing} at={{ left: Math.max(8 + inset.left, (width - 760) / 2 + 8), bottom: dock + 8 }} width={Math.min(268, width - 60)}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: height - dock - inset.top - 20 }} contentContainerStyle={{ padding: 6 }}>
        {more ? <>
          {row('right', L('Back', 'กลับ'), () => openPlus(box, dock))}
          <Line style={s.line} />
          {row('expand', L('Upscale image', 'ขยายภาพให้คม'), () => openWeb('/chat', L('Upscale image', 'ขยายภาพให้คม'), 'upscale'))}
          {row('book', 'Prompt library', () => openPrompts(t => box.put(t, true)))}
          {row('sparkles', 'Skills', () => openWeb('/chat?open=skills', 'Skills'))}
          {row('mic', L('Meeting notes', 'AI ประชุม'), () => openWeb('/meetings', L('Meeting notes', 'AI ประชุม')))}
          {me?.plan.artifacts ? row('clock', L('Scheduled tasks', 'งานตามเวลา'), () => openWeb('/chat?open=sched', L('Scheduled tasks', 'งานตามเวลา'))) : null}
          {id ? row('download', L('Export chat', 'ส่งออกแชต'), () => openExport(conv!), { testID: 'plus-export' }) : null}
        </> : <>
          {row('camera', L('Camera', 'กล้อง'), pictures(() => void box.attach(camera)), { testID: 'plus-camera' })}
          {row('image', L('Photos', 'รูปภาพ'), pictures(() => void box.attach(() => photos(MAX_PICTURES))), { testID: 'plus-photos' })}
          {row('clip', L('Files', 'ไฟล์'), () => { void chooseFiles().then(list => list.forEach(f => void box.attach(async () => [await readFile(f)]))); }, { testID: 'plus-files' })}
          <Line style={s.line} />
          {site.search ? row('globe', L('Web search', 'ค้นเว็บ'), () => prefs.set('search', !prefs.get('search')), { on: !!prefs.get('search'), testID: 'plus-search' }) : null}
          {site.search ? row('deep', 'Deep research', () => openResearch(box.text()), { testID: 'plus-research' }) : null}
          {me && (imageModel(me) || site.image) ? row('brush', L('Create image', 'สร้างภาพ'), () => { const m = imageModel(me); if (m) { kyber.picture(true, m.id); toast(L('Describe the picture and send.', 'พิมพ์สิ่งที่อยากได้แล้วกดส่ง')); box.focus(); } else openPaint(conv, box.text()); }) : null}
          {row('plug', 'Connectors', openConnectors, { testID: 'plus-connectors' })}
          <Row icon="more" title={L('More', 'เพิ่มเติม')} onPress={() => set(true)} testID="plus-more" right={null} />
        </>}
      </ScrollView>
    </Pop>
  );
}

/** ไม่มีโมเดลสร้างภาพในแพลน: ใช้ตัวสร้างรูปของระบบ (คิดลิมิตตามปกติ) */
const openPaint = (conv: Conversation | null, text: string) => { openSheet(L('Create image', 'สร้างภาพ'), close => <Paint text={text} go={t => { close(); void conv?.paint(t, { size: prefs.get('size') }); }} />); };
function Paint({ text, go }: { text: string; go: (t: string) => void }) {
  const { c } = useTheme(), [t, set] = useState(text);
  return <View style={{ gap: 12 }}><TextInput autoFocus value={t} onChangeText={set} multiline maxLength={2000} placeholder={L('Describe the picture you want', 'อธิบายรูปที่อยากได้')} placeholderTextColor={c.muted} accessibilityLabel={L('Describe the picture you want', 'อธิบายรูปที่อยากได้')} testID="paint-text" style={[s.area, { color: c.ink, backgroundColor: c.fill }]} /><Sizes /><Button main title={L('Create', 'สร้าง')} disabled={!t.trim()} onPress={() => go(t.trim())} testID="paint-go" /></View>;
}
const SIZE: Record<PictureSize, () => string> = { sq: () => L('Square', 'จัตุรัส'), land: () => L('Wide', 'แนวนอน'), port: () => L('Tall', 'แนวตั้ง') };
/** สัดส่วนรูป */
export function Sizes() {
  const { c } = useTheme(), now = usePref('size') ?? 'sq';
  return <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">{(Object.keys(SIZE) as PictureSize[]).map(k => <Press key={k} label={SIZE[k]()} accessibilityRole="radio" state={{ checked: now === k }} testID={'size-' + k} onPress={() => { prefs.set('size', k); kyber.snapshot().conv?.use(kyber.choice()); }} style={[s.size, { backgroundColor: now === k ? c.pill : c.fill, borderColor: now === k ? c.accent : 'transparent' }]}><View style={{ width: k === 'port' ? 14 : k === 'land' ? 24 : 18, height: k === 'port' ? 22 : k === 'land' ? 15 : 18, borderRadius: 3, borderWidth: 1.6, borderColor: c.ink }} /><Txt kind="small" maxFontSizeMultiplier={1.3}>{SIZE[k]()}</Txt></Press>)}</View>;
}

type Skill = { id: number; user_id: number; name: string; content: string; as_text: number };
const openPrompts = (use: (t: string) => void) => openSheet('Prompt library', close => <Prompts use={t => { close(); use(t); }} />, { tall: true });
/** คำสั่งที่บันทึกไว้เองบนเว็บหรือในแอป (Skill แบบข้อความ) */
function Prompts({ use }: { use: (t: string) => void }) {
  const [list, set] = useState<Skill[] | null>(null);
  useEffect(() => { kyber.api<Skill[]>('/api/skills').then(v => set(v.filter(x => x.as_text && x.user_id)), () => set([])); }, []);
  if (!list) return <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt>;
  return <View>{list.length ? list.map(p => <Row key={p.id} icon="book" title={p.name} note={p.content.slice(0, 90)} onPress={() => use(p.content)} />) : <Txt tone="body">{L('No saved prompts yet. Save them in the prompt library on the website and they show up here.', 'ยังไม่มีคำสั่งที่บันทึกไว้ บันทึกในคลัง Prompt บนเว็บแล้วจะขึ้นที่นี่')}</Txt>}</View>;
}

/** แอปที่เชื่อมไว้: เปิดปิดในเครื่องนี้ · เพิ่มหรือแก้สิทธิ์ทำในหน้าเว็บ */
type Server = { id: number; name: string; enabled: boolean; host: string; status: string };
export const openConnectors = () => { openSheet('Connectors', close => <Connectors close={close} />); };
function Connectors({ close }: { close: () => void }) {
  const { c } = useTheme(), [list, set] = useState<Server[] | null>(null), [off, setOff] = useState(prefs.get('mcpOff') ?? []);
  useEffect(() => { kyber.api<{ mine: Server[] }>('/api/connectors').then(v => set(v.mine.filter(x => x.enabled)), () => set([])); }, []);
  const flip = (id: number) => { const next = off.includes(id) ? off.filter(x => x !== id) : [...off, id]; setOff(next); prefs.set('mcpOff', next); kyber.snapshot().conv?.use(kyber.choice()); };
  return (
    <View style={{ gap: 6 }}>
      {!list ? <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt> : list.length ? list.map(x => <View key={x.id} style={s.conn}><View style={{ flex: 1 }}><Txt kind="label">{x.name}</Txt>{x.status === 'error' ? <Txt kind="small" tone="red">{L('Needs to be connected again', 'ต้องเชื่อมต่อใหม่')}</Txt> : null}</View><Switch value={!off.includes(x.id)} onValueChange={() => flip(x.id)} accessibilityLabel={x.name} trackColor={{ true: c.accent, false: c.fill2 }} thumbColor={c.dark ? '#f7f5ef' : '#fff'} /></View>) : <Txt tone="body">{L('No apps are connected. Connect Google, Notion, GitHub and others, and the AI can use them in every chat.', 'ยังไม่ได้เชื่อมต่อบริการไหน เชื่อม Google, Notion, GitHub ฯลฯ แล้ว AI ใช้ได้ทุกแชต')}</Txt>}
      <Button title={list?.length ? L('Manage connectors', 'จัดการ Connectors') : L('Choose connectors', 'เลือก Connectors')} icon="plug" style={{ marginTop: 10 }} onPress={() => { close(); openWeb('/chat?open=connectors', 'Connectors'); }} />
    </View>
  );
}

/** Deep research: สั่งแล้วปิดแอปได้ รายงานมาเป็นแชตใหม่ */
type Job = { id: number; status: string; prompt: string; created_at: number; chat_id: number | null };
export const openResearch = (text = '') => { openSheet('Deep research', close => <Research text={text} close={close} />); };
function Research({ text, close }: { text: string; close: () => void }) {
  const { c } = useTheme(), [q, set] = useState(text), [jobs, setJobs] = useState<Job[]>([]), [busy, wait] = useState(false), [asks, setAsks] = useState<{ q: string; options: string[] }[] | null>(null), [picked, pick] = useState<Record<number, string>>({}), paid = kyber.snapshot().me?.plan.paid;
  useEffect(() => { kyber.api<Job[]>('/api/agent?research=1').then(v => setJobs(Array.isArray(v) ? v : []), () => {}); }, []);
  const word = (st: string) => ({ queued: L('Waiting', 'รอคิว'), running: L('Researching', 'กำลังค้นและเขียน'), stopping: L('Stopping', 'กำลังหยุด'), done: L('Done', 'เสร็จแล้ว'), stopped: L('Stopped', 'หยุดแล้ว'), limit: L('Stopped by your limit', 'หยุดเพราะลิมิต'), failed: L('Failed', 'ไม่สำเร็จ') })[st] ?? st;
  const live = jobs.find(j => ['queued', 'running', 'stopping'].includes(j.status));
  const start = async (prompt: string) => {
    wait(true);
    try { await kyber.api('/api/agent', { body: { model_id: kyber.choice().model, prompt: prompt.slice(0, 4000), research: true, effort: kyber.choice().effort ?? '' } }); close(); toast(L('Started. You can close the app. The report comes as a new chat.', 'เริ่มค้นคว้าแล้ว ปิดแอปได้ รายงานจะขึ้นเป็นแชตใหม่')); } catch (e) { toast((e as Error).message, true); wait(false); }
  };
  const begin = async () => { // ถามสั้น ๆ ก่อนงานใหญ่ เหมือนเว็บ · ไม่มีอะไรต้องถาม = เริ่มเลย
    if (q.trim().length < 10) return toast(L('Describe what you want to know in a little more detail.', 'อธิบายสิ่งที่อยากรู้ให้ละเอียดขึ้นอีกหน่อย'), true);
    wait(true);
    const r = prefs.get('clarify') === false ? null : await kyber.api<{ questions?: { q: string; options: string[] }[] }>('/api/clarify', { body: { kind: 'research', text: q.trim(), project_id: null } }).catch(() => null);
    if (r?.questions?.length) { setAsks(r.questions); pick(Object.fromEntries(r.questions.map((x, i) => [i, x.options[0] ?? '']))); wait(false); return; }
    void start(q.trim());
  };
  if (!paid) return <View style={{ gap: 12 }}><Txt>{L('Deep research comes with the paid plans.', 'Deep research ใช้ได้กับแพลนที่ชำระเงิน')}</Txt><Button main title={L('See plans', 'ดูแพลน')} onPress={() => { close(); openWeb('/plans', L('Plans', 'แพลน')); }} /></View>;
  if (asks) return (
    <View style={{ gap: 12 }}>
      <Txt kind="small" tone="muted">{L('It works on its own after this and cannot ask you later.', 'เริ่มแล้วจะทำเองจนจบ ถามคุณกลางทางไม่ได้')}</Txt>
      {asks.map((a, i) => <View key={i}><Txt kind="name">{a.q}</Txt>{a.options.map((o, k) => <Row key={o} title={o} note={k ? undefined : L('Suggested', 'แนะนำ')} on={picked[i] === o} onPress={() => pick(p => ({ ...p, [i]: o }))} />)}</View>)}
      <Button main busy={busy} title={L('Start', 'เริ่มงาน')} onPress={() => void start(`${q.trim()}\n\n[คำตอบก่อนเริ่มงาน]\n${asks.map((a, i) => `- ${a.q}: ${picked[i]}`).join('\n')}`)} /><Button quiet title={L('Skip, start as written', 'ข้าม เริ่มตามที่พิมพ์')} onPress={() => void start(q.trim())} />
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      {live ? <View style={[s.job, { backgroundColor: c.fill }]}><Txt kind="name">{word(live.status)}</Txt><Txt kind="small" tone="muted" numberOfLines={3}>{live.prompt}</Txt><Button title={L('Stop', 'หยุด')} icon="stop" onPress={() => { kyber.api(`/api/agent/${live.id}/stop`, { method: 'POST' }).then(() => { toast(L('Stopping', 'สั่งหยุดแล้ว')); close(); }, e => toast((e as Error).message, true)); }} /></View> : <>
        <TextInput value={q} onChangeText={set} multiline maxLength={4000} placeholder={L('What do you want to know? For example: compare electric cars under 1 million baht in Thailand this year', 'อยากรู้เรื่องอะไร เช่น เปรียบเทียบรถยนต์ไฟฟ้าราคาไม่เกิน 1 ล้านในไทยปีนี้')} placeholderTextColor={c.muted} accessibilityLabel={L('What do you want to know?', 'อยากรู้เรื่องอะไร')} style={[s.area, { color: c.ink, backgroundColor: c.fill }]} />
        <Txt kind="small" tone="muted">{L('Several AIs search different parts at the same time and write one report with sources. It uses your limit as usual.', 'หลาย AI ค้นหลายหัวข้อพร้อมกัน แล้วเขียนรายงานเดียวพร้อมแหล่งอ้างอิง ใช้ลิมิตตามจริง')}</Txt>
        <Button main busy={busy} title={L('Start research', 'เริ่มค้นคว้า')} onPress={() => void begin()} testID="research-go" />
      </>}
      {jobs.filter(j => j !== live).slice(0, 5).map(j => <Row key={j.id} title={j.prompt.slice(0, 90)} note={`${word(j.status)} · ${time(j.created_at)}`} onPress={j.chat_id ? () => { close(); kyber.open(j.chat_id); } : undefined} />)}
    </View>
  );
}
const s = StyleSheet.create({ line: { marginVertical: 6, marginHorizontal: 12 }, conn: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 4 }, area: { minHeight: 120, borderRadius: 18, padding: 16, fontFamily: 'KyberSans-Regular', fontSize: 16, lineHeight: 26, textAlignVertical: 'top' }, job: { borderRadius: 18, padding: 16, gap: 8 }, size: { flex: 1, minHeight: 64, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 6 } });
