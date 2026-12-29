import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { short } from '@/core/compact';
import type { Me } from '@/core/models';
import { L } from '@/i18n';
import { Button, Glass, Press, Row, Txt } from '../bits';
import { Icon } from '../Icon';
import { kyber, useKyber } from '../kyber';
import { useLoad } from '../load';
import { openSheet, toast } from '../overlay';
import { prefs } from '../prefs';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { openWeb } from '../web';
import { useWords } from '../words';
import { advisorDo } from './Advisor';
import { openLimits } from './Limits';
import { waysNote } from './Ways';
import { openShorten } from './Shorten';

export type Skill = { id: number; user_id: number; name: string; description?: string | null; content: string; as_text: number };
let kept: { user: number; list: Skill[] } | null = null;
const mine = (): Skill[] | null => kept && kept.user === kyber.snapshot().me?.id ? kept.list : null;
const load = async (): Promise<Skill[]> => { const list = await kyber.api<Skill[]>('/api/skills'); kept = { user: kyber.snapshot().me?.id ?? 0, list }; return list; };
/** เปิดหรือปิด Skill · ใช้พร้อมกันได้สามอัน (เหมือนเว็บ) */
export function flipSkill(id: number): void {
  const now = prefs.get('skills') ?? []; if (!now.includes(id) && now.length >= 3) return toast(L('Up to 3 skills at a time.', 'เปิด Skill ได้สูงสุด 3 อัน'), true);
  const next = now.includes(id) ? now.filter(x => x !== id) : [...now, id]; prefs.set('skills', next.length ? next : undefined); kyber.snapshot().conv?.use(kyber.choice());
}
/** คำอธิบายของ Skill · ของระบบเป็นไทยในฐานข้อมูล หน้าอังกฤษใช้คำแปลเดียวกับเว็บ */
function useAbout(list: Skill[] | null | undefined): (x: Skill) => string { const words = useWords(useMemo(() => (list ?? []).filter(x => !x.user_id && x.description).map(x => x.description!), [list])); return x => x.description ? x.user_id ? x.description : words(x.description) : x.user_id ? x.content.slice(0, 80) : ''; }
type Item = { key: string; name: string; kind: string; note: string; on?: boolean; run: () => void };
const compactNote = (me: Me | null): string => me?.auto_compact === false ? L('Off: choose when long chats are summed up', 'ปิดอยู่: ตั้งว่าแชตยาวแค่ไหนแล้วให้สรุปส่วนเก่า') : me?.compact_at ? L(`Shortens at ${short(me.compact_at)}. Tap to change`, `ย่อแชตเมื่อ context ถึง ${short(me.compact_at)} แตะเพื่อเปลี่ยน`) : L('Choose the context size at which chats shorten. 400k is suggested', 'ตั้งว่า context ถึงเท่าไรแล้วให้ย่อแชต แนะนำ 400k');
/** พิมพ์ / ในช่องพิมพ์: คำสั่งของ Kyber แล้ว Skill และคำสั่งที่บันทึกไว้ (slashSkills ใน astracode/public/app.js) */
export function Slash({ text, put, onHeight }: { text: string; put: (t: string) => void; onHeight: (h: number) => void }) {
  const { c } = useTheme(), { me, conv } = useKyber(), on = usePref('skills') ?? [], advising = usePref('adv') === true, [skills, set] = useState(mine), about = useAbout(skills), q = /^\/([^\s/]*)$/.exec(text)?.[1]?.toLowerCase();
  useEffect(() => { if (q !== undefined) load().then(set, () => {}); }, [q === undefined]);
  useLayoutEffect(() => { if (q === undefined) onHeight(0); }, [q === undefined]);
  if (q === undefined) return null;
  const cmd = L('command', 'คำสั่ง'), own: Item[] = [
    { key: 'usage', name: 'usage', kind: cmd, note: L('Your limit, credit and plan', 'ลิมิต เครดิต และแพลนของคุณ'), run: () => { if (conv) openLimits(conv); } },
    { key: 'autocompact', name: 'autocompact', kind: cmd, note: compactNote(me), run: () => openShorten() },
    { key: 'advisor', name: 'advisor', kind: cmd, note: advising ? L('On: choose the model, how often, or turn it off', 'เปิดอยู่: เลือกที่ปรึกษา จำนวนครั้ง หรือปิด') : L('Let this model ask a stronger one on hard points', 'ให้โมเดลนี้ถามโมเดลที่เก่งกว่าเมื่อเจอจุดยาก'), run: () => advisorDo() },
    { key: 'ways', name: 'ways', kind: cmd, note: waysNote(), run: () => put('/ways ') },
  ];
  const items = [...own.filter(x => x.name.startsWith(q)), ...(skills ?? []).filter(s => !q || s.name.toLowerCase().includes(q) || `${s.description ?? ''} ${about(s)}`.toLowerCase().includes(q)).map((s): Item => ({ key: 's' + s.id, name: s.name, kind: s.as_text ? L('prompt', 'พรอมต์') : '', note: about(s), on: !s.as_text && on.includes(s.id), run: () => { if (s.as_text) put(s.content); else flipSkill(s.id); } }))].slice(0, 8);
  return (
    <View onLayout={e => onHeight(e.nativeEvent.layout.height)} style={{ paddingBottom: 8 }} testID="slash">
      <Glass radius={22} open>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 236 }} contentContainerStyle={{ padding: 6 }}>
          {items.map(x => <Press key={x.key} onPress={() => { put(''); x.run(); }} label={[x.name, x.note].filter(Boolean).join('. ')} state={x.on === undefined ? undefined : { selected: x.on }} testID={'slash-' + x.name} style={s.row}>
            <View style={{ flex: 1, minWidth: 0 }}><Txt kind="label" numberOfLines={1} style={{ fontFamily: 'KyberSans-SemiBold' }}>/{x.name}{x.kind ? <Txt kind="small" tone="muted">{'  ' + x.kind}</Txt> : null}</Txt>{x.note ? <Txt kind="small" tone="body" numberOfLines={2}>{x.note}</Txt> : null}</View>{x.on && <Icon name="check" size={18} color={c.accentText} />}
          </Press>)}
          {!items.length && <Txt kind="small" tone="body" style={{ padding: 12 }}>{L('No skill or command matches', 'ไม่พบ Skill หรือคำสั่งที่ตรงกัน')}</Txt>}
        </ScrollView>
      </Glass>
    </View>
  );
}
/** เลือก Skill ที่ใช้ในแชต · สร้างหรือแก้ทำในหน้าเว็บ */
export const openSkills = (): void => { openSheet('Skills', close => <Skills close={close} />); };
function Skills({ close }: { close: () => void }) {
  const on = usePref('skills') ?? [], { data, wait } = useLoad(load, { again: true }), list = data?.filter(x => !x.as_text), about = useAbout(data);
  return (
    <View style={{ gap: 6 }}>
      <Txt tone="body">{L('The AI follows the skills you turn on. Up to 3 at a time.', 'AI ทำตาม Skill ที่เปิดไว้ เปิดพร้อมกันได้ 3 อัน')}</Txt>
      <Button title={L('Create or edit skills', 'สร้างหรือแก้ Skill')} icon="pen" style={{ marginVertical: 6, alignSelf: 'flex-start' }} onPress={() => { close(); openWeb('/chat?open=skills', 'Skills'); }} />
      {!list ? wait : list.length ? list.map(x => <Row key={x.id} icon="sparkles" title={x.name} note={about(x) || undefined} on={on.includes(x.id)} onPress={() => flipSkill(x.id)} testID={'skill-' + x.id} />) : <Txt kind="small" tone="muted">{L('No skills yet.', 'ยังไม่มี Skill')}</Txt>}
    </View>
  );
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 } });
