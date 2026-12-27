// โค้ดที่ส่งเข้าไปรันในหน้าเว็บของเราที่ซ่อนไว้ เพื่อถอดไฟล์ด้วยตัวถอดชุดเดียวกับเว็บ (readFile, meetDecode ใน astracode/public) · ค่าทุกตัวผ่าน JSON.stringify ชื่อไฟล์จึงหลุดออกมาเป็นโค้ดไม่ได้
/** text = ถอดข้อความ (แบบฟอร์มและสไลด์ หน้าเว็บส่งต้นฉบับขึ้นเก็บให้เองด้วย) · sound = เสียงที่โมเดลฟังได้ · orig = ส่งต้นฉบับขึ้นเก็บอย่างเดียว คืนบรรทัดที่บอก AI ว่าเก็บไว้แล้ว */
export type Mode = 'text' | 'sound' | 'orig';
export type File = { id: number; name: string; type: string; b64: string; mode?: Mode };
/** ไฟล์เสียง → WAV 16 kHz (base64) ที่โมเดลฟังได้ ด้วยตัวถอดของเว็บ · ยาวเกิน 5 นาที = ว่าง */
const SOUND = `async f => { const x = await meetDecode(f); if (x.length > MEET_RATE * 300) return ''; return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(meetWav(x)); }); }`;
const DO: Record<Mode, string> = { text: 'f => readFile(f, {})', sound: SOUND, orig: 'async f => origNote(await origUp(f))' };
export const CALL = (j: File): string => `(async () => { const say = o => window.ReactNativeWebView.postMessage(JSON.stringify({ id: ${j.id}, ...o })); try { for (let i = 0; i < 100 && typeof readFile !== 'function'; i++) await new Promise(r => setTimeout(r, 100)); const b = Uint8Array.from(atob(${JSON.stringify(j.b64)}), c => c.charCodeAt(0)); say({ text: await (${DO[j.mode ?? 'text']})(new File([b], ${JSON.stringify(j.name)}, { type: ${JSON.stringify(j.type)} })) }); } catch (e) { say({ error: String(e && e.message || e) }); } })(); true;`;
