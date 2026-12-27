import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Image, Keyboard, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { advisorCommand, type AdvisorLive, waysCommand } from '@/core/advisor';
import type { Conversation, Draft, Queued } from '@/core/chat';
import { wantsForm, wantsShop } from '@/core/attach';
import { compactCommand } from '@/core/compact';
import { estimatePath, estimateText, type Estimate } from '@/core/estimate';
import { laneOf, leftOf } from '@/core/models';
import { FILES_MAX, fileCut, noRoom, PASTE, pasteAsk, pasted, pasteName, pasteSaid, PICTURES_MAX, sizeOf } from '@/core/paste';
import { Kept } from '@/core/kept';
import { L, useLang } from '@/i18n';
import { LAB } from '@/lab/flag';
import { Button, EdgeLight, Glass, IconButton, Press, stir, Txt } from '../bits';
import { Icon, type IconName } from '../Icon';
import { kyber, useChats } from '../kyber';
import { bad } from '../load';
import { openSheet, toast } from '../overlay';
import { prefs } from '../prefs';
import { due, forget, newKey, prepare, type Attachment } from '../pick';
import { session } from '../session';
import { stats } from '../stats';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { useVoice } from '../voice';
import { AdvisorBar, advisorDo } from './Advisor';
import { Busy } from './Busy';
import { openFileText } from './FileText';
import { openLimits } from './Limits';
import { openShorten, saveShorten } from './Shorten';
import { openSkills, Slash } from './Slash';
import { openWays } from './Ways';

export type ComposerRef = { put(text: string, replace?: boolean): void; /** ข้อความจากนอกแอป: ยาวเกินช่องพิมพ์ = แนบเป็นไฟล์ */ paste(text: string): void; attach(work: () => Promise<Attachment[]>): Promise<void>; focus(): void; text(): string };
type Props = { conv: Conversation; busy: boolean; queue: Queued[]; advisor: AdvisorLive | null; onPlus: () => void; onHeight(h: number): void; /** ไฟรอบขอบ: มีเมื่อแสงเต็มจอไม่อยู่ */ glow: boolean; flash: number; ref?: Ref<ComposerRef> };

/** ของแนบที่ยังไม่ส่งของแต่ละแชต อยู่จนปิดแอปหรือออกจากระบบ (ข้อความร่างและข้อความยาวที่วางเป็นไฟล์อยู่ใน cache และอยู่ข้ามการปิดแอป) */
const owner = (): number | null => session.state.at === 'in' ? session.state.user.id : null;
const kept = new Kept<Attachment[]>(owner);
session.subscribe(() => { if (session.state.at === 'out') kept.clear(); });
/** ข้อความในคิวกลับมาแก้ในช่องพิมพ์: ของแนบต้องกลับมาด้วย */
const attOf = (d: Draft): Attachment[] => [...(d.pictures ?? []).map(p => ({ key: newKey(), name: L('picture', 'รูป'), kind: 'picture' as const, uri: p, data: p })), ...(d.files ?? []).map(f => ({ key: newKey(), name: f.name, kind: 'file' as const, text: f.text })), ...(d.audio ?? []).map(a => ({ key: newKey(), name: a.name, kind: 'sound' as const, data: a.data }))];

type Pasted = Extract<Attachment, { kind: 'file' }>;
const wordsOf = (l: Attachment[]): Pasted[] => l.filter((a): a is Pasted => a.kind === 'file'), pastedOf = (l: Attachment[]): Pasted[] => wordsOf(l).filter(a => a.paste);
const readPasted = (v: string | null): Attachment[] => { try { return v ? (JSON.parse(v) as { name: string; text: string }[]).map(f => ({ key: newKey(), name: f.name, kind: 'file' as const, text: f.text, paste: true })) : []; } catch { return []; } };
const BIG = () => L('The attached files are over 1.8 MB for one message. Send them in parts.', 'ไฟล์แนบรวมกันเกิน 1.8MB ต่อข้อความ แบ่งส่งทีละส่วน');

