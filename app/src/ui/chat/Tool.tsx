import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { L } from '@/i18n';
import { errorText } from '@/i18n/errors';
import { Button, Txt } from '../bits';
import { Icon, type IconName } from '../Icon';
import { kyber } from '../kyber';
import { toast } from '../overlay';
import { useTheme } from '../theme';
import { openWeb } from '../web';

/** เครื่องมือที่ลูกค้าให้ AI เขียน (astracode/src/mytools.js) */
export type Mine = { id: number; name: string; title: string; about: string; status: string; ver: number; shown: number; last: number; hosts: string[]; writes: boolean; ask: boolean; keys: { name: string; about?: string; set: boolean }[]; tested: { in?: unknown; got?: string; state: string; error?: string }[]; runs?: number };
const brief = (v: unknown, n = 90) => { const one = (x: unknown) => x == null ? '-' : typeof x === 'object' ? JSON.stringify(x) : String(x), s = v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).filter(([, x]) => x !== false).map(([k, x]) => x === true ? k : `${k} ${one(x)}`).join(' · ') : one(v); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const read = (s?: string) => { try { return JSON.parse(s ?? ''); } catch { return s; } };

/** การ์ดเครื่องมือใต้คำตอบ: ทำอะไร ออกเน็ตที่ไหน ลองแล้วได้อะไร แล้วผู้ใช้กดเปิดเอง */
export function ToolCard({ id, v, title }: { id: number; v: number; title: string }) {
  const { c } = useTheme(), [t, set] = useState<Mine | null>(null), [gone, setGone] = useState(false), [keys, type] = useState<Record<string, string>>({}), [busy, wait] = useState(false), [bad, setBad] = useState('');
  const load = () => kyber.api<Mine>(`/api/tools/${id}?v=${v}`).then(set, e => (e as { status?: number }).status === 404 ? setGone(true) : setBad(errorText(e)));
  useEffect(() => { void load(); }, [id, v]);
  const fact = (icon: IconName, text: string) => <View key={text} style={{ flexDirection: 'row', gap: 9 }}><View style={{ paddingTop: 3 }}><Icon name={icon} size={16} color={c.muted} /></View><Txt kind="small" tone="body" style={{ flex: 1 }}>{text}</Txt></View>;
  const use = async () => {
    wait(true); setBad('');
    try {
      const typed = Object.fromEntries(Object.entries(keys).filter(([, x]) => x.trim()).map(([k, x]) => [k, x.trim()]));
      if (Object.keys(typed).length) { const r = await kyber.api<Mine>(`/api/tools/${id}/keys`, { method: 'PUT', body: { ver: v, keys: typed } }); type({}); set(r); const fail = r.tested.find(x => x.state === 'fail'); if (fail) return setBad(fail.error ?? L('It did not work with this key.', 'ลองกับคีย์นี้แล้วไม่ผ่าน')); }
      set(await kyber.api<Mine>(`/api/tools/${id}/use`, { body: { ver: v } }));
      toast(L('Turned on. The AI can use it in every chat.', 'เปิดใช้แล้ว AI เรียกเองได้ในทุกแชต'));
    } catch (e) { setBad(errorText(e)); } finally { wait(false); }
  };
  const on = t?.status === 'on' && t.ver === t.shown, older = !!t && t.last > t.shown, ok = t?.tested.filter(x => x.state === 'ok') ?? [], manage = <Button quiet title={L('Manage', 'จัดการ')} onPress={() => openWeb('/chat', L('My tools', 'เครื่องมือของฉัน'), 'tools')} />;
  const note = gone ? L('This tool or version was deleted.', 'เครื่องมือหรือเวอร์ชันนี้ถูกลบไปแล้ว') : !t ? bad || L('Loading…', 'กำลังโหลด…') : on ? L('On. The AI can use it in every chat.', 'เปิดใช้แล้ว AI เรียกเองได้ในทุกแชต') : older ? L('There is a newer version.', 'มีเวอร์ชันใหม่กว่านี้แล้ว') : t.about;
  return (
    <View testID={'tool-' + id} style={[s.card, { backgroundColor: c.solid, borderColor: c.line }]}>
      <View style={{ flexDirection: 'row', gap: 12 }}><View style={[s.icon, { backgroundColor: on ? c.wash : c.fill }]}><Icon name="wrench" size={19} color={on ? c.accentText : undefined} /></View><View style={{ flex: 1 }}><Txt kind="name">{t?.title || title}</Txt><Txt kind="small" tone="body">{note}</Txt></View></View>
      {t && !gone && !on && !older && <>
        {ok.length > 0 && <View style={[s.tried, { backgroundColor: c.fill }]}><Txt kind="tiny" tone="muted">{L(`Tried on ${ok.length} ${ok.length > 1 ? 'examples' : 'example'}, passed`, `ลองแล้วผ่าน ${ok.length} ตัวอย่าง`)}</Txt>{ok.slice(0, 3).map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 10 }}><Txt kind="small" tone="muted" style={{ flex: 1 }}>{brief(x.in) || L('nothing to enter', 'ไม่ต้องใส่อะไร')}</Txt><Txt kind="small" style={{ flex: 1, fontFamily: 'KyberSans-SemiBold' }}>{brief(read(x.got))}</Txt></View>)}</View>}
        {t.hosts.length ? fact('globe', L('Can only reach ', 'ต่อเน็ตได้เฉพาะ ') + t.hosts.join(', ')) : fact('shield', L('Runs in a closed box, without internet', 'ทำงานในกล่องปิด ไม่ออกเน็ต'))}
        {t.writes && fact('hand', t.ask ? L('It can send or change data outside, so the AI asks you before every run', 'ส่งหรือแก้ข้อมูลข้างนอกได้ AI จึงถามคุณก่อนใช้ทุกครั้ง') : L('It can send or change data outside, and you chose not to be asked', 'ส่งหรือแก้ข้อมูลข้างนอกได้ และคุณตั้งไว้ว่าไม่ต้องถาม'))}
        {t.tested.some(x => x.state === 'skip') && t.keys.every(k => k.set) && fact('alert', L('Examples that would send real data have not been tried', 'ตัวอย่างที่ต้องส่งข้อมูลจริงยังไม่ได้ลอง'))}
        {t.keys.map(k => <View key={k.name}><Txt kind="small">{k.name}{k.about ? <Txt kind="small" tone="muted">{'  ' + k.about}</Txt> : null}</Txt><TextInput secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" value={keys[k.name] ?? ''} onChangeText={x => type(o => ({ ...o, [k.name]: x }))} placeholder={k.set ? L('Entered. Type to replace it.', 'ใส่แล้ว พิมพ์ใหม่เมื่อจะเปลี่ยน') : L('Paste the key here', 'วางคีย์ที่นี่')} placeholderTextColor={c.muted} accessibilityLabel={k.name} style={[s.key, { color: c.ink, backgroundColor: c.fill }]} /></View>)}
        {bad ? <Txt kind="small" tone="red" accessibilityLiveRegion="polite">{bad}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}><Button main busy={busy} disabled={t.keys.some(k => !k.set && !keys[k.name]?.trim())} title={t.ver ? L('Switch to this version', 'เปลี่ยนเป็นเวอร์ชันนี้') : L('Use this tool', 'ใช้เครื่องมือนี้')} onPress={() => void use()} style={{ flex: 1 }} testID="tool-use" />{manage}</View>
      </>}
      {(on || older) && <View style={{ flexDirection: 'row' }}>{manage}</View>}
    </View>
  );
}
const s = StyleSheet.create({ card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 11 }, icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }, tried: { borderRadius: 14, padding: 12, gap: 4 }, key: { minHeight: 46, borderRadius: 14, paddingHorizontal: 14, marginTop: 4, fontFamily: 'KyberMono-Regular', fontSize: 14 } });
