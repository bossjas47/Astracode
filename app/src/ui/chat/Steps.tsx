import { memo, useEffect, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { imageSource } from '@/core/images';
import type { Message } from '@/core/chat';
import { hideMarks } from '@/core/marks';
import { workOf } from '@/core/rows';
import { siteOf, sitesOf } from '@/core/sites';
import { money } from '@/core/advisor';
import { allRows, FIELDS, info, kindOf, span, spanOf, summary, thoughtOf, topic, word, type Detail, type Row, type Step } from '@/core/steps';
import { L, lang, useLang } from '@/i18n';
import { Press, Txt } from '../bits';
import { Icon, isIcon, type IconName } from '../Icon';
import { kyber, useKyber } from '../kyber';
import { Logo, Logos, Sites } from '../Logo';
import { Markdown } from '../Markdown';
import { show, Sheet } from '../overlay';
import { useTheme } from '../theme';
import { session } from '../session';
import { Busy } from './Busy';
import { openPicture } from './Picture';

const iconOf = (s: Row): IconName | null => { const n = s.k === 'say' ? '' : kindOf(s as Step).icon; return s.st === 'bad' ? 'alert' : isIcon(n) ? n : null; };

/** นับวินาทีของขั้นที่กำลังทำ */
function Clock({ from }: { from: number }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);
  return <Txt kind="tiny" tone="muted">{span(Date.now() - from, lang())}</Txt>;
}
const StepRow = memo(function StepRow({ m, s, onPress, line = true }: { m: Message; s: Row; onPress?: () => void; line?: boolean }) {
  const { c } = useTheme(), lg = useLang(), run = s.st === 'run', icon = iconOf(s), step = s as Step, W = { ...m, work: m.work };
  const head = s.k === 'say' ? s.q : s.k === 'think' ? (!run && topic(W, step)) || word(step, lg) : word(step, lg), q = s.k === 'say' || s.k === 'think' ? '' : s.q, sub = s.k === 'say' ? '' : s.k === 'think' ? (run ? topic(W, step) : '') : info(step, lg), sites = s.k === 'say' ? [] : sitesOf(step), one = !step.hosts?.length && s.st === 'ok' ? sites[0] : undefined; // เปิดหน้าเดียว = โลโก้แทนไอคอน
  return (
    <Press onPress={onPress} label={[head, q, sub, ...(step.hosts?.length ? sites : [])].filter(Boolean).join(', ')} accessibilityHint={onPress ? L('Shows what the AI asked for and what came back', 'ดูคำสั่งที่ AI ส่งและผลที่ได้') : undefined} disabled={!onPress} style={[st.row, { opacity: 1 }]}>
      <View style={st.mark}>{run ? <Busy /> : one ? <Logo host={one} size={20} /> : icon ? <Icon name={icon} size={18} color={s.st === 'bad' ? c.red : c.quiet} /> : <View style={[st.dot, { backgroundColor: c.muted }]} />}{line && <View style={[st.line, { backgroundColor: c.line }]} />}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt kind="row" numberOfLines={2}>{s.k === 'say' || (s.k === 'think' && !run && !!topic(W, step)) ? head : <Txt kind="row" style={{ fontFamily: 'KyberSans-SemiBold' }}>{head}</Txt>}{q ? <Txt kind="row" tone="body">{'  ' + q}</Txt> : null}</Txt>
        {sub ? <Txt kind="small" tone="muted" numberOfLines={2}>{sub}</Txt> : null}
        {step.hosts?.length && sites.length ? <Sites hosts={sites} /> : null}
      </View>
      {run && m.start ? <Clock from={m.start + s.at} /> : (s.ms ?? 0) >= 950 ? <Txt kind="tiny" tone="muted">{span(s.ms!, lg)}</Txt> : null}
    </Press>
  );
});
/** ไม่มีขั้นไหนทำอยู่: บอกว่ารออะไร */
function Waiting({ m, first }: { m: Message; first: boolean }) {
  const [slow, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => set(true), 25e3); return () => clearTimeout(t); }, []);
  return (
    <View style={st.row} accessibilityLiveRegion="polite">
      <View style={st.mark}><Busy /></View>
      <View style={{ flex: 1 }}><Txt kind="row">{first ? L(`${m.model || 'The AI'} is reading your question`, `${m.model || 'AI'} กำลังอ่านคำถาม`) : L('Reading what came back', 'กำลังอ่านผลที่ได้มา')}</Txt>
        {slow && <Txt kind="small" tone="muted">{L('This is taking longer than usual. If it goes on, press stop and try again, or choose another model.', 'ใช้เวลานานกว่าปกติ ถ้ารอนานเกินไป กดปุ่มหยุดแล้วลองใหม่ หรือเปลี่ยนโมเดล')}</Txt>}</View>
    </View>
  );
}
/** ขั้นตอนในคำตอบ: ระหว่างทำเห็นสี่ขั้นล่าสุด เสร็จแล้วเหลือบรรทัดเดียว แตะ = ทั้งหมด */
export const Steps = memo(function Steps({ m, steps, live }: { m: Message; steps: Step[]; live: boolean }) {
  const { c } = useTheme(), lg = useLang(), open = (id?: Step['id']) => openSteps(m.key, id);
  if (!live) {
    const bad = steps.filter(x => x.st === 'bad').length, ms = spanOf(steps), first = steps.find(x => x.k !== 'think' && x.k !== 'words'), icon = first && iconOf({ ...first, st: 'ok' }), sites = steps.flatMap(x => /^(?:fix|docs)$/.test(x.k) ? [] : sitesOf(x)), off = steps.at(-1)?.st === 'off';
    const text = summary(steps, lg) + (off ? ' · ' + L('stopped', 'หยุดก่อนเสร็จ') : bad ? ' · ' + L(`${bad} did not work`, `ไม่สำเร็จ ${bad}`) : '') + (ms >= 950 ? ' · ' + span(ms, lg) : '');
    return <Press onPress={() => open()} label={text} accessibilityHint={L('Shows every step', 'ดูทุกขั้น')} testID="steps-line" style={st.sum}>{sites.length ? <Logos hosts={sites} max={3} /> : <Icon name={icon || 'sparkles'} size={18} color={c.muted} />}<Txt kind="row" tone="muted" numberOfLines={2} style={{ flexShrink: 1 }}>{text}</Txt><Icon name="right" size={15} color={c.muted} /></Press>;
  }
  const last = steps.slice(-4), rest = steps.length - last.length, busy = steps.some(x => x.st === 'run');
  return (
    <View style={{ marginBottom: 10 }} testID="steps-live">
      {rest > 0 && <Press onPress={() => open()} label={L(`${rest} earlier steps`, `ทำไปแล้วอีก ${rest} ขั้น`)} style={[st.sum, { marginLeft: 36 }]}><Txt kind="small" tone="muted">{L(`${rest} earlier ${rest === 1 ? 'step' : 'steps'}`, `ทำไปแล้วอีก ${rest} ขั้น`)}</Txt><Icon name="right" size={14} color={c.muted} /></Press>}
      {last.map((x, i) => <StepRow key={x.id} m={m} s={x} onPress={() => open(x.id)} line={i < last.length - 1 || !busy} />)}
      {!busy && <Waiting m={m} first={!steps.length} />}
    </View>
  );
});

