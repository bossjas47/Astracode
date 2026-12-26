// ผู้ใช้ส่งรูปมาแล้วขอให้ทำหน้าเว็บเหมือนรูป: ระบบทาบหน้าที่ทำเสร็จกับรูปให้เอง แล้วให้โมเดลแก้จุดที่ต่าง (วัดแล้ว: โมเดลเล็กไม่เคยเรียก match_picture เอง หน้าที่ได้จึงเหมือนรูปแค่ 36 ถึง 40 จาก 100)
// การเทียบไม่เรียกโมเดล รอบแก้เท่านั้นที่เรียก: ไม่เกิน FIXES รอบ หยุดเมื่อใกล้พอหรือแก้แล้วแทบไม่ขยับ และถ้ารอบสุดท้ายแย่กว่าเดิมใช้ฉบับที่ดีที่สุด
export const FIXES = 3, NEAR = 92;
/** แก้แล้วขึ้นไม่ถึง 3 คะแนน = พอแล้ว (วัดแล้ว: 79 → 81 → 84 → 82 กินเวลาเพิ่มเกือบ 10 นาทีกับลิมิตของผู้ใช้) · แย่ลงชัด ๆ ยังให้แก้คืนได้ */
export const small = gain => gain < 3 && gain > -2;
export const ENOUGH = 'The last change gained less than 3 points. More rounds are not worth the time and the limit of the user: do not change the page again, finish with one or two short sentences for the user.';
const LIKE = /เหมือน|ตาม(?:ภาพ|รูป|แบบ|ต้นฉบับ|ดีไซน์|mock ?up)|ลอก(?:แบบ|รูป|ภาพ|หน้า)|โคลน|\b(?:look(?:s|ing)? like|just like|like (?:this|the|my)|match(?:es|ing)?|same (?:as|look)|copy (?:this|the)|clone|recreate|replicate|pixel[- ]perfect|from this (?:picture|image|screenshot|design|mock-?up))\b/i, AUTO = /^ตรวจผลลัพธ์อัตโนมัติ|^\[Automatic check\]/;
export const wantsLike = t => { const s = String(t || ''); return !AUTO.test(s) && LIKE.test(s); };

/** โมเดลเทียบเองหลังแก้ครั้งสุดท้ายแล้ว = ไม่ต้องเทียบซ้ำ · นับจำนวนครั้งที่เทียบเองด้วย */
export function selfMatched(msgs) {
  let n = 0, fresh = false; for (const m of msgs) for (const c of m.tool_calls || []) { const f = c.function?.name; if (f === 'match_picture' && !/"measure"\s*:\s*true/.test(c.function.arguments || '')) { n++; fresh = true; } else if (/^(?:artifact|write_file|edit_file|delete_file|rename_file)$/.test(f) && !/"read"\s*:\s*true/.test(c.function.arguments || '')) fresh = false; }
  return { n, fresh };
}

/** compare(first) → ผลของ match_picture · page() → ตัวหน้าเว็บตอนนี้ */
export function likeness({ compare, page }) {
  let n = 0, best = null, last = -1;
  return {
    get rounds() { return n; },
    /** → { note, pics } ให้โมเดลแก้ต่อ · { back: ฉบับที่ดีที่สุด, score } · null = พอแล้ว */
    async next({ msgs, how = 'the artifact tool', last: end = false }) { // end = เวลาของคำตอบใกล้หมด: ไม่ให้แก้อีก แค่ดูว่าต้องกลับไปฉบับที่ดีกว่าไหม
      const own = selfMatched(msgs); if (own.fresh || n > FIXES || own.n >= FIXES || end && !best) return null;
      const r = await compare(n === 0); if (!r?.ok || !(r.score >= 0)) return best && best.score > last + 1 ? { back: best.html, score: best.score } : null;
      const now = await page(), gain = r.score - (best?.score ?? -99), prev = best; if (!best || r.score > best.score) best = { score: r.score, html: now }; last = r.score; n++;
      if (end || r.score >= NEAR || n > FIXES || (n > 1 && small(gain)) || (n > 2 && gain < 2)) return prev && prev.score > r.score + 1 ? { back: prev.html, score: prev.score } : null;
      return { score: r.score, pics: r.pics || [], note: noteFor(r, n, prev, how) };
    },
  };
}
const noteFor = (r, n, prev, how) => `[Automatic check] The user wants the page to look like their picture. Kyber laid the page you just made over that picture.${prev ? ` Last time the likeness was ${prev.score}${prev.score > r.score + 1 ? ': your last change made it worse, undo what moved things the wrong way' : ''}.` : ''}\n\n${r.result.replace(/\n*Fix these, then call match_picture again\.[\s\S]*$/, '')}\n\nCorrect the page now with ${how}: first what moves everything (side margins, column widths, heights of the big blocks), then words, sizes and colours, then small details. ${n === 1 && r.score < 60 ? 'When most of the layout is off, writing the whole page again with the right measurements is better than many small edits.' : 'Send many edits in one call.'} Do not call match_picture, the page is compared again by itself. Write one short line for the user, nothing about this check.`;
