import { useEffect, useSyncExternalStore } from 'react';
import { BASE } from '@/core/api';
import { lookup, TABLES, THAI } from '@/core/words';
import { lang } from '@/i18n';
import { net } from './net';
import Storage from './storage';

// คำแปลของคำอธิบายโมเดล: โหลดเมื่อใช้ภาษาอังกฤษและมีข้อความที่ยังไม่รู้จักเท่านั้น แล้วจำไว้ในเครื่อง
type Saved = { at: number; words: Record<string, string | null> };
const DAY = 864e5;
let saved: Saved = { at: 0, words: {} }, busy = false;
try { saved = JSON.parse(Storage.getItemSync('words') ?? '') as Saved; } catch { /* ยังไม่เคยโหลด */ }
const listeners = new Set<() => void>(), sub = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
async function load(notes: string[]): Promise<void> {
  if (busy) return; busy = true;
  try {
    const words: Saved['words'] = {}; let left = notes;
    for (const path of TABLES) {
      if (!left.length) break;
      const r = await net(BASE + path, { method: 'GET', headers: {}, credentials: 'omit' }) as unknown as { ok: boolean; text(): Promise<string> }; if (!r.ok) return;
      const text = await r.text(); left = left.filter(n => { const en = lookup(text, n); if (en) words[n] = en; return !en; });
    }
    for (const n of left) words[n] = null;
    saved = { at: Date.now(), words }; Storage.setItemSync('words', JSON.stringify(saved)); listeners.forEach(f => f());
  } catch { /* ไม่มีเน็ต: ใช้บรรทัดความสามารถแทนไปก่อน */ } finally { busy = false; }
}
/** คำอธิบายในภาษาของแอป · '' = ยังไม่มีคำแปล ให้ผู้เรียกใช้อย่างอื่นแทน ห้ามแสดงไทยปนในหน้าอังกฤษ */
export function useWords(notes: string[]): (note: string) => string {
  useSyncExternalStore(sub, () => saved, () => saved);
  const need = lang() === 'en' ? notes.filter(n => THAI.test(n)) : [], miss = need.some(n => !(n in saved.words)), stale = need.length > 0 && Date.now() - saved.at > 7 * DAY;
  useEffect(() => { if (miss || stale) void load(need); }, [miss, stale]);
  return n => lang() !== 'en' || !THAI.test(n) ? n : saved.words[n] ?? '';
}
