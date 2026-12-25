import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { day, L } from '@/i18n';
import { Button, IconButton, Press, Txt } from './bits';
import { kyber, useKyber } from './kyber';
import { confirm, openSheet, toast } from './overlay';
import { useTheme } from './theme';

type Fact = { id: number; text: string; kind: string | null; src: string; created_at: number; updated_at: number | null; chat: string | null; gone?: boolean };
const KINDS = (): [string, string][] => [['you', L('About you', 'เกี่ยวกับคุณ')], ['like', L('How you like things done', 'แบบที่คุณชอบ')], ['work', L('What you work on', 'งานที่ทำอยู่')], ['', L('Other', 'อื่น ๆ')]];
const MODES = (): [number, string, string][] => [
  [1, L('Auto', 'จำเอง'), L('The AI remembers lasting things from Chat and Code, such as your name, your work and how you like things done. Each time it does, you can undo it under the answer.', 'AI จำเรื่องที่ใช้ได้นานจากแชตและ Code เช่น ชื่อ งานที่ทำ หรือแบบที่คุณชอบ ทุกครั้งที่จำจะมีปุ่มยกเลิกใต้คำตอบ')],
  [0, L('Ask first', 'ถามก่อน'), L('The AI suggests what to remember under its answer and saves it only when you tap.', 'AI เสนอเรื่องที่น่าจำไว้ใต้คำตอบ และบันทึกเมื่อคุณกดเท่านั้น')],
  [-1, L('Off', 'ปิด'), L('The AI does not use the facts below, remember new ones or search older chats. What is saved stays until you delete it.', 'AI ไม่ใช้เรื่องด้านล่าง ไม่จำเรื่องใหม่ และไม่ค้นแชตเก่า เรื่องที่จำไว้แล้วยังอยู่จนกว่าคุณจะลบ')],
];
const bad = (e: unknown) => toast((e as Error).message, true);
export const openMemory = () => { openSheet(L('Memory', 'ความจำ'), () => <Memory />, { tall: true }); };
/** ความจำข้ามแชต: ดู เพิ่ม แก้ ลบ เอากลับ และเลือกว่าให้ AI จำอย่างไร */
function Memory() {
  const { me } = useKyber(), { c } = useTheme(), [rows, set] = useState<Fact[] | null>(null), [add, setAdd] = useState(''), [q, find] = useState(''), [edit, setEdit] = useState<{ id: number; text: string } | null>(null), mode = me?.auto_memory ?? 1;
  const load = () => kyber.api<Fact[]>('/api/memories').then(set, bad);
  useEffect(() => { void load(); }, []);
  const pick = (v: number) => { const was = mode; kyber.patchMe({ auto_memory: v }); kyber.api('/api/me', { method: 'PUT', body: { auto_memory: v } }).catch(e => { kyber.patchMe({ auto_memory: was }); bad(e); }); };
  const save = () => { const t = add.trim(); if (!t) return; setAdd(''); kyber.api('/api/memories', { body: { text: t } }).then(load, e => { setAdd(t); bad(e); }); };
  const drop = (f: Fact) => { set(r => r!.map(x => x.id === f.id ? { ...x, gone: true } : x)); kyber.api('/api/memories/' + f.id, { method: 'DELETE' }).catch(e => { set(r => r!.map(x => x.id === f.id ? { ...x, gone: false } : x)); bad(e); }); };
  const again = (f: Fact) => kyber.api<{ id: number }>('/api/memories', { body: { text: f.text, kind: f.kind } }).then(r => set(l => l!.map(x => x.id === f.id ? { ...x, id: r.id, gone: false } : x)), bad);
  const change = () => { if (!edit) return; const f = rows!.find(x => x.id === edit.id)!, t = edit.text.trim(); setEdit(null); if (!t || t === f.text) return; kyber.api('/api/memories/' + f.id, { method: 'PUT', body: { text: t, kind: f.kind } }).then(load, bad); };
  const groups = useMemo(() => { const w = q.trim().toLowerCase(), hit = (rows ?? []).filter(r => !w || r.text.toLowerCase().includes(w)); return KINDS().map(([k, name]) => ({ name, list: hit.filter(r => (r.kind ?? '') === k) })).filter(g => g.list.length); }, [rows, q]);
  const from = (f: Fact) => [{ chat: L('From chat', 'จากแชต') + (f.chat ? ` "${f.chat}"` : ''), code: L('From Code', 'จาก Code'), cloud: L('From Kyber Cloud', 'จาก Kyber Cloud'), user: L('Saved by you', 'คุณบันทึกเอง'), import: L('Imported', 'นำเข้ามา') }[f.src] ?? '', day(f.updated_at ?? f.created_at)].filter(Boolean).join(' · ');
  const input = [s.input, { color: c.ink, backgroundColor: c.fill }];
  return (
    <View style={{ gap: 12 }}>
      <View style={[s.seg, { backgroundColor: c.fill }]} accessibilityRole="radiogroup">{MODES().map(([v, t]) => <Press key={v} accessibilityRole="radio" state={{ checked: v === mode, selected: v === mode }} label={t} testID={'mode-' + v} onPress={() => pick(v)} style={[s.one, v === mode && { backgroundColor: c.pill }]}><Txt kind="label" maxFontSizeMultiplier={1.3}>{t}</Txt></Press>)}</View>
      <Txt kind="small" tone="muted">{MODES().find(x => x[0] === mode)?.[2]}</Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}><TextInput value={add} onChangeText={setAdd} maxLength={300} onSubmitEditing={save} placeholder={L('Add one, e.g. I build sites with Next.js', 'เพิ่มเอง เช่น ผมทำเว็บด้วย Next.js')} placeholderTextColor={c.muted} accessibilityLabel={L('Add a fact to remember', 'เพิ่มเรื่องที่อยากให้จำ')} testID="mem-add" style={[...input, { flex: 1, minWidth: 0 }]} /><Button title={L('Add', 'เพิ่ม')} disabled={!add.trim()} onPress={save} testID="mem-save" /></View>
      {(rows?.length ?? 0) > 8 && <TextInput value={q} onChangeText={find} placeholder={L('Search memory', 'ค้นในความจำ')} placeholderTextColor={c.muted} accessibilityLabel={L('Search memory', 'ค้นในความจำ')} style={input} />}
      {!rows ? <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt> : !groups.length ? <Txt tone="body">{q ? L('Nothing matches.', 'ไม่มีเรื่องที่ตรงกับคำนี้') : L('Nothing yet. Tell the AI in a chat, e.g. "I build sites with React and like short code".', 'ยังไม่มีเรื่องที่จำไว้ เล่าให้ AI ฟังในแชตได้เลย เช่น "ผมทำเว็บด้วย React ชอบโค้ดสั้น ๆ"')}</Txt>
        : groups.map(g => <View key={g.name}><Txt kind="small" tone="muted" accessibilityRole="header">{g.name}</Txt>{g.list.map(f => f.gone ? <View key={f.id} style={s.row}><Txt kind="row" tone="muted" style={{ flex: 1 }}>{L('Deleted', 'ลบแล้ว')}</Txt><Button title={L('Bring back', 'เอากลับ')} onPress={() => void again(f)} testID="mem-back" /></View>
          : edit?.id === f.id ? <View key={f.id} style={{ gap: 8, paddingVertical: 8 }}><TextInput autoFocus multiline maxLength={300} value={edit.text} onChangeText={text => setEdit({ id: f.id, text })} accessibilityLabel={L('Edit this fact', 'แก้เรื่องนี้')} style={[...input, { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]} /><View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}><Button quiet title={L('Cancel', 'ไม่แก้')} onPress={() => setEdit(null)} /><Button main title={L('Save', 'บันทึก')} onPress={change} /></View></View>
            : <View key={f.id} style={[s.row, { borderColor: c.line }]}><View style={{ flex: 1 }}><Txt kind="row">{f.text}</Txt><Txt kind="tiny" tone="muted">{from(f)}</Txt></View><IconButton name="pen" size={17} color={c.muted} label={L('Edit: ', 'แก้: ') + f.text} onPress={() => setEdit({ id: f.id, text: f.text })} /><IconButton name="trash" size={17} color={c.muted} label={L('Delete: ', 'ลบ: ') + f.text} onPress={() => drop(f)} testID={'mem-del-' + f.id} /></View>)}</View>)}
      {(rows?.filter(r => !r.gone).length ?? 0) > 1 && <Button quiet danger title={L('Delete everything', 'ลบทั้งหมด')} onPress={() => void confirm({ title: L('Delete all memories?', 'ลบความจำทั้งหมดไหม'), text: L('This cannot be undone.', 'ย้อนกลับไม่ได้'), ok: L('Delete all', 'ลบทั้งหมด'), danger: true }).then(y => { if (y) kyber.api('/api/memories', { method: 'DELETE', body: { all: true } }).then(load, bad); })} />}
    </View>
  );
}
const s = StyleSheet.create({ seg: { flexDirection: 'row', borderRadius: 24, padding: 3 }, one: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, input: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, fontFamily: 'KyberSans-Regular', fontSize: 16 }, row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth } });
