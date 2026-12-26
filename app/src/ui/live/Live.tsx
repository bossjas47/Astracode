import { memo, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePref } from '../usePref';
import { Board, draw } from './board';
import { useShown } from './first';
import { Frame, type Art } from './frame';

let slots = 0;
/** ผู้ใช้ปิดการเคลื่อนไหวไว้ (ในเครื่องหรือในแอป): ภาพนิ่งทั้งหมด */
export const useStill = (): boolean => { const os = useReducedMotion(), own = usePref('calm') === true; return os || own; };
/** วาดภาพหนึ่งชิ้นและขยับต่อไปจนภาพบอกว่านิ่งแล้ว · หยุดเมื่อพับแอปหรือถูกถอดออก · cap = จำนวนจุดมากสุด */
type Props = { art: Art; w: number; h: number; cap?: number; style?: StyleProp<ViewStyle> };
export const Live = memo(function Live(p: Props) { return useShown() ? <Player {...p} /> : <View style={[{ width: p.w, height: p.h }, p.style]} />; });
function Player({ art, w, h, cap = 1600, style }: Props) {
  const still = useStill(), [slot] = useState(() => ++slots), frame = useRef<Frame | null>(null);
  useEffect(() => {
    const out = frame.current ??= new Frame(cap); let raf = 0, nap: ReturnType<typeof setTimeout> | undefined, last = 0, on = AppState.currentState !== 'background', due = true;
    const next = (): void => { raf = requestAnimationFrame(step); };
    const step = (ms: number): void => {
      raf = 0; const gap = 1000 / art.fps;
      if (last && !due && ms - last < gap - 6) return next();
      const dt = last ? Math.min(gap > 50 ? gap / 1000 + 0.02 : 0.05, (ms - last) / 1000) : 0.016; last = ms; due = false; out.clear();
      const more = art.step(out, dt, still); draw(slot, out.f, out.n);
      if (!more || !on) { last = 0; return; }
      const wait = 1000 / art.fps; if (wait < 40) next(); else nap = setTimeout(next, wait - 10); // ภาพช้าไม่ปลุกเครื่องทุกเฟรม
    };
    const wake = (): void => { due = true; clearTimeout(nap); if (!raf && on) next(); };
    art.wake = wake; step(performance.now()); // เฟรมแรกไปพร้อมจอ ไม่กะพริบว่าง
    const a = AppState.addEventListener('change', s => { on = s === 'active'; if (on) wake(); });
    return () => { a.remove(); clearTimeout(nap); if (raf) cancelAnimationFrame(raf); if (art.wake === wake) art.wake = undefined; };
  }, [art, still, slot, cap, w, h]);
  // ตัววาดของเครื่องไม่รู้จัก pointerEvents บน Android (ExpoView): กล่องของ React Native กันนิ้วให้ ไม่งั้นภาพที่ล้นกรอบบังปุ่มข้าง ๆ
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[{ width: w, height: h }, style]}><Board slot={slot} accessible={false} style={StyleSheet.absoluteFill} /></View>;
}
