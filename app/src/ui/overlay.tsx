import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { L } from '@/i18n';
import { Glass, IconButton, Txt, soft } from './bits';
import { useTheme } from './theme';

// แผ่นล่าง เมนู และข้อความสั้น · อยู่ชั้นบนสุดของแอปที่เดียว (Overlays) ปุ่มย้อนกลับของเครื่องปิดชั้นบนสุดก่อนเสมอ
type Item = { id: number; draw: (close: () => void, closing: boolean) => ReactNode; closing?: boolean };
let items: Item[] = [], n = 0, note: { id: number; text: string; bad?: boolean; up: number } | null = null;
const listeners = new Set<() => void>(), emit = () => listeners.forEach(f => f()), sub = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const OUT = 190;
export function show(draw: Item['draw']): () => void {
  const id = ++n;
  Keyboard.dismiss();
  items = [...items, { id, draw }]; emit();
  return () => { if (!items.some(i => i.id === id && !i.closing)) return; items = items.map(i => i.id === id ? { ...i, closing: true } : i); emit(); setTimeout(() => { items = items.filter(i => i.id !== id); emit(); }, OUT); };
}
export const closeAll = () => { items = []; emit(); };
/** ปุ่มย้อนกลับของหน้าจอถามก่อน: มีแผ่นเปิดอยู่ให้แผ่นปิดก่อน */
export const covered = (): boolean => items.some(i => !i.closing);
/** up = ยกสูงขึ้นอีกเท่านี้ ไม่ให้ทับของที่ข้อความพูดถึง */
export function toast(text: string, bad = false, up = 0): void { const id = ++n; note = { id, text, bad, up }; emit(); setTimeout(() => { if (note?.id === id) { note = null; emit(); } }, Math.max(2600, text.length * 60)); }
/** เก็บข้อความสั้นที่ค้างอยู่: เปิดของที่มันพูดถึงแล้ว */
export const hush = (): void => { if (note) { note = null; emit(); } };

/** มีแผ่นเปิดทับอยู่ไหม */
export const useCovered = (): boolean => useSyncExternalStore(sub, () => items.length > 0, () => false);

export function Overlays() {
  const list = useSyncExternalStore(sub, () => items, () => items), t = useSyncExternalStore(sub, () => note, () => note), { c } = useTheme(), inset = useSafeAreaInsets(), typing = useKeyboardState(k => k.isVisible ? k.height : 0); // คีย์บอร์ดเปิดอยู่ ข้อความต้องไม่ไปอยู่ข้างหลัง
  const close = useCallback((id: number) => { items = items.map(i => i.id === id ? { ...i, closing: true } : i); emit(); setTimeout(() => { items = items.filter(i => i.id !== id); emit(); }, OUT); }, []);
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { const top = items.filter(i => !i.closing).at(-1); if (!top) return false; close(top.id); return true; }); return () => b.remove(); }, [close]);
  return (
    <>
      {list.map((i, k) => <View key={i.id} style={StyleSheet.absoluteFill} accessibilityViewIsModal aria-hidden={k < list.length - 1} collapsable={false}>{i.draw(() => close(i.id), !!i.closing)}</View>)}
      {t && <View pointerEvents="none" style={[s.toastBox, { bottom: Math.max(inset.bottom, typing) + 96 + t.up }]} accessibilityLiveRegion="polite"><View style={[s.toast, { backgroundColor: t.bad ? c.red : c.ink }, soft(c.shadow)]}><Txt kind="small" style={{ color: t.bad && c.dark ? c.ground : c.onInk }}>{t.text}</Txt></View></View>}
    </>
  );
}

