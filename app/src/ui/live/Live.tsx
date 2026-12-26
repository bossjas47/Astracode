import { memo, useEffect, useRef, useState } from 'react';
import { AppState, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePref } from '../usePref';
import { Board, draw } from './board';
import { Frame, type Art } from './frame';

let slots = 0;
/** ผู้ใช้ปิดการเคลื่อนไหวไว้ (ในเครื่องหรือในแอป): ภาพนิ่งทั้งหมด */
export const useStill = (): boolean => { const os = useReducedMotion(), own = usePref('calm') === true; return os || own; };
/** วาดภาพหนึ่งชิ้นและขยับต่อไปจนภาพบอกว่านิ่งแล้ว · หยุดเมื่อพับแอปหรือถูกถอดออก · cap = จำนวนจุดมากสุด */
export const Live = memo(function Live({ art, w, h, cap = 1600, style }: { art: Art; w: number; h: number; cap?: number; style?: StyleProp<ViewStyle> }) {
  const still = useStill(), [slot] = useState(() => ++slots), frame = useRef<Frame | null>(null);
  useEffect(() => {
    const out = frame.current ??= new Frame(cap); let raf = 0, last = 0, on = AppState.currentState !== 'background', due = true;
    const step = (ms: number): void => {
      raf = 0; const gap = 1000 / art.fps;
      if (last && !due && ms - last < gap - 6) { raf = requestAnimationFrame(step); return; }
      const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0.016; last = ms; due = false; out.clear();
      const more = art.step(out, dt, still); draw(slot, out.f, out.n);
      if (more && on) raf = requestAnimationFrame(step); else last = 0;
    };
    const wake = (): void => { due = true; if (!raf && on) raf = requestAnimationFrame(step); };
    art.wake = wake; due = true; step(performance.now()); // เฟรมแรกไปพร้อมจอ ไม่กะพริบว่าง
    const a = AppState.addEventListener('change', s => { on = s === 'active'; if (on) wake(); });
    return () => { a.remove(); if (raf) cancelAnimationFrame(raf); if (art.wake === wake) art.wake = undefined; };
  }, [art, still, slot, cap, w, h]);
  return <Board slot={slot} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[{ width: w, height: h }, style]} />;
});
