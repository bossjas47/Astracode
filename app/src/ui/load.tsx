import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { L } from '@/i18n';
import { errorText } from '@/i18n/errors';
import { Button, Txt } from './bits';
import { toast } from './overlay';

/** บอกข้อผิดพลาดของปุ่มเป็นคำของคน */
export const bad = (e: unknown): void => toast(errorText(e), true);

/** อ่านของหนึ่งอย่างจากเซิร์ฟเวอร์ให้แผ่นหนึ่งแผ่น · อ่านไม่ได้ต้องบอกและให้ลองใหม่ ห้ามแสดงเหมือนว่าง
 *  again = อ่านใหม่เมื่อผู้ใช้กลับเข้าแอป (ไปเชื่อมบริการในเบราว์เซอร์แล้วกลับมา) */
export function useLoad<T>(get: () => Promise<T>, o: { again?: boolean } = {}): { data: T | null; set: (f: T | null | ((v: T | null) => T | null)) => void; load: () => void; /** วางแทนเนื้อหาระหว่างที่ยังไม่มี data */ wait: ReactNode } {
  const [data, set] = useState<T | null>(null), [err, setErr] = useState(''), f = useRef(get), live = useRef(true), had = useRef(false);
  f.current = get; had.current = data !== null;
  const load = useCallback(() => { setErr(''); f.current().then(v => { if (live.current) set(v); }, e => { if (!live.current) return; if (had.current) bad(e); else setErr(errorText(e)); }); }, []);
  useEffect(() => { live.current = true; load(); return () => { live.current = false; }; }, [load]);
  useEffect(() => { if (!o.again) return; const a = AppState.addEventListener('change', s => { if (s === 'active') load(); }); return () => a.remove(); }, [load, o.again]);
  return { data, set, load, wait: err ? <View style={{ gap: 12 }}><Txt tone="body">{err}</Txt><Button title={L('Try again', 'ลองใหม่')} icon="refresh" onPress={load} style={{ alignSelf: 'flex-start' }} testID="load-again" /></View> : <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt> };
}
