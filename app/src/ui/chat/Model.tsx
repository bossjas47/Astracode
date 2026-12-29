import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useKeyboardState } from 'react-native-keyboard-controller';
import Animated, { cancelAnimation, Easing, interpolate, runOnJS, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AUTO, autoModel, chatModels, drain, EFFORTS, effortsOf, isPick, laneOf, lanesOf, pickOrder, POWER, pricey, unlaned, type Lane, type Model } from '@/core/models';
import { mulOf, offerCut, offerLine, offerNow, offerTag } from '@/core/offer';
import { L, lang, useLang } from '@/i18n';
import { Appear } from '../Appear';
import { Glass, IconButton, Nine, Press, Txt } from '../bits';
import { Icon } from '../Icon';
import { kyber, useKyber } from '../kyber';
import { tick } from '../live/board';
import { Bed, groupKey, haloOf, Holo, makerKey, makerName, placesOf, shortName, slotsOf } from '../live/holo';
import { Live, useStill } from '../live/Live';
import { OneLine } from '../Inputs';
import { confirm, Pop, show, toast } from '../overlay';
import { prefs } from '../prefs';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { openWeb } from '../web';
import { useWords } from '../words';
import { Dial, effortName } from './Dial';
import { Lanes } from './Lanes';
import { Logo } from './Logo';

// หน้าเลือกโมเดล: ลำดับและการขยับเดียวกับ picker() ใน astracode/public/v1.js · โลโก้จุดไฟ → ชื่อรุ่นปัดซ้ายขวา → หนึ่งบรรทัดบอกว่าเก่งอะไร → แถบความคิด → แถวค่าย อยู่ในจอเดียวไม่ต้องเลื่อน
export { effortName };
const HERO = 258, SPRING = { mass: 0.7, damping: 15, stiffness: 190 };

/** แคปซูลบนจอ: โมเดลและระดับการคิด แตะเพื่อเปลี่ยน */
export function ModelButton() {
  useKyber(); useLang(); usePref('model'); usePref('effort');
  const { c } = useTheme(), m = kyber.model(), has = effortsOf(m).length > 0, e = kyber.effort(), on = laneOf(m, usePref('lane'));
  return (
    <Glass radius={24}>
      <Press onPress={openModel} testID="model" label={L(`Model: ${m.name}${on ? `, ${LANE[on]}` : ''}${has ? `. Thinking: ${effortName(e)}` : ''}`, `โมเดล: ${m.name}${on ? ` ${LANE[on]}` : ''}${has ? ` ระดับการคิด: ${effortName(e)}` : ''}`)} style={st.top}>
        <Logo name={m.id ? m.name : 'Auto'} size={19} color={c.ink} />
        <Txt kind="label" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ flexShrink: 1, fontFamily: 'KyberSans-SemiBold' }}>{m.name}</Txt>
        {on && <View testID={'on-' + on} style={[st.on, { backgroundColor: c.accent }]}><Icon name={on === 'fast' ? 'bolt' : 'feather'} size={14} color={c.onAccent} /></View>}
        {has && <View style={[st.chip, { backgroundColor: c.fill }]}><Nine effort={e} /><Txt kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontFamily: 'KyberSans-Medium' }}>{effortName(e)}</Txt></View>}
      </Press>
    </Glass>
  );
}
export const openModel = () => { show((close, closing) => <Panel close={close} closing={closing} />); };

const ALONE = ['auto'], groupsOf = (list: Model[]): string[] => [...new Set(list.filter(x => !x.locked).map(groupKey))];
/** เลือกกลุ่มที่ไม่มีช่องบนแถบจากหน้าทุกโมเดล: จำไว้ให้ได้ช่องสุดท้ายที่ไม่ใช่ Uncen · places = แถบมีกี่ช่อง */
const keepPlace = (list: Model[], m: Model, places: number): void => { const k = groupKey(m); if (!slotsOf(groupsOf(list), groupKey(kyber.model()), prefs.get('pickG'), places).includes(k)) prefs.set('pickG', k); };
type Quality = Record<string, { ok?: number | null }>;
let quality: Quality | null = null;
/** ความเสถียรจริง 7 วันต่อโมเดล · ถามครั้งเดียวต่อการเปิดแอป */
function useQuality(): Quality { const [q, set] = useState(quality); useEffect(() => { if (!quality) void kyber.api<Quality>('/api/model-stats').then(r => { quality = r || {}; set(quality); }).catch(() => {}); }, []); return q ?? {}; }

