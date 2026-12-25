import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type AccessibilityState, type LayoutChangeEvent, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { POWER, type Effort } from '@/core/models';
import { PET, type Mood } from './art';
import { field, hash, ramp, type Layer } from './dots';
import { fall } from './fall';
import { Icon, type IconName } from './Icon';
import { usePref } from './usePref';
import { F, useTheme } from './theme';

// ---------- ตัวหนังสือ ----------
const KIND = {
  start: { fontFamily: F.bold, fontSize: 34, lineHeight: 48 }, title: { fontFamily: F.bold, fontSize: 24, lineHeight: 36 }, head: { fontFamily: F.bold, fontSize: 18, lineHeight: 28 }, name: { fontFamily: F.bold, fontSize: 16, lineHeight: 25 },
  body: { fontFamily: F.text, fontSize: 16, lineHeight: 26 }, label: { fontFamily: F.medium, fontSize: 15, lineHeight: 24 }, row: { fontFamily: F.text, fontSize: 15.5, lineHeight: 25 }, small: { fontFamily: F.text, fontSize: 14, lineHeight: 22 }, tiny: { fontFamily: F.text, fontSize: 13, lineHeight: 20 }, mono: { fontFamily: F.mono, fontSize: 13.5, lineHeight: 21 },
} satisfies Record<string, TextStyle>;
type TxtProps = TextProps & { kind?: keyof typeof KIND; tone?: 'ink' | 'body' | 'muted' | 'accent' | 'green' | 'red' | 'onInk' };
/** ตัวอักษรของระบบขยายได้ถึง 200% ป้ายในปุ่มเล็กจำกัดด้วย maxFontSizeMultiplier เอง */
export function Txt({ kind = 'body', tone = 'ink', style, ...p }: TxtProps) {
  const { c } = useTheme(), color = tone === 'accent' ? c.accentText : c[tone];
  return <Text maxFontSizeMultiplier={2} textBreakStrategy="simple" {...p} style={[KIND[kind], { color }, style]} />;
}

// ---------- ปุ่ม ----------
type PressProps = PressableProps & { label?: string; state?: AccessibilityState; style?: StyleProp<ViewStyle>; children?: ReactNode };
export function Press({ label, state, style, children, disabled, ...p }: PressProps) {
  const { c } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, ...state }} disabled={disabled} android_ripple={{ color: c.fill2, borderless: false, foreground: true }} {...p} style={({ pressed }) => [s.press, style, pressed && s.down, disabled && s.off]}>{children}</Pressable>;
}
export function Button({ title, icon, main = false, quiet = false, danger = false, busy = false, onPress, disabled, style, testID }: { title: string; icon?: IconName; main?: boolean; quiet?: boolean; danger?: boolean; busy?: boolean; onPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { c } = useTheme(), ink = main ? c.onInk : danger ? c.red : c.ink;
  return (
    <Press onPress={onPress} disabled={disabled || busy} label={title} testID={testID} state={{ busy }} style={[s.button, { backgroundColor: main ? c.ink : quiet ? 'transparent' : c.fill }, style]}>
      {busy ? <ActivityIndicator size="small" color={ink} /> : icon ? <Icon name={icon} size={18} color={ink} /> : null}
      <Text maxFontSizeMultiplier={1.6} style={[KIND.label, { color: ink, flexShrink: 1, textAlign: 'center' }]}>{title}</Text>
    </Press>
  );
}
export function IconButton({ name, label, onPress, size = 20, color, badge, ...p }: { name: IconName; label: string; size?: number; color?: string; badge?: boolean } & Omit<PressProps, 'children' | 'label'>) {
  const { c } = useTheme();
  return <Press label={label} onPress={onPress} hitSlop={4} {...p} style={[s.icon, p.style]}><Icon name={name} size={size} color={color} />{badge && <View style={[s.badge, { backgroundColor: c.accent, borderColor: c.solid }]} />}</Press>;
}

// ---------- แก้ว: เกาะลอย ขอบมืดบาง แสงสองมุมมีรุ้งจาง ๆ ----------
/** เงาแบบเบลอของระบบ: Android ใช้ Fall แทน เพราะทำให้ภาพแรกขึ้นช้า (fall.ts) */
const SOFT = Platform.OS !== 'android';
/** เงาของแผ่นและข้อความแจ้งสั้น ๆ: ลอยอยู่บนพื้นที่หรี่แล้วหรือสีเข้มตัดกันอยู่แล้ว Android ไม่ต้องวาดเงา */
export const soft = (shadow: string): ViewStyle | null => SOFT ? { boxShadow: shadow } : null;
const Fall = memo(function Fall({ w, h, r }: { w: number; h: number; r: number }) {
  const { c } = useTheme(), f = useMemo(() => fall(w, h, r, c.shadow), [w, h, r, c]), W = w + 2 * f.pad, H = h + 2 * f.pad;
  return <View pointerEvents="none" style={{ position: 'absolute', left: -f.pad, top: -f.pad, width: W, height: H }}><Svg width={W} height={H} aria-hidden><Defs><ClipPath id="out"><Path d={f.clip} /></ClipPath></Defs><G clipPath="url(#out)">{f.bands.map((b, i) => <Path key={i} d={b.d} fill={b.color} fillOpacity={b.a} />)}</G></Svg></View>;
});
/** พื้นทึบเกือบเต็มแทนการเบลอ: ตัวหนังสือข้างหลังไม่รบกวน และไม่กินแรงเครื่องราคากลาง */
export function Glass({ radius = 22, open = false, style, children }: { radius?: number; open?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { c } = useTheme(), [box, set] = useState<{ w: number; h: number } | null>(null), r = Math.min(radius, box ? Math.min(box.w, box.h) / 2 : radius);
  const measure = (e: LayoutChangeEvent) => { const { width: w, height: h } = e.nativeEvent.layout; if (!box || Math.abs(box.w - w) > 0.5 || Math.abs(box.h - h) > 0.5) set({ w, h }); };
  return (
    <View onLayout={measure} style={[{ borderRadius: radius, backgroundColor: open ? c.open : c.glass }, soft(c.shadow), style]}>
      {!SOFT && box && <Fall w={box.w} h={box.h} r={r} />}
      {children}
      {box && box.w > 4 && box.h > 4 && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={box.h} aria-hidden>
          <Defs>
            <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c.cyan} stopOpacity={c.dark ? 0.75 : 0.5} /><Stop offset="0.16" stopColor={c.dark ? '#ffffff' : c.indigo} stopOpacity={c.dark ? 0.4 : 0.2} /><Stop offset="0.34" stopColor={c.rim} stopOpacity={c.dark ? 0.16 : 0.2} />
              <Stop offset="0.7" stopColor={c.rim} stopOpacity={c.dark ? 0.16 : 0.2} /><Stop offset="0.88" stopColor={c.pink} stopOpacity={c.dark ? 0.6 : 0.42} /><Stop offset="1" stopColor={c.haze} stopOpacity={0.5} />
            </LinearGradient>
          </Defs>
          <Rect x={0.6} y={0.6} width={box.w - 1.2} height={box.h - 1.2} rx={r - 0.6} fill="none" stroke="url(#rim)" strokeWidth={1.2} />
        </Svg></View>
      )}
    </View>
  );
}

// ---------- ผลึก ----------
const paths = new Map<string, { color: string; d: string }[]>();
function petPaths(mood: Mood, i: number) {
  const key = mood + i, got = paths.get(key);
  if (got) return got;
  const out = PET[mood][i]!.map(([color, cells]) => { let d = ''; for (let k = 0; k < cells.length; k += 2) d += `M${cells.charCodeAt(k) - 65 + 0.08} ${cells.charCodeAt(k + 1) - 65 + 0.08}h.84v.84h-.84z`; return { color, d }; });
  paths.set(key, out);
  return out;
}
const BEAT: Record<Mood, number> = { idle: 0, think: 620, work: 220, ask: 700, done: 320, sleep: 1400, fail: 0 };
export const Pet = memo(function Pet({ mood = 'idle', size = 92 }: { mood?: Mood; size?: number }) {
  const calm = useReducedMotion(), shown = usePref('pet') !== false, quiet = usePref('calm') === true, [frame, set] = useState(0), n = PET[mood].length;
  useEffect(() => {
    set(0);
    if (calm || quiet || !shown || n < 2) return;
    if (BEAT[mood]) { const t = setInterval(() => set(f => (f + 1) % n), BEAT[mood]); return () => clearInterval(t); }
    let open: ReturnType<typeof setTimeout>; // ว่างอยู่: กะพริบตาเป็นครั้งคราว
    const t = setInterval(() => { set(1); open = setTimeout(() => set(0), 140); }, 4200);
    return () => { clearInterval(t); clearTimeout(open); };
  }, [mood, calm, quiet, shown, n]);
  if (!shown) return null;
  return <Svg width={size} height={size} viewBox="0 0 26 26" aria-hidden>{petPaths(mood, Math.min(frame, n - 1)).map(p => <Path key={p.color} fill={p.color} d={p.d} />)}</Svg>;
});

