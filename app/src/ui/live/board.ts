import { requireNativeModule, requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';
import { Platform } from 'react-native';

// กระดานจุดไฟของเครื่อง (modules/kyber-dots) · หน้าตัวอย่างในเบราว์เซอร์ใช้ board.web.ts
type Native = { draw(slot: number, data: Float32Array, count: number): void; tick(strong: boolean): void };
const native = requireNativeModule<Native>('KyberDots');
export const Board: ComponentType<ViewProps & { slot: number }> = requireNativeView('KyberDots');
export const draw = (slot: number, data: Float32Array, count: number): void => native.draw(slot, data, count);
/** สั่นเบา ๆ ตอนเปลี่ยนตัวเลือก ตามค่าสั่นของเครื่อง · strong = ถึงระดับบนสุด */
export const tick = (strong = false): void => { try { native.tick(strong); } catch { /* เครื่องไม่มีตัวสั่น */ } };

type Light = ViewProps & { stops: number[]; dark: boolean; power: number; still: boolean };
/** แสงที่ขยับเองในเครื่อง มีเฉพาะ Android · iOS ใช้แสงแบบหายใจใน bits.tsx */
export const Field: ComponentType<Light & { haze: number; source: number[]; quiet: number[]; lit: boolean; stir: number; ripple: number }> | null = Platform.OS === 'android' ? requireNativeView('KyberField') : null;
export const Edge: ComponentType<Light & { left: number; busy: boolean; flash: number }> | null = Platform.OS === 'android' ? requireNativeView('KyberEdge') : null;