function Panel({ close, closing }: { close: () => void; closing: boolean }) {
  const inset = useSafeAreaInsets(), { width, height } = useWindowDimensions(), kb = useKeyboardState(k => k.isVisible ? k.height : 0), { me } = useKyber(), [all, setAll] = useState(false), first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  const at = usePref('model') ?? AUTO, list = useMemo(() => me ? [autoModel, ...unlaned(pickOrder(chatModels(me), at), at)] : [autoModel], [me, at]);
  const room = height - inset.top - Math.max(inset.bottom, kb) - 14, side = room < 440 && width > 560, wide = Math.min(width - 16, side ? 690 : 400), places = placesOf((side ? wide * 0.55 : wide) - 20);
  const locked = () => { close(); toast(L('This model needs credit (from ฿1), then you pay for what you use.', 'โมเดลนี้ต้องเติมเครดิต (ขั้นต่ำ ฿1) แล้วจ่ายตามที่ใช้จริง')); openWeb('/plans?topup=1', L('Top up', 'เติมเงิน')); };
  return (
    <Pop close={close} closing={closing} at={{ top: inset.top + 6, left: (width - wide) / 2 }} width={wide}>
      <Appear key={all ? 'all' : 'home'} ms={220} on={!first.current}>
        {all ? <All list={list} places={places} height={Math.min(640, room)} back={() => setAll(false)} close={close} locked={locked} /> : <Home list={list} places={places} wide={wide} side={side} room={room} close={close} all={() => setAll(true)} locked={locked} />}
      </Appear>
    </Pop>
  );
}