// ---------- แสง ----------
function Breath({ layer, w, h, wait, low }: { layer: Layer; w: number; h: number; wait: number; low: number }) {
  const calm = useReducedMotion(), quiet = usePref('calm') === true, v = useSharedValue(1);
  useEffect(() => {
    if (calm || quiet || low >= 1) { v.value = 1; return; }
    v.value = withDelay(wait, withRepeat(withTiming(low, { duration: 2600, easing: Easing.inOut(Easing.sin) }), 14, true)); // ราวครึ่งนาทีแล้วนิ่ง ประหยัดแบต
    return () => cancelAnimation(v);
  }, [calm, quiet, low, wait, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]} renderToHardwareTextureAndroid><Svg width={w} height={h} aria-hidden>{layer.map(p => <Path key={p.color} fill={p.color} d={p.d} />)}</Svg></Animated.View>;
}
/** จอแรกหลังเปิดแอป: ช่องพิมพ์ขึ้นก่อน แสงตามมาเฟรมถัดไป · แสงเต็มจอมีหลายพันจุด วาดนานกว่าของอื่นบนหน้ารวมกัน */
let lit = false;
const useLit = (): boolean => {
  const [on, set] = useState(lit);
  useEffect(() => { if (on) return; let next = 0; const first = requestAnimationFrame(() => { next = requestAnimationFrame(() => { lit = true; set(true); }); }); return () => { cancelAnimationFrame(first); cancelAnimationFrame(next); }; }, [on]);
  return on;
};
export const Dots = memo(function Dots({ layers, w, h }: { layers: Layer[]; w: number; h: number }) {
  if (!useLit()) return null;
  return <View pointerEvents="none" style={{ width: w, height: h }}>{layers.map((l, i) => <Breath key={i} layer={l} w={w} h={h} wait={i * 700} low={i ? 0.25 : 1} />)}</View>;
});
/** แสงเต็มจอตอนเริ่ม · dock = ระยะจากขอบล่างถึงกลางช่องพิมพ์ */
export const LightField = memo(function LightField({ w, h, dock, effort, wide = w }: { w: number; h: number; dock: number; effort: Effort; wide?: number }) {
  const { c } = useTheme(), power = POWER[effort], on = useLit(), late = useRef(!on);
  const layers = useMemo(() => on ? field(w, h, { x: (w - wide) / 2 + 8, y: h - dock - 28, w: wide - 16, h: 56, r: 28 }, c.ember, c.dark, power) : null, [on, w, h, wide, dock, c, power]);
  if (!layers) return null;
  return (
    <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill} entering={late.current ? FadeIn.duration(320) : undefined}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} aria-hidden><Defs><RadialGradient id="haze" cx={w * 0.7} cy={h - dock} rx={w * 0.95} ry={h * 0.34} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={c.haze} stopOpacity={c.dark ? 0.34 : 0.3} /><Stop offset="1" stopColor={c.haze} stopOpacity={0} /></RadialGradient></Defs><Rect width={w} height={h} fill="url(#haze)" /></Svg>
      <Dots layers={layers} w={w} h={h} />
    </Animated.View>
  );
});
/** เนื้อหาที่เลื่อนผ่านใต้เกาะบนค่อย ๆ จางเข้าพื้น ตัวหนังสือจึงไม่ชนกับปุ่ม */
export const TopFade = memo(function TopFade({ h }: { h: number }) {
  const { c } = useTheme();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: h }}><Svg width="100%" height={h} aria-hidden><Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.ground} stopOpacity={1} /><Stop offset="0.55" stopColor={c.ground} stopOpacity={0.94} /><Stop offset="1" stopColor={c.ground} stopOpacity={0} /></LinearGradient></Defs><Rect width="100%" height={h} fill="url(#fade)" /></Svg></View>;
});
/** แถบไฟตอน AI ทำงาน */
export const Strip = memo(function Strip({ effort = 'medium', width = 76 }: { effort?: Effort; width?: number }) {
  const { c } = useTheme(), calm = useReducedMotion(), quiet = usePref('calm') === true, [t, set] = useState(0), C = Math.floor(width / 5), p = Math.max(0.12, POWER[effort]);
  useEffect(() => { if (calm || quiet) return; const i = setInterval(() => set(x => x + 1), 110); return () => clearInterval(i); }, [calm, quiet]);
  const by = new Map<number, string>(); let off = '';
  for (let x = 0; x < C; x++) for (let r = 0; r < 3; r++) {
    const now = t * 0.11, w = 0.5 + 0.5 * Math.sin(x * 0.42 - now * (3 + 3 * p) + Math.sin(now * 0.9 + r) * 0.8), v = Math.min(1, Math.max(0, w * w * (0.35 + 0.9 * p) - hash(x, r) * (1 - p) * 0.55)), d = `M${x * 5 + 0.75} ${r * 5 + 0.75}h3.5v3.5h-3.5z`;
    if (v > 0.06) { const k = Math.round(v * 6); by.set(k, (by.get(k) ?? '') + d); } else off += d;
  }
  return <Svg width={C * 5} height={15} aria-hidden><Path d={off} fill={c.off} />{[...by].map(([k, d]) => <Path key={k} d={d} fill={ramp(c.ember, 0.15 + 0.75 * k / 6)} />)}</Svg>;
});
/** จุดเก้าจุดบนปุ่มเลือกระดับ ติดตามระดับการคิด */
export const Nine = memo(function Nine({ effort }: { effort: Effort }) {
  const { c } = useTheme(), n = Math.round(POWER[effort] * 9), order = [6, 7, 3, 8, 4, 0, 5, 1, 2], d = (on: boolean) => Array.from({ length: 9 }, (_, i) => (order.indexOf(i) < n) === on ? `M${(i % 3) * 5 + 0.75} ${Math.floor(i / 3) * 5 + 0.75}h3.5v3.5h-3.5z` : '').join('');
  return <Svg width={15} height={15} aria-hidden><Path d={d(false)} fill={c.off} /><Path d={d(true)} fill={c.ember[c.dark ? 2 : 1]!} /></Svg>;
});
/** วงลิมิต: หนึ่งจุด = 1/28 ของที่เหลือ */
export const Ring = memo(function Ring({ left, size = 38 }: { left: number; size?: number }) {
  const { c } = useTheme(), n = 28, on = Math.round(Math.min(100, Math.max(0, left)) / 100 * n), r = size / 2 - 3.2;
  const d = (lit: boolean) => Array.from({ length: n }, (_, i) => { if ((i < on) !== lit) return ''; const a = i / n * Math.PI * 2 - Math.PI / 2; return `M${(size / 2 + Math.cos(a) * r - 1.4).toFixed(2)} ${(size / 2 + Math.sin(a) * r - 1.4).toFixed(2)}h2.8v2.8h-2.8z`; }).join('');
  return <Svg width={size} height={size} aria-hidden><G><Path d={d(false)} fill={c.off} /><Path d={d(true)} fill={left <= 10 ? c.red : c.accent} /></G></Svg>;
});

