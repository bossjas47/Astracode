import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { AUTO, chatModels, EFFORTS, effortsOf, families, POWER, type Effort, type Model } from '@/core/models';
import { L, useLang } from '@/i18n';
import { Glass, IconButton, Nine, Pet, Press, Row, Txt } from '../bits';
import { dial } from '../dots';
import { Icon } from '../Icon';
import { kyber, useKyber } from '../kyber';
import { openSheet, Pop, show } from '../overlay';
import { useTheme } from '../theme';
import { usePref } from '../usePref';

export const effortName = (e: Effort) => EFFORTS[e].name;
const about = (m: Model) => m.id ? m.note || L(m.vision ? 'Reads pictures' : 'Text only', m.vision ? 'อ่านรูปได้' : 'เฉพาะข้อความ') : L('Picks a model to match each question', 'เลือกโมเดลให้ตรงกับแต่ละคำถาม');

/** แคปซูลบนจอ: โมเดลและระดับการคิด แตะเพื่อเปลี่ยน */
export function ModelButton() {
  useKyber(); useLang(); usePref('model'); usePref('effort');
  const { c } = useTheme(), m = kyber.model(), has = effortsOf(m).length > 0, e = kyber.effort();
  return (
    <Glass radius={24}>
      <Press onPress={openModel} testID="model" label={L(`Model: ${m.name}${has ? `. Thinking: ${effortName(e)}` : ''}`, `โมเดล: ${m.name}${has ? ` ระดับการคิด: ${effortName(e)}` : ''}`)} style={st.top}>
        {!m.id && <Icon name="sparkles" size={17} />}
        <Txt kind="label" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ flexShrink: 1, fontFamily: 'KyberSans-SemiBold' }}>{m.name}</Txt>
        {has && <View style={[st.chip, { backgroundColor: c.fill }]}><Nine effort={e} /><Txt kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontFamily: 'KyberSans-Medium' }}>{effortName(e)}</Txt></View>}
      </Press>
    </Glass>
  );
}
export const openModel = () => { show((close, closing) => <Panel close={close} closing={closing} />); };