function Home({ list, places, wide, side, room, close, all, locked }: { list: Model[]; places: number; wide: number; side: boolean; room: number; close: () => void; all: () => void; locked: () => void }) {
  useLang(); usePref('model'); usePref('effort'); usePref('lane'); useKyber();
  const zoom = useWindowDimensions().fontScale; // ตัวอักษรใหญ่: แผงสูงกว่าจอได้ ต้องเลื่อนได้
  const { c } = useTheme(), still = useStill(), q = useQuality(), m = kyber.model(), maker = makerKey(m.name), key = groupKey(m), levels = effortsOf(m), effort = kyber.effort(), power = levels.length ? POWER[effort] : 0.62, notes = useMemo(() => list.map(x => x.note ?? '').filter(Boolean), [list]), words = useWords(notes);
  const kin = useMemo(() => list.filter(x => groupKey(x) === key && (!x.locked || x.id === m.id)), [list, key, m.id]);
  const fixed = useRef<string[]>(null); if (!fixed.current && list.length > 1) fixed.current = groupsOf(list); const groups = fixed.current ?? ALONE, recent = usePref('pickG'), slots = useMemo(() => slotsOf(groups, key, recent, places), [groups, key, recent, places]); // ลำดับค่ายคงที่ตลอดที่แผงเปิด
  const about = (x: Model): string => { const ok = q[x.id]?.ok; if (!x.id) return L('Picks a model to match each question', 'เลือกโมเดลให้ตามความยากของคำถาม'); if (ok != null && ok < 90) return L(`Unstable right now: ${ok}% success over 7 days`, `ไม่เสถียรชั่วคราว: 7 วันล่าสุดตอบสำเร็จ ${ok}%`); return words(x.note ?? '') || [x.wallet && L('Paid from credit', 'จ่ายจากเครดิต'), x.vision && L('Reads images', 'อ่านรูปได้')].filter(Boolean).join(' · ') || makerName(x.name); };
  const [said, say] = useState(''), line = said || about(m), [lines, setLines] = useState({ id: m.id, h: 44 }); // สูงเท่าคำอธิบายที่ยาวสุดของรุ่นนี้: ลากแถบอยู่แล้วข้อความสั้นลง แถบต้องไม่ขยับหนีนิ้ว

  // ---------- โลโก้ ----------
  const hero = side ? wide * 0.45 : wide, tall = side ? Math.min(room, 300) : HERO, look = useMemo(() => ({ stops: c.ember, mode: c.dark ? 'dark' as const : 'light' as const, off: parseInt(c.dim.slice(1), 16) }), [c]), size = side ? 120 : 146, mid = side ? tall / 2 - 26 : 126;
  const holo = useMemo(() => { const h = new Holo(look, hero, mid, size); h.open(maker, 22, power, still); return h; }, [hero, mid, size]), bed = useMemo(() => new Bed(look, hero, mid, size), [hero, mid, size]);
  useEffect(() => { holo.dress(look, hero); bed.dress(look, hero); }, [look, hero]);
  useEffect(() => { holo.power(power); }, [power, holo]);
  const halo = useSharedValue(haloOf(look.mode, power)), glow = useAnimatedStyle(() => ({ opacity: halo.value })); useEffect(() => { halo.value = still ? haloOf(look.mode, power) : withTiming(haloOf(look.mode, power), { duration: 300 }); }, [power, look, still]);

  // ---------- เลือก ----------
  const last = useRef<Record<string, number>>({}), [way, setWay] = useState(0);
  const pick = (x: Model): void => {
    if (x.locked) return locked(); if (x.id === m.id) return;
    const k = groupKey(x), w = k !== key ? Math.sign(slots.indexOf(k) - slots.indexOf(key)) || 1 : Math.sign(kin.indexOf(x) - kin.indexOf(m)) || 1;
    last.current[k] = x.id; setWay(k !== key ? w : 0); say(''); kyber.pick(x.id || AUTO); holo.show(makerKey(x.name), w, still); holo.pull(w);
  };
  const toMaker = (k: string): void => { if (k === key) return; const l = list.filter(x => groupKey(x) === k && !x.locked), x = l.find(y => y.id === last.current[k]) ?? l.find(isPick) ?? l[0]; if (x) { tick(); pick(x); } };
  const lane = async (k: Lane): Promise<void> => {
    if (k === 'lax' && laneOf(m, prefs.get('lane')) !== 'lax' && !laxOk) { if (!await confirm({ title: L('Fewer refusals', 'ปฏิเสธน้อยลง'), text: L("This lane declines fewer requests. Kyber's terms still apply to what you make with it.", 'ช่องนี้ปฏิเสธคำขอน้อยลง ข้อกำหนดการใช้งานของ Kyber ยังใช้กับสิ่งที่คุณสร้าง'), ok: L('Turn on', 'เปิดใช้') })) return; laxOk = true; }
const was = laneOf(m, prefs.get('lane')), on = kyber.lane(k); tick(k === 'fast' && !!on); if (on) holo.pull(1);
    if (on && was) toast(L(`${LANE[was]} turned off. One lane at a time.`, `ปิด ${LANE[was]} ให้แล้ว เปิดได้ทีละช่อง`));
  };
  const n = drain(m, effort), on = laneOf(m, prefs.get('lane')), cut = offerCut(m), deal = offerLine(m, lang()), more = useMemo(() => (list.some(x => lanesOf(x).length) ? 72 : 0) + (list.some(x => offerNow(x)) ? 44 : 0), [list]); // มีรุ่นที่มีสวิตช์: เผื่อที่ไว้ทั้งแผง สลับค่ายแล้วแผงไม่เปลี่ยนแบบ
  const top = (
    <View pointerEvents="box-none" style={st.head}>
      <View style={{ flex: 1, alignItems: 'flex-start' }}><IconButton name="search" size={20} label={L('All models', 'ทุกโมเดล')} onPress={all} testID="models-all" /></View>
      {n > 0 && <View accessible accessibilityLabel={L(`Limit use ${n} of 5`, `ใช้ลิมิต ${n} จาก 5`) + (deal ? '. ' + deal : '')} style={st.use}><Txt kind="tiny" tone="body" maxFontSizeMultiplier={1.2}>{m.wallet ? L('Credit use', 'ใช้เครดิต') : L('Limit use', 'ใช้ลิมิต')}</Txt><View style={{ flexDirection: 'row', gap: 3 }}>{[1, 2, 3, 4, 5].map(i => <View key={i} style={{ width: 5, height: 5, backgroundColor: i <= n ? c.ember[c.dark ? 2 : 1] : c.off }} />)}</View>{cut > 0 && <Txt kind="tiny" tone="accent" maxFontSizeMultiplier={1.2} style={{ fontFamily: 'KyberSans-SemiBold' }}>−{cut}%</Txt>}</View>}
      <View style={{ flex: 1, alignItems: 'flex-end' }}><IconButton name="x" size={18} label={L('Close', 'ปิด')} onPress={close} testID="model-close" /></View>
    </View>
  );
  const picture = (
    <View style={{ width: hero, height: tall }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, glow]}><Svg width={hero} height={tall} aria-hidden><Defs><RadialGradient id="halo" cx={hero / 2} cy={mid + 12} r={size * 0.78 * 1.3} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={c.ember[c.dark ? 2 : 1]} stopOpacity={1} /><Stop offset="0.5" stopColor={c.ember[c.dark ? 2 : 1]} stopOpacity={0.42} /><Stop offset="1" stopColor={c.ember[c.dark ? 2 : 1]} stopOpacity={0} /></RadialGradient></Defs><Rect width={hero} height={tall} fill="url(#halo)" /></Svg></Animated.View>
      <Live art={bed} w={hero} h={tall} cap={2600} style={StyleSheet.absoluteFill} /><Live art={holo} w={hero} h={tall} cap={2600} style={StyleSheet.absoluteFill} />
      <Names key={key} list={kin} id={m.id} way={way} width={hero} onPick={pick} onPull={v => holo.pull(v)} ground={c.open} />
    </View>
  );
  const dialW = (side ? wide - hero : wide) - 28;
  const rest = (
    <View style={side ? { flex: 1, justifyContent: 'center', paddingTop: 44 } : null}>
      <View style={{ minHeight: lines.id === m.id ? lines.h : 44, paddingHorizontal: 18 }}><Appear key={line} accessibilityLiveRegion="polite" onLayout={e => { const h = Math.ceil(e.nativeEvent.layout.height); setLines(o => { const had = o.id === m.id ? o.h : 44; return h > had ? { id: m.id, h } : o; }); }}><Txt kind="small" tone="body" testID="model-note" style={{ textAlign: side ? 'left' : 'center' }}>{line}</Txt></Appear></View>
      {!!deal && <View testID="model-offer" style={[st.deal, { backgroundColor: c.wash, alignSelf: side ? 'flex-start' : 'center' }]}><Icon name="tag" size={16} color={c.accentText} /><Txt kind="small" tone="accent" maxFontSizeMultiplier={1.4} style={{ fontFamily: 'KyberSans-SemiBold', flexShrink: 1 }}>{deal}</Txt></View>}
      <View style={{ paddingHorizontal: 12 }}><Lanes m={m} on={on} onFlip={k => void lane(k)} width={(side ? wide - hero : wide) - 24} /></View>
      <View style={{ paddingHorizontal: 14, paddingTop: 6 }}>
        {levels.length > 1 ? <Dial levels={levels} value={effort} width={dialW} onPick={e => { kyber.think(e); say(L(EFFORTS[e].en, EFFORTS[e].th)); }} />
          : <View style={{ height: side ? 60 : 94, justifyContent: 'center' }}><Txt kind="small" tone="muted" style={{ textAlign: 'center' }}>{levels.length ? L(`This model always thinks at ${effortName(levels[0]!)}`, `โมเดลนี้คิดที่ระดับ ${effortName(levels[0]!)} เสมอ`) : L('This model has no effort levels', 'โมเดลนี้ไม่มีระดับความคิดให้ปรับ')}</Txt></View>}
      </View>
      <View style={st.foot}><Makers slots={slots} on={key} names={k => list.find(x => groupKey(x) === k)?.name ?? k} onPick={toMaker} /></View>
    </View>
  );
  const body = <View style={side ? { flexDirection: 'row' } : null}>{picture}{rest}</View>;
  return <View testID="model-panel">{zoom <= 1.1 && (side ? room >= 300 + more : room >= 470 + more) ? body : <ScrollView style={{ maxHeight: room }} showsVerticalScrollIndicator={false}>{body}</ScrollView>}{top}</View>;
}
let laxOk = false; const LANE: Record<Lane, string> = { fast: 'Ultra fast', lax: 'Fewer refusals' };

