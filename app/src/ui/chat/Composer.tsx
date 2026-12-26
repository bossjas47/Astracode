import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Image, Keyboard, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { advisorCommand, type AdvisorLive } from '@/core/advisor';
import type { Conversation, Draft, Queued } from '@/core/chat';
import { compactCommand } from '@/core/compact';
import { leftOf } from '@/core/models';
import { Kept } from '@/core/kept';
import { L, useLang } from '@/i18n';
import { LAB } from '@/lab/flag';
import { Button, EdgeLight, Glass, IconButton, Press, stir, Txt } from '../bits';
import { Icon } from '../Icon';
import { kyber } from '../kyber';
import { bad } from '../load';
import { openSheet, toast } from '../overlay';
import { MAX_FILES, MAX_PICTURES, newKey, type Attachment } from '../pick';
import { session } from '../session';
import { stats } from '../stats';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { useVoice } from '../voice';
import { AdvisorBar, advisorDo } from './Advisor';
import { Busy } from './Busy';
import { openLimits } from './Limits';
import { openShorten, saveShorten } from './Shorten';
import { openSkills, Slash } from './Slash';

export type ComposerRef = { put(text: string, replace?: boolean): void; attach(work: () => Promise<Attachment[]>): Promise<void>; focus(): void; text(): string };
type Props = { conv: Conversation; busy: boolean; queue: Queued[]; advisor: AdvisorLive | null; onPlus: () => void; onHeight(h: number): void; /** ไฟรอบขอบ: มีเมื่อแสงเต็มจอไม่อยู่ */ glow: boolean; flash: number; ref?: Ref<ComposerRef> };

/** ของแนบที่ยังไม่ส่งของแต่ละแชต อยู่จนปิดแอปหรือออกจากระบบ (ข้อความร่างอยู่ใน cache และอยู่ข้ามการปิดแอป) */
const owner = (): number | null => session.state.at === 'in' ? session.state.user.id : null;
const kept = new Kept<Attachment[]>(owner);
session.subscribe(() => { if (session.state.at === 'out') kept.clear(); });
/** ข้อความในคิวกลับมาแก้ในช่องพิมพ์: ของแนบต้องกลับมาด้วย */
const attOf = (d: Draft): Attachment[] => [...(d.pictures ?? []).map(p => ({ key: newKey(), name: L('picture', 'รูป'), kind: 'picture' as const, uri: p, data: p })), ...(d.files ?? []).map(f => ({ key: newKey(), name: f.name, kind: 'file' as const, text: f.text })), ...(d.audio ?? []).map(a => ({ key: newKey(), name: a.name, kind: 'sound' as const, data: a.data }))];

/** ภาพย่อ · testID ขึ้นเมื่อภาพวาดแล้วจริง ไม่ใช่แค่มีกรอบ */
function Thumb({ uri, name }: { uri: string; name: string }) { const [seen, set] = useState(false); return <Image source={{ uri }} accessibilityLabel={name} testID={seen ? 'attached-picture' : 'picture-loading'} onLoad={() => set(true)} style={s.pic} />; }