function Panel({ close, closing }: { close: () => void; closing: boolean }) {
  const inset = useSafeAreaInsets(), { width, height } = useWindowDimensions(), { c } = useTheme(), { me } = useKyber();
  useLang(); usePref('model'); usePref('effort');
  const m = kyber.model(), list = me ? chatModels(me) : [], groups = useMemo(() => families(list), [me]), mine = groups.find(g => g.models.some(x => x.id === m.id)), levels = effortsOf(m), wide = Math.min(width - 16, 440);
  return (
    <Pop close={close} closing={closing} at={{ top: inset.top + 6, left: (width - wide) / 2 }} width={wide}>
      <ScrollView style={{ maxHeight: height - inset.top - inset.bottom - 60 }} contentContainerStyle={{ padding: 10 }}>
        <View style={{ alignItems: 'center', marginTop: height < 520 ? 0 : 14 }}>
          {height >= 520 && <Pet mood={!levels.length ? 'idle' : POWER[kyber.effort()] >= 0.6 ? 'think' : 'idle'} size={118} />}
          <Txt kind="title" style={{ marginTop: 4 }} accessibilityLiveRegion="polite">{m.name}</Txt>
          <Txt kind="small" tone="body" style={{ textAlign: 'center' }}>{about(m)}</Txt>
        </View>
        <View style={{ position: 'absolute', top: 8, right: 8 }}><IconButton name="x" size={18} label={L('Close', 'ปิด')} onPress={close} testID="model-close" /></View>
        {levels.length > 1 ? <Dial key={m.id} levels={levels} value={kyber.effort()} onPick={e => kyber.think(e)} /> : <Txt kind="small" tone="muted" style={{ textAlign: 'center', marginVertical: 16 }}>{levels.length ? L(`This model always thinks at ${effortName(levels[0]!)}.`, `โมเดลนี้คิดที่ระดับ ${effortName(levels[0]!)} เสมอ`) : L('This model answers at once.', 'โมเดลนี้ตอบทันที ไม่มีระดับการคิด')}</Txt>}
        {mine && mine.models.length > 1 && <View style={{ marginBottom: 8 }}>{mine.models.map(x => <ModelRow key={x.id} m={x} on={x.id === m.id} />)}</View>}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <View style={[st.tabs, { backgroundColor: c.fill }]} accessibilityRole="radiogroup">
            <Tab on={!m.id} label="Auto" onPress={() => kyber.pick(AUTO)}><Icon name="sparkles" size={20} /></Tab>
            {groups.slice(0, 5).map(g => <Tab key={g.name} on={g === mine} label={g.name} onPress={() => { const first = g.models.find(x => !x.locked); if (first) kyber.pick(first.id); else openAll(); }}><Txt kind="name" maxFontSizeMultiplier={1.2} style={{ lineHeight: 24 }}>{g.name[0]!.toUpperCase()}</Txt></Tab>)}
          </View>
          <View style={[st.find, { backgroundColor: c.fill }]}><IconButton name="search" size={18} label={L('All models', 'โมเดลทั้งหมด')} onPress={() => { close(); openAll(); }} testID="models-all" /></View>
        </View>
      </ScrollView>
    </Pop>
  );
}
function Tab({ on, label, onPress, children }: { on: boolean; label: string; onPress: () => void; children: React.ReactNode }) {
  const { c } = useTheme();
  return <Press onPress={onPress} label={label} accessibilityRole="radio" state={{ selected: on, checked: on }} style={[st.tab, on && { backgroundColor: c.pill, boxShadow: c.dark ? undefined : '0 1px 4px rgba(40,30,20,0.14)' }]}>{children}</Press>;
}
function ModelRow({ m, on, done }: { m: Model; on: boolean; done?: () => void }) {
  const note = [m.locked ? L('Needs a Wallet balance', 'ต้องมียอดเงินใน Wallet') : m.wallet ? L('Paid from your Wallet', 'จ่ายจาก Wallet') : '', m.note ?? ''].filter(Boolean).join(' · ');
  return <Row title={m.name} note={note || undefined} on={on} testID={'model-' + m.id} onPress={() => { if (m.locked) return; kyber.pick(m.id || AUTO); done?.(); }} right={m.locked ? <Icon name="lock" size={17} /> : m.vision && !on ? <Icon name="eye" size={17} /> : undefined} />;
}
/** ทุกโมเดล ค้นชื่อได้ */
const openAll = () => openSheet(L('All models', 'โมเดลทั้งหมด'), close => <All close={close} />, { tall: true });
function All({ close }: { close: () => void }) {
  const { me } = useKyber(), { c } = useTheme(), [q, set] = useState(''), m = kyber.model(), w = q.trim().toLowerCase(), hit = (me ? chatModels(me) : []).filter(x => !w || `${x.name} ${x.note ?? ''} ${x.cats ?? ''}`.toLowerCase().includes(w));
  return (
    <View>
      <TextInput value={q} onChangeText={set} placeholder={L('Search models', 'ค้นหาโมเดล')} placeholderTextColor={c.muted} accessibilityLabel={L('Search models', 'ค้นหาโมเดล')} style={[st.input, { color: c.ink, backgroundColor: c.fill }]} />
      {!w && <Row title="Auto" note={about(kyber.model().id ? { ...m, id: 0 } : m)} icon="sparkles" on={!m.id} onPress={() => { kyber.pick(AUTO); close(); }} />}
      {families(hit).map(g => <View key={g.name} style={{ marginTop: 12 }}><Txt kind="small" tone="muted" style={{ marginLeft: 10 }}>{g.name}</Txt>{g.models.map(x => <ModelRow key={x.id} m={x} on={x.id === m.id} done={close} />)}</View>)}
      {!hit.length && <Txt tone="muted" style={{ textAlign: 'center', marginTop: 24 }}>{L('No model matches that name.', 'ไม่มีโมเดลชื่อนี้')}</Txt>}
    </View>
  );
}