export const Line = ({ style }: { style?: StyleProp<ViewStyle> }) => { const { c } = useTheme(); return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: c.line }, style]} />; };
/** แถวในเมนูและแผ่น */
export function Row({ icon, title, note, right, on, onPress, danger, testID, lines = 2 }: { icon?: IconName; title: string; note?: string; right?: ReactNode; on?: boolean; onPress?: () => void; danger?: boolean; testID?: string; lines?: number }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} disabled={!onPress} testID={testID} label={note ? `${title}. ${note}` : title} state={on === undefined ? undefined : { selected: on }} style={[s.row, { opacity: 1 }]}>
      {icon && <View style={s.lead}><Icon name={icon} size={20} color={danger ? c.red : c.quiet} /></View>}
      <View style={{ flex: 1, minWidth: 0 }}><Txt kind="row" tone={danger ? 'red' : 'ink'} numberOfLines={lines}>{title}</Txt>{note ? <Txt kind="small" tone="muted">{note}</Txt> : null}</View>
      {right ?? (on ? <Icon name="check" size={18} color={c.accentText} /> : null)}
    </Press>
  );
}
const s = StyleSheet.create({
  press: { overflow: 'hidden' }, down: { opacity: 0.72 }, off: { opacity: 0.45 },
  button: { minHeight: 46, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, badge: { position: 'absolute', top: 8, right: 8, width: 11, height: 11, borderRadius: 3, borderWidth: 2 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14 }, lead: { width: 28, alignItems: 'center' },
});
