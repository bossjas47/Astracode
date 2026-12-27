import { clearSharedPayloads, getResolvedSharedPayloadsAsync, getSharedPayloads } from 'expo-sharing';
import { router } from 'expo-router';
import { AppState, Platform } from 'react-native';
import { FILES_MAX } from '@/core/paste';
import { filesOf, foreign, textOf, type Payload } from '@/core/shared';
import { L } from '@/i18n';
import type { ComposerRef } from './chat/Composer';
import { kyber } from './kyber';
import { closeAll, toast } from './overlay';
import { readFile } from './pick';

const listeners = new Set<() => void>();
/** +native-intent.ts เรียกเมื่อระบบส่งของแชร์มาตอนแอปเปิดอยู่ */
export const arrived = () => { for (const f of listeners) f(); };
let waiting = '';
/** หน้าเว็บในแอปพามาที่แชตพร้อมข้อความ (งานแรกใน /start): ใส่ในช่องพิมพ์ของแชตใหม่ ไม่ส่งเอง */
export const hand = (text: string) => { waiting = text; arrived(); };

/** ของที่แชร์มาไปอยู่ในช่องพิมพ์ของแชตใหม่ ไม่ส่งเอง · เรียกจากหน้าแชต จึงรอจนล็อกอินแล้วเสมอ */
export function receive(box: () => ComposerRef | null): () => void {
  let going = false;
  const go = async () => {
    if (going) return;
    let raw: Payload[] = [];
    try { raw = getSharedPayloads(); } catch { /* อ่านของที่แชร์ไม่ได้: ยังส่งข้อความจากหน้าเว็บต่อได้ */ }
    const given = waiting; waiting = ''; if (!raw.length && !given) return;
    going = true;
    try {
      const text = [given, textOf(raw)].filter(Boolean).join('\n\n'), files = filesOf(raw);
      if (Platform.OS === 'android' && files.some(f => !foreign(f, 'dev.hypatir.kyber'))) return toast(L('Kyber cannot open what was shared.', 'เปิดของที่แชร์มาไม่ได้'), true);
      closeAll();
      if (router.canDismiss()) router.dismissTo('/');
      kyber.open(null);
      let to: ComposerRef | null = null;
      for (let i = 0; i < 40 && !to; i++) { await new Promise(r => setTimeout(r, 60)); to = box(); }
      if (!to) return;
      if (text) to.paste(text);
      if (files.length) await to.attach(async () => {
        const got = (await getResolvedSharedPayloadsAsync()).filter(p => p.contentUri && p.shareType !== 'text' && p.shareType !== 'url').slice(0, FILES_MAX);
        if (!got.length) throw new Error(L('Kyber cannot open what was shared.', 'เปิดของที่แชร์มาไม่ได้'));
        return Promise.all(got.map(p => readFile({ uri: p.contentUri!, name: p.originalName ?? L('file', 'ไฟล์'), mimeType: p.contentMimeType, size: p.contentSize })));
      });
    } finally { going = false; try { clearSharedPayloads(); } catch { /* ไม่มีอะไรให้ล้าง */ } }
  };
  void go();
  listeners.add(go);
  const a = AppState.addEventListener('change', s => { if (s === 'active') void go(); });
  return () => { listeners.delete(go); a.remove(); };
}
