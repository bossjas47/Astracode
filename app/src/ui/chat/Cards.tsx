import { memo, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, View } from 'react-native';
import type { Message, Task } from '@/core/chat';
import { imageSource } from '@/core/images';
import { optionOf, type Ask, type Card, type MemNote, type SourceRow, type TaskResult } from '@/core/marks';
import { baht, L } from '@/i18n';
import { Button, Press, Txt } from '../bits';
import { Icon, type IconName } from '../Icon';
import { Logo, Logos } from '../Logo';
import { kyber, useKyber } from '../kyber';
import { bad } from '../load';
import { Markdown } from '../Markdown';
import { openSheet, toast } from '../overlay';
import { saveRemote } from '../save';
import { session } from '../session';
import { useTheme } from '../theme';
import { openWeb } from '../web';
import { Busy } from './Busy';
import { openPicture } from './Picture';
import { Args, MoreButton, useWhole } from './Whole';
import { QuizCard } from './Quiz';
import { ToolCard } from './Tool';


const send = (text: string) => { void kyber.snapshot().conv?.tell(text, kyber.choice()); };

function Tile({ icon, title, note, onPress, busy, tone, testID }: { icon: IconName; title: string; note: string; onPress?: () => void; busy?: boolean; tone?: string; testID?: string }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} disabled={!onPress} testID={testID} label={`${title}. ${note}`} style={[s.tile, { backgroundColor: c.solid, borderColor: c.line, opacity: 1 }]}>
      <View style={[s.tileIcon, { backgroundColor: c.fill }]}>{busy ? <Busy /> : <Icon name={icon} size={19} color={tone} />}</View>
      <View style={{ flex: 1, minWidth: 0 }}><Txt kind="label" numberOfLines={2}>{title}</Txt><Txt kind="small" tone="muted" numberOfLines={2}>{note}</Txt></View>
      {onPress && <Icon name="right" size={16} color={c.muted} />}
    </Press>
  );
}

