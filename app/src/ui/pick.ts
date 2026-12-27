import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { FILES_MAX, fileCut } from '@/core/paste';
import { L } from '@/i18n';
import { extract } from './extract';
import { kyber } from './kyber';

/** ของที่แนบไว้ในช่องพิมพ์ · รูปเป็น data URL ที่ย่อแล้ว ไฟล์เป็นข้อความที่ถอดแล้ว */
export type Attachment = { key: string; name: string } & ({ kind: 'picture'; uri: string; data: string } | { kind: 'file'; text: string; /** มาจากการวางข้อความยาว */ paste?: boolean } | { kind: 'sound'; data: string } | { kind: 'busy' });
const PIXELS = 1600, DATA = 1_900_000; // เซิร์ฟเวอร์รับ data URL ไม่เกิน 2,000,000 ตัวอักษรต่อรูป
const hears = () => !!kyber.model().audio;
let n = 0;
export const newKey = () => 'x' + ++n;

/** ย่อรูปบนเครื่องก่อนส่ง: ด้านยาวไม่เกิน 1600 px แล้วลดคุณภาพจนพอดี · uri = ไฟล์ที่ย่อแล้วในเครื่อง ใช้เป็นภาพย่อ (รูปที่แอปอื่นแชร์มา ช่องพิมพ์เปิดจากที่เดิมไม่ได้) */
export async function shrink(uri: string, width?: number, height?: number): Promise<{ data: string; uri: string }> {
  let side = PIXELS;
  for (let quality = 0.82; ; quality -= 0.18) {
    const ctx = ImageManipulator.manipulate(uri), long = Math.max(width ?? 0, height ?? 0);
    if (!long || long > side) ctx.resize((height ?? 0) > (width ?? 0) ? { height: side } : { width: side });
    const out = await (await ctx.renderAsync()).saveAsync({ compress: Math.max(0.3, quality), format: SaveFormat.JPEG, base64: true }), data = 'data:image/jpeg;base64,' + out.base64;
    if (data.length <= DATA) return { data, uri: out.uri };
    if (quality < 0.4) side = Math.round(side * 0.7);
    if (side < 400) throw new Error(L('This picture is too large.', 'รูปนี้ใหญ่เกินไป'));
  }
}
const picture = async (a: { uri: string; width?: number; height?: number; fileName?: string | null }): Promise<Attachment> => {
  const name = a.fileName ?? 'photo.jpg', small = await shrink(a.uri, a.width, a.height).catch(e => { throw /rejected|Context|Could not|Exception/i.test(String(e)) ? new Error(L(`${name} could not be opened. Try another picture.`, `เปิด ${name} ไม่ได้ ลองรูปอื่น`)) : e; }); // ข้อความจากเครื่องเป็นศัพท์เทคนิค
  return { key: newKey(), name, kind: 'picture', ...small };
};

/** ย่อทีละรูป: ถอดรูปจากกล้องพร้อมกันยี่สิบรูปทำให้มือถือ RAM น้อยล้ม */
const inTurn = async <A, B>(list: A[], f: (a: A) => Promise<B>): Promise<B[]> => { const out: B[] = []; for (const x of list) out.push(await f(x)); return out; };
export async function photos(room: number): Promise<Attachment[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: room > 1, selectionLimit: room, quality: 1, exif: false });
  return r.canceled ? [] : inTurn(r.assets.slice(0, room), picture);
}
/** ขอสิทธิ์กล้องเมื่อกดใช้เท่านั้น · ไม่ให้ = บอกว่าต้องเปิดที่ไหน */
export async function camera(): Promise<Attachment[]> {
  const p = await ImagePicker.requestCameraPermissionsAsync();
  if (!p.granted) throw new Error(L('Kyber may not use the camera. Allow it in the phone settings.', 'Kyber ยังไม่ได้รับอนุญาตให้ใช้กล้อง เปิดได้ในการตั้งค่าของเครื่อง'));
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  return r.canceled ? [] : Promise.all(r.assets.map(picture));
}
/** Android ปิดแอประหว่างถ่ายหรือเลือกรูปได้ (เครื่อง RAM น้อย): เปิดกลับมาแล้วรูปต้องยังอยู่ */
export async function leftover(): Promise<Attachment[]> { const r = await ImagePicker.getPendingResultAsync().catch(() => null); return r && 'assets' in r && r.assets ? Promise.all(r.assets.map(picture)).catch(() => []) : []; }
const PIC = /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i, RICH = /\.(pdf|docx|xlsx|xlsm|xls|ods|zip|apk|aab)$/i;
/** ไฟล์หนึ่งไฟล์ → ของแนบ · PDF, Word, Excel, zip ถอดด้วยโค้ดชุดเดียวกับเว็บในหน้าเว็บที่ซ่อนไว้ (extract.tsx) */
export async function readFile(f: { uri: string; name: string; mimeType?: string | null; size?: number | null }): Promise<Attachment> {
  if (/^image\//.test(f.mimeType ?? '') || PIC.test(f.name)) return picture({ uri: f.uri, fileName: f.name });
  if (/^audio\//.test(f.mimeType ?? '') || /\.(mp3|m4a|wav|aac|ogg|opus|flac)$/i.test(f.name)) {
    if (!hears()) throw new Error(L('This model cannot listen to sound. Choose one that can, or use Meeting notes to turn a recording into text.', 'โมเดลนี้ฟังเสียงไม่ได้ เลือกโมเดลที่ฟังได้ หรือใช้ AI ประชุมถอดเสียงเป็นข้อความ'));
    if ((f.size ?? 0) > 30e6) throw new Error(L(`${f.name} is larger than 30 MB.`, `${f.name} ใหญ่เกิน 30 MB`));
    const data = await extract(f.name, f.mimeType ?? '', await new File(f.uri).base64(), true);
    if (!data) throw new Error(L('A recording can be up to 5 minutes. Use Meeting notes for longer ones.', 'ไฟล์เสียงยาวได้ไม่เกิน 5 นาที ยาวกว่านี้ใช้ AI ประชุม'));
    return { key: newKey(), name: f.name.replace(/[[\]\r\n]/g, '').slice(0, 120) || 'audio', kind: 'sound', data };
  }
  if ((f.size ?? 0) > 20e6) throw new Error(L(`${f.name} is larger than 20 MB.`, `${f.name} ใหญ่เกิน 20 MB`));
  const file = new File(f.uri);
  let text: string;
  if (RICH.test(f.name)) text = await extract(f.name, f.mimeType ?? '', await file.base64());
  else { text = await file.text(); if (text.includes('\u0000')) throw new Error(L(`${f.name} is not a text file. Kyber reads text, code, PDF, Word, Excel, zip and pictures.`, `${f.name} ไม่ใช่ไฟล์ข้อความ รองรับข้อความ โค้ด PDF Word Excel zip และรูป`)); }
  return { key: newKey(), name: f.name.slice(0, 120), kind: 'file', text: fileCut(text) };
}
export async function chooseFiles(): Promise<{ uri: string; name: string; mimeType?: string | null; size?: number | null }[]> {
  const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
  return r.canceled ? [] : r.assets.slice(0, FILES_MAX).map(a => ({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size }));
}
