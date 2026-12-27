import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dueWord, ending, firstOpen, LETTERS, nextOpen, teach, type Question, type Quiz } from '@/core/quiz';
import { L, lang, useLang } from '@/i18n';
import { errorText } from '@/i18n/errors';
import { Button, Press, Txt } from '../bits';
import { Icon } from '../Icon';
import { OneLine } from '../Inputs';
import { kyber, useKyber } from '../kyber';
import { bad } from '../load';
import { Markdown } from '../Markdown';
import { openSheet } from '../overlay';
import { session } from '../session';
import { useTheme } from '../theme';

/** ชุดที่เปิดแล้วในรอบการใช้แอปนี้: เลื่อนการ์ดพ้นจอแล้วกลับมาต้องอยู่ข้อเดิม */
const seen = new Map<string, { d: Quiz; at: number }>();
session.subscribe(() => { if (session.state.at === 'out') seen.clear(); });
/** การ์ดติวสอบ: ถามทีละข้อ ตรวจที่เซิร์ฟเวอร์ทันที จบรอบบอกเรื่องที่ยังอ่อน (public/quiz.js) */
export const QuizCard = memo(function QuizCard({ id, title, n }: { id: string; title: string; n: number }) {
  useLang(); const { c } = useTheme(), { conv } = useKyber(), [s, put] = useState(() => seen.get(id) ?? null), [err, fail] = useState(''), [busy, wait] = useState(false), d = s?.d, x = d?.it[s!.at];
  const set = (v: { d: Quiz; at: number }) => { seen.set(id, v); put(v); };
  const load = () => { fail(''); kyber.api<Quiz>('/api/quiz/' + id).then(q => set({ d: q, at: firstOpen(q) }), e => fail(errorText(e))); };
  useEffect(() => { if (!s) load(); }, [id]);
  const reply = (body: { v?: number | string; self?: boolean }) => { if (!s || busy) return; wait(true); kyber.api<Quiz>('/api/quiz/' + id, { body: { i: s.at, ...body } }).then(q => set({ d: q, at: s.at }), bad).finally(() => wait(false)); };
  const more = () => { if (!s || busy) return; wait(true); kyber.api<Quiz & { id: string }>(`/api/quiz/${id}/next`, { method: 'POST' }).then(q => { seen.set(q.id, { d: q, at: firstOpen(q) }); set({ d: { ...s.d, nx: q.id }, at: s.at }); }, bad).finally(() => wait(false)); };
  const card = (
    <View testID={'quiz-' + id} style={[st.card, { backgroundColor: c.solid, borderColor: c.line }]}>
      <View style={st.head}><View style={[st.icon, { backgroundColor: c.fill }]}><Icon name="book" size={19} /></View><Txt kind="name" accessibilityRole="header" style={{ flex: 1 }}>{d?.name ?? title}</Txt><Txt kind="small" tone="muted" accessibilityLiveRegion="polite">{!d ? L(`${n} questions`, `${n} ข้อ`) : x ? L(`${s!.at + 1} of ${d.it.length}`, `ข้อ ${s!.at + 1} จาก ${d.it.length}`) : L('Round finished', 'จบรอบแล้ว')}</Txt></View>
      {err ? <View style={{ gap: 10 }}><Txt kind="small" tone="muted">{err}</Txt><Button title={L('Try again', 'ลองใหม่')} icon="refresh" onPress={load} style={{ alignSelf: 'flex-start' }} /></View> : !d || !s ? <Txt kind="small" tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt> : <>
        <View style={{ flexDirection: 'row', gap: 4 }}>{d.it.map((q, k) => { const now = k === s.at, off = q.ok === undefined && k !== firstOpen(d) && !now; return <Press key={k} disabled={off} plain label={L(`Question ${k + 1}`, `ข้อ ${k + 1}`) + (q.ok === true ? L(', right', ' ถูก') : q.ok === false ? L(', wrong', ' ผิด') : '')} state={{ selected: now }} onPress={() => set({ d, at: k })} hitSlop={{ top: 6, bottom: 6 }} style={st.dot}><View style={{ height: now ? 6 : 4, borderRadius: 3, backgroundColor: q.ok === true ? c.green : q.ok === false ? c.red : now ? c.ink : c.fill2 }} /></Press>; })}</View>
        {x ? <Ask key={s.at} x={x} busy={busy} reply={reply} /> : <End d={d} busy={busy} more={more} ask={() => void conv?.tell(teach(d, lang()), kyber.choice())} />}
        {x?.ok !== undefined && <Button main title={s.at + 1 < d.it.length ? L('Next question', 'ข้อต่อไป') : L('See the result', 'ดูผลรอบนี้')} onPress={() => set({ d, at: nextOpen(d, s.at) })} style={{ alignSelf: 'flex-end' }} testID="quiz-go" />}
      </>}
    </View>
  );
  return d?.nx ? <>{card}<QuizCard id={d.nx} title={d.name} n={d.it.length} /></> : card;
});
function Ask({ x, busy, reply }: { x: Question; busy: boolean; reply: (b: { v?: number | string; self?: boolean }) => void }) {
  const { c } = useTheme(), done = x.ok !== undefined, wrote = x.v !== undefined;
  return (
    <View style={{ gap: 10 }}>
      <View><Txt kind="small" tone="muted">{x.t}</Txt><Markdown text={x.q} /></View>
      {x.c ? <View style={{ gap: 8 }} accessibilityRole="radiogroup">{x.c.map((o, k) => { const right = done && k === x.a, mine = done && k === x.v && !right, tint = right ? c.green : mine ? c.red : undefined; return (
        <Press key={k} disabled={done || busy} plain accessibilityRole="radio" state={{ checked: k === x.v }} label={`${LETTERS[k]} ${o}` + (right ? L('. Right answer', ' คำตอบที่ถูก') : mine ? L('. Your answer', ' ที่คุณเลือก') : '')} onPress={() => reply({ v: k })} testID={'quiz-' + k} style={[st.choice, { backgroundColor: tint ? 'transparent' : c.fill, borderColor: tint ?? 'transparent' }]}>
          <View style={[st.letter, { backgroundColor: c.solid }]}><Txt kind="small" maxFontSizeMultiplier={1.3} style={{ fontFamily: 'KyberSans-SemiBold' }}>{LETTERS[k]}</Txt></View>
          <View pointerEvents="none" style={{ flex: 1, minWidth: 0 }}><Markdown text={o} />{tint ? <Txt kind="small" style={{ color: tint, fontFamily: 'KyberSans-SemiBold' }}>{right ? L('Right answer', 'คำตอบที่ถูก') : L('Your answer', 'ที่คุณเลือก')}</Txt> : null}</View>
        </Press>); })}</View>
        : !wrote ? <Press disabled={busy} label={L('Type your answer', 'พิมพ์คำตอบ')} onPress={() => { openSheet(x.t || L('Your answer', 'คำตอบของคุณ'), close => <Write q={x.q} send={v => { close(); reply({ v }); }} />); }} testID="quiz-text" style={[st.field, { backgroundColor: c.fill }]}><Txt tone="muted">{L('Type your answer', 'พิมพ์คำตอบ')}</Txt></Press>
          : <View style={{ gap: 10 }}><View><Txt kind="small" tone="muted">{L('You wrote', 'คุณตอบ')}</Txt><Txt>{String(x.v) || L('nothing', 'ไม่ได้ตอบ')}</Txt></View><View><Txt kind="small" tone="muted">{L('Answer', 'เฉลย')}</Txt><Markdown text={String(x.a)} /></View>
            {!done && <><Txt kind="small" tone="muted">{L('Does yours match the answer?', 'เทียบกับเฉลยแล้วตรงกันไหม')}</Txt><View style={st.acts}><Button title={L('Not quite', 'ยังไม่ตรง')} busy={busy} onPress={() => reply({ self: false })} testID="quiz-no" /><Button main title={L('It matches', 'ตรง')} busy={busy} onPress={() => reply({ self: true })} testID="quiz-yes" /></View></>}</View>}
      {done && <View accessibilityLiveRegion="polite" testID="quiz-mark" style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}><Icon name={x.ok ? 'check' : 'x'} size={18} color={x.ok ? c.green : c.red} /><Txt kind="name" style={{ color: x.ok ? c.green : c.red }}>{x.ok ? L('Right', 'ถูก') : L('Not right', 'ยังไม่ถูก')}</Txt><Txt kind="small" tone="muted" style={{ flex: 1, textAlign: 'right' }}>{dueWord(x, lang())}</Txt></View>
        {x.why ? <Markdown text={x.why} /> : null}
        {x.src ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}><Icon name="filetext" size={16} color={c.muted} /><Txt kind="small" tone="muted" style={{ flex: 1 }}>{x.src.file}{x.src.page ? L(` · page ${x.src.page}`, ` · หน้า ${x.src.page}`) : ''}{x.src.quote ? `\n“${x.src.quote}”` : ''}</Txt></View> : null}
      </View>}
    </View>
  );
}
/** ข้อเขียนตอบ: พิมพ์ในแผ่น ช่องพิมพ์กลางแชตจมอยู่ใต้คีย์บอร์ดกับช่องพิมพ์ของแชต */
function Write({ q, send }: { q: string; send: (v: string) => void }) {
  const [t, type] = useState(''), go = () => { if (t.trim()) send(t.trim()); };
  return <View style={{ gap: 12 }}><Markdown text={q} /><OneLine autoFocus grow value={t} onChangeText={type} maxLength={300} onSubmitEditing={go} accessibilityLabel={L('Answer', 'คำตอบ')} testID="quiz-write" /><Button main disabled={!t.trim()} title={L('Check', 'ตรวจ')} onPress={go} testID="quiz-check" /></View>;
}
function End({ d, busy, more, ask }: { d: Quiz; busy: boolean; more: () => void; ask: () => void }) {
  const { c } = useTheme(), e = ending(d, lang());
  return (
    <View style={{ gap: 12 }} testID="quiz-end">
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><Txt kind="start">{d.ok}/{d.it.length}</Txt><Txt kind="small" tone="muted">{L('right in this round', 'ข้อที่ถูกในรอบนี้')}</Txt></View>
      {e.topics.map(t => <View key={t.t} accessible accessibilityLabel={`${t.t} ${t.pct}%`} style={{ gap: 5 }}><View style={{ flexDirection: 'row', gap: 10 }}><Txt kind="small" style={{ flex: 1 }}>{t.t}</Txt><Txt kind="small">{t.pct}%</Txt></View><View style={{ height: 5, borderRadius: 3, backgroundColor: c.fill2 }}><View style={{ width: `${t.pct}%`, height: 5, borderRadius: 3, backgroundColor: c.accent }} /></View></View>)}
      <Txt kind="small" tone="muted">{e.note}</Txt>
      <View style={st.acts}>{e.wrong > 0 && <Button title={L(`Explain the ${e.wrong} I got wrong`, `สอนข้อที่ผิด ${e.wrong} ข้อ`)} onPress={ask} testID="quiz-teach" />}<Button main title={L('Next round', 'ทำรอบต่อไป')} busy={busy} disabled={!!d.nx} onPress={more} testID="quiz-next" /></View>
    </View>
  );
}
const st = StyleSheet.create({ card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10, maxWidth: 560 }, head: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 44 }, icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }, dot: { flex: 1, minHeight: 32, justifyContent: 'center' }, choice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 50, borderRadius: 16, borderWidth: 1.5, paddingVertical: 10, paddingLeft: 10, paddingRight: 14 }, field: { minHeight: 50, borderRadius: 16, paddingHorizontal: 16, justifyContent: 'center' }, letter: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, acts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 } });