// ---------- งานเบื้องหลัง ----------
export const taskWord = (st: string) => ({ queued: L('Waiting', 'รอคิว'), running: L('Working', 'กำลังทำ'), done: L('Done', 'เสร็จแล้ว'), failed: L('Failed', 'ไม่สำเร็จ'), stopped: L('Stopped', 'หยุดแล้ว') })[st] ?? L('Background task', 'งานเบื้องหลัง');
const taskIcon = (st: string): IconName => ({ queued: 'clock', done: 'check', failed: 'alert', stopped: 'stop' } as Record<string, IconName>)[st] ?? 'layers';
const clock = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), p = (n: number) => String(n).padStart(2, '0'); return `${h ? h + ':' + p(m) : m}:${p(sec % 60)}`; };
const doing = (t: Task) => { const d = t.step?.doing; return d === 'w' ? L('Writing the result', 'กำลังเขียนผล') : d === 't' ? L('Thinking', 'กำลังคิด') : d || t.step?.steps?.at(-1)?.t || ''; };
const useTasks = () => { const { conv } = useKyber(), [, d] = useState(0); useEffect(() => conv?.subscribe(() => d(x => x + 1)), [conv]); return conv?.snapshot().tasks ?? []; };
function TaskTile({ id, title }: { id: number; title: string }) {
  const t = useTasks().find(x => x.id === id), st = t?.status ?? 'queued';
  return <Tile icon={taskIcon(st)} busy={st === 'running'} title={title} note={taskWord(st) + (t && doing(t) && st === 'running' ? ' · ' + doing(t) : '')} onPress={() => openTasks(id)} testID={'task-' + id} />;
}
type Media = { kind: 'video' | 'image' | 'model'; status: string; error?: string | null; tris?: number; kb?: number; charged?: number; /** ชื่อโมเดล ความยาว และนาทีที่ใช้ตามปกติ ของงานจากหน้าวิดีโอและรูป */ name?: string; duration?: number; res?: string; mins?: number; src?: string };
/** วิดีโอ รูป หรือโมเดล 3 มิติที่ AI สั่งสร้าง: ถามเซิร์ฟเวอร์ทุก 8 วินาทีจนเสร็จ (เหมือนเว็บ) แล้วเปิดดูหรือบันทึกในหน้าเว็บ */
function MediaTile({ id, web }: { id: number; web: string }) {
  const [v, set] = useState<Media | null>(null), over = v?.status === 'done' || v?.status === 'failed';
  useEffect(() => {
    if (over) return; let live = true, t: ReturnType<typeof setTimeout>;
    const ask = (): void => { void kyber.api<Media>('/api/videos/' + id).then(r => { if (live) set(r); }, () => {}).then(() => { if (live) t = setTimeout(ask, 8000); }); };
    ask(); return () => { live = false; clearTimeout(t); };
  }, [id, over]);
  const k = v?.kind ?? 'video', title = k === 'model' ? L('3D model', 'โมเดล 3 มิติ') : k === 'image' ? L('Picture', 'รูป') : L('Video', 'วิดีโอ');
  const ready = k === 'model' ? [v?.tris && `${v.tris.toLocaleString('en-US')} ${L('triangles', 'สามเหลี่ยม')}`, v?.kb && `${v.kb.toLocaleString('en-US')} KB`, v?.charged != null && baht(v.charged), L('open to download the .glb file', 'เปิดเพื่อดาวน์โหลดไฟล์ .glb')].filter(Boolean).join(' · ') : L('Open to watch', 'เปิดเพื่อดู');
  const facts = v?.name ? [v.name, k === 'video' && v.duration ? L(`${v.duration} s`, `${v.duration} วินาที`) : '', v.res].filter(Boolean).join(' · ') : '';
  const given = v?.src === 'plan' ? L('Your limit was given back.', 'คืนลิมิตแล้ว') : v?.src === 'gift' ? L('The free clip was given back.', 'คืนคลิปแถมแล้ว') : L('The money was given back.', 'คืนเงินแล้ว');
  const note = !v || v.status === 'done' ? [facts, ready].filter(Boolean).join(' · ') : v.status === 'failed' ? L('It could not be made. ', 'สร้างไม่สำเร็จ ') + given : v.mins ? L(`Being made, usually about ${v.mins} min`, `กำลังสร้าง ปกติราว ${v.mins} นาที`) : k === 'model' ? L('Being made, about 1 to 3 minutes', 'กำลังสร้าง ประมาณ 1–3 นาที') : k === 'image' ? L('Being made, under a minute', 'กำลังสร้าง ไม่ถึงนาที') : L('Being made, about 1 to 5 minutes', 'กำลังสร้าง ประมาณ 1–5 นาที');
  return <Tile icon={v?.status === 'failed' ? 'alert' : k === 'model' ? 'cube' : k === 'image' ? 'image' : 'play'} busy={!!v && !over} title={title} note={note} onPress={() => openWeb(web, title)} testID={'media-' + id} />;
}
/** ไฟล์ที่ทำเสร็จแล้ว (ฟอร์มที่กรอก ใบเสนอราคา รูปสินค้า สไลด์): ภาพตัวอย่างกับปุ่มดาวน์โหลด */
function Made({ id, title, pic }: { id: string; title: string; pic: string }) {
  const { c } = useTheme(), [busy, wait] = useState(false), [ratio, set] = useState(0), [gone, lose] = useState(false), kind = ext(title), icon: IconName = /^(png|jpe?g|webp)$/.test(kind) ? 'image' : kind === 'zip' ? 'folder' : 'filetext';
  const get = () => { wait(true); saveRemote(title, `/api/zipref/${id}/raw`).catch(bad).finally(() => wait(false)); };
  return (
    <View testID={'made-' + id} style={[s.made, { backgroundColor: c.solid, borderColor: c.line }]}>
      {pic && !gone ? <Press label={L('See it larger', 'ดูภาพใหญ่')} onPress={() => openPicture(pic, title)} testID="made-picture" style={{ backgroundColor: '#fff' }}><Image source={imageSource(pic, session.token)} onLoad={e => { const z = e.nativeEvent.source; if (z?.width) set(z.height / z.width); }} onError={() => lose(true)} resizeMode="cover" style={{ width: '100%', height: ratio ? undefined : 180, aspectRatio: ratio ? Math.max(1 / ratio, 0.9) : undefined }} /></Press> : null}
      <Press disabled={busy} plain label={L(`Download ${title}`, `ดาวน์โหลด ${title}`)} onPress={get} testID="made-get" style={s.madeRow}><View style={[s.tileIcon, { backgroundColor: c.fill }]}><Icon name={icon} size={19} /></View><View style={{ flex: 1, minWidth: 0 }}><Txt kind="label" numberOfLines={2}>{title}</Txt><Txt kind="small" tone="muted">{KIND[kind] ?? L('File', 'ไฟล์')} · {L('Ready', 'ทำเสร็จแล้ว')}</Txt></View><View style={[s.get, { backgroundColor: c.ink }]}>{busy ? <ActivityIndicator size="small" color={c.onInk} /> : <Icon name="download" size={19} color={c.onInk} />}</View></Press>
    </View>
  );
}
/** แถวเหนือช่องพิมพ์: มีงานเบื้องหลังทำอยู่กี่งาน */
export function TasksLine({ tasks }: { tasks: Task[] }) {
  const { c } = useTheme(), live = tasks.filter(t => t.status === 'queued' || t.status === 'running'), run = live.find(t => t.status === 'running');
  if (!live.length) return null;
  return <Press onPress={() => openTasks()} testID="tasks-line" label={L(`${live.length} background tasks`, `งานเบื้องหลัง ${live.length} งาน`)} style={[s.line, { backgroundColor: c.solid, borderColor: c.line }]}><Busy /><Txt kind="small" style={{ fontFamily: 'KyberSans-SemiBold' }}>{L(`${live.length} background ${live.length > 1 ? 'tasks' : 'task'}`, `งานเบื้องหลัง ${live.length} งาน`)}</Txt><Txt kind="small" tone="muted" numberOfLines={1} style={{ flex: 1 }}>{run ? doing(run) || run.title : ''}</Txt><Icon name="right" size={15} color={c.muted} /></Press>;
}
export const openTasks = (id?: number) => openSheet(L('Background work', 'งานเบื้องหลัง'), () => <Tasks at={id} />, { tall: true });
function Tasks({ at }: { at?: number }) {
  const { conv } = useKyber(), list = useTasks(), { c } = useTheme(), [open, set] = useState<number | null>(at ?? null), [full, setFull] = useState<Record<number, string>>({}), [arm, setArm] = useState<number | null>(null);
  useEffect(() => { if (open && !full[open] && list.find(t => t.id === open && t.status === 'done')) kyber.api<{ result: string }>('/api/tasks/' + open).then(r => setFull(f => ({ ...f, [open]: r.result || L('This task has no written result.', 'งานนี้ไม่มีผลเป็นข้อความ') })), bad); }, [open, list]);
  if (!list.length) return <Txt tone="muted">{L('No background work in this chat.', 'แชตนี้ไม่มีงานเบื้องหลัง')}</Txt>;
  return <View style={{ gap: 10 }}>{[...list].reverse().map(t => {
    const live = t.status === 'queued' || t.status === 'running', sec = Math.round(((t.finished_at || Date.now()) - (t.started_at || t.created_at)) / 1000);
    return (
      <View key={t.id} style={[s.card, { backgroundColor: c.fill }]}>
        <Press onPress={() => set(open === t.id ? null : t.id)} label={`${t.title}. ${taskWord(t.status)}`} state={{ expanded: open === t.id }} style={s.taskHead}>{t.status === 'running' ? <Busy /> : <Icon name={taskIcon(t.status)} size={18} color={t.status === 'failed' ? c.red : c.quiet} />}<View style={{ flex: 1 }}><Txt kind="label">{t.title}</Txt><Txt kind="small" tone="muted">{taskWord(t.status)} · {clock(Math.max(0, sec))}{t.cost ? ' · ' + baht(t.cost) : ''}</Txt></View><Icon name="down" size={16} color={c.muted} /></Press>
        {open === t.id && <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 8 }}>
          {t.error ? <Txt kind="small" tone="red">{t.error}</Txt> : null}
          {(t.step?.todo ?? []).map((x, i) => <Todo key={i} text={x.content} state={x.status} />)}
          {live && (t.step?.steps ?? []).slice(-6).map((x, i) => <Txt key={i} kind="small" tone={x.ok ? 'body' : 'red'}>{x.t}</Txt>)}
          {!live && full[t.id] ? <Markdown text={full[t.id]!} /> : null}
          {live && <Button title={arm === t.id ? L('Tap again to stop', 'แตะอีกครั้งเพื่อหยุด') : L('Stop this task', 'หยุดงานนี้')} icon="stop" danger={arm === t.id} onPress={() => { if (arm !== t.id) { setArm(t.id); setTimeout(() => setArm(null), 4000); return; } setArm(null); conv?.stopTask(t.id).catch(bad); }} />}
        </View>}
      </View>
    );
  })}</View>;
}
/** ผลงานเบื้องหลังที่กลับเข้าแชต: งานละแถว แตะเพื่ออ่าน */
export function Results({ tasks }: { tasks: TaskResult[] }) {
  const { c } = useTheme(), [open, set] = useState<number | null>(null);
  return <View style={{ gap: 8, marginVertical: 8 }}>{tasks.map(t => (
    <View key={t.id} style={[s.card, { backgroundColor: c.fill }]}>
      <Press onPress={() => set(open === t.id ? null : t.id)} label={`${t.title}. ${taskWord(t.status)}`} state={{ expanded: open === t.id }} style={s.taskHead}><Icon name={taskIcon(t.status)} size={18} color={t.status === 'failed' ? c.red : c.green} /><View style={{ flex: 1 }}><Txt kind="label">{t.title}</Txt><Txt kind="small" tone="muted">{taskWord(t.status)}{t.secs ? ' · ' + clock(t.secs) : ''}</Txt></View><Icon name="down" size={16} color={c.muted} /></Press>
      {open === t.id && <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>{t.error ? <Txt kind="small" tone="red">{t.error}</Txt> : null}{t.files ? <Txt kind="small" tone="muted">{t.files}</Txt> : null}<Markdown text={t.text || L('This task has no written result.', 'งานนี้ไม่มีผลเป็นข้อความ')} />{t.cut && <Button title={L('Read the full result', 'อ่านฉบับเต็ม')} onPress={() => openTasks(t.id)} />}</View>}
    </View>))}</View>;
}
export function Todo({ text, state }: { text: string; state: string }) {
  const { c } = useTheme(), done = state === 'completed';
  return <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }} accessible accessibilityLabel={`${text}. ${done ? L('Done', 'เสร็จแล้ว') : state === 'in_progress' ? L('Working', 'กำลังทำ') : L('Not started', 'ยังไม่เริ่ม')}`}><View style={{ width: 20, paddingTop: 3, alignItems: 'center' }}>{done ? <Icon name="check" size={16} color={c.green} /> : state === 'in_progress' ? <Busy size={15} /> : <View style={{ width: 9, height: 9, borderRadius: 2, borderWidth: 1.5, borderColor: c.muted, marginTop: 5 }} />}</View><Txt kind="small" tone={done ? 'muted' : 'body'} style={{ flex: 1 }}>{text}</Txt></View>;
}

