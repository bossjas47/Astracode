import { ApiError } from '@/core/api';
import { troubleFrom, type Trouble } from '@/core/errors';
import { roundName } from '@/core/banners';
import { mostOf } from '@/core/models';
import { L, lang, until } from './index';

/** บอกว่าเกิดอะไร และทำอะไรต่อได้ */
export function troubleText(t: Trouble): string {
  const most = mostOf(t.usage), reset = most.pct >= 100 && most.reset ? most.reset : NaN;
  switch (t.code) {
    case 'offline': return L('No connection. Your message is back in the box, not sent.', 'ต่อเน็ตไม่ได้ ข้อความกลับมาอยู่ในช่องพิมพ์ ยังไม่ได้ส่ง');
    case 'held': return L('No connection. Your message is waiting above the box. Try again when you are online.', 'ต่อเน็ตไม่ได้ ข้อความรออยู่เหนือช่องพิมพ์ ลองใหม่เมื่อมีเน็ต');
    case 'unread': return L('No connection, and this chat is not stored on this phone yet.', 'ต่อเน็ตไม่ได้ และแชตนี้ยังไม่ได้เก็บไว้ในเครื่อง');
    case 'lost': return L('The connection dropped and did not come back. The answer may still be finishing. Try again in a moment.', 'สายหลุดและต่อกลับไม่ได้ คำตอบอาจยังทำอยู่ ลองใหม่อีกสักครู่');
    case 'limit': return Number.isFinite(reset) ? most.k !== 'mo' ? L(`${roundName(most.k, false)} is full. You can continue in ${until(reset)}.`, `${roundName(most.k, true)}เต็มแล้ว ใช้ต่อได้ในอีก ${until(reset)}`) : L(`Your limit is used up. It resets in ${until(reset)}.`, `ลิมิตเต็มแล้ว รีเซ็ตในอีก ${until(reset)}`) : L('Your limit is used up.', 'ลิมิตเต็มแล้ว');
    case 'cap': return L(`${t.model ?? 'This model'} has reached its own cap. Choose another model.`, `${t.model ?? 'โมเดลนี้'} ใช้ครบเพดานแล้ว เลือกโมเดลอื่นได้เลย`);
    case 'busy': return L('The AI is still answering in this chat. Your message is in the queue.', 'AI ยังตอบอยู่ในแชตนี้ ข้อความอยู่ในคิวแล้ว');
    case 'fast': return L('Too many messages at once. Wait a moment and send again.', 'ส่งเร็วเกินไป รอสักครู่แล้วส่งใหม่');
    case 'slots': return L('Other chats are still being answered. Wait until one of them is done.', 'กำลังตอบแชตอื่นอยู่ครบจำนวน รอให้แชตใดแชตหนึ่งเสร็จก่อน');
    case 'maintenance': return L('Kyber is being updated. Try again in a few minutes.', 'Kyber กำลังปรับปรุงระบบ ลองใหม่ในอีกไม่กี่นาที');
    case 'paused': return L('The AI is paused for a while. The problem is on our side, and nothing was charged. Try again later.', 'AI หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา ไม่คิดเงิน ลองใหม่ได้ในอีกสักพัก');
    case 'wallet': return lang() === 'th' && t.text ? t.text : L('There is not enough credit for this message.', 'เครดิตไม่พอสำหรับข้อความนี้');
    case 'plan': return L('Your plan does not include this model. Choose another one, or top up credit to use every model.', 'แพลนของคุณใช้โมเดลนี้ไม่ได้ เลือกโมเดลอื่น หรือเติมเครดิตเพื่อใช้ทุกโมเดล');
    case 'picture': return L('This model cannot read pictures. Choose another model.', 'โมเดลนี้อ่านรูปไม่ได้ เลือกโมเดลอื่น');
    case 'audio': return L('This model cannot listen to audio. Choose another model.', 'โมเดลนี้ฟังเสียงไม่ได้ เลือกโมเดลอื่น');
    case 'files': return L('These files are too large for one message. Send fewer at a time.', 'ไฟล์รวมกันใหญ่เกินไปสำหรับข้อความเดียว แบ่งส่งทีละน้อย');
    case 'long': return L('The message is longer than 20,000 characters. Shorten it or attach it as a file.', 'ข้อความยาวเกิน 20,000 ตัวอักษร ย่อลง หรือแนบเป็นไฟล์');
    case 'blocked': return L('This message contains something Kyber does not accept.', 'ข้อความนี้มีเนื้อหาที่ระบบไม่รับ');
    case 'refused': return L('The model did not answer because of its content filter. Rephrase the question or choose another model.', 'โมเดลไม่ตอบเพราะติดตัวกรองเนื้อหา ลองปรับคำถามหรือเลือกโมเดลอื่น');
    case 'unfit': return L('This request did not work. Change the text or the file and send it again.', 'คำขอนี้ใช้ไม่ได้ ลองปรับข้อความหรือไฟล์แล้วส่งใหม่');
    case 'crowded': return L('Many people are using this model right now. Try again in a few seconds or choose another one.', 'ตอนนี้มีคนใช้โมเดลนี้เยอะ ลองใหม่ในไม่กี่วินาที หรือเลือกโมเดลอื่น');
    case 'stopped': return L('Stopped.', 'หยุดแล้ว');
    case 'empty': return L('The model sent no answer. Try again or choose another model.', 'โมเดลไม่ได้ส่งคำตอบ ลองใหม่หรือเลือกโมเดลอื่น');
    case 'gone': return L('This chat is no longer there. It may have been deleted on another device.', 'ไม่พบแชตนี้แล้ว อาจถูกลบจากเครื่องอื่น');
    case 'model': return L('The model could not answer right now. Try again or choose another model.', 'โมเดลตอบไม่ได้ตอนนี้ ลองใหม่หรือเลือกโมเดลอื่น');
    default: return lang() === 'th' && t.text ? t.text : L('Something went wrong. Try again.', 'มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง');
  }
}

