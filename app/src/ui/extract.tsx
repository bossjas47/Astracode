import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { BASE } from '@/core/api';
import { L } from '@/i18n';
import { kyber } from './kyber';

// ถอดข้อความจาก PDF, Word, Excel และ zip ด้วยฟังก์ชัน readFile ของเว็บเราเอง ในหน้าเว็บที่ซ่อนไว้ (เซิร์ฟเวอร์ไม่มีตัวถอด)
type Job = { id: number; name: string; type: string; b64: string; sound?: boolean; ok(text: string): void; no(e: Error): void };
let jobs: Job[] = [], n = 0, wake: (() => void) | null = null;
export const extract = (name: string, type: string, b64: string, sound = false) => new Promise<string>((ok, no) => { jobs.push({ id: ++n, name, type, b64, sound, ok, no }); wake?.(); });
/** ไฟล์เสียง → WAV 16 kHz (base64) ที่โมเดลฟังได้ ด้วยตัวถอดของเว็บ · ยาวเกิน 5 นาที = ว่าง */
const SOUND = `async f => { const x = await meetDecode(f); if (x.length > MEET_RATE * 300) return ''; return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(meetWav(x)); }); }`;

const CALL = (j: Job) => `(async () => { const say = o => window.ReactNativeWebView.postMessage(JSON.stringify({ id: ${j.id}, ...o })); try { for (let i = 0; i < 100 && typeof readFile !== 'function'; i++) await new Promise(r => setTimeout(r, 100)); const b = Uint8Array.from(atob(${JSON.stringify(j.b64)}), c => c.charCodeAt(0)); say({ text: await (${j.sound ? SOUND : 'readFile'})(new File([b], ${JSON.stringify(j.name)}, { type: ${JSON.stringify(j.type)} })) }); } catch (e) { say({ error: String(e && e.message || e) }); } })(); true;`;
/** วางไว้ที่รากของแอปหนึ่งตัว · เปิดหน้าเว็บเมื่อมีไฟล์ให้ถอดเท่านั้น และปิดเมื่อเสร็จ */
export function Extractor() {
  const [src, set] = useState<{ uri: string; headers?: Record<string, string> } | null>(null), view = useRef<WebView<object>>(null), ready = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const next = () => { const j = jobs[0]; clearTimeout(timer.current); if (!j) { ready.current = false; set(null); return; } if (ready.current) view.current?.injectJavaScript(CALL(j)); timer.current = setTimeout(() => finish(j.id, null, L('The file could not be read in time.', 'อ่านไฟล์ไม่ทันเวลา ลองใหม่')), 60e3); };
  const finish = (id: number, text: string | null, error?: string) => { const j = jobs.find(x => x.id === id); if (!j) return; jobs = jobs.filter(x => x !== j); if (text != null) j.ok(text); else j.no(new Error(error)); next(); };
  useEffect(() => {
    wake = () => { if (jobs.length > 1) return; kyber.api<{ url: string; headers: Record<string, string> }>('/api/app/web-ticket', { body: { next: '/chat' } }).then(t => { ready.current = false; set({ uri: t.url, headers: t.headers }); next(); }, () => finish(jobs[0]!.id, null, L('No connection. Try again.', 'ต่อเน็ตไม่ได้ ลองใหม่'))); };
    return () => { wake = null; clearTimeout(timer.current); };
  }, []);
  const hear = (e: WebViewMessageEvent) => { if (!e.nativeEvent.url.startsWith(BASE + '/')) return; try { const d = JSON.parse(e.nativeEvent.data) as { id?: number; text?: string; error?: string }; if (typeof d.id === 'number') finish(d.id, typeof d.text === 'string' ? d.text : null, d.error); } catch { /* ข้อความของหน้าเว็บเอง */ } };
  if (!src) return null;
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}><WebView ref={view} source={src} onMessage={hear} originWhitelist={[BASE]} onLoadEnd={e => { if (/\/chat/.test(e.nativeEvent.url) && !ready.current) { ready.current = true; if (jobs[0]) view.current?.injectJavaScript(CALL(jobs[0])); } }} /></View>;
}