// ---------- คำขออนุญาตในแชต ----------
type Approval = { status: string; server?: string; tool?: string; args?: Record<string, unknown>; why?: { k: string; from: string; th: string } };
const known = new Map<number, Approval>();
function Approve({ id, label }: { id: number; label: string }) {
  const { c } = useTheme(), whole = useWhole(), { conv } = useKyber(), [v, set] = useState<Approval>(known.get(id) ?? { status: 'loading' }), [sent, setSent] = useState(false), keep = (a: Approval) => { known.set(id, a); set(a); };
  const look = () => kyber.api<Approval>('/api/connectors/approve/' + id).then(keep, e => { if ((e as { status?: number }).status === 404) keep({ status: 'gone' }); else set({ status: 'unread' }); });
  useEffect(() => { if (!known.has(id) || known.get(id)!.status === 'pending') look(); }, [id]);
  const go = (d: 'once' | 'always' | 'deny') => { setSent(true); conv?.decide(id, d, kyber.choice()).then(r => { keep({ ...v, status: r.status }); void kyber.inbox?.refresh(); }, e => { known.delete(id); setSent(false); bad(e); void look(); }); };
  const word = ({ loading: L('Loading…', 'กำลังโหลด…'), running: L('Working…', 'กำลังทำ…'), done: L('Allowed. The result went back to the AI', 'อนุญาตแล้ว ส่งผลให้ AI แล้ว'), denied: L('Not allowed', 'ไม่อนุญาต'), failed: L('It did not work', 'ทำไม่สำเร็จ'), expired: L('This request has expired', 'หมดเวลาแล้ว'), gone: L('This request is no longer there', 'คำขอนี้ไม่มีแล้ว') } as Record<string, string>)[v.status] ?? v.status;
  return (
    <View style={[s.card, { backgroundColor: c.solid, borderColor: v.status === 'pending' ? c.accent : c.line, borderWidth: 1, padding: 16, gap: 10 }]} testID={'approve-' + id}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="hand" size={20} color={v.status === 'pending' ? c.accentText : c.muted} /><Txt kind="name" style={{ flex: 1 }}>{L('The AI asks to use ', 'AI ขอใช้ ') + (v.tool ? [v.server, v.tool].filter(Boolean).join(' · ') : label)}</Txt></View>
      {v.status === 'pending' ? <>
        {v.why && <Txt kind="small">{v.why.k === 'to' ? L(`The address ${v.why.from} comes from a text somebody else wrote, not from you. Check it before you allow this.`, `ปลายทาง ${v.why.th} มาจากข้อความที่คนอื่นเขียน คุณไม่ได้พิมพ์เอง ตรวจก่อนอนุญาต`) : L(`The AI read a text from ${v.why.from} that gives orders to an AI, so Kyber asks again. Check the details before you allow this.`, `AI อ่านข้อความจาก ${v.why.th} ที่มีคำสั่งถึง AI แฝงอยู่ Kyber จึงถามอีกครั้ง ตรวจรายละเอียดก่อนอนุญาต`)}</Txt>}
        <Args args={v.args ?? {}} whole={whole} /><MoreButton whole={whole} />
        <View style={{ flexDirection: 'row', gap: 10 }}><Button title={L('Do not allow', 'ไม่อนุญาต')} disabled={sent} onPress={() => go('deny')} style={{ flex: 1 }} testID="approve-deny" />{whole.hidden ? <Button main title={L('Show everything', 'ดูทั้งหมด')} onPress={whole.show} style={{ flex: 1 }} testID="approve-see" /> : <Button main title={L('Allow once', 'อนุญาตครั้งนี้')} busy={sent} onPress={() => go('once')} style={{ flex: 1 }} testID="approve-once" />}</View>
        {!whole.hidden && !v.why && <Button quiet title={L('Always allow this tool', 'อนุญาตเครื่องมือนี้เสมอ')} disabled={sent} onPress={() => go('always')} />}
      </> : v.status === 'unread' ? <Button title={L('Could not load. Try again', 'โหลดไม่ได้ ลองใหม่')} icon="refresh" onPress={() => { set({ status: 'loading' }); void look(); }} testID="approve-again" /> : <Txt kind="small" tone="muted">{word}</Txt>}
    </View>
  );
}
const KIND: Record<string, string> = { xlsx: 'Excel', xls: 'Excel', csv: 'CSV', docx: 'Word', pdf: 'PDF', pptx: 'PowerPoint', md: 'Markdown', html: 'HTML', json: 'JSON', zip: 'ZIP', png: 'PNG', jpg: 'JPG' }, ext = (n: string) => n.split('.').pop()?.toLowerCase() ?? '';
export const Cards = memo(function Cards({ m, cards }: { m: Message; cards: Card[] }) {
  const { conv } = useKyber(), chat = conv?.snapshot().id, web = `/chat?id=${chat ?? ''}`;
  return <View style={{ gap: 8, marginVertical: 6 }}>{cards.map((x, i) => {
    if (x.kind === 'task') return <TaskTile key={i} id={x.id} title={x.title} />;
    if (x.kind === 'approve') return <Approve key={i} id={x.id} label={x.label} />;
    if (x.kind === 'tool') return <ToolCard key={i} id={x.id} v={x.v} title={x.title} />;
    if (x.kind === 'art') return <Tile key={i} icon="code" title={x.title} note={`Artifact · v${x.v}`} onPress={() => openWeb('/chat?open=art:' + x.id, x.title)} testID={'art-' + x.id} />;
    if (x.kind === 'file') return <Tile key={i} icon={/xls|csv/.test(ext(x.title)) ? 'layers' : 'filetext'} title={x.title} note={`${KIND[ext(x.title)] ?? L('File', 'ไฟล์')} · v${x.v} · ${L('open, edit or download', 'เปิดดู แก้ หรือดาวน์โหลด')}`} onPress={() => openWeb(web, x.title)} />;
    if (x.kind === 'download') return <Tile key={i} icon="download" title={x.title} note={L('Open it to save the file', 'เปิดเพื่อบันทึกไฟล์')} onPress={() => openWeb(web, x.title)} />;
    if (x.kind === 'python') return <Tile key={i} icon="terminal" title="Python" note={L('Runs on the web page. Open it to see the result', 'รันในหน้าเว็บ เปิดเพื่อดูผล')} onPress={() => openWeb(web, 'Python')} />;
    if (x.kind === 'video') return <MediaTile key={i} id={x.id} web={web} />;
    if (x.kind === 'made') return <Made key={x.id} id={x.id} title={x.title} pic={x.pic} />;
    if (x.kind === 'quiz') return <QuizCard key={x.id} id={x.id} title={x.title} n={x.n} />;
    return <Tile key={i} icon="shield" title={L('Terms to accept first', 'เงื่อนไขที่ต้องยอมรับก่อน')} note={L('Read and answer on the web page', 'อ่านและตอบในหน้าเว็บ')} onPress={() => openWeb(web, 'Kyber')} />;
  })}</View>;
});

