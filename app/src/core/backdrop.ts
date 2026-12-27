import type { Backdrop, Me } from './models.ts';

/** ฉากของ Kyber (ภาพนิ่งใน assets/bg จาก tools/scenes.mjs) · ต้องครบเท่า SCENES ใน astracode/public/bg.js (มีเทสต์เทียบ) */
export const SCENES = ['aurora', 'dusk', 'ocean', 'forest', 'ember', 'paper', 'stars', 'waves', 'shapes', 'mesh'] as const;
export type Scene = typeof SCENES[number];
const clamp = (v: unknown, top: number) => Math.min(top, Math.max(0, Number(v) || 0));
/** ฉากหลังที่ผู้ใช้ตั้งไว้บนเว็บ · null = ไม่ได้ตั้ง หรือแอปรุ่นนี้ไม่รู้จัก */
export function backdropOf(me: Me | null): { scene: Scene | null; picture: string; dim: number; blur: number } | null {
  let g: Backdrop | null;
  try { g = typeof me?.bg === 'string' ? JSON.parse(me.bg) as Backdrop : me?.bg ?? null; } catch { return null; }
  if (!g || typeof g !== 'object') return null;
  const scene = SCENES.find(x => x === g.id) ?? null, picture = g.kind === 'img' && typeof g.id === 'string' ? g.id : '';
  return (g.kind === 'img' ? picture : scene) ? { scene: picture ? null : scene, picture, dim: Math.min(0.85, clamp(g.dim, 100) / 100), blur: g.kind === '3d' ? 0 : clamp(g.blur, 20) } : null;
}
