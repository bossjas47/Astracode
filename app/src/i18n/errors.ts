import type { Trouble } from '@/core/errors';
import { L, lang, until } from './index';

/** บอกว่าเกิดอะไร และทำอะไรต่อได้ */
export function troubleText(t: Trouble): string {
  const reset = Math.min(...[t.usage && t.usage.pct4h >= 100 ? t.usage.reset4h : null, t.usage && t.usage.pctWeek >= 100 ? t.usage.resetWeek : null].filter((x): x is number => !!x));
  switch (t.code) {
    case 'offline': return L('No connection. Your message is back in the box, not sent.', 'ต่อเน็ตไม่ได้ ข้อความกลับมาอยู่ในช่องพิมพ์ ยังไม่ได้ส่ง');
    case 'lost': return L('The connection dropped and did not come back. The answer may still be finishing. Try again in a moment.', 'สายหลุดและต่อกลับไม่ได้ คำตอบอาจยังทำอยู่ ลองใหม่อีกสักครู่');
    case 'limit': return Number.isFinite(reset) ? L(`Your limit is used up. It resets in ${until(reset)}.`, `ลิมิตเต็มแล้ว รีเซ็ตในอีก ${until(reset)}`) : L('Your limit is used up.', 'ลิมิตเต็มแล้ว');
    case 'cap': return L(`${t.model ?? 'This model'} has reached its own cap. Choose another model.`, `${t.model ?? 'โมเดลนี้'} ใช้ครบเพดานแล้ว เลือกโมเดลอื่นได้เลย`);
    case 'busy': return L('The AI is still answering in this chat. Your message is in the queue.', 'AI ยังตอบอยู่ในแชตนี้ ข้อความอยู่ในคิวแล้ว');
    case 'fast': return L('Too many messages at once. Wait a moment and send again.', 'ส่งเร็วเกินไป รอสักครู่แล้วส่งใหม่');
    case 'slots': return L('Other chats are still being answered. Wait until one of them is done.', 'กำลังตอบแชตอื่นอยู่ครบจำนวน รอให้แชตใดแชตหนึ่งเสร็จก่อน');
    case 'maintenance': return L('Kyber is being updated. Try again in a few minutes.', 'Kyber กำลังปรับปรุงระบบ ลองใหม่ในอีกไม่กี่นาที');
    case 'paused': return L('The AI is paused for a while. The problem is on our side, and nothing was charged. Try again later.', 'AI หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา ไม่คิดเงิน ลองใหม่ได้ในอีกสักพัก');
    case 'wallet': return lang() === 'th' && t.text ? t.text : L('There is not enough in your Wallet for this message.', 'ยอดเงินใน Wallet ไม่พอสำหรับข้อความนี้');
    case 'plan': return L('Your plan does not include this model. Choose another one, or top up your Wallet to use every model.', 'แพลนของคุณใช้โมเดลนี้ไม่ได้ เลือกโมเดลอื่น หรือเติม Wallet เพื่อใช้ทุกโมเดล');
    case 'picture': return L('This model cannot read pictures. Choose another model.', 'โมเดลนี้อ่านรูปไม่ได้ เลือกโมเดลอื่น');
    case 'audio': return L('This model cannot listen to audio. Choose another model.', 'โมเดลนี้ฟังเสียงไม่ได้ เลือกโมเดลอื่น');
    case 'files': return L('These files are too large for one message. Send fewer at a time.', 'ไฟล์รวมกันใหญ่เกินไปสำหรับข้อความเดียว แบ่งส่งทีละน้อย');
    case 'long': return L('The message is longer than 20,000 characters. Shorten it or attach it as a file.', 'ข้อความยาวเกิน 20,000 ตัวอักษร ย่อลง หรือแนบเป็นไฟล์');
    case 'blocked': return L('This message contains something Kyber does not accept.', 'ข้อความนี้มีเนื้อหาที่ระบบไม่รับ');
    case 'refused': return L('The model did not answer because of its content filter. Rephrase the question or choose another model.', 'โมเดลไม่ตอบเพราะติดตัวกรองเนื้อหา ลองปรับคำถามหรือเลือกโมเดลอื่น');
    case 'crowded': return L('Many people are using this model right now. Try again in a few seconds or choose another one.', 'ตอนนี้มีคนใช้โมเดลนี้เยอะ ลองใหม่ในไม่กี่วินาที หรือเลือกโมเดลอื่น');
    case 'stopped': return L('Stopped.', 'หยุดแล้ว');
    case 'empty': return L('The model sent no answer. Try again or choose another model.', 'โมเดลไม่ได้ส่งคำตอบ ลองใหม่หรือเลือกโมเดลอื่น');
    case 'gone': return L('This chat is no longer there. It may have been deleted on another device.', 'ไม่พบแชตนี้แล้ว อาจถูกลบจากเครื่องอื่น');
    case 'model': return L('The model could not answer right now. Try again or choose another model.', 'โมเดลตอบไม่ได้ตอนนี้ ลองใหม่หรือเลือกโมเดลอื่น');
    default: return lang() === 'th' && t.text ? t.text : L('Something went wrong. Try again.', 'มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง');
  }
}