// ---------- คำถามของ AI ----------
export function Asks({ asks, active, onType }: { asks: Ask[]; active: boolean; onType: () => void }) {
  const { c } = useTheme(), [picked, pick] = useState<Record<number, string>>({}), all = asks.every((_, i) => picked[i]);
  return (
    <View style={{ gap: 10, marginVertical: 8 }}>
      {asks.map((a, i) => (
        <View key={i} style={[s.card, { backgroundColor: c.solid, borderWidth: 1, borderColor: c.line, padding: 14 }]}>
          <Txt kind="tiny" tone="muted">{active ? L('Needs your answer · pick one', 'รอคำตอบจากคุณ · เลือก 1 ข้อ') : L('Answered', 'ตอบแล้ว')}</Txt>
          <Txt kind="name" style={{ marginVertical: 6 }}>{a.q}</Txt>
          <View accessibilityRole="radiogroup">{a.opts.map(o => { const { label, hint, best } = optionOf(o), on = picked[i] === label; return (
            <Press key={o} disabled={!active} accessibilityRole="radio" state={{ checked: on, selected: on }} label={[label, hint, best ? L('Recommended', 'แนะนำ') : ''].filter(Boolean).join('. ')} onPress={() => pick(p => ({ ...p, [i]: label }))} style={[s.opt, { borderColor: on ? c.ink : 'transparent', backgroundColor: on ? c.fill : 'transparent', opacity: 1 }]}>
              <View style={[s.radio, { borderColor: on ? c.ink : c.muted }]}>{on && <View style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: c.accent }} />}</View>
              <View style={{ flex: 1 }}><Txt kind="label">{label}{best ? <Txt kind="small" tone="accent">{'  ' + L('Recommended', 'แนะนำ')}</Txt> : null}</Txt>{hint ? <Txt kind="small" tone="muted">{hint}</Txt> : null}</View>
            </Press>); })}</View>
        </View>
      ))}
      {active && <><Button main title={L('Send answer', 'ส่งคำตอบ')} disabled={!all} testID="ask-send" onPress={() => send(asks.length === 1 ? picked[0]! : asks.map((a, i) => `${a.q}: ${picked[i]}`).join('\n'))} />
        <View style={{ flexDirection: 'row', gap: 8 }}><Button quiet title={L('Skip', 'ข้าม')} style={{ flex: 1 }} onPress={() => send('Skip this question and use your best judgment.')} /><Button quiet title={L('Type my own', 'พิมพ์เอง')} style={{ flex: 1 }} onPress={onType} /></View></>}
    </View>
  );
}
export function Follow({ follows }: { follows: string[] }) {
  const { c } = useTheme();
  return <View style={{ marginTop: 4, marginBottom: 10 }}>{follows.map(q => <Press key={q} label={q} onPress={() => send(q)} style={[s.follow, { borderColor: c.line }]}><Txt kind="row" tone="body" style={{ flex: 1 }}>{q}</Txt><Icon name="right" size={15} color={c.muted} /></Press>)}</View>;
}

