import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import { memo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import type { Message, Conversation } from '@/core/chat';
import { plainOf, saidOf } from '@/core/marks';
import { sizeOf } from '@/core/paste';
import type { ListRow } from '@/core/rows';
import type { Step } from '@/core/steps';
import { baht, L, lang } from '@/i18n';
import { Button, IconButton, Press, Row, Strip, Txt } from '../bits';
import { Icon } from '../Icon';
import { Area } from '../Inputs';
import { kyber } from '../kyber';
import { bad } from '../load';
import { Markdown } from '../Markdown';
import { openSheet, toast } from '../overlay';
import { useTheme } from '../theme';
import { openWeb } from '../web';
import { Asks, Cards, Follow, Memories, Pictures, Results, Sources, Todo } from './Cards';
import { money } from '@/core/advisor';
import { openSentFile } from './FileText';
import { Logo } from './Logo';
import { openSteps, Steps } from './Steps';

const copy = (t: string) => { void Clipboard.setStringAsync(t); toast(L('Copied', 'คัดลอกแล้ว')); };
type Do = { onEdit(m: Message): void; onType(): void; onMore(key: string): void };

export const ChatRowView = memo(function ChatRowView({ row: r, conv, act }: { row: ListRow; conv: Conversation; act: Do }) {
  const { c } = useTheme(), m = r.m;
  switch (r.type) {
    case 'said': {
      const text = r.said.text;
      return (
        <View style={s.said}>
          {r.said.pictures.length > 0 && <Pictures list={r.said.pictures} />}
          {(!!text || r.said.files.length > 0 || r.said.sounds.length > 0) && <View style={[s.bubble, { backgroundColor: c.dark ? '#2e2f2b' : '#e4e4df' }]}>{!!text && <Txt selectable style={{ fontSize: 16.5, lineHeight: 28 }}>{text}</Txt>}{r.said.files.map((f, k) => { const chat = kyber.snapshot().conv?.snapshot().id; return <Press key={k} disabled={m.id == null || !chat} plain label={L(`${f.name}. See the text`, `${f.name} ดูข้อความในไฟล์`)} onPress={() => openSentFile(chat!, m.id!, k, f.name)} testID="sent-file" style={s.file}><Icon name="filetext" size={16} color={c.muted} /><Txt kind="small" tone="body" style={{ flexShrink: 1 }}>{f.name}</Txt><Txt kind="tiny" tone="muted">{sizeOf(f.chars)}</Txt></Press>; })}{r.said.sounds.map((f, i) => <View key={i} style={s.file}><Icon name="mic" size={16} color={c.muted} /><Txt kind="small" tone="body" style={{ flexShrink: 1 }}>{f}</Txt></View>)}</View>}
          {!!text && <View style={{ flexDirection: 'row' }}><IconButton name="copy" size={16} color={c.muted} label={L('Copy your message', 'คัดลอกข้อความ')} onPress={() => copy(text)} />{m.id != null && <IconButton name="pen" size={16} color={c.muted} label={L('Edit and ask again', 'แก้แล้วถามใหม่')} onPress={() => act.onEdit(m)} testID={'edit-' + m.id} />}</View>}
        </View>
      );
    }
    case 'auto': return <Auto title={r.kind === 'allowed' ? L('Result of the tool you allowed', 'ผลจากเครื่องมือที่อนุญาต') : r.kind === 'python' ? L('Python result', 'ผลรัน Python') : L('Result from your computer', 'ผลจากเครื่อง')} text={r.text} />;
    case 'results': return <Results tasks={r.tasks} />;
    case 'steps': return <Steps m={m} steps={r.steps} live={r.live} />;
    case 'advice': return <Advice m={m} step={r.step} />;
    case 'sum': return <View style={s.sum} testID="summed-up"><View style={[s.rule, { backgroundColor: c.line }]} /><Txt kind="tiny" tone="body" style={{ flexShrink: 1, textAlign: 'center' }}>{L('Messages above were summed up. The AI reads the summary', 'ข้อความด้านบนถูกสรุปแล้ว AI อ่านจากฉบับสรุป')}</Txt><View style={[s.rule, { backgroundColor: c.line }]} /></View>;
    case 'text': return r.gap ? <View style={{ marginTop: 12 }}><Markdown text={r.text} live={r.live} /></View> : <Markdown text={r.text} live={r.live} />; // ตัวแสดงผลตัดระยะท้ายของย่อหน้าสุดท้ายทิ้ง
    case 'more': return <Press onPress={() => act.onMore(m.key)} label={r.open ? L('Hide the details', 'ย่อรายละเอียด') : L('Read all the details', 'อ่านรายละเอียดทั้งหมด')} style={s.more}><Txt kind="label" tone="accent">{r.open ? L('Hide the details', 'ย่อรายละเอียด') : L('Read all the details', 'อ่านรายละเอียดทั้งหมด')}</Txt><Icon name="down" size={16} color={c.accentText} /></Press>;
    case 'blank': return <Txt tone="muted" style={{ marginVertical: 6 }}>{m.stopped ? L('Stopped before the first word.', 'หยุดก่อนได้คำแรก') : L('The model sent no text. Rephrase the question or choose another model.', 'โมเดลไม่ได้ส่งข้อความกลับมา ลองเปลี่ยนคำถามหรือเปลี่ยนโมเดล')}</Txt>;
    case 'ask': return <Asks asks={r.asks} active={r.active} onType={act.onType} />;
    case 'image': return <View style={[s.note, { backgroundColor: c.fill, flexWrap: 'wrap' }]}><Icon name="image" size={17} color={c.muted} /><Txt kind="small" tone="body" style={{ flex: 1 }}>{L('Picture asked for: ', 'สั่งสร้างรูป: ') + r.prompt.slice(0, 200)}</Txt><Button title={L('Create it', 'สร้างรูปนี้')} icon="brush" onPress={() => void conv.paint(r.prompt, { silent: true, size: r.size })} testID="paint-now" /></View>;
    case 'tryit': return <View style={{ alignItems: 'flex-start', marginVertical: 4 }}><Button icon="play" title={r.langs.includes('python') ? L('Run or preview', 'รันหรือดูตัวอย่าง') : L('Preview', 'ดูตัวอย่าง')} onPress={() => openWeb('/chat?id=' + (conv.snapshot().id ?? ''), conv.snapshot().title || 'Kyber')} testID="try-it" /></View>;
    case 'cards': return <Cards m={m} cards={r.cards} />;
    case 'sources': return <Sources sources={r.sources} />;
    case 'memory': return <Memories m={m} notes={r.notes} />;
    case 'todos': return <View style={[s.todos, { backgroundColor: c.fill }]}><Txt kind="label">{L('Plan', 'แผนงาน')} · {m.todos!.filter(x => x.status === 'completed').length}/{m.todos!.length}</Txt>{m.todos!.map((x, i) => <Todo key={i} text={x.content} state={x.status} />)}</View>;
    case 'notes': return <View style={{ gap: 2, marginVertical: 4 }}>{m.stopped && <Txt kind="small" tone="muted">{L('You stopped this answer.', 'คุณหยุดคำตอบนี้')}</Txt>}{(m.notes ?? []).map((n, i) => <Txt key={i} kind="small" tone="muted">{noteText(n)}</Txt>)}</View>;
    case 'follow': return <Follow follows={r.follows} />;
    case 'acts': return (
      <View style={s.acts}>
        <IconButton name="copy" size={17} color={c.muted} label={L('Copy the answer', 'คัดลอกคำตอบ')} onPress={() => copy(plainOf(m.content))} testID="act-copy" />
        {m.id != null && <><IconButton name="thumbup" size={17} color={m.vote === 1 ? c.accentText : c.muted} state={{ selected: m.vote === 1 }} label={L('Good answer', 'คำตอบดี')} onPress={() => conv.vote(m, 1).catch(bad)} /><IconButton name="thumbdown" size={17} color={m.vote === -1 ? c.accentText : c.muted} state={{ selected: m.vote === -1 }} label={L('Bad answer', 'คำตอบไม่ดี')} onPress={() => conv.vote(m, -1).catch(bad)} /></>}
        {r.last && <IconButton name="refresh" size={17} color={c.muted} label={L('Answer again', 'ตอบใหม่')} onPress={() => void conv.regenerate(kyber.choice())} testID="act-again" />}
        <IconButton name="more" size={18} color={c.muted} label={L('More', 'เพิ่มเติม')} onPress={() => more(m, conv)} testID="act-more" />
        <Txt kind="tiny" tone="muted" numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>{[m.model, m.cost ? baht(m.cost) : ''].filter(Boolean).join(' · ')}</Txt>
      </View>
    );
  }
});
const noteText = (n: NonNullable<Message['notes']>[number]) => n.kind === 'wallet' ? L('This model is outside your plan. It was paid from your Wallet.', 'โมเดลนอกแพลน ตัดเงินจาก Wallet ตามราคาขาย') : n.kind === 'overflow' ? L('Your limit is used up. This answer was paid from your Wallet.', 'ลิมิตเต็ม คำตอบนี้ใช้เงินใน Wallet')
  : n.kind === 'fallback' ? n.declined ? L(`The model's filter declined this request, so this answer is from ${n.model}.`, `ตัวกรองของโมเดลไม่รับคำขอนี้ จึงตอบด้วย ${n.model}`) : L(`The chosen model was not available, so ${n.model} answered.`, `โมเดลที่เลือกขัดข้อง จึงตอบด้วย ${n.model}`) : n.kind === 'smart' ? L(`${n.planner} planned, ${n.executor} did the work.`, `${n.planner} วางแผน ${n.executor} ลงมือ`) : n.kind === 'bon' ? L('Combined from ', 'รวมคำตอบจาก ') + n.models.join(', ')
    : n.kind === 'trimmed' ? L('This chat is very long. The oldest messages were left out of what the AI reads.', 'แชตยาวมาก ข้อความเก่าสุดบางส่วนไม่ได้ส่งให้ AI อ่าน') : L('Older messages were summed up to save room.', 'สรุปข้อความเก่าไว้เพื่อประหยัดที่');

/** ที่ปรึกษาคนไหนตอบเรื่องอะไร ใช้ไปเท่าไร · แตะ = คำแนะนำเต็ม */
function Advice({ m, step }: { m: Message; step: Step }) {
  const { c } = useTheme(), title = L(`Advice from ${step.app ?? ''}`, `คำแนะนำจาก ${step.app ?? ''}`), sub = [money(step, lang()), step.q ?? ''].filter(Boolean).join(' · ');
  return <Press onPress={() => openSteps(m.key, step.id)} label={`${title}. ${sub}`} accessibilityHint={L('Opens the advice', 'เปิดอ่านคำแนะนำ')} testID="advice" style={[s.advice, { backgroundColor: c.fill }]}><View style={{ width: 24, alignItems: 'center' }}><Logo name={step.app ?? ''} size={20} /></View><View style={{ flex: 1, minWidth: 0 }}><Txt kind="label" numberOfLines={1} style={{ fontFamily: 'KyberSans-SemiBold' }}>{title}</Txt>{sub ? <Txt kind="small" tone="body" numberOfLines={1}>{sub}</Txt> : null}</View><Icon name="right" size={16} color={c.muted} /></Press>;
}
function Auto({ title, text }: { title: string; text: string }) {
  const { c } = useTheme(), [open, set] = useState(false);
  return <View style={[s.auto, { backgroundColor: c.fill }]}><Press onPress={() => set(!open)} label={title} state={{ expanded: open }} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 46, paddingHorizontal: 14 }}><Icon name="check" size={17} color={c.green} /><Txt kind="small" style={{ flex: 1 }}>{title}</Txt><Icon name="down" size={15} color={c.muted} /></Press>{open && <Txt kind="mono" tone="body" selectable style={{ padding: 14, paddingTop: 0 }}>{text.slice(0, 6000)}</Txt>}</View>;
}
let talking = false;
const speak = (t: string) => { if (talking) { void Speech.stop(); talking = false; return; } const text = t.replace(/```[\s\S]*?```/g, ' ').replace(/[#*_`>|]/g, '').slice(0, 3900); talking = true; Speech.speak(text, { language: /[\u0E00-\u0E7F]/.test(text) ? 'th-TH' : 'en-US', onDone: () => { talking = false; }, onStopped: () => { talking = false; }, onError: () => { talking = false; toast(L('This phone cannot read it aloud.', 'เครื่องนี้อ่านออกเสียงไม่ได้'), true); } }); };
function more(m: Message, conv: Conversation): void {
  const text = plainOf(m.content);
  openSheet(L('This answer', 'คำตอบนี้'), close => { const go = (f: () => void) => () => { close(); setTimeout(f, 200); }; return <View>
    <Row icon="share" title={L('Share the text', 'แชร์ข้อความ')} onPress={go(() => void Share.share({ message: text }))} testID="more-share" />
    <Row icon="volume" title={talking ? L('Stop reading', 'หยุดอ่าน') : L('Read aloud', 'อ่านออกเสียง')} onPress={go(() => speak(text))} />
    {m.id != null && <Row icon="bookmark" title={m.starred ? L('Remove from saved', 'เอาออกจากที่บันทึก') : L('Save', 'บันทึกไว้')} onPress={go(() => conv.star(m).then(() => toast(m.starred ? L('Removed', 'เอาออกแล้ว') : L('Saved', 'บันทึกแล้ว')), bad))} testID="more-save" />}
    {m.id != null && <Row icon="branch" title={L('Continue in a new chat from here', 'แตกแชตใหม่จากตรงนี้')} note={L('This chat stays as it is', 'แชตเดิมไม่เปลี่ยน')} testID="more-branch" onPress={go(() => kyber.api<{ id: number }>(`/api/chats/${conv.snapshot().id}/branch`, { body: { message_id: m.id } }).then(b => { void kyber.list?.refresh(); kyber.open(b.id); toast(L('This is the new chat.', 'นี่คือแชตใหม่')); }, bad))} />}
    {m.id != null && <Row icon="bulb" title={L('Remember this', 'ให้ AI จำเรื่องนี้')} testID="more-remember" onPress={go(() => openSheet(L('Remember this', 'ให้ AI จำเรื่องนี้'), c2 => <Remember text={text} close={c2} />))} />}
    {text.length > 200 && <Row icon="filetext" title={L('Open as a document', 'เปิดเป็นเอกสาร')} note={L('Edit it, then save as Word or PDF', 'แก้แล้วบันทึกเป็น Word หรือ PDF')} onPress={go(() => openWeb('/chat?id=' + (conv.snapshot().id ?? ''), 'Canvas'))} />}
    {m.id != null && <Row icon="flag" title={L('Report this answer', 'รายงานคำตอบนี้')} note={L('Harmful, illegal or wrong', 'ไม่เหมาะสม ผิดกฎหมาย หรือข้อมูลผิด')} onPress={go(() => openSheet(L('Report this answer', 'รายงานคำตอบนี้'), c2 => <Report send={t => { c2(); conv.report(m, t).then(() => toast(L('Reported. Thank you.', 'ส่งรายงานแล้ว ขอบคุณครับ')), bad); }} />))} testID="more-report" />}
    {m.tokens && <Txt kind="tiny" tone="muted" style={{ padding: 10 }}>{L(`${m.tokens.in.toLocaleString()} tokens read, ${m.tokens.out.toLocaleString()} written`, `อ่าน ${m.tokens.in.toLocaleString()} token เขียน ${m.tokens.out.toLocaleString()} token`)}</Txt>}
  </View>; });
}
/** บันทึกความจำจากคำตอบ: แก้ให้เหลือเรื่องที่อยากให้จำก่อนบันทึก */
function Remember({ text, close }: { text: string; close: () => void }) {
  const [t, set] = useState(text.replace(/\s+/g, ' ').slice(0, 300));
  return <View style={{ gap: 12 }}><Area autoFocus value={t} onChangeText={set} maxLength={300} accessibilityLabel={L('What to remember', 'เรื่องที่ให้จำ')} testID="remember-text" /><Txt kind="small" tone="muted">{L('Used in every chat. You can change or delete it under Memory.', 'ใช้ในทุกแชต แก้หรือลบได้ที่หน้าความจำ')}</Txt><Button main title={L('Remember', 'จำไว้')} disabled={!t.trim()} testID="remember-go" onPress={() => { close(); kyber.api('/api/memories', { body: { text: t.trim() } }).then(() => toast(L('Remembered', 'จำแล้ว')), bad); }} /></View>;
}
function Report({ send }: { send: (t: string) => void }) {
  const [t, set] = useState('');
  return <View style={{ gap: 12 }}><Area autoFocus value={t} onChangeText={set} maxLength={300} placeholder={L('What is wrong with it?', 'คำตอบนี้มีปัญหาอะไร')} accessibilityLabel={L('What is wrong with it?', 'คำตอบนี้มีปัญหาอะไร')} testID="report-text" /><Button main title={L('Send report', 'ส่งรายงาน')} onPress={() => send(t.trim())} testID="report-send" /></View>;
}
/** แก้ข้อความเดิมแล้วถามใหม่จากตรงนั้น */
export const editSheet = (m: Message, conv: Conversation) => openSheet(L('Edit and ask again', 'แก้แล้วถามใหม่'), close => <Edit m={m} conv={conv} close={close} />);
function Edit({ m, conv, close }: { m: Message; conv: Conversation; close: () => void }) {
  const was = saidOf(m.content, m.files).text, [t, set] = useState(was), later = conv.snapshot().messages.findIndex(x => x.key === m.key) < conv.snapshot().messages.length - 2;
  return <View style={{ gap: 12 }}><Area autoFocus value={t} onChangeText={set} maxLength={20000} accessibilityLabel={L('Your message', 'ข้อความของคุณ')} testID="edit-text" />{later && <Txt kind="small" tone="muted">{L('Everything after this message is replaced by the new answer.', 'ทุกอย่างหลังข้อความนี้จะถูกแทนด้วยคำตอบใหม่')}</Txt>}<Button main title={L('Ask again', 'ถามใหม่')} disabled={!t.trim() || t.trim() === was} testID="edit-send" onPress={() => { close(); void conv.edit(m, t.trim(), kyber.choice()).then(ok => { if (!ok) toast(L('Could not change the message. Try again.', 'แก้ข้อความไม่ได้ ลองใหม่'), true); }); }} /></View>;
}
export { Strip };
const s = StyleSheet.create({
  sum: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 22, marginBottom: 6 }, rule: { flex: 1, minWidth: 16, height: 1 }, advice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, marginTop: 2, marginBottom: 14, maxWidth: 560 },
  said: { alignItems: 'flex-end', marginTop: 14, marginBottom: 4 }, bubble: { maxWidth: '88%', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 9, gap: 4 }, more: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }, note: { flexDirection: 'row', gap: 10, borderRadius: 16, padding: 12, marginVertical: 6 }, todos: { borderRadius: 18, padding: 14, gap: 7, marginBottom: 10 },
  file: { flexDirection: 'row', gap: 7, alignItems: 'center', minHeight: 44 }, acts: { flexDirection: 'row', alignItems: 'center', marginLeft: -13, marginBottom: 8 }, auto: { borderRadius: 16, marginVertical: 6 },
});
