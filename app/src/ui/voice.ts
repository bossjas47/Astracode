import { ExpoSpeechRecognitionModule as Speech, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { L, lang } from '@/i18n';
import { toast } from './overlay';

/** พูดแทนพิมพ์: ข้อความขึ้นในช่องระหว่างพูด แก้ก่อนส่งได้ ไม่ส่งให้เอง */
export function useVoice(put: (text: string) => void) {
  const [on, set] = useState(false), base = useRef(''), final = useRef(''), deaf = useRef(true);
  useEffect(() => () => { if (!deaf.current) Speech.abort(); }, []); // เปิดแชตอื่นระหว่างพูด: คำพูดต้องไม่ไปโผล่ในอีกแชต
  useSpeechRecognitionEvent('result', e => { if (deaf.current) return; const t = e.results[0]?.transcript ?? ''; if (e.isFinal) { final.current = [final.current, t].filter(Boolean).join(' '); put([base.current, final.current].filter(Boolean).join(' ')); } else put([base.current, final.current, t].filter(Boolean).join(' ')); });
  useSpeechRecognitionEvent('end', () => { deaf.current = true; set(false); });
  useSpeechRecognitionEvent('error', e => { set(false); if (e.error === 'not-allowed') toast(L('Kyber may not use the microphone. Allow it in the phone settings.', 'Kyber ยังไม่ได้รับอนุญาตให้ใช้ไมโครโฟน เปิดได้ในการตั้งค่าของเครื่อง'), true); else if (!['aborted', 'no-speech'].includes(e.error)) toast(L('Voice typing is not available right now.', 'ตอนนี้พิมพ์ด้วยเสียงไม่ได้'), true); });
  const start = async (text: string) => {
    const p = await Speech.requestPermissionsAsync();
    if (!p.granted) return toast(L('Kyber may not use the microphone. Allow it in the phone settings.', 'Kyber ยังไม่ได้รับอนุญาตให้ใช้ไมโครโฟน เปิดได้ในการตั้งค่าของเครื่อง'), true);
    base.current = text.trim(); final.current = ''; deaf.current = false;
    set(true);
    Speech.start({ lang: lang() === 'th' ? 'th-TH' : /[\u0E00-\u0E7F]/.test(text) ? 'th-TH' : Intl.DateTimeFormat().resolvedOptions().locale.startsWith('th') ? 'th-TH' : 'en-US', interimResults: true, continuous: true });
  };
  return { on, toggle: (text: string) => { if (on) Speech.stop(); else void start(text); }, /** ส่งข้อความแล้ว: ผลสุดท้ายที่ตามมาทีหลังต้องไม่กลับเข้าช่องพิมพ์ */ drop: () => { deaf.current = true; if (on) Speech.abort(); } };
}