// ---------- แหล่งที่มา: หน้าที่ใช้จริงมาก่อน ----------
export function Sources({ sources }: { sources: SourceRow[] }) {
  const { c } = useTheme(), used = sources.filter(x => x.used), n = used.length || sources.length, hosts = (used.length ? used : sources).map(x => x.host);
  const text = used.length ? L(`${n} ${n === 1 ? 'source' : 'sources'} used`, `อ้างอิง ${n} หน้า`) : L(`${n} pages read`, `เปิดดู ${n} หน้า`);
  return <Press onPress={() => openSheet(L('Sources', 'แหล่งที่มา'), () => <SourceList sources={sources} />)} label={text} testID="sources" style={[s.pill, { backgroundColor: c.solid, borderColor: c.line }]}><Logos hosts={hosts} /><Txt kind="small" tone="body">{text}</Txt><Icon name="right" size={14} color={c.muted} /></Press>;
}
function SourceList({ sources }: { sources: SourceRow[] }) {
  const used = sources.filter(x => x.used), rest = sources.filter(x => !x.used), row = (x: SourceRow) => <Press key={x.n} accessibilityRole="link" label={x.title || x.host} onPress={() => void Linking.openURL(x.url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 48 }}><Logo host={x.host} size={24} /><View style={{ flex: 1 }}><Txt kind="label" numberOfLines={2}>{x.title || x.host}</Txt><Txt kind="tiny" tone="muted" numberOfLines={1}>{`[${x.n}] ${x.host}`}</Txt></View></Press>;
  return <View>{(used.length ? used : rest).map(row)}{used.length > 0 && rest.length > 0 && <><Txt kind="small" tone="muted" style={{ marginTop: 14, marginBottom: 2 }}>{L(`${rest.length} more read, not used in the answer`, `อ่านแล้วแต่ไม่ได้ใช้ในคำตอบ ${rest.length} หน้า`)}</Txt>{rest.map(row)}</>}</View>;
}