/** ชื่อรุ่นในค่ายเดียวกัน ปัดซ้ายขวาเพื่อเปลี่ยน · ตัวที่อยู่กลางคือตัวที่เลือก */
function Names({ list, id, way, width, onPick, onPull, ground }: { list: Model[]; id: number; way: number; width: number; onPick: (m: Model) => void; onPull: (v: number) => void; ground: string }) {
  const still = useStill(), [w, setW] = useState<Record<number, number>>({}), ready = list.every(m => w[m.id]), ref = useAnimatedRef<Animated.ScrollView>(), x = useSharedValue(0), auto = useRef(0), idRef = useRef(id); idRef.current = id;
  const lay = useMemo(() => { if (!ready || !list.length) return null; const ws = list.map(m => w[m.id]!), lead = Math.max(0, width / 2 - ws[0]! / 2); let at = lead; const mids = ws.map(v => { const c = at + v / 2; at += v; return c; }); return { lead, tail: Math.max(0, width / 2 - ws.at(-1)! / 2), mids, stops: mids.map(v => v - width / 2) }; }, [ready, w, width, list]);
  const near = useSharedValue(-1), stops = useSharedValue<number[]>([]);
  const arrive = (i: number): void => { const m = list[i]; if (!m || m.id === idRef.current || Date.now() < auto.current) return; tick(); onPick(m); };
  const go = (i: number, soft: boolean): void => { if (!lay) return; auto.current = Date.now() + (soft ? 420 : 120); ref.current?.scrollTo({ x: lay.stops[i]!, animated: soft }); };
  useLayoutEffect(() => { if (!lay) return; stops.value = lay.stops; const i = Math.max(0, list.findIndex(m => m.id === id)); near.value = i; x.value = lay.stops[i]!; go(i, false); requestAnimationFrame(() => go(i, false)); }, [lay]);
  const onScroll = useAnimatedScrollHandler({ onScroll: e => { x.value = e.contentOffset.x; const s = stops.value; let b = 0; for (let i = 1; i < s.length; i++) if (Math.abs(s[i]! - x.value) < Math.abs(s[b]! - x.value)) b = i; if (s.length) runOnJS(onPull)(Math.max(-1, Math.min(1, (s[b]! - x.value) / 70))); if (b !== near.value) { near.value = b; runOnJS(arrive)(b); } } });
  const slide = useSharedValue(still ? 0 : way * 34), fade = useSharedValue(way && !still ? 0 : 1); useEffect(() => { slide.value = withSpring(0, SPRING); fade.value = withTiming(1, { duration: 200 }); }, []);
  const shift = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value }], opacity: fade.value * (stops.value.length ? 1 : 0) }));
  return (
    <View style={st.names}>
      <Animated.ScrollView style={shift} ref={ref} horizontal showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} snapToOffsets={lay?.stops} decelerationRate="fast" scrollEnabled={list.length > 1} accessibilityRole="radiogroup" testID="model-names" contentContainerStyle={{ paddingLeft: lay?.lead, paddingRight: lay?.tail }}>
        {list.map((m, i) => <Name key={m.id} m={m} i={i} on={m.id === id} x={x} half={width / 2} mid={lay?.mids[i]} onWidth={v => setW(o => Math.abs((o[m.id] ?? 0) - v) < 0.5 ? o : { ...o, [m.id]: v })} onPress={() => { go(i, !still); if (m.id !== id) { tick(); onPick(m); } }} />)}
      </Animated.ScrollView>
      {list.length > 1 && <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={width} height={46} aria-hidden><Defs><LinearGradient id="ends" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={ground} stopOpacity={1} /><Stop offset="0.17" stopColor={ground} stopOpacity={0.2} /><Stop offset="0.3" stopColor={ground} stopOpacity={0} /><Stop offset="0.7" stopColor={ground} stopOpacity={0} /><Stop offset="0.83" stopColor={ground} stopOpacity={0.2} /><Stop offset="1" stopColor={ground} stopOpacity={1} /></LinearGradient></Defs><Rect width={width} height={46} fill="url(#ends)" /></Svg></View>}
    </View>
  );
}
function Name({ m, on, x, half, mid, onWidth, onPress }: { m: Model; i: number; on: boolean; x: SharedValue<number>; half: number; mid?: number; onWidth: (w: number) => void; onPress: () => void }) {
  const look = useAnimatedStyle(() => { if (mid == null) return { transform: [{ scale: on ? 1 : 0.74 }], opacity: on ? 1 : 0.62 }; const d = Math.min(1, Math.abs(mid - half - x.value) / 78); return { transform: [{ scale: interpolate(d, [0, 1], [1, 0.74]) }], opacity: interpolate(d, [0, 1], [1, 0.62]) }; }, [mid, half, on]);
  return <Press onPress={onPress} onLayout={(e: LayoutChangeEvent) => onWidth(e.nativeEvent.layout.width)} label={m.id ? m.name : 'Auto'} accessibilityRole="radio" state={{ checked: on, selected: on }} android_ripple={undefined} testID={'model-' + m.id} style={st.name}><Animated.View style={look}><Txt kind="title" maxFontSizeMultiplier={1.15} numberOfLines={1} style={st.word}>{m.id ? shortName(m.name) : L('Auto', 'อัตโนมัติ')}</Txt></Animated.View></Press>;
}