// ---------- แผ่น "What the AI did" ----------
const logs = new Map<number, Record<string, Detail>>();
export const openSteps = (key: string, id?: Step['id']) => show((close, closing) => <StepsSheet mkey={key} at={id ?? null} close={close} closing={closing} />);
function StepsSheet({ mkey, at, close, closing }: { mkey: string; at: Step['id'] | null; close: () => void; closing: boolean }) {
  const { conv } = useKyber(), [, draw] = useState(0), [id, go] = useState(at), lg = useLang();
  useEffect(() => conv?.subscribe(() => draw(x => x + 1)), [conv]); // ดูสดระหว่างที่ AI ทำ
  const raw = conv?.snapshot().messages.find(m => m.key === mkey);
  if (!raw) return null;
  const m = { ...raw, work: workOf(raw) }, rows = allRows(m, hideMarks(m.content, m.streaming)), one = id == null ? null : rows.find(r => r.id === id) ?? null, n = m.work.length;
  const total = m.streaming ? L(`Working · ${n} steps`, `กำลังทำ · ${n} ขั้น`) : L(`${n} ${n === 1 ? 'step' : 'steps'}`, `${n} ขั้น`), ms = m.streaming && m.start ? Date.now() - m.start : spanOf(m.work);
  return (
    <Sheet title={L('What the AI did', 'สิ่งที่ AI ทำ')} close={close} closing={closing} tall back={one ? () => go(null) : null}>
      {one ? <One m={m} s={one} /> : (
        <View>
          <Txt kind="small" tone="muted" style={{ marginLeft: 4, marginBottom: 6 }}>{total}{ms >= 950 ? ' · ' + span(ms, lg) : ''}</Txt>
          {rows.map((r, i) => <StepRow key={r.id} m={m} s={r} onPress={() => go(r.id)} line={i < rows.length - 1} />)}
          {m.streaming && !m.work.some(x => x.st === 'run') && <Waiting m={m} first={!n} />}
        </View>
      )}
    </Sheet>
  );
}
const STATE = () => ({ run: L('Working', 'กำลังทำ'), ok: L('Done', 'เสร็จแล้ว'), bad: L('Did not work', 'ไม่สำเร็จ'), ask: L('Waiting for your permission', 'รอคุณอนุญาต'), off: L('Stopped before it finished', 'หยุดก่อนเสร็จ') });
function One({ m, s }: { m: Message; s: Row }) {
  const { c } = useTheme(), lg = useLang(), step = s as Step, own: Detail = { ...(step.a && { a: step.a }), ...(step.r && { r: step.r, rn: step.rn }), ...(step.l && { l: step.l }), ...(step.p && { p: step.p }) };
  const [log, set] = useState<Record<string, Detail> | null>(m.id ? logs.get(m.id) ?? null : null), [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle'), [full, open] = useState<string[]>([]);
  const need = s.k !== 'say' && s.k !== 'think' && !own.a && !own.r && !own.l && !m.streaming && !!m.id && typeof s.id === 'number';
  const load = () => { if (!m.id) return; setState('loading'); kyber.api<Record<string, Detail>>(`/api/messages/${m.id}/steps`).then(v => { logs.set(m.id!, v); set(v); setState('idle'); }, () => setState('failed')); };
  useEffect(() => { if (need && !log) load(); }, [need, m.id]); // รายละเอียดของคำตอบเก่าโหลดเมื่อเปิดดูเท่านั้น
  if ('text' in s) return <View><Txt kind="head">{L('What the AI said on the way', 'AI บอกระหว่างทำ')}</Txt><Markdown text={s.text} /></View>;
  const d: Detail = { ...log?.[String(s.id)], ...own }, head = <View style={{ marginBottom: 10 }}><Txt kind="head">{word(step, lg)}{s.q && s.k !== 'think' ? <Txt kind="head" tone="body" style={{ fontFamily: 'KyberSans-Regular' }}>{'  ' + s.q}</Txt> : null}</Txt><Txt kind="small" tone="muted">{STATE()[s.st ?? 'ok']}{(s.ms ?? 0) >= 950 ? ' · ' + span(s.ms!, lg) : ''}</Txt></View>;
  if (s.k === 'think') { const t = thoughtOf(m, step).trim(); return <View>{head}{t ? <Txt selectable tone="body">{t.replace(/\*\*/g, '').replace(/^[ \t]*[-*•][ \t]+/gm, '• ')}</Txt> : <Txt kind="small" tone="muted">{L('This model does not show its thinking.', 'โมเดลนี้ไม่ส่งข้อความความคิดออกมา')}</Txt>}</View>; }
  const box = (key: string, title: string, text: string, note?: string) => {
    const long = text.length > 900 || text.split('\n').length > 16, all = full.includes(key);
    return (
      <View key={key} style={{ marginTop: 12 }}>
        <View style={st.label}><Txt kind="label" tone="body">{title}</Txt>{long && <Press onPress={() => open(f => all ? f.filter(x => x !== key) : [...f, key])} label={all ? L('Show less', 'ย่อ') : L('Show all', 'แสดงทั้งหมด')} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Txt kind="small" tone="accent">{all ? L('Show less', 'ย่อ') : L('Show all', 'แสดงทั้งหมด')}</Txt></Press>}</View>
        <View style={[st.box, { backgroundColor: c.fill }]}><Txt selectable kind="mono" tone="body">{long && !all ? text.split('\n').slice(0, 16).join('\n').slice(0, 900) + '\n…' : text}</Txt></View>
        {note && <Txt kind="tiny" tone="muted" style={{ marginTop: 4 }}>{note}</Txt>}
      </View>
    );
  };
  const name = (k: string) => FIELDS[k] ? FIELDS[k]![lg === 'th' ? 0 : 1] : k.replace(/_/g, ' '), pages = (d.l ?? []).filter(([, u]) => /^https?:/i.test(u)), shots = (d.p ?? []).filter(([, u]) => /^\/api\/img\//.test(u)), args = Object.entries(d.a ?? {}).map(([k, v]) => [k, /^(?:files|packages)$/.test(k) ? listed(String(v)) : String(v)] as const).filter(([k, v]) => !(s.k === 'adv' && k === 'question' && v.trim() === s.q)), cost = money(step, lg);
  return (
    <View>
      {head}
      {args.map(([k, v]) => box('a' + k, name(k), String(v)))}
      {shots.length > 0 && <View style={st.shots}>{shots.map(([v, u]) => <Shot key={u} url={u} view={v} />)}</View>}
      {cost ? <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}><Txt kind="label" tone="body">{L('Cost', 'ค่าใช้จ่าย')}</Txt><Txt kind="label">{cost}</Txt></View> : null}
      {pages.length > 0 && <View style={{ marginTop: 14 }}><Txt kind="label" tone="body">{L('Pages found', 'หน้าที่เจอ')}</Txt>{pages.map(([t, u], i) => <Press key={i} accessibilityRole="link" label={t} onPress={() => void Linking.openURL(u)} style={st.page}><Logo host={siteOf(u)} size={24} /><View style={{ flex: 1 }}><Txt kind="label" numberOfLines={2}>{t}</Txt><Txt kind="tiny" tone="muted" numberOfLines={1}>{u.replace(/^https?:\/\/(?:www\.)?/, '')}</Txt></View></Press>)}</View>}
      {s.k === 'chk' && s.st === 'ok' && !s.n ? <Txt kind="small" tone="muted">{L('Read the request next to the work and found no faults.', 'อ่านคำขอเทียบกับงานแล้ว ไม่พบจุดผิด')}</Txt>
        : d.r && (s.k === 'adv' || s.k === 'chk') ? <View style={{ marginTop: 12 }}><Txt kind="label" tone="body" style={{ marginBottom: 6 }}>{s.k === 'chk' ? L('What was found', 'จุดที่พบ') : L('The advice', 'คำแนะนำ')}</Txt><Markdown text={d.r} /></View>
        : d.r ? box('r', L('What came back', 'ผลที่ AI ได้กลับมา'), d.r, d.rn ? L(`Showing ${d.r.length.toLocaleString()} of ${d.rn.toLocaleString()} characters`, `แสดง ${d.r.length.toLocaleString()} จาก ${d.rn.toLocaleString()} ตัวอักษร`) : undefined)
        : state === 'loading' ? <Txt kind="small" tone="muted">{L('Loading the details…', 'กำลังโหลดรายละเอียด…')}</Txt>
          : state === 'failed' ? <Press onPress={load} label={L('Try again', 'ลองใหม่')} style={{ minHeight: 44, justifyContent: 'center' }}><Txt kind="small" tone="muted">{L('The details could not be loaded. ', 'โหลดรายละเอียดไม่ได้ ')}<Txt kind="small" tone="accent">{L('Try again', 'ลองใหม่')}</Txt></Txt></Press>
            : s.st === 'run' ? <Txt kind="small" tone="muted" style={{ marginTop: 12 }}>{L('Still working. The result shows here when it is done.', 'ยังทำขั้นนี้อยู่ ผลจะขึ้นตรงนี้เมื่อเสร็จ')}</Txt>
              : pages.length ? null : <Txt kind="small" tone="muted" style={{ marginTop: 12 }}>{L('This step has no written result.', 'ขั้นนี้ไม่มีผลเป็นข้อความ')}</Txt>}
    </View>
  );
}
/** รายชื่อที่เซิร์ฟเวอร์เก็บเป็น JSON: อ่านเป็นคำคั่นจุลภาค */
const listed = (v: string): string => { try { const l: unknown = /^\[/.test(v) ? JSON.parse(v) : null; return Array.isArray(l) && l.every(x => typeof x === 'string') ? l.join(', ') : v; } catch { return v; } };
/** ภาพหน้าจอที่ AI เปิดดู · แตะ = เต็มจอ */
function Shot({ url, view }: { url: string; view: string }) {
  const phone = view === 'phone';
  const { c } = useTheme(), [shape, set] = useState(phone ? 390 / 844 : 1.6), name = phone ? L('On a phone', 'หน้าจอบนมือถือ') : view === 'measure' ? L('Your picture with everything that was measured', 'รูปต้นแบบกับกรอบที่วัดได้') : view === 'match' ? L('Your picture next to the page', 'รูปต้นแบบกับหน้าที่ทำ') : L('On a computer', 'หน้าจอบนคอม');
  return <Press onPress={() => openPicture(url, name)} label={name + L('. Open', ' เปิดดู')} testID={'shot-' + view} style={{ ...(phone ? { width: '27%' } : { flex: 1 }), borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, overflow: 'hidden' }}><Image source={imageSource(url, session.token)} onLoad={e => { const i = e.nativeEvent?.source; if (i?.width && i.height) set(i.width / i.height); }} style={{ width: '100%', aspectRatio: shape }} /></Press>;
}
const st = StyleSheet.create({ shots: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 14, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, minHeight: 44, paddingVertical: 8, paddingRight: 4, borderRadius: 14 }, mark: { width: 28, alignItems: 'center', alignSelf: 'stretch', paddingTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 2, marginTop: 6 }, line: { position: 'absolute', top: 30, bottom: -12, width: 1 }, sum: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44, paddingVertical: 7, alignSelf: 'flex-start', maxWidth: '100%', paddingRight: 10, paddingLeft: 5, borderRadius: 14 },
  label: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 }, box: { borderRadius: 16, padding: 14 }, page: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