const SAME = new Set<Trouble['code']>(['limit', 'fast', 'maintenance', 'paused', 'plan', 'wallet', 'crowded', 'model', 'long', 'blocked', 'refused', 'unfit']);
/** ข้อผิดพลาดของปุ่มทั่วไป (ปักหมุด บันทึก โหวต …) เป็นคำของคน: ไม่แสดงศัพท์ของเครื่อง และผู้ใช้ภาษาอังกฤษไม่เห็นข้อความไทยของเซิร์ฟเวอร์ */
export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return e instanceof Error && e.message ? e.message : L('Something went wrong. Try again.', 'มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง');
  if (e.status === 0) return L('No connection. Try again when you are online.', 'ต่อเน็ตไม่ได้ ลองใหม่เมื่อมีเน็ต');
  const thai = /[\u0E00-\u0E7F]/.test(e.message);
  if (thai ? lang() === 'th' : !/^HTTP \d/.test(e.message)) return e.message;
  const t = troubleFrom(e);
  if (SAME.has(t.code)) return troubleText(t);
  if (e.status === 403) return L('Your account or plan cannot do this.', 'บัญชีหรือแพลนนี้ทำไม่ได้');
  if (e.status === 404 || e.status === 410) return L('This is no longer there.', 'ไม่มีสิ่งนี้แล้ว');
  if (e.status === 409) return L('This was already done or changed on another device.', 'เรื่องนี้ทำไปแล้ว หรือเปลี่ยนจากเครื่องอื่น');
  if (e.status === 429) return L('Too many at once. Wait a moment and try again.', 'ทำเร็วเกินไป รอสักครู่แล้วลองใหม่');
  return L('It did not work. Try again.', 'ทำไม่สำเร็จ ลองใหม่อีกครั้ง');
}
