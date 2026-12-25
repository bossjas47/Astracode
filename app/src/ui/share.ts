import { clearSharedPayloads, getResolvedSharedPayloadsAsync, getSharedPayloads } from 'expo-sharing';
import { router } from 'expo-router';
import { AppState, Platform } from 'react-native';
import { filesOf, foreign, PASTE, textOf, type Payload } from '@/core/shared';
import { L } from '@/i18n';
import type { ComposerRef } from './chat/Composer';
import { kyber } from './kyber';
import { closeAll, toast } from './overlay';
import { MAX_FILES, newKey, readFile } from './pick';

const listeners = new Set<() => void>();
/** +native-intent.ts เรียกเมื่อระบบส่งของแชร์มาตอนแอปเปิดอยู่ */
export const arrived = () => { for (const f of listeners) f(); };

/** ของที่แชร์มาไปอยู่ในช่องพิมพ์ของแชตใหม่ ไม่ส่งเอง · เรียกจากหน้าแชต จึงรอจนล็อกอินแล้วเสมอ */
export function receive(box: () => ComposerRef | null): () => void {
  let going = false;
  const go = async () => {
    if (going) return;
    let raw: Payload[] = [];
    try { raw = getSharedPayloads(); } catch { return; }
    if (!raw.length) return;
    going = true;
    try {
      const text = textOf(raw), files = filesOf(raw);
      if (Platform.OS === 'android' && files.some(f => !foreign(f, 'dev.hypatir.kyber'))) return toast(L('Kyber cannot open what was shared.', 'เปิดของที่แชร์มาไม่ได้'), true);
      closeAll();
      if (router.canDismiss()) router.dismissTo('/');
      kyber.open(null);
      let to: ComposerRef | null = null;
      for (let i = 0; i < 40 && !to; i++) { await new Promise(r => setTimeout(r, 60)); to = box(); }
      if (!to) return;
      if (text.length > PASTE) await to.attach(async () => [{ key: newKey(), name: 'shared.txt', kind: 'file', text }]); else if (text) to.put(text);
      if (files.length) await to.attach(async () => {
        const got = (await getResolvedSharedPayloadsAsync()).filter(p => p.contentUri && p.shareType !== 'text' && p.shareType !== 'url').slice(0, MAX_FILES);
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