/** ภาพย่อ · testID ขึ้นเมื่อภาพวาดแล้วจริง ไม่ใช่แค่มีกรอบ */
function Thumb({ uri, name }: { uri: string; name: string }) { const [seen, set] = useState(false); return <Image source={{ uri }} accessibilityLabel={name} testID={seen ? 'attached-picture' : 'picture-loading'} onLoad={() => set(true)} style={s.pic} />; }

/** ประมาณลิมิตของข้อความที่กำลังพิมพ์ ถามเซิร์ฟเวอร์เมื่อหยุดพิมพ์ 0.7 วินาที (estSoon ของเว็บ) */
function useEstimate(id: number | null, text: string, att: Attachment[]): { chars: number; e: Estimate } | null {
  const [got, set] = useState<{ chars: number; e: Estimate } | null>(null), model = kyber.model(), files = att.reduce((n, a) => n + (a.kind === 'file' ? a.text.length : 0), 0), path = estimatePath({ model, lane: laneOf(model, prefs.get('lane')), chat: id, text, files, smart: kyber.smart });
  useEffect(() => { if (!path) return set(null); let live = true; const t = setTimeout(() => kyber.api<Estimate>(path).then(e => { if (live) set({ chars: text.length + files, e }); }, () => { if (live) set(null); }), 700); return () => { live = false; clearTimeout(t); }; }, [path]);
  return path ? got : null;
}
const Chip = ({ icon, title, on, onPress, testID }: { icon?: IconName; title: string; on?: boolean; onPress: () => void; testID?: string }) => { const { c } = useTheme(); return <Press label={title} state={on === undefined ? undefined : { selected: on }} onPress={onPress} testID={testID} style={[s.chip, { backgroundColor: on ? c.wash : c.fill }]}>{icon && <Icon name={icon} size={16} color={on ? c.accentText : c.quiet} />}<Txt kind="small" maxFontSizeMultiplier={1.4} style={{ color: on ? c.accentText : c.ink }}>{title}</Txt></Press>; };
/** กำลังปรับคำสั่ง: บอกว่านานแค่ไหนแล้ว และยกเลิกได้ */
function Improving({ from, stop }: { from: number; stop: () => void }) {
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);
  return <View style={s.better}><Busy /><Txt kind="small" tone="body" accessibilityLiveRegion="polite" style={{ flex: 1 }}>{L(`The AI is improving your prompt · ${Math.round((Date.now() - from) / 1e3)} s`, `AI กำลังปรับคำสั่ง ${Math.round((Date.now() - from) / 1e3)} วิ`)}</Txt><Button quiet title={L('Cancel', 'ยกเลิก')} onPress={stop} testID="improve-stop" /></View>;
}