/** แถวค่าย: เลนส์เลื่อนไปหาค่ายที่เลือก ขอบหน้าไปก่อนขอบหลังตามมา · ลากเลนส์ได้ */
function Makers({ slots, on, names, onPick }: { slots: string[]; on: string; names: (k: string) => string; onPick: (k: string) => void }) {
  const { c } = useTheme(), still = useStill(), [w, setW] = useState(0), n = slots.length, i = Math.max(0, slots.indexOf(on)), a = useSharedValue(i), b = useSharedValue(i), swell = useSharedValue(1), was = useRef(i), drag = useRef(false), cell = w / n;
  useEffect(() => {
    if (drag.current) return; const way = i - was.current; was.current = i;
    if (still) { a.value = b.value = i; return; }
    const lead = withTiming(i, { duration: 230, easing: Easing.out(Easing.cubic) }), tail = withDelay(50, withSpring(i, SPRING));
    a.value = way < 0 ? lead : tail; b.value = way < 0 ? tail : lead;
  }, [i, n, still]);
  const lens = useAnimatedStyle(() => ({ left: Math.min(a.value, b.value + 0.6) * cell + 2, width: Math.max(cell * 0.4, (b.value - a.value + 1) * cell - 4), transform: [{ scaleY: swell.value }] }), [cell]);
  const now = useRef({ slots, on }); now.current = { slots, on };
  const to = useCallback((k: number) => { const s = now.current.slots[k]; if (s && s !== now.current.on) onPick(s); }, [onPick]);
  const start = (): void => { drag.current = true; }, end = (): void => { drag.current = false; const k = Math.max(0, now.current.slots.indexOf(now.current.on)); was.current = k; a.value = withSpring(k, SPRING); b.value = withSpring(k, SPRING); };
  const pan = Gesture.Pan().activeOffsetX([-6, 6]).failOffsetY([-14, 14]).onStart(() => { cancelAnimation(a); cancelAnimation(b); swell.value = withSpring(1.14, SPRING); runOnJS(start)(); }).onUpdate(e => { const f = Math.min(n - 1, Math.max(0, e.x / cell - 0.5)); a.value = f; b.value = f; runOnJS(to)(Math.round(f)); }).onFinalize((_, ok) => { swell.value = withSpring(1, SPRING); if (ok) runOnJS(end)(); });
  return (
    <GestureDetector gesture={pan}>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={[st.makers, { backgroundColor: c.fill }]} accessibilityRole="radiogroup" testID="makers">
        {w > 0 && <Animated.View pointerEvents="none" style={[st.lens, { backgroundColor: c.pill, borderColor: c.line }, lens]} />}
        {slots.map(k => <Press key={k} onPress={() => onPick(k)} label={k === 'uncen' ? 'Uncen' : makerName(names(k))} accessibilityRole="radio" state={{ checked: k === on, selected: k === on }} android_ripple={undefined} testID={'maker-' + k} style={st.maker}>{k === 'uncen' ? <Txt kind="tiny" maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontFamily: 'KyberSans-Medium', letterSpacing: -0.45, color: k === on ? c.ink : c.muted }}>Uncen</Txt> : <Logo name={names(k)} color={k === on ? c.ink : c.muted} />}</Press>)}
      </View>
    </GestureDetector>
  );
}