/** หนึ่งช่องพิมพ์ต่อหนึ่งแชต (key = conv.uid ใน Screen.tsx): ร่างของแชตหนึ่งต้องไม่ไปโผล่ในอีกแชต */
export function Composer({ conv, busy, queue, advisor, onPlus, onHeight, glow, flash, ref }: Props) {
  const { c } = useTheme(), input = useRef<ComponentRef<typeof TextInput>>(null), id = conv.snapshot().id, draft = 'draft:' + (id ?? 'new'), [text, setText] = useState(''), [att, setAtt] = useState<Attachment[]>(() => kept.get(draft) ?? []), [box, setBox] = useState({ w: 0, h: 0 }), search = usePref('search'), skills = usePref('skills')?.length ?? 0, tall = useRef({ all: 0, menu: 0 }), size = (p: Partial<{ all: number; menu: number }>) => { Object.assign(tall.current, p); onHeight(tall.current.all - tall.current.menu); }; // เมนู / ทับเนื้อหา ไม่ดันหน้าขึ้น
  useLang(); usePref('model'); usePref('effort');
  const painting = kyber.model().provider === 'image';
  const voice = useVoice(setText);
  // ร่างต่อแชต: ปิดแอปแล้วเปิดใหม่ยังอยู่ · แชตใหม่ที่เพิ่งได้เลข ร่างที่พิมพ์ต่อย้ายตามไป
  const ready = useRef(false), shown = useRef(false), gone = useRef(false), now = useRef({ text, att, draft });
  const save = (key: string, t: string) => void kyber.cache?.put(key, t || null).catch(() => {});
  useEffect(() => { let live = true; void (kyber.cache?.get(draft) ?? Promise.resolve(null)).catch(() => null).then(v => { if (!live) return; ready.current = true; if (v) setText(t => t && t !== v ? v + '\n' + t : v); }); return () => { live = false; }; }, []);
  useEffect(() => { if (now.current.draft !== draft) { save(now.current.draft, ''); kept.put(now.current.draft, undefined); } now.current = { text, att, draft }; const t = setTimeout(() => { if (ready.current) save(draft, text); }, 400); return () => clearTimeout(t); }, [text, att, draft]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; const n = now.current, left = n.att.filter(a => a.kind !== 'busy'); if (session.state.at !== 'in') return; if (ready.current) save(n.draft, n.text); kept.put(n.draft, left.length ? left : undefined); }; }, []);

  const attach = async (work: () => Promise<Attachment[]>) => {
    const key = newKey();
    setAtt(a => [...a, { key, name: '', kind: 'busy' }]);
    try {
      const got = await work();
      setAtt(a => {
        const rest = a.filter(x => x.key !== key), out = [...rest];
        for (const g of got) { if (out.filter(x => x.kind === g.kind).length >= (g.kind === 'picture' ? MAX_PICTURES : g.kind === 'sound' ? 1 : MAX_FILES)) { toast(g.kind === 'picture' ? L(`Up to ${MAX_PICTURES} pictures per message.`, `แนบรูปได้ ${MAX_PICTURES} รูปต่อข้อความ`) : L(`Up to ${MAX_FILES} files per message.`, `แนบไฟล์ได้ ${MAX_FILES} ไฟล์ต่อข้อความ`)); break; } out.push(g); }
        return out;
      });
    } catch (e) { setAtt(a => a.filter(x => x.key !== key)); bad(e); }
  };
  useImperativeHandle(ref, () => ({ put: (t, replace) => { setText(x => replace || !x.trim() ? t : x.trimEnd() + '\n' + t); input.current?.focus(); }, attach, focus: () => input.current?.focus(), text: () => text }), [text]);

  const loading = att.some(a => a.kind === 'busy'), can = !!text.trim() || att.length > 0;
  const send = async () => {
    if (loading) return toast(L('Wait until the file has been read.', 'รออ่านไฟล์ให้เสร็จก่อน'));
    if (!can) return;
    voice.drop();
    // คำสั่งของ Kyber: ทำในแอป ไม่ส่งให้ AI (เหมือนเว็บ)
    if (/^\/usage$/i.test(text.trim())) { setText(''); return openLimits(conv); }
    const cut = compactCommand(text, kyber.snapshot().me); if (cut) { setText(''); return 'save' in cut ? void saveShorten(cut.save).catch(bad) : openShorten(cut.bad); }
    const ask = advisorCommand(text); if (ask && ask.do !== 'task') { setText(''); return advisorDo(ask.do === 'off'); }
    const was = text, had = att, d: Draft = { text: ask ? ask.task : text.trim(), ...(ask ? { advisor: kyber.advise(true) } : {}), pictures: att.flatMap(a => a.kind === 'picture' ? [a.data] : []), files: att.flatMap(a => a.kind === 'file' ? [{ name: a.name, text: a.text }] : []), audio: att.flatMap(a => a.kind === 'sound' ? [{ name: a.name, data: a.data }] : []).slice(-1) };
    if (d.text.length > 20000) return toast(L('The message is longer than 20,000 characters. Shorten it or attach it as a file.', 'ข้อความยาวเกิน 20,000 ตัวอักษร ย่อลง หรือแนบเป็นไฟล์'), true);
    setText(''); setAtt([]);
    if (!busy) Keyboard.dismiss(); // เห็นคำตอบเต็มจอ · ระหว่างที่ AI ตอบ คีย์บอร์ดอยู่ต่อให้พิมพ์เข้าคิวได้เรื่อย ๆ
    save(draft, '');
    const who = owner(), back = await conv.send(d, kyber.choice());
    if (who !== owner()) return; // ออกจากระบบระหว่างส่ง: ข้อความและของแนบของบัญชีเดิมทิ้งไปพร้อมบัญชี
    if (!back) stats.add('send');
    if (back && gone.current) { save(draft, was); if (had.length) kept.put(draft, had, who); return; } // ไปแชตอื่นแล้ว: รออยู่เป็นร่างของแชตนี้
    if (back) { setText(t => t || was); setAtt(a => a.length ? a : had); } // เซิร์ฟเวอร์ไม่ได้รับ: คืนให้แก้หรือส่งใหม่
  };
  return (
    <View style={{ paddingHorizontal: 8 }} onLayout={e => { size({ all: e.nativeEvent.layout.height }); if (LAB && !shown.current) { shown.current = true; requestAnimationFrame(() => console.log('KYBER_LAB ' + JSON.stringify({ at: 'ready' }))); } }}>
      <Slash text={text} put={setText} onHeight={h => size({ menu: h })} />
      {queue.map((q, i) => (
        <View key={q.key} style={[s.queue, { backgroundColor: c.solid, borderColor: c.line }]}>
          <Txt kind="tiny" tone="muted">{L(`Next ${i + 1}`, `คิว ${i + 1}`)}</Txt><Txt kind="small" numberOfLines={1} style={{ flex: 1 }}>{q.draft.text || L('Files', 'ไฟล์')}</Txt>
          <IconButton name="pen" size={16} label={L('Edit this queued message', 'แก้ข้อความในคิว')} onPress={() => { conv.dropQueued(q.key); setText(t => t.trim() ? q.draft.text + '\n' + t : q.draft.text); setAtt(a => [...attOf(q.draft), ...a]); input.current?.focus(); }} /><IconButton name="x" size={16} label={L('Remove from the queue', 'เอาออกจากคิว')} onPress={() => conv.dropQueued(q.key)} />
        </View>
      ))}
      <View onLayout={e => { const { width: w, height: h } = e.nativeEvent.layout; if (Math.abs(w - box.w) > 1 || Math.abs(h - box.h) > 1) setBox({ w, h }); }}>
        {box.w > 0 && glow && <EdgeLight w={box.w} h={box.h} effort={kyber.effort()} left={leftOf(kyber.snapshot().me?.usage) / 100} busy={busy} flash={flash} />}
        <Glass radius={29}>
          <AdvisorBar live={advisor} />
          {att.length > 0 && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={s.atts}>{att.map(a => (
            <View key={a.key} style={[s.att, { backgroundColor: c.fill }, a.kind === 'picture' && { paddingHorizontal: 0, width: 64 }]}>
              {a.kind === 'picture' ? <Thumb uri={a.uri} name={a.name} /> : a.kind === 'busy' ? <Busy /> : <><Icon name={a.kind === 'sound' ? 'mic' : 'filetext'} size={18} /><Txt kind="small" numberOfLines={1} style={{ maxWidth: 130 }}>{a.name}</Txt></>}
              {a.kind !== 'busy' && <Press label={L(`Remove ${a.name}`, `เอา ${a.name} ออก`)} hitSlop={10} onPress={() => setAtt(x => x.filter(y => y.key !== a.key))} style={[s.drop, { backgroundColor: c.ink }]}><Icon name="x" size={12} color={c.onInk} width={2.6} /></Press>}
            </View>
          ))}</ScrollView>}
          <View style={s.bar}>
            <IconButton name="plus" size={22} label={L('Attach files and tools', 'แนบไฟล์และเครื่องมือ')} onPress={onPlus} testID="plus" style={{ marginLeft: 4 }} />
            {painting && <Press label={L('Creating pictures. Size, or turn it off', 'โหมดสร้างภาพ เลือกขนาดหรือปิด')} onPress={() => openPainting()} testID="painting" style={[s.flag, { backgroundColor: c.wash }]}><Icon name="brush" size={17} color={c.accentText} /></Press>}
            {search && !painting && <Press label={L('Web search is on. Tap to turn it off', 'เปิดค้นเว็บอยู่ แตะเพื่อปิด')} onPress={() => toggleSearch()} style={[s.flag, { backgroundColor: c.wash }]}><Icon name="globe" size={17} color={c.accentText} /></Press>}
            {skills > 0 && !painting && <Press label={L(`${skills} skills on. Choose or turn off`, `เปิด Skill อยู่ ${skills} อัน เลือกหรือปิด`)} onPress={openSkills} testID="skills-on" style={[s.flag, { backgroundColor: c.wash }]}><Icon name="sparkles" size={17} color={c.accentText} /></Press>}
            <TextInput ref={input} testID="composer" value={text} onChangeText={t => { setText(t); stir(); }} multiline {...(Platform.OS === 'web' ? { rows: Math.min(6, text.split('\n').length) } : {})} maxFontSizeMultiplier={1.6} textAlignVertical="center" underlineColorAndroid="transparent"
              placeholder={busy ? 'สั่งงานเพิ่ม หรือพิมพ์แทรก…' : 'พิมพ์คำถาม'} placeholderTextColor={c.muted} accessibilityLabel={L('Message', 'ข้อความ')} style={[s.input, { color: c.ink }]} />
            {!can || voice.on ? <IconButton name="mic" size={20} color={voice.on ? c.accent : undefined} label={voice.on ? L('Stop voice typing', 'หยุดพิมพ์ด้วยเสียง') : L('Type with your voice', 'พิมพ์ด้วยเสียง')} state={{ selected: voice.on }} onPress={() => voice.toggle(text)} testID="mic" /> : null}
            {busy && !can ? <Press label={L('Stop', 'หยุด')} testID="stop" onPress={() => void conv.stop()} style={[s.go, { backgroundColor: c.ink }]}><View style={{ width: 13, height: 13, borderRadius: 3, backgroundColor: c.onInk }} /></Press>
              : <Press label={busy ? L('Add to the queue', 'เข้าคิว') : L('Send', 'ส่ง')} testID="send" disabled={!can} plain onPress={() => void send()} style={[s.go, { backgroundColor: can ? c.ink : c.ink + '73' }]}><Icon name={busy ? 'clock' : 'up'} size={20} color={c.onInk} width={2.2} /></Press>}
          </View>
        </Glass>
      </View>
    </View>
  );
}
const openPainting = () => { const { Sizes } = require('./Plus') as typeof import('./Plus'); openSheet(L('Create image', 'สร้างภาพ'), close => <View style={{ gap: 14 }}><Sizes /><Button title={L('Back to chatting', 'กลับไปแชต')} onPress={() => { kyber.picture(false); close(); }} testID="painting-off" /></View>); };
export function toggleSearch() { const { prefs } = require('../prefs') as typeof import('../prefs'); prefs.set('search', !prefs.get('search')); }
const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', minHeight: 58, paddingRight: 7, paddingVertical: 7 }, input: { flex: 1, minHeight: 44, maxHeight: 168, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 8, fontFamily: 'KyberSans-Regular', fontSize: 16.5, lineHeight: 25 },
  go: { width: 44, height: 44, borderRadius: 21.9, alignItems: 'center', justifyContent: 'center', marginLeft: 2 }, flag: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 3, marginRight: 4 },
  atts: { gap: 10, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 2 }, att: { height: 64, minWidth: 64, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 }, pic: { width: 64, height: 64, borderRadius: 16 }, drop: { position: 'absolute', top: -7, right: -7, width: 23, height: 23, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  queue: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, paddingLeft: 14, marginBottom: 6 },
});