/** แถบไฟเลือกระดับการคิด: ลากหรือแตะ · ปัดแผงขึ้นลงผ่านแถบนี้ต้องไม่เปลี่ยนระดับ */
export function Dial({ levels, value, onPick }: { levels: Effort[]; value: Effort; onPick: (e: Effort) => void }) {
  const { c } = useTheme(), [w, setW] = useState(0), [held, hold] = useState<number | null>(null), n = levels.length, near = Math.max(0, levels.indexOf(value)), P = 5;
  const columns = Math.max(1, Math.floor((w - 20) / P)), inner = columns * P, x0 = (w - inner) / 2, k0 = 14, k1 = inner - 14, at = (i: number) => n < 2 ? 0.5 : i / (n - 1), pos = held ?? at(near), knob = k0 + (k1 - k0) * pos;
  const art = useMemo(() => dial(columns, knob / P, POWER[value], c.ember), [columns, Math.round(knob), value, c]);
  const move = (x: number, end: boolean) => { if (!w) return; const p = Math.min(1, Math.max(0, (x - x0 - k0) / (k1 - k0))), e = levels[Math.round(p * (n - 1))]!; hold(end ? null : p); if (e !== value) onPick(e); };
  const pan = Gesture.Pan().activeOffsetX([-4, 4]).failOffsetY([-12, 12]).onUpdate(e => { runOnJS(move)(e.x, false); }).onEnd(e => { runOnJS(move)(e.x, true); }), tap = Gesture.Tap().onEnd(e => { runOnJS(move)(e.x, true); });
  const step = (d: number) => { const e = levels[Math.min(n - 1, Math.max(0, near + d))]!; if (e !== value) onPick(e); };
  return (
    <View style={{ marginTop: 14, marginBottom: 12 }}>
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <View testID="dial" onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={L('How much it thinks', 'ระดับการคิด')} accessibilityValue={{ min: 0, max: n - 1, now: near, text: effortName(value) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)} style={{ height: 48, justifyContent: 'center' }}>
          {w > 0 && <>
            <Svg width={w} height={34} aria-hidden>
              <Rect x={x0 - 5} y={2} width={inner + 10} height={30} rx={15} fill={c.dark ? '#1a1b19' : '#f3f2ec'} stroke={c.line} strokeWidth={1} />
              <Path d={art.off} fill={c.off} transform={`translate(${x0} 7)`} />{art.on.map(p => <Path key={p.color} d={p.d} fill={p.color} transform={`translate(${x0} 7)`} />)}
            </Svg>
            <View pointerEvents="none" style={[st.knob, { left: x0 + knob - 17, backgroundColor: c.dark ? '#2b2c29' : '#fff', borderColor: POWER[value] > 0.04 ? c.accent : c.line }]}><Nine effort={value} /></View>
          </>}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
        {levels.map(e => <Press key={e} onPress={() => onPick(e)} label={effortName(e)} state={{ selected: e === value }} style={st.level}><Txt kind="small" maxFontSizeMultiplier={1.2} tone={e === value ? 'accent' : 'body'} style={e === value ? { fontFamily: 'KyberSans-SemiBold' } : undefined}>{effortName(e)}</Txt></Press>)}
      </View>
      <Txt kind="small" tone="muted" style={{ textAlign: 'center', minHeight: 44, paddingHorizontal: 8 }}>{L(EFFORTS[value].en, EFFORTS[value].th)}</Txt>
    </View>
  );
}
const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46, paddingLeft: 15, paddingRight: 7, borderRadius: 24, maxWidth: 240 }, chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 17, paddingHorizontal: 10, minHeight: 34 },
  tabs: { flex: 1, flexDirection: 'row', borderRadius: 26, padding: 3 }, tab: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, find: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, fontFamily: 'KyberSans-Regular', fontSize: 16 }, knob: { position: 'absolute', top: 7, width: 34, height: 34, borderRadius: 17, borderWidth: 1.4, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(40,30,20,0.24)' }, level: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