/** ทุกโมเดล: ตามค่าย หรือถูกไปแพง ค้นชื่อได้ */
function All({ list, places, height, back, close, locked }: { list: Model[]; places: number; height: number; back: () => void; close: () => void; locked: () => void }) {
  const { me, site } = useKyber(), { c } = useTheme(), q = useQuality(), sort = usePref('sort') ?? 'maker', [find, setFind] = useState(''), now = kyber.model().id, words = useWords(useMemo(() => list.map(x => x.note ?? '').filter(Boolean), [list])), t = find.trim().toLowerCase();
  const free = (m: Model): string => (m.mcredit ?? 0) > 0 ? (m.mtokens ? `${L('Pack', 'แพ็ก')} ~${m.mtokens >= 1e6 ? Math.round(m.mtokens / 1e5) / 10 + 'M' : Math.round(m.mtokens / 1e3) + 'K'} token` : L(`฿${m.mcredit} left`, `เหลือ ฿${m.mcredit}`)) : me?.plan.free_models?.includes(m.id) ? L('Free', 'ฟรีไม่จำกัด') : me?.claude_credit && /^claude\b.*\beco$/i.test(m.name.trim()) ? `${L('Bonus', 'แถม')} ≈$${me.claude_credit.usd}` : '';
  const hit = list.filter(m => !t || t.split(/\s+/).every(w => `${m.name} ${m.fast_id ? 'ultra fast' : ''} ${m.note ?? ''} ${words(m.note ?? '')} ${makerName(m.name)}`.toLowerCase().includes(w))), groups = new Map<string, Model[]>();
  for (const m of sort === 'price' ? [...hit].sort((a, b) => (free(a) ? 0 : mulOf(a)) - (free(b) ? 0 : mulOf(b))) : hit) { const k = !m.id ? '' : sort === 'price' ? '' : groupKey(m); groups.set(k, [...(groups.get(k) ?? []), m]); }
  const tag = (text: string, hot = false) => <View key={text} style={[st.tag, { backgroundColor: hot ? c.wash : c.fill2 }]}><Txt kind="tiny" tone={hot ? 'accent' : 'body'} maxFontSizeMultiplier={1.2}>{text}</Txt></View>;
  const row = (m: Model) => {
    const on = m.id === now, bare = sort === 'price' || !m.id || groupKey(m) === 'uncen', note = t || !m.id ? m.id ? words(m.note ?? '') : L('Picks a model to match each question', 'เลือกโมเดลให้ตามความยากของคำถาม') : '', ok = q[m.id]?.ok, usual = m.multiplier ?? 1, real = offerNow(m) && !m.wallet ? mulOf(m) : usual, extra = !m.id ? '' : free(m) || (site.picker_mult === '0' ? '' : `×${real}`), was = extra === `×${real}` && real !== usual ? `×${usual}` : '', deal = offerTag(m, lang());
    return (
      <Press key={m.id} testID={'row-' + m.id} onPress={() => { if (m.locked) return locked(); tick(); keepPlace(list, m, places); kyber.pick(m.id || AUTO); back(); }} label={[m.name, m.fast_id ? 'Ultra fast' : '', note, m.locked ? L('Needs credit', 'ต้องเติมเครดิต') : '', deal && offerLine(m, lang()), was ? L(`${extra}, usually ${was}`, `${extra} ปกติ ${was}`) : extra].filter(Boolean).join('. ')} state={{ selected: on }} style={[st.row, on && { backgroundColor: c.fill }]}>
        {bare && <View style={{ width: 24, alignItems: 'center' }}><Logo name={m.id ? m.name : 'Auto'} size={19} /></View>}
        <View style={{ flex: 1, minWidth: 0 }}><Txt kind="row" style={on ? { fontFamily: 'KyberSans-SemiBold' } : undefined}>{bare ? m.name : shortName(m.name)}</Txt>{note ? <Txt kind="tiny" tone="muted">{note}</Txt> : null}</View>
        {!!m.fast_id && <Icon name="bolt" size={16} color={c.accentText} />}{!!deal && tag(deal, true)}{(m.new_until ?? 0) > Date.now() && tag(L('New', 'ใหม่'), true)}{pricey(m) && tag(L('High cost', 'แพงพิเศษ'))}{ok != null && ok < 90 ? tag(L('Unstable', 'ไม่เสถียร')) : /uncen/i.test(m.name) && site.uncen_notice === '1' ? tag(L('Updating', 'กำลังอัปเดต')) : null}
        {m.locked && <Icon name="lock" size={17} color={c.muted} />}{on && <Icon name="check" size={19} color={c.accentText} />}{extra ? <Txt kind="small" tone="muted" style={{ minWidth: 42, textAlign: 'right' }}>{was ? <Txt kind="small" tone="muted" style={{ textDecorationLine: 'line-through' }}>{was}</Txt> : null}{was ? ' ' : ''}{was ? <Txt kind="small" tone="accent">{extra}</Txt> : extra}</Txt> : null}
      </Press>
    );
  };
  return (
    <View style={{ height }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 6 }}><View style={{ transform: [{ rotate: '180deg' }] }}><IconButton name="right" label={L('Back', 'กลับ')} onPress={back} testID="models-back" /></View><Txt kind="name" accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }}>{L('All models', 'ทุกโมเดล')}</Txt><IconButton name="x" size={18} label={L('Close', 'ปิด')} onPress={close} testID="models-close" /></View>
      <View style={[st.seg, { backgroundColor: c.fill }]}>{([['maker', L('By maker', 'ตามค่าย')], ['price', L('Lowest cost first', 'ถูกไปแพง')]] as const).map(([k, text]) => <Press key={k} onPress={() => prefs.set('sort', k)} label={text} state={{ selected: sort === k }} style={[st.segb, sort === k && { backgroundColor: c.pill }]}><Txt kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1} tone={sort === k ? 'ink' : 'body'} style={{ fontFamily: sort === k ? 'KyberSans-SemiBold' : 'KyberSans-Medium' }}>{text}</Txt></Press>)}</View>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" testID="models-list" contentContainerStyle={{ paddingHorizontal: 10, paddingTop: 6, paddingBottom: 10 }}>
        {[...groups].map(([k, l]) => <View key={k || 'top'}>{k ? <View style={st.maker2}>{k === 'uncen' ? <Icon name="unlock" size={18} color={c.quiet} /> : <Logo name={l[0]!.name} size={19} />}<Txt kind="small" tone="body" style={{ fontFamily: 'KyberSans-SemiBold' }}>{k === 'uncen' ? 'Uncen' : makerName(l[0]!.name)}</Txt></View> : null}{l.map(row)}</View>)}
        {!hit.length && <Txt tone="muted" style={{ textAlign: 'center', marginTop: 24 }}>{L('No model matches', 'ไม่พบโมเดลที่ตรงกับคำค้น')}</Txt>}
        <Press onPress={() => { close(); openWeb('/pricing', L('Prices', 'ราคา')); }} label={L('Prices and details', 'ราคาและรายละเอียดทุกโมเดล')} style={[st.row, { marginTop: 8 }]}><Icon name="tag" size={19} color={c.quiet} /><Txt kind="row" style={{ flex: 1 }}>{L('Prices and details', 'ราคาและรายละเอียดทุกโมเดล')}</Txt></Press>
      </ScrollView>
      <View style={[st.search, { backgroundColor: c.fill }]}><Icon name="search" size={19} color={c.muted} /><OneLine value={find} onChangeText={setFind} placeholder={L('Search models', 'ค้นหาโมเดล')} accessibilityLabel={L('Search models', 'ค้นหาโมเดล')} testID="models-find" autoCorrect={false} maxFontSizeMultiplier={1.4} style={st.input} /></View>
    </View>
  );
}
const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46, paddingLeft: 15, paddingRight: 7, borderRadius: 24, maxWidth: 240 }, chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 17, paddingHorizontal: 10, minHeight: 34 },
  head: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', padding: 6 }, on: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, use: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  names: { position: 'absolute', left: 1, right: 1, bottom: 0, height: 46, overflow: 'hidden' }, name: { height: 46, paddingHorizontal: 11, justifyContent: 'center' }, word: { fontSize: 22, lineHeight: 34, fontFamily: 'KyberSans-SemiBold' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 10 },
  makers: { flex: 1, height: 52, borderRadius: 26, flexDirection: 'row' }, maker: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, lens: { position: 'absolute', top: 4, bottom: 4, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth },
  seg: { flexDirection: 'row', marginHorizontal: 12, padding: 3, gap: 2, borderRadius: 18 }, segb: { flex: 1, minHeight: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }, maker2: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 }, tag: { borderRadius: 7, paddingHorizontal: 7 }, deal: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34, marginTop: 8, marginHorizontal: 12, paddingVertical: 4, paddingLeft: 11, paddingRight: 14, borderRadius: 17 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 10, marginTop: 4, paddingLeft: 16, borderRadius: 24 }, input: { flex: 1, backgroundColor: 'transparent', paddingLeft: 0 },
});
