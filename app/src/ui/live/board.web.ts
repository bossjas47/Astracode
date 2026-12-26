import { createElement, useEffect, useRef, type ComponentType } from 'react';
import { View, type ViewProps } from 'react-native';

// หน้าตัวอย่างในเบราว์เซอร์: กระดานเดียวกันบน canvas
const boards = new Map<number, HTMLCanvasElement>(), waiting = new Map<number, [Float32Array, number]>();
export function Board({ slot, style }: ViewProps & { slot: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { boards.set(slot, ref.current!); const w = waiting.get(slot); if (w) { waiting.delete(slot); draw(slot, ...w); } return () => { boards.delete(slot); }; }, [slot]);
  return createElement(View, { style, pointerEvents: 'none' }, createElement('canvas', { ref, style: { width: '100%', height: '100%', display: 'block', pointerEvents: 'none' } }));
}
export function draw(slot: number, data: Float32Array, count: number): void {
  const cv = boards.get(slot); if (!cv) { waiting.set(slot, [data.slice(0, count * 4), count]); return; }
  const d = window.devicePixelRatio || 1, W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d), g = cv.getContext('2d')!, c = new Int32Array(data.buffer, data.byteOffset);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  for (let i = 0; i < count * 4; i += 4) { const x = data[i]!, y = data[i + 1]!, s = data[i + 2]!, v = c[i + 3]!; g.fillStyle = `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${(v >>> 24) / 255})`; if (s < 0) { g.beginPath(); g.arc(x, y, -s, 0, 7); g.fill(); } else g.fillRect(x - s / 2, y - s / 2, s, s); }
}
export const tick = (_strong = false): void => {};
export const Field: ComponentType<any> | null = null;
export const Edge: ComponentType<any> | null = null;