// ---------- ความจำใต้คำตอบ ----------
export function Memories({ m, notes }: { m: Message; notes: MemNote[] }) { return <View style={{ gap: 6, marginVertical: 6 }}>{notes.map((n, i) => <Memory key={i} m={m} n={n} />)}</View>; }
const changed = new Map<string, 'undone' | 'saved' | 'back'>();
function Memory({ m, n }: { m: Message; n: MemNote }) {
  const { c } = useTheme(), key = `${m.id}:${n.kind}:${n.id}:${n.text}`, [st, set] = useState(changed.get(key)), [busy, wait] = useState(false), was = n.kind === 'gone' ? m.forgot?.find(f => f.id === n.id) : undefined;
  const done = (v: 'undone' | 'saved' | 'back') => { changed.set(key, v); set(v); }, run = (p: Promise<unknown>, v: 'undone' | 'saved' | 'back') => { wait(true); p.then(() => done(v), bad).finally(() => wait(false)); };
  const text = n.kind === 'saved' ? (st === 'undone' ? L('No longer remembered: ', 'ไม่ได้จำแล้ว: ') : L('Remembered: ', 'จำแล้ว: ')) + n.text : n.kind === 'ask' ? (st === 'saved' ? L('Remembered: ', 'จำแล้ว: ') : L('Remember this? ', 'ให้จำเรื่องนี้ไหม: ')) + n.text : st === 'back' ? L('Remembered again', 'จำไว้เหมือนเดิมแล้ว') : was ? L('Forgotten: ', 'ลืมแล้ว: ') + was.text : L('Removed from memory', 'ลบเรื่องนี้ออกจากความจำแล้ว');
  const act = st ? null : n.kind === 'saved' ? { t: L('Undo', 'ยกเลิก'), f: () => run(kyber.api(`/api/memories/${n.id}/undo`, { body: { text: n.text } }), 'undone') } : n.kind === 'ask' ? { t: L('Remember', 'จำไว้'), f: () => run(kyber.api('/api/memories', { body: { text: n.text, ...(n.id ? { replaces: n.id } : {}) } }), 'saved') } : was ? { t: L('Bring back', 'เอากลับ'), f: () => run(kyber.api('/api/memories', { body: { text: was.text, kind: was.kind } }), 'back') } : null;
  return <View style={[s.mem, { backgroundColor: c.fill }]}><Icon name="bulb" size={17} color={c.muted} /><Txt kind="small" tone="body" style={{ flex: 1 }}>{text}</Txt>{act && <Press onPress={act.f} disabled={busy} label={act.t} testID={'mem-' + n.kind} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }}><Txt kind="small" tone="accent" style={{ fontFamily: 'KyberSans-SemiBold' }}>{act.t}</Txt></Press>}</View>;
}

/** รูปที่ผู้ใช้แนบ (ในเครื่อง หรือที่เซิร์ฟเวอร์เก็บไว้) */
export function Pictures({ list }: { list: string[] }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end', marginBottom: 6 }}>{list.map((u, i) => <Press key={i} label={L('Attached picture. Open', 'รูปที่แนบ เปิดดู')} onPress={() => openPicture(u)} style={{ borderRadius: 16 }}><Image source={imageSource(u, session.token)} style={{ width: list.length === 1 ? 200 : 112, height: list.length === 1 ? 200 : 112, borderRadius: 16 }} /></Press>)}</View>;
}

const s = StyleSheet.create({
  get: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, made: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', maxWidth: 460 }, madeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, padding: 10 }, tile: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 10 }, tileIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }, card: { borderRadius: 20, overflow: 'hidden' }, taskHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 56 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, marginHorizontal: 10, marginBottom: 8 }, args: { borderRadius: 14, padding: 12, gap: 8 }, opt: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 10, minHeight: 48 }, radio: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth }, pill: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', minHeight: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 13, marginVertical: 4 }, mem: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 16, paddingLeft: 12, minHeight: 44 },
});