function useIn(closing: boolean) {
  const calm = useReducedMotion(), v = useSharedValue(0);
  useEffect(() => { v.value = calm ? (closing ? 0 : 1) : withTiming(closing ? 0 : 1, { duration: closing ? OUT - 10 : 260, easing: Easing.out(Easing.cubic) }); }, [closing, calm, v]);
  return v;
}
/** แผ่นล่าง: ลากลงหรือแตะข้างนอกเพื่อปิด · tall = สูงเกือบเต็มจอ */
export function Sheet({ title, close, closing, children, tall = false, back, scroll = true, footer }: { title: string; close: () => void; closing: boolean; children: ReactNode; tall?: boolean; back?: (() => void) | null; scroll?: boolean; footer?: ReactNode }) {
  const { c } = useTheme(), { height } = useWindowDimensions(), inset = useSafeAreaInsets(), v = useIn(closing), drag = useSharedValue(0), y = useRef(0), [top, setTop] = useState(true);
  const max = height - inset.top - 24;
  const pan = Gesture.Pan().enabled(top).activeOffsetY(10).failOffsetY(-6).onUpdate(e => { drag.value = Math.max(0, e.translationY); }).onEnd(e => { if (e.translationY > 110 || e.velocityY > 900) runOnJS(close)(); else drag.value = withTiming(0, { duration: 180 }); });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * 60 + drag.value }], opacity: v.value })), veil = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.veil }, veil]}><Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel={L('Close', 'ปิด')} accessibilityRole="button" /></Animated.View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={[s.bottom, { paddingTop: inset.top + 24 }]}>
        <Animated.View style={[s.sheet, { backgroundColor: c.solid, ...(tall ? { height: max } : {}) }, soft(c.shadow), panel]}>
          <GestureDetector gesture={pan}>
            <View style={s.top}>
              <View style={[s.grip, { backgroundColor: c.fill2 }]} />
              <View style={s.head}>{back ? <View style={{ transform: [{ rotate: '180deg' }], marginLeft: -8 }}><IconButton name="right" label={L('Back', 'กลับ')} onPress={back} /></View> : null}<Txt kind="head" accessibilityRole="header" style={{ flex: 1 }}>{title}</Txt><IconButton name="x" label={L('Close', 'ปิด')} onPress={close} testID="sheet-close" /></View>
            </View>
          </GestureDetector>
          {scroll ? <ScrollView keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={e => { y.current = e.nativeEvent.contentOffset.y; if ((y.current <= 2) !== top) setTop(y.current <= 2); }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: footer ? 12 : inset.bottom + 20 }}>{children}</ScrollView> : <View style={{ flexShrink: 1, flexGrow: tall ? 1 : 0, paddingBottom: footer ? 0 : inset.bottom + 14 }}>{children}</View>}
          {footer && <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: inset.bottom + 14 }}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
export const openSheet = (title: string, draw: (close: () => void) => ReactNode, o: { tall?: boolean; /** false = เนื้อหาเลื่อนเอง (รายการยาว) */ scroll?: boolean } = {}) => show((close, closing) => <Sheet title={title} close={close} closing={closing} {...o}>{draw(close)}</Sheet>);

/** แผ่นแก้วที่งอกจากปุ่ม: บน (แผงโมเดล) หรือล่าง (เมนู +) */
export function Pop({ close, closing, at, width, children }: { close: () => void; closing: boolean; at: { top?: number; bottom?: number; left?: number; right?: number }; width?: number; children: ReactNode }) {
  const { c } = useTheme(), v = useIn(closing), up = at.bottom != null;
  const panel = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (up ? 1 : -1) * (1 - v.value) * 14 }, { scale: 0.96 + 0.04 * v.value }] })), veil = useAnimatedStyle(() => ({ opacity: v.value * 0.45 }));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.veil }, veil]}><Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel={L('Close', 'ปิด')} accessibilityRole="button" /></Animated.View>
      <Animated.View style={[{ position: 'absolute', ...at, ...(width ? { width } : {}), transformOrigin: up ? 'bottom' : 'top' }, panel]}><Glass open radius={26}>{children}</Glass></Animated.View>
    </View>
  );
}
/** ถามก่อนทำสิ่งที่ย้อนไม่ได้ */
export const confirm = (o: { title: string; text?: string; ok: string; danger?: boolean }) => new Promise<boolean>(done => { show((close, closing) => <Confirm {...o} closing={closing} end={v => { done(v); close(); }} />); });
function Confirm({ title, text, ok, danger, closing, end }: { title: string; text?: string; ok: string; danger?: boolean; closing: boolean; end: (v: boolean) => void }) {
  const { Button } = require('./bits') as typeof import('./bits');
  return <Sheet title={title} close={() => end(false)} closing={closing} footer={<View style={s.pair}><Button title={L('Cancel', 'ยกเลิก')} onPress={() => end(false)} style={{ flex: 1 }} /><Button title={ok} main={!danger} danger={danger} onPress={() => end(true)} style={{ flex: 1 }} testID="confirm-ok" /></View>}>{text ? <Txt tone="body">{text}</Txt> : null}</Sheet>;
}
export const isWeb = Platform.OS === 'web';
const s = StyleSheet.create({
  bottom: { flex: 1, justifyContent: 'flex-end' }, sheet: { flexShrink: 1, /* คีย์บอร์ดขึ้น: แผ่นเตี้ยลงเท่าที่ที่เหลือ ความสูงตายตัวจะถูกดันทะลุขอบบน */ borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', width: '100%', maxWidth: 640, alignSelf: 'center' },
  top: { paddingTop: 8 }, grip: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center' }, head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, minHeight: 52 }, pair: { flexDirection: 'row', gap: 10 },
  toastBox: { position: 'absolute', left: 16, right: 16, alignItems: 'center' }, toast: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10, maxWidth: 460 },
});