/** หนึ่งช่องพิมพ์ต่อหนึ่งแชต (key = conv.uid ใน Screen.tsx): ร่างของแชตหนึ่งต้องไม่ไปโผล่ในอีกแชต */
export function Composer({ conv, busy, queue, advisor, onPlus, onHeight, glow, flash, ref }: Props) {
  const { c } = useTheme(), input = useRef<ComponentRef<typeof TextInput>>(null), id = conv.snapshot().id, draft = 'draft:' + (id ?? 'new'), [text, setText] = useState(''), [att, setAtt] = useState<Attachment[]>(() => kept.get(draft) ?? []), [box, setBox] = useState({ w: 0, h: 0 }), search = usePref('search'), skills = usePref('skills')?.length ?? 0, tall = useRef({ all: 0, menu: 0 }), size = (p: Partial<{ all: number; menu: number }>) => { Object.assign(tall.current, p); onHeight(tall.current.all - tall.current.menu); }; // เมนู / ทับเนื้อหา ไม่ดันหน้าขึ้น
  const lang = useLang(), auto = usePref('imgAuto') !== false, smart = usePref('smart') === true, [improving, setImproving] = useState(0), [prep, setPrep] = useState(false), better = useRef(''), cut = useRef<AbortController | null>(null);
  usePref('model'); usePref('effort'); usePref('lane'); useChats(); // Smart มีเฉพาะแชตที่เป็นงาน รู้เมื่อรายการแชตมาถึง
  const painting = kyber.model().provider === 'image', guess = useEstimate(id, text, att), est = guess && estimateText(guess.chars, guess.e, lang);
  const voice = useVoice(setText);
  // ร่างต่อแชต: ปิดแอปแล้วเปิดใหม่ยังอยู่ · แชตใหม่ที่เพิ่งได้เลข ร่างที่พิมพ์ต่อย้ายตามไป
  const ready = useRef(false), shown = useRef(false), gone = useRef(false), now = useRef({ text, att, draft });
  const save = (key: string, t: string) => void kyber.cache?.put(key, t || null).catch(() => {}), saveFiles = (key: string, l: Attachment[]) => { const p = pastedOf(l); save('files:' + key, p.length ? JSON.stringify(p.map(({ name, text }) => ({ name, text }))) : ''); };
  useEffect(() => { let live = true; void Promise.all([draft, 'files:' + draft].map(k => (kyber.cache?.get(k) ?? Promise.resolve(null)).catch(() => null))).then(([v, f]) => { if (!live) return; ready.current = true; if (v) setText(t => t && t !== v ? v + '\n' + t : v); const l = readPasted(f ?? null); if (l.length) setAtt(a => a.length ? a : l); }); return () => { live = false; }; }, []);
  useEffect(() => { if (now.current.draft !== draft) { save(now.current.draft, ''); saveFiles(now.current.draft, []); kept.put(now.current.draft, undefined); } now.current = { text, att, draft }; const t = setTimeout(() => { if (ready.current) save(draft, text); }, 400); return () => clearTimeout(t); }, [text, att, draft]);
  useEffect(() => { if (ready.current) saveFiles(draft, att); }, [att, draft]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; cut.current?.abort(); const n = now.current, left = n.att.filter(a => a.kind !== 'busy'); if (session.state.at !== 'in') return; if (ready.current) save(n.draft, n.text); kept.put(n.draft, left.length ? left : undefined); }; }, []);

  const attach = async (work: () => Promise<Attachment[]>) => {
    const key = newKey();
    setAtt(a => [...a, { key, name: '', kind: 'busy' }]);
    try {
      const got = await work();
      setAtt(a => {
        const rest = a.filter(x => x.key !== key), out = [...rest];
        for (const g of got) {
          if (out.filter(x => x.kind === g.kind).length >= (g.kind === 'picture' ? PICTURES_MAX : g.kind === 'sound' ? 1 : FILES_MAX)) { toast(g.kind === 'picture' ? L(`Up to ${PICTURES_MAX} pictures per message.`, `แนบรูปได้ ${PICTURES_MAX} รูปต่อข้อความ`) : g.kind === 'sound' ? L('One sound file per message.', 'แนบเสียงได้หนึ่งไฟล์ต่อข้อความ') : L(`Up to ${FILES_MAX} files per message.`, `แนบไฟล์ได้ ${FILES_MAX} ไฟล์ต่อข้อความ`)); break; }
          if (g.kind === 'file' && noRoom(wordsOf(out).map(f => f.text), g.text) === 'big') { toast(BIG(), true); break; }
          out.push(g);
        }
        return out;
      });
    } catch (e) { setAtt(a => a.filter(x => x.key !== key)); bad(e); }
  };
  /** ข้อความยาว → ไฟล์แนบ · null = แนบไม่ได้ ปล่อยเป็นข้อความตามเดิม (โมเดลสร้างรูปไม่อ่านไฟล์) */
  const asFile = (t: string, have: Attachment[]): Attachment | null => {
    if (painting) return null;
    const files = wordsOf(have), body = fileCut(t), no = noRoom(files.map(f => f.text), body);
    if (no) { if (no === 'big') toast(BIG(), true); return null; }
    toast(pasteSaid(t.length, lang), false, Math.max(78, tall.current.all - tall.current.menu - 84)); return { key: newKey(), name: pasteName(files.map(f => f.name), lang), kind: 'file', text: body, paste: true };
  };
  const type = (t: string): void => {
    stir(); const p = pasted(now.current.text, t), f = p && asFile(p.text, now.current.att); if (!f) return setText(t);
    // แอนดรอยด์วัดความสูงช่องจากก้อนที่เพิ่งวาง และไม่วัดใหม่เมื่อค่าที่ตั้งกลับเท่ากับค่าเดิม ช่องจึงสูงค้าง: ตั้งค่าที่ต่างไปก่อนครู่หนึ่ง
    const rest = p!.rest, other = rest + ' '; setText(other); setTimeout(() => setText(x => x === other ? rest : x), 50); setAtt(a => [...a, f]);
  };
  const paste = (t: string): void => { const f = t.length > PASTE ? asFile(t, now.current.att) : null; if (f) setAtt(a => [...a, f]); else setText(x => x.trim() ? x.trimEnd() + '\n' + t : t); input.current?.focus(); };
  useImperativeHandle(ref, () => ({ paste, put: (t, replace) => { setText(x => replace || !x.trim() ? t : x.trimEnd() + '\n' + t); input.current?.focus(); }, attach, focus: () => input.current?.focus(), text: () => text }));

  // ให้ AI เขียนคำสั่งสร้างภาพให้ละเอียดขึ้น · รูปที่แนบใช้เป็นแรงบันดาลใจ แล้วเอาออก เพราะโมเดลสร้างภาพไม่ได้รับรูป (enhancePrompt ของเว็บ) · คืน '' = ยังไม่ส่ง
  const improve = async (): Promise<string> => {
    const said = text.trim(), pictures = att.flatMap(a => a.kind === 'picture' ? [a.data] : []);
    if (!said && !pictures.length) { toast(L('Describe the picture you want first.', 'พิมพ์ว่าอยากได้ภาพแบบไหนก่อน'), true); return ''; }
    const ac = cut.current = new AbortController(); setImproving(Date.now());
    try {
      const r = await kyber.api<{ prompt: string; model: string }>('/api/image/prompt', { body: { text: said, images: pictures }, signal: ac.signal });
      if (gone.current) return '';
      better.current = r.prompt; setText(r.prompt); setAtt(a => a.filter(x => x.kind !== 'picture'));
      return r.prompt;
    } catch (e) { if (!ac.signal.aborted) bad(e); return ''; } finally { cut.current = null; if (!gone.current) setImproving(0); }
  };

  const loading = att.some(a => a.kind === 'busy'), can = !!text.trim() || att.length > 0;
  const send = async () => {
    if (prep) return;
    if (loading) return toast(L('Wait until the file has been read.', 'รออ่านไฟล์ให้เสร็จก่อน'));
    if (!can || improving) return;
    voice.drop();
    // กันพลาด: ข้อความในช่องยาวเกิน (วางหลายครั้ง พูดยาว หรือเพิ่งออกจากโหมดสร้างภาพ) = เก็บเป็นไฟล์แทนที่จะส่งไม่ได้
    const over = text.trim().length > PASTE ? asFile(text.trim(), att) : null; if (over) return void sendNow('', [...att, over]);
    // แบบฟอร์มต้องมีต้นฉบับ รูปสินค้าต้องละเอียดกว่าปกติ: เตรียมก่อนส่ง (เฉพาะเมื่อข้อความสั่งแบบนั้น)
    const form = wantsForm(text), shop = !busy && wantsShop(text); if (!att.some(a => due(a, form, shop))) return void sendNow(text, att);
    setPrep(true); const all = await prepare(att, form, shop); if (gone.current) return; setPrep(false); void sendNow(text, all); // ไปแชตอื่นแล้ว: ยังเป็นร่างอยู่ที่เดิม
  };
  const sendNow = async (text: string, att: Attachment[]) => {
    // คำสั่งของ Kyber: ทำในแอป ไม่ส่งให้ AI (เหมือนเว็บ)
    if (/^\/usage$/i.test(text.trim())) { setText(''); return openLimits(conv); }
    const cut = compactCommand(text, kyber.snapshot().me); if (cut) { setText(''); return 'save' in cut ? void saveShorten(cut.save).catch(bad) : openShorten(cut.bad); }
    const ways = busy ? null : waysCommand(text); if (ways !== null) return ways ? openWays(ways) : toast(L('Add the task, for example /ways fix the wrong cart total', 'พิมพ์งานต่อท้าย เช่น /ways แก้ตะกร้าที่ยอดรวมผิด'), true); // ข้อความยังอยู่ในช่องพิมพ์
    const ask = advisorCommand(text); if (ask && ask.do !== 'task') { setText(''); return advisorDo(ask.do === 'off'); }
    let words = text.trim(), keep = att;
    if (painting && !busy && !ask && words !== better.current && (auto || att.some(a => a.kind === 'picture'))) { words = await improve(); if (!words) return; keep = att.filter(a => a.kind !== 'picture'); }
    const files = wordsOf(keep), was = painting ? words : text, had = keep, d: Draft = { text: ask ? ask.task : words || (keep.length === files.length ? pasteAsk(files, lang) : ''), ...(ask ? { advisor: kyber.advise(true) } : {}), pictures: keep.flatMap(a => a.kind === 'picture' ? [a.data] : []), files: files.map(a => ({ name: a.name, text: a.text })), audio: keep.flatMap(a => a.kind === 'sound' ? [{ name: a.name, data: a.data }] : []).slice(-1) };
    if (d.text.length > PASTE) return toast(L('The message is longer than 20,000 characters. Shorten it or attach it as a file.', 'ข้อความยาวเกิน 20,000 ตัวอักษร ย่อลง หรือแนบเป็นไฟล์'), true);
    setText(''); setAtt([]);
    if (!busy) Keyboard.dismiss(); // เห็นคำตอบเต็มจอ · ระหว่างที่ AI ตอบ คีย์บอร์ดอยู่ต่อให้พิมพ์เข้าคิวได้เรื่อย ๆ
    save(draft, ''); saveFiles(draft, []);
    const who = owner(), back = await conv.send(d, kyber.choice());
    if (who !== owner()) return; // ออกจากระบบระหว่างส่ง: ข้อความและของแนบของบัญชีเดิมทิ้งไปพร้อมบัญชี
    if (!back) { stats.add('send'); forget(had); }
    if (back && gone.current) { save(draft, was); saveFiles(draft, had); if (had.length) kept.put(draft, had, who); return; } // ไปแชตอื่นแล้ว: รออยู่เป็นร่างของแชตนี้
    if (back) { setText(t => t || was); setAtt(a => a.length ? a : had); } // เซิร์ฟเวอร์ไม่ได้รับ: คืนให้แก้หรือส่งใหม่
  };
  return (
    <View style={{ paddingHorizontal: 8 }} onLayout={e => { size({ all: e.nativeEvent.layout.height }); if (LAB && !shown.current) { shown.current = true; requestAnimationFrame(() => console.log('KYBER_LAB ' + JSON.stringify({ at: 'ready' }))); } }}>
      <Slash text={text} put={setText} onHeight={h => size({ menu: h })} />
      {queue.map((q, i) => (
        <View key={q.key} style={[s.queue, { backgroundColor: c.solid, borderColor: c.line }]}>
          <Txt kind="tiny" tone="muted">{L(`Next ${i + 1}`, `คิว ${i + 1}`)}</Txt><Txt kind="small" numberOfLines={1} style={{ flex: 1 }}>{[q.draft.text, q.draft.pictures?.length ? L(`${q.draft.pictures.length} pictures`, `${q.draft.pictures.length} รูป`) : '', ...(q.draft.files ?? []).map(f => f.name), ...(q.draft.audio ?? []).map(f => f.name)].filter(Boolean).join(' + ')}</Txt>
          <IconButton name="pen" size={16} label={L('Edit this queued message', 'แก้ข้อความในคิว')} onPress={() => { conv.dropQueued(q.key); setText(t => t.trim() ? q.draft.text + '\n' + t : q.draft.text); setAtt(a => [...attOf(q.draft), ...a]); input.current?.focus(); }} /><IconButton name="x" size={16} label={L('Remove from the queue', 'เอาออกจากคิว')} onPress={() => conv.dropQueued(q.key)} />
        </View>
      ))}
      <View onLayout={e => { const { width: w, height: h } = e.nativeEvent.layout; if (Math.abs(w - box.w) > 1 || Math.abs(h - box.h) > 1) setBox({ w, h }); }}>
        {box.w > 0 && glow && <EdgeLight w={box.w} h={box.h} effort={kyber.effort()} left={leftOf(kyber.usage()) / 100} busy={busy} flash={flash} />}
        <Glass radius={29}>
          <AdvisorBar live={advisor} />
          {att.length > 0 && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={s.atts}>{att.map(a => (
            <View key={a.key} style={[s.att, { backgroundColor: c.fill }, a.kind === 'picture' && { paddingHorizontal: 0, width: 64 }]}>
              {a.kind === 'picture' ? <Thumb uri={a.uri} name={a.name} /> : a.kind === 'busy' ? <Busy /> : a.kind === 'file' ? <Press label={L(`${a.name}. See the text`, `${a.name} ดูข้อความในไฟล์`)} onPress={() => openFileText(a.name, a.text)} testID="attached-file" style={s.open}><Icon name="filetext" size={18} /><View><Txt kind="small" numberOfLines={1} style={{ maxWidth: 150 }}>{a.name}</Txt><Txt kind="tiny" tone="muted">{sizeOf(a.text.length)}</Txt></View></Press> : <><Icon name="mic" size={18} /><Txt kind="small" numberOfLines={1} style={{ maxWidth: 130 }}>{a.name}</Txt></>}
              {a.kind !== 'busy' && <Press label={L(`Remove ${a.name}`, `เอา ${a.name} ออก`)} hitSlop={10} onPress={() => setAtt(x => x.filter(y => y.key !== a.key))} style={[s.drop, { backgroundColor: c.ink }]}><Icon name="x" size={12} color={c.onInk} width={2.6} /></Press>}
            </View>
          ))}</ScrollView>}
          {improving > 0 ? <Improving from={improving} stop={() => cut.current?.abort()} /> : painting ? <View style={s.chips}><Chip icon={text && text === better.current ? 'check' : 'sparkles'} title={text && text === better.current ? L('Improved', 'ปรับแล้ว') : L('Improve prompt', 'ปรับคำสั่งให้')} onPress={() => { if (text !== better.current || !text) void improve(); }} testID="improve" /><Chip title={auto ? L('Auto-improve: on', 'ปรับอัตโนมัติ: เปิด') : L('Auto-improve: off', 'ปรับอัตโนมัติ: ปิด')} on={auto} onPress={() => prefs.set('imgAuto', auto ? false : undefined)} testID="improve-auto" /></View>
            : kyber.smartable() ? <View style={s.chips}><Chip icon="sparkles" title={smart ? L('Smart: on', 'Smart: เปิด') : L('Smart: off', 'Smart: ปิด')} on={smart} onPress={() => { kyber.setSmart(!smart); if (!smart) toast(L(`${kyber.model().name} plans and checks, another model does the work. It uses less of your limit.`, `${kyber.model().name} วางแผนและตรวจ อีกโมเดลลงมือ ใช้ลิมิตน้อยลง`)); }} testID="smart" /></View> : null}
          {est && !improving && <View style={s.est}><Txt kind="tiny" tone={(guess!.e.pct ?? 0) >= 2 ? 'accent' : 'muted'} testID="estimate">{est.text}</Txt>{est.alt ? <Press label={est.alt} onPress={() => kyber.pick(guess!.e.alt!.id)} testID="estimate-alt" style={s.alt}><Txt kind="tiny" tone="accent">{est.alt}</Txt></Press> : null}</View>}
          <View style={s.bar}>
            <IconButton name="plus" size={22} label={L('Attach files and tools', 'แนบไฟล์และเครื่องมือ')} onPress={onPlus} testID="plus" style={{ marginLeft: 4 }} />
            {painting && <Press label={L('Creating pictures. Size, or turn it off', 'โหมดสร้างภาพ เลือกขนาดหรือปิด')} onPress={() => openPainting()} testID="painting" style={[s.flag, { backgroundColor: c.wash }]}><Icon name="brush" size={17} color={c.accentText} /></Press>}
            {search && !painting && <Press label={L('Web search is on. Tap to turn it off', 'เปิดค้นเว็บอยู่ แตะเพื่อปิด')} onPress={() => toggleSearch()} style={[s.flag, { backgroundColor: c.wash }]}><Icon name="globe" size={17} color={c.accentText} /></Press>}
            {skills > 0 && !painting && <Press label={L(`${skills} skills on. Choose or turn off`, `เปิด Skill อยู่ ${skills} อัน เลือกหรือปิด`)} onPress={openSkills} testID="skills-on" style={[s.flag, { backgroundColor: c.wash }]}><Icon name="sparkles" size={17} color={c.accentText} /></Press>}
            <TextInput ref={input} testID="composer" value={text} onChangeText={type} multiline editable={!improving && !prep} {...(Platform.OS === 'web' ? { rows: Math.min(6, text.split('\n').length) } : {})} maxFontSizeMultiplier={1.6} textAlignVertical="center" underlineColorAndroid="transparent"
              placeholder={painting ? L('Describe the picture', 'อธิบายรูปที่อยากได้') : busy ? 'สั่งงานเพิ่ม หรือพิมพ์แทรก…' : 'พิมพ์คำถาม'} placeholderTextColor={c.muted} accessibilityLabel={L('Message', 'ข้อความ')} style={[s.input, { color: c.ink }]} />
            {!can || voice.on ? <IconButton name="mic" size={20} color={voice.on ? c.accent : undefined} label={voice.on ? L('Stop voice typing', 'หยุดพิมพ์ด้วยเสียง') : L('Type with your voice', 'พิมพ์ด้วยเสียง')} state={{ selected: voice.on }} onPress={() => voice.toggle(text)} testID="mic" /> : null}
            {busy && !can ? <Press label={L('Stop', 'หยุด')} testID="stop" onPress={() => void conv.stop()} style={[s.go, { backgroundColor: c.ink }]}><View style={{ width: 13, height: 13, borderRadius: 3, backgroundColor: c.onInk }} /></Press>
              : <Press label={busy ? L('Add to the queue', 'เข้าคิว') : L('Send', 'ส่ง')} testID="send" disabled={!can || improving > 0 || prep} plain onPress={() => void send()} style={[s.go, { backgroundColor: can ? c.ink : c.ink + '73' }]}>{prep ? <ActivityIndicator size="small" color={c.onInk} /> : <Icon name={busy ? 'clock' : 'up'} size={20} color={c.onInk} width={2.2} />}</Press>}
          </View>
        </Glass>
      </View>
    </View>
  );
}
const openPainting = () => { const { Sizes } = require('./Plus') as typeof import('./Plus'); openSheet(L('Create image', 'สร้างภาพ'), close => <View style={{ gap: 14 }}><Sizes /><Button title={L('Back to chatting', 'กลับไปแชต')} onPress={() => { kyber.picture(false); close(); }} testID="painting-off" /></View>); };
export function toggleSearch() { prefs.set('search', !prefs.get('search')); }
const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingTop: 12 }, chip: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, borderRadius: 22, paddingHorizontal: 14 }, better: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 18, paddingRight: 6, paddingTop: 8 }, est: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, paddingHorizontal: 18, paddingTop: 9 }, alt: { minHeight: 44, justifyContent: 'center' },
  bar: { flexDirection: 'row', alignItems: 'flex-end', minHeight: 58, paddingRight: 7, paddingVertical: 7 }, input: { flex: 1, minHeight: 44, maxHeight: 168, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 8, fontFamily: 'KyberSans-Regular', fontSize: 16.5, lineHeight: 25 },
  go: { width: 44, height: 44, borderRadius: 21.9, alignItems: 'center', justifyContent: 'center', marginLeft: 2 }, flag: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 3, marginRight: 4 },
  open: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16 }, atts: { gap: 10, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 2 }, att: { height: 64, minWidth: 64, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 }, pic: { width: 64, height: 64, borderRadius: 16 }, drop: { position: 'absolute', top: -7, right: -7, width: 23, height: 23, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  queue: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, paddingLeft: 14, marginBottom: 6 },
});
