// ---------- ตัวค้นเว็บของเราเอง: แหล่งข้อมูลสด ----------
// ตัวเลขที่เปลี่ยนทุกวัน (ทอง น้ำมัน เงินตรา หวย อากาศ รุ่นซอฟต์แวร์) อ่านจากเจ้าของข้อมูลโดยตรงตอนถาม ไม่รอคลัง
// ทุกแหล่งเปิดให้อ่านฟรีไม่ต้องมี key · แหล่งไหนล่มหรือช้าเกินเวลาก็ข้ามไป คำตอบจากคลังยังอยู่
// แหล่งที่ข้อมูลชุดเดียวตอบได้ทุกคำถาม (ดู FIXED) แยกเป็น get = อ่านจากต้นทาง, say = เรียบเรียงให้ตรงคำถาม งานทุกนาทีจึงอ่านเตรียมไว้ได้
import { grab, indexCall } from './searchbot.js';
import { TALK, talkWords, talks } from './threads.js';
import { matcher, normText, pageFacts, parseQuery, unent, words } from './webtext.js';

const num = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const thDay = t => { const d = new Date(t + 7 * 36e5); return `${d.getUTCDate()} ${TH_MONTH[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`; };
const EN_MONTH = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), EN_DATE = [`\\b(?<d>\\d{1,2})(?:st|nd|rd|th)? (?:of )?(?<m>${EN_MONTH.join('|')})[a-z]*`, `\\b(?<m>${EN_MONTH.join('|')})[a-z]*\\.? (?<d>\\d{1,2})(?:st|nd|rd|th)?`].map(r => new RegExp(r + '\\b[.,]?(?: (?<y>20\\d\\d))?', 'i')); // โมเดลมักค้นเป็นภาษาอังกฤษ
export function dateIn(text) { // "16 ธ.ค. 69" / "1 ธันวาคม 2569" / "December 17, 2026" → { d, m, y (ค.ศ.) }
  const m = new RegExp(`(\\d{1,2}) (${TH_MONTH.join('|')})(?: (\\d{4}))?`).exec(normText(text)), e = m ? null : EN_DATE.map(r => r.exec(text)).find(Boolean)?.groups; if (e && +e.d >= 1 && +e.d <= 31) return { d: +e.d, m: EN_MONTH.indexOf(e.m.toLowerCase()) + 1, y: +e.y || 0 }; if (!m || +m[1] > 31) return null;
  const y = m[3] ? (+m[3] > 2400 ? +m[3] - 543 : +m[3]) : 0; return { d: +m[1], m: TH_MONTH.indexOf(m[2]) + 1, y };
}
const J = async (url, o) => { const r = await grab(url, { accept: 'application/json,*/*;q=0.5', ...o }); if (r.status !== 200) throw new Error(url.slice(0, 60) + ' ' + (r.err || r.status)); return JSON.parse(r.text); };

// ---------- ทองคำ: สมาคมค้าทองคำ ----------
export const goldRows = text => [...text.matchAll(/(\d\d?\/\d\d?\/\d{4}) (\d\d?:\d\d) \| (\d+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([+-]?[\d,.]+)/g)].map(m => m.slice(1)).sort((a, b) => +b[2] - +a[2]);
const GOLD = 'https://classic.goldtraders.or.th/UpdatePriceList.aspx', goldGet = o => grab(GOLD, o).then(r => (r.status === 200 ? goldRows(pageFacts(r.text, GOLD).text).slice(0, 12) : [])).then(l => (l.length ? l : null));
function gold(Q, rows) {
  const url = GOLD, [d, t, n, bb, bs, jb, js, spot, usd, diff] = rows[0];
  return { title: `ราคาทองคำวันที่ ${d} ประกาศครั้งที่ ${n} (สมาคมค้าทองคำ)`, url, content: `ทองคำ 96.5% ประกาศครั้งที่ ${n} เวลา ${t} น. วันที่ ${d}\nทองคำแท่ง: รับซื้อ ${bb} บาท ขายออก ${bs} บาท (ต่อบาททองคำ)\nทองรูปพรรณ: รับซื้อ ${jb} บาท ขายออก ${js} บาท (ยังไม่รวมค่ากำเหน็จ)\nเปลี่ยนจากประกาศก่อนหน้า ${diff} บาท · Gold Spot ${spot} ดอลลาร์ต่อออนซ์ · ${usd} บาทต่อดอลลาร์${rows.length > 1 ? '\nประกาศก่อนหน้าในวันเดียวกัน: ' + rows.slice(1, 12).map(x => `ครั้งที่ ${x[2]} เวลา ${x[1]} แท่งขายออก ${x[4]} (${x[9]})`).join(' · ') : ''}` };
}
// ---------- น้ำมัน: บางจาก (มีราคาวันพรุ่งนี้) ----------
async function oilGet(o) {
  const [x] = await J('https://oil-price.bangchak.co.th/ApiOilPrice2/th', o), list = JSON.parse(x.OilList || '[]').filter(p => p.PriceToday).map(({ OilName, PriceToday, PriceTomorrow }) => ({ OilName, PriceToday, PriceTomorrow }));
  return list.length ? { list, ...Object.fromEntries(['OilDateNow', 'OilRemark', 'OilPriceDate', 'OilPriceTime', 'OilRemark2'].map(k => [k, x[k]])) } : null;
}
function oil(Q, x) {
  const list = x.list, diff = list.filter(p => Math.abs(p.PriceTomorrow - p.PriceToday) > .001);
  return { title: `ราคาน้ำมันบางจาก วันที่ ${x.OilDateNow} และราคาพรุ่งนี้`, url: 'https://www.bangchak.co.th/th/oilprice', content: `ราคาขายปลีก กทม. บาทต่อลิตร ข้อมูลวันที่ ${x.OilDateNow} (${x.OilRemark || ''})\n${list.map(p => `${p.OilName}: วันนี้ ${num(p.PriceToday)} พรุ่งนี้ ${num(p.PriceTomorrow)}`).join('\n')}\n${diff.length ? 'พรุ่งนี้ราคาเปลี่ยน: ' + diff.map(p => `${p.OilName} ${p.PriceTomorrow > p.PriceToday ? '+' : ''}${num(p.PriceTomorrow - p.PriceToday)}`).join(', ') : 'ยังไม่มีประกาศเปลี่ยนราคาสำหรับวันพรุ่งนี้'}\nประกาศปรับราคาล่าสุดเมื่อ ${x.OilPriceDate} ${x.OilPriceTime} น. ${x.OilRemark2 || ''}` };
}
// ---------- อัตราแลกเปลี่ยน: ธนาคารกลางยุโรป (อัตราอ้างอิงรายวัน) ----------
const CUR = { USD: ['ดอลลาร์สหรัฐ', /ดอลลาร์|ดอลล่าร์|ดอล(?!ฟ)|usd|dollar/i], EUR: ['ยูโร', /ยูโร|eur\b|euro/i], JPY: ['เยน', /เยน|jpy|\byen\b/i], GBP: ['ปอนด์', /ปอนด์|gbp|pound/i], CNY: ['หยวน', /หยวน|cny|rmb|yuan/i], KRW: ['วอน', /เงินวอน|วอนเกาหลี|krw|\bwon\b/i], SGD: ['ดอลลาร์สิงคโปร์', /สิงคโปร์|sgd/i], HKD: ['ดอลลาร์ฮ่องกง', /ฮ่องกง|hkd/i], AUD: ['ดอลลาร์ออสเตรเลีย', /ออสเตรเลีย|aud\b/i], MYR: ['ริงกิต', /ริงกิต|myr/i], INR: ['รูปี', /รูปี|inr\b/i], CHF: ['ฟรังก์สวิส', /ฟรังก์|chf/i] };
async function fxGet(o) {
  const url = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', r = await grab(url, { ...o, accept: '*/*' }), day = /time=['"](\d{4}-\d\d-\d\d)/.exec(r.text)?.[1], rate = Object.fromEntries([...r.text.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)/g)].map(m => [m[1], +m[2]])); rate.EUR = 1;
  return day && rate.THB ? { day, rate } : null;
}
function fx(Q, { day, rate }) {
  const asked = Object.keys(CUR).filter(c => CUR[c][1].test(Q.text)), rows = [...new Set([...asked, ...Object.keys(CUR)])].filter(c => rate[c]);
  return { title: `อัตราแลกเปลี่ยนเงินบาท ${day} (อัตราอ้างอิงธนาคารกลางยุโรป)`, url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html', content: `อัตราอ้างอิงประจำวันที่ ${day}\n${rows.map(c => { const v = rate.THB / rate[c]; return `1 ${c} (${CUR[c][0]}) = ${v < 1 ? v.toFixed(4) : num(v)} บาท`; }).join('\n')}\nราคาที่ธนาคารหรือร้านแลกเงินใช้ซื้อขายจริงต่างจากนี้เล็กน้อย` };
}
// ---------- สลากกินแบ่ง: สำนักงานสลากฯ ----------
const PRIZE = { first: 'รางวัลที่ 1', near1: 'ข้างเคียงรางวัลที่ 1', last3f: 'เลขหน้า 3 ตัว', last3b: 'เลขท้าย 3 ตัว', last2: 'เลขท้าย 2 ตัว', second: 'รางวัลที่ 2', third: 'รางวัลที่ 3', fourth: 'รางวัลที่ 4', fifth: 'รางวัลที่ 5' }, baht = n => (+n ? (+n).toLocaleString('en-US') + ' บาท' : '');
// ลูกค้าพิมพ์เลขสลากมา: ตรวจให้ครบทุกรางวัลด้วยโค้ด ไม่ให้ AI ไล่เทียบเองจากเลขร้อยกว่าชุด
export function checkTicket(n, x) {
  const won = Object.keys(PRIZE).filter(k => String(x[k] || '').split(' ').includes(k === 'last3f' ? n.slice(0, 3) : k === 'last3b' ? n.slice(3) : k === 'last2' ? n.slice(4) : n)).map(k => PRIZE[k] + (x.pay?.[k] ? ` (${baht(x.pay[k])})` : ''));
  return `ตรวจเลข ${n}: ${won.length ? 'ถูก ' + won.join(' และ ') : x.fourth && x.fifth ? 'ไม่ถูกรางวัลใดในงวดนี้ (ตรวจครบทุกรางวัลแล้ว)' : 'ยังไม่พบในรางวัลที่ประกาศแล้ว แต่งวดนี้ยังประกาศไม่ครบ'}`;
}
async function lottoGet(o, at = null) { // at = งวดที่ถาม · ไม่ระบุ = งวดล่าสุด
  const two = n => String(n).padStart(2, '0'), year = new Date(Date.now() + 7 * 36e5).getUTCFullYear(), y = at ? at.y || (Date.UTC(year, at.m - 1, at.d) > Date.now() + 2 * 864e5 ? year - 1 : year) : 0; // ถามถึงวันที่ยังมาไม่ถึงโดยไม่บอกปี = ปีก่อน
  const d = await postJson('https://www.glo.or.th/api/' + (at ? 'checking/getLotteryResult' : 'lottery/getLatestLottery'), at ? { date: two(at.d), month: two(at.m), year: String(y) } : {}, o), x = d?.response?.result || d?.response, p = x?.data; if (!p?.first?.number?.length) return null;
  const v = o => (o?.number || []).map(n => n.value).join(' '), n3 = x.n3 || {};
  return { date: x.date, pay: Object.fromEntries(Object.keys(PRIZE).map(k => [k, +p[k]?.price || 0])), ...Object.fromEntries(Object.keys(PRIZE).map(k => [k, v(p[k])])), n3: v(n3.straight3) && `สามตรง ${v(n3.straight3)} (${baht(n3.straight3.price)}) สองตรง ${v(n3.straight2)} (${baht(n3.straight2?.price)})` };
}
function lotto(Q, x) {
  const day = thDay(Date.parse(x.date + 'T00:00:00+07:00')), mine = [...new Set(Q.text.match(/(?<!\d)\d{6}(?!\d)/g) || [])].slice(0, 10);
  return { title: `ผลสลากกินแบ่งรัฐบาล งวดวันที่ ${day}`, url: 'https://www.glo.or.th/mission/reward-payment/check-reward', content: [`งวดวันที่ ${day}`, ...mine.map(n => checkTicket(n, x)), ...Object.keys(PRIZE).filter(k => x[k] && k !== 'fourth' && k !== 'fifth').map(k => `${PRIZE[k]}: ${x[k]}`), x.n3 && `สลาก N3: ${x.n3}`].filter(Boolean).join('\n') };
}
async function postJson(url, body, { timeout = 2500 } = {}) { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw new Error('post ' + r.status); return r.json(); }
// ---------- วันหยุด: ธนาคารแห่งประเทศไทย ----------
const thYear = () => new Date(Date.now() + 7 * 36e5).getUTCFullYear() + 543;
const daysOff = (years, o) => Promise.all(years.map(y => J(`https://www.bot.or.th/content/bot/th/financial-institutions-holiday/jcr:content/root/container/holidaycalendar_copy.model.${y}.json`, o).then(r => [y, (r.holidayCalendarLists || []).map(h => `${h.date} ${h.month} ${h.year}: ${String(h.holidayDescription || '').replace(/\s+/g, ' ').trim()}`)]).catch(() => [y, []]))).then(l => l.filter(x => x[1].length)).then(l => (l.length ? Object.fromEntries(l) : null));
async function holidays(Q, o) {
  const be = thYear(), asked = [...Q.text.matchAll(/(?<!\d)(2[05]\d\d)(?!\d)/g)].map(m => (+m[1] < 2400 ? +m[1] + 543 : +m[1])).filter(y => Math.abs(y - be) < 4), years = asked.length ? [...new Set(asked)].slice(0, 2) : new Date(Date.now() + 7 * 36e5).getUTCMonth() > 9 ? [be, be + 1] : [be];
  const kept = (await o.data('holidays', true))?.v || {}, more = years.filter(y => !kept[y]), all = { ...kept, ...(more.length ? await daysOff(more, o) : null) }, got = years.filter(y => all[y]).map(y => [y, all[y]]);
  return got.length ? { title: `วันหยุดธนาคารปี ${got.map(x => x[0]).join(' และ ')} (ธนาคารแห่งประเทศไทย)`, url: 'https://www.bot.or.th/th/financial-institutions-holiday.html', content: got.map(([y, l]) => `ปี ${y} รวม ${l.length} วัน\n${l.join('\n')}`).join('\n') + '\nนี่คือวันหยุดของธนาคาร วันหยุดราชการส่วนใหญ่ตรงกัน ต่างที่ราชการไม่หยุดวันแรงงานแต่หยุดวันพืชมงคล และบางปีมีวันหยุดพิเศษเพิ่มตามมติคณะรัฐมนตรี' } : null;
}
// ---------- เหรียญคริปโตเป็นเงินบาท: Bitkub ----------
const COIN = { btc: ['Bitcoin', /บิ[ทต]คอย|bitcoin|\bbtc\b/i], eth: ['Ethereum', /อีเธอ|อีเทอ|ethereum|\beth\b/i], xrp: ['XRP', /\bxrp\b|ripple/i], sol: ['Solana', /โซลานา|\bsolana\b/i], bnb: ['BNB', /\bbnb\b/i], doge: ['Dogecoin', /โดจ|\bdoge(?:coin)?\b/i], ada: ['Cardano', /cardano|เหรียญ ?ada\b/i], usdt: ['Tether', /\busdt\b|tether/i], kub: ['KUB', /\bkub\b/i] };
async function coin(Q, o) {
  const ids = Object.keys(COIN).filter(k => COIN[k][1].test(Q.text)), rows = (await Promise.all((ids.length ? ids.slice(0, 4) : ['btc', 'eth', 'usdt']).map(k => J(`https://api.bitkub.com/api/v3/market/ticker?sym=${k}_thb`, o).then(r => (+r?.[0]?.last ? [k, r[0]] : null)).catch(() => null)))).filter(Boolean), t = new Date(Date.now() + 7 * 36e5).toISOString().slice(11, 16);
  return rows.length ? { title: `ราคา ${rows.map(x => COIN[x[0]][0]).join(', ')} เป็นเงินบาท (Bitkub)`, url: 'https://www.bitkub.com/', content: `ราคาที่ Bitkub เวลา ${t} น. (เวลาไทย)\n${rows.map(([k, r]) => `1 ${k.toUpperCase()} (${COIN[k][0]}) = ${num(r.last)} บาท เปลี่ยน ${+r.percent_change > 0 ? '+' : ''}${r.percent_change}% ใน 24 ชั่วโมง สูงสุด ${num(r.high_24_hr)} ต่ำสุด ${num(r.low_24_hr)}`).join('\n')}\nราคาเปลี่ยนตลอดเวลา และต่างกันเล็กน้อยในแต่ละตลาด` } : null;
}
// ---------- อากาศ: MET Norway (CC BY 4.0) ----------
const PLACES = 'กรุงเทพ,13.75,100.52|กทม,13.75,100.52|กระบี่,8.06,98.92|กาญจนบุรี,14.02,99.53|กาฬสินธุ์,16.43,103.51|กำแพงเพชร,16.48,99.52|ขอนแก่น,16.44,102.83|จันทบุรี,12.61,102.1|ฉะเชิงเทรา,13.69,101.07|ชลบุรี,13.36,100.98|พัทยา,12.93,100.88|ชัยนาท,15.19,100.13|ชัยภูมิ,15.81,102.03|ชุมพร,10.49,99.18|เชียงราย,19.91,99.83|เชียงใหม่,18.79,98.98|ตรัง,7.56,99.61|ตราด,12.24,102.52|ตาก,16.88,99.13|นครนายก,14.2,101.21|นครปฐม,13.82,100.06|นครพนม,17.41,104.78|นครราชสีมา,14.97,102.1|โคราช,14.97,102.1|เขาใหญ่,14.44,101.37|นครศรีธรรมราช,8.43,99.96|นครสวรรค์,15.7,100.14|นนทบุรี,13.86,100.51|นราธิวาส,6.43,101.82|น่าน,18.78,100.77|บึงกาฬ,18.36,103.65|บุรีรัมย์,14.99,103.1|ปทุมธานี,14.02,100.53|ประจวบ,11.81,99.8|หัวหิน,12.57,99.96|ปราจีนบุรี,14.05,101.37|ปัตตานี,6.87,101.25|อยุธยา,14.35,100.57|พะเยา,19.17,99.9|พังงา,8.45,98.53|เขาหลัก,8.64,98.25|พัทลุง,7.62,100.08|พิจิตร,16.44,100.35|พิษณุโลก,16.82,100.27|เพชรบุรี,13.11,99.94|เพชรบูรณ์,16.42,101.16|เขาค้อ,16.65,101.0|แพร่,18.14,100.14|ภูเก็ต,7.89,98.4|มหาสารคาม,16.18,103.3|มุกดาหาร,16.54,104.72|แม่ฮ่องสอน,19.3,97.97|ปาย,19.36,98.44|ยโสธร,15.79,104.15|ยะลา,6.54,101.28|ร้อยเอ็ด,16.05,103.65|ระนอง,9.96,98.63|ระยอง,12.68,101.28|เกาะเสม็ด,12.57,101.45|ราชบุรี,13.54,99.82|ลพบุรี,14.8,100.65|ลำปาง,18.29,99.49|ลำพูน,18.58,99.01|เลย,17.49,101.73|ภูกระดึง,16.87,101.78|ศรีสะเกษ,15.12,104.32|สกลนคร,17.15,104.15|สงขลา,7.19,100.6|หาดใหญ่,7.01,100.47|สตูล,6.62,100.07|สมุทรปราการ,13.6,100.6|สมุทรสงคราม,13.41,100.0|สมุทรสาคร,13.55,100.27|สระแก้ว,13.82,102.06|สระบุรี,14.53,100.91|สิงห์บุรี,14.89,100.4|สุโขทัย,17.01,99.82|สุพรรณบุรี,14.47,100.12|สุราษฎร์ธานี,9.14,99.33|สมุย,9.53,100.06|เกาะเต่า,10.1,99.84|สุรินทร์,14.88,103.49|หนองคาย,17.88,102.74|หนองบัวลำภู,17.2,102.44|อ่างทอง,14.59,100.46|อำนาจเจริญ,15.86,104.63|อุดรธานี,17.41,102.79|อุตรดิตถ์,17.62,100.1|อุทัยธานี,15.38,100.02|อุบล,15.24,104.85|bangkok,13.75,100.52|chiang mai,18.79,98.98|phuket,7.89,98.4|pattaya,12.93,100.88|โตเกียว,35.68,139.69|tokyo,35.68,139.69|โอซาก้า,34.69,135.5|โซล,37.57,126.98|ฮ่องกง,22.3,114.17|สิงคโปร์,1.35,103.82|ไทเป,25.03,121.57|ลอนดอน,51.51,-0.13|ปารีส,48.86,2.35|นิวยอร์ก,40.71,-74.01'.split('|').map(x => x.split(','));
export const placeIn = text => { const t = String(text).toLowerCase(); return PLACES.filter(p => t.includes(p[0])).sort((a, b) => b[0].length - a[0].length)[0] || null; };
const SKY = { clearsky: 'ฟ้าโปร่ง', fair: 'มีเมฆบางส่วน', partlycloudy: 'มีเมฆเป็นส่วนมาก', cloudy: 'เมฆมาก', fog: 'หมอก', lightrain: 'ฝนเล็กน้อย', rain: 'ฝน', heavyrain: 'ฝนหนัก', lightrainshowers: 'ฝนตกเป็นช่วงเล็กน้อย', rainshowers: 'ฝนตกเป็นช่วง', heavyrainshowers: 'ฝนหนักเป็นช่วง' };
async function weather(Q, o) {
  const [name, lat, lon] = placeIn(Q.text) || PLACES[0], d = await J(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, { ...o, ua: 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }), ts = d.properties?.timeseries || []; if (!ts.length) return null;
  const days = new Map(); for (const x of ts) { const k = new Date(Date.parse(x.time) + 7 * 36e5).toISOString().slice(0, 10), i = x.data.instant.details, g = days.get(k) || days.set(k, { t: [], rain: 0, sky: [], wind: [] }).get(k); g.t.push(i.air_temperature); g.wind.push(i.wind_speed); const n = x.data.next_1_hours || x.data.next_6_hours; if (n) { g.rain += n.details?.precipitation_amount || 0; g.sky.push(String(n.summary?.symbol_code || '').replace(/_.*/, '')); } }
  const top = a => { const c = {}; for (const s of a) if (s) c[s] = (c[s] || 0) + 1; const k = Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0] || ''; return SKY[k] || (/thunder/.test(k) ? 'ฝนฟ้าคะนอง' : /rain/.test(k) ? 'ฝน' : k); }, now = ts[0].data.instant.details;
  return { title: `พยากรณ์อากาศ ${name} (MET Norway)`, url: `https://www.yr.no/en/forecast/daily-table/${lat},${lon}`, content: `${name} ตอนนี้ ${now.air_temperature}°C ความชื้น ${now.relative_humidity}% ลม ${(now.wind_speed * 3.6).toFixed(0)} กม./ชม.\n${[...days].slice(0, 7).filter(([, g]) => g.t.length > 1).map(([k, g]) => `${thDay(Date.parse(k + 'T00:00:00+07:00'))}: ${Math.min(...g.t).toFixed(0)}-${Math.max(...g.t).toFixed(0)}°C ${top(g.sky)} ฝนรวม ${g.rain.toFixed(1)} มม.`).join('\n')}` };
}
// ---------- ฝุ่น PM2.5: กรมควบคุมมลพิษ (Air4Thai) ----------
const DUSTY = /ฝุ่น(?!.{0,6}(?:ตลบ|ละออง ?ใน ?ปอด))|pm ?2[. ]?5|คุณภาพอากาศ|\baqi\b|air quality/i, level = v => (v <= 15 ? 'ดีมาก' : v <= 25 ? 'ดี' : v <= 37.5 ? 'ปานกลาง' : v <= 75 ? 'เริ่มมีผลต่อสุขภาพ' : 'มีผลต่อสุขภาพ');
const dustGet = o => J('https://air4thai.pcd.go.th/services/getNewAQI_JSON.php', o).then(d => {
  const now = Date.now(), all = (d.stations || []).map(s => ({ name: String(s.nameTH || '').trim(), area: String(s.areaTH || '').trim(), lat: +s.lat, lon: +s.long, v: +(s.AQILast?.PM25?.value ?? -1), aqi: +(s.AQILast?.AQI?.aqi ?? -1), at: Date.parse(`${s.AQILast?.date}T${s.AQILast?.time}:00+07:00`) })).filter(s => s.v >= 0 && now - s.at < 30 * 36e5); return all.length ? all : null; // -1 = สถานีไม่มีค่า
});
function dust(Q, all) {
  const n1 = v => (Math.round(v * 10) / 10).toString();
  const prov = s => s.area.split(',').pop().trim(), place = placeIn(Q.text), want = place && (place[0] === 'กทม' ? 'กรุงเทพ' : place[0]), local = all.filter(s => [...s.area.matchAll(/(?:เขต|แขวง|อ\.|ต\.) ?([ก-๙]{3,})/g)].some(m => m[1] !== 'เมือง' && Q.text.includes(m[1])));
  let pick = local.length ? local : want ? all.filter(s => s.area.includes(want)) : [], how = local.length ? 'สถานีในพื้นที่ที่ถาม' : want || ''; const far = s => Math.hypot(s.lat - place[1], s.lon - place[2]) * 111;
  if (want && !pick.length) { pick = all.filter(s => far(s) < 120).sort((a, b) => far(a) - far(b)).slice(0, 4); how = `สถานีที่ใกล้${want}ที่สุด`; }
  const avg = l => l.reduce((a, s) => a + s.v, 0) / l.length, line = s => `- ${s.name} (${s.area}): ${n1(s.v)} ${level(s.v)}${s.aqi >= 0 ? ` AQI ${s.aqi}` : ''}`, sum = (name, l) => `${name} ${l.length} สถานี: เฉลี่ย ${n1(avg(l))} ต่ำสุด ${n1(Math.min(...l.map(s => s.v)))} สูงสุด ${n1(Math.max(...l.map(s => s.v)))} ระดับ${level(avg(l))}`;
  const by = new Map(); for (const s of all) by.set(prov(s), [...(by.get(prov(s)) || []), s]); const high = l => [...l].sort((a, b) => b.v - a.v), t = new Date(Math.max(...all.map(s => s.at)) + 7 * 36e5).toISOString().slice(11, 16);
  const body = pick.length ? `${sum(how, pick)}\nรายสถานี จากสูงไปต่ำ:\n${high(pick).slice(0, 12).map(line).join('\n')}` : `จังหวัดที่ค่าเฉลี่ยสูงสุด: ${[...by].map(([k, l]) => [k, avg(l)]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${n1(v)}`).join(', ')}\n${[...by].filter(([k]) => /กรุงเทพ|เชียงใหม่|ขอนแก่น|ชลบุรี|สงขลา/.test(k)).map(([k, l]) => sum(k, l)).join('\n')}\nสถานีที่สูงสุด:\n${high(all).slice(0, 5).map(line).join('\n')}`;
  return { title: `ค่าฝุ่น PM2.5 ${pick.length ? how : 'ทั่วประเทศ'} (กรมควบคุมมลพิษ)`, url: 'https://air4thai.pcd.go.th/webV3/', content: `PM2.5 เฉลี่ย 24 ชั่วโมงล่าสุด หน่วยไมโครกรัมต่อลูกบาศก์เมตร ข้อมูลเวลา ${t} น. วันที่ ${thDay(Math.max(...all.map(s => s.at)))} (ค่ามาตรฐานของไทยไม่เกิน 37.5)\n${body}` };
}
// ---------- แผ่นดินไหว: กรมอุตุนิยมวิทยา (ไทยและใกล้เคียง) + USGS (ทั่วโลก) ----------
export const quakeRows = text => [...String(text).matchAll(/(\d{4}-\d\d-\d\d) (\d\d:\d\d):\d\d\n[^\n]*UTC \| ([\d.]+) \| [\d.]+°[NS] \| [\d.]+°[EW] \| (\d+) \| ([^\n]+)/g)].map(m => ({ at: Date.parse(`${m[1]}T${m[2]}:00+07:00`), mag: +m[3], deep: +m[4], where: m[5].trim() }));
const QUAKE = 'https://earthquake.tmd.go.th/';
function quake(Q, { th, w }) {
  const row = r => `- ${thDay(r.at)} ${new Date(r.at + 7 * 36e5).toISOString().slice(11, 16)} น. ขนาด ${r.mag.toFixed(1)} ลึก ${r.deep} กม. ${r.where}`;
  return [th.length && { title: 'แผ่นดินไหวล่าสุดในไทยและใกล้เคียง (กรมอุตุนิยมวิทยา)', url: QUAKE, content: `${th.length} ครั้งล่าสุด เวลาไทย ใหม่สุดก่อน\n${th.map(row).join('\n')}` }, w.length && { title: 'แผ่นดินไหวขนาด 5 ขึ้นไปทั่วโลก 4 วันล่าสุด (USGS)', url: 'https://earthquake.usgs.gov/earthquakes/map/', content: `เวลาไทย ใหม่สุดก่อน\n${w.map(row).join('\n')}` }].filter(Boolean);
}
async function quakeGet(o) {
  const [th, w] = await Promise.all([grab(QUAKE, o).then(r => (r.status === 200 ? quakeRows(pageFacts(r.text, QUAKE).text).slice(0, 12) : []), () => []), J(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=5&limit=8&orderby=time&starttime=${new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10)}`, o).then(d => (d.features || []).map(f => ({ at: f.properties.time, mag: f.properties.mag, deep: Math.round(f.geometry.coordinates[2]), where: f.properties.place })), () => [])]);
  return th.length || w.length ? { th, w } : null;
}
// ---------- รุ่นของซอฟต์แวร์: endoflife.date + npm ----------
const EOL = { node: 'nodejs', nodejs: 'nodejs', python: 'python', php: 'php', next: 'nextjs', nextjs: 'nextjs', react: 'react', vue: 'vue', vuejs: 'vue', angular: 'angular', nuxt: 'nuxt', laravel: 'laravel', django: 'django', rails: 'rails', ruby: 'ruby', go: 'go', golang: 'go', rust: 'rust', java: 'oracle-jdk', kotlin: 'kotlin', postgresql: 'postgresql', postgres: 'postgresql', mysql: 'mysql', mariadb: 'mariadb', mongodb: 'mongodb', redis: 'redis', sqlite: 'sqlite', ubuntu: 'ubuntu', debian: 'debian', kubernetes: 'kubernetes', docker: 'docker-engine', nginx: 'nginx', tailwind: 'tailwind-css', tailwindcss: 'tailwind-css', bootstrap: 'bootstrap', jquery: 'jquery', wordpress: 'wordpress', drupal: 'drupal', magento: 'magento', dotnet: 'dotnet', csharp: 'dotnet', spring: 'spring-boot', flutter: 'flutter', electron: 'electron', unity: 'unity', godot: 'godot', android: 'android', ios: 'ios', macos: 'macos', windows: 'windows', iphone: 'iphone', bun: 'bun', deno: 'deno', symfony: 'symfony', numpy: 'numpy', pandas: 'pandas', elasticsearch: 'elasticsearch', rabbitmq: 'rabbitmq', kafka: 'apache-kafka', eslint: 'eslint', gradle: 'gradle', npm: 'npm', pnpm: 'pnpm', yarn: 'yarn', terraform: 'terraform' };
const NPM = { next: 'next', nextjs: 'next', react: 'react', vue: 'vue', vuejs: 'vue', nuxt: 'nuxt', svelte: 'svelte', sveltekit: '@sveltejs/kit', angular: '@angular/core', tailwind: 'tailwindcss', tailwindcss: 'tailwindcss', vite: 'vite', vitest: 'vitest', typescript: 'typescript', eslint: 'eslint', prettier: 'prettier', prisma: 'prisma', drizzle: 'drizzle-orm', express: 'express', nestjs: '@nestjs/core', fastify: 'fastify', hono: 'hono', astro: 'astro', remix: '@remix-run/react', electron: 'electron', expo: 'expo', wrangler: 'wrangler', playwright: 'playwright', puppeteer: 'puppeteer', jest: 'jest', zod: 'zod', threejs: 'three', three: 'three', d3: 'd3', chartjs: 'chart.js', socketio: 'socket.io', mongoose: 'mongoose', bun: 'bun', pnpm: 'pnpm', webpack: 'webpack', rollup: 'rollup', turbo: 'turbo', shadcn: 'shadcn', supabase: '@supabase/supabase-js', stripe: 'stripe', openai: 'openai', langchain: 'langchain', zustand: 'zustand', redux: '@reduxjs/toolkit', axios: 'axios' };
const VERSION = /เวอร์ชั่?น|รุ่นล่าสุด|รุ่นใหม่|ตัวล่าสุด|version|latest|newest|release|changelog|breaking|\blts\b|support(?:ed)? until|end of (?:life|support)|\beol\b/i;
// ชื่อที่เป็นคำธรรมดาด้วย (next, go, three) นับเป็นซอฟต์แวร์เมื่อคำถามพูดเรื่องรุ่นหรือโค้ด หรือสั้นแค่ชื่อกับคำว่าล่าสุด
const VAGUE = new Set('go next express three turbo jest remix spring rails react stripe bun flutter electron unity ruby java expo astro'.split(' ')), TECH = /version|เวอร์ชั่?น|changelog|breaking|\blts\b|\bnpm\b|\bjs\b|framework|library|upgrade|migrat|install|อัปเกรด|ติดตั้ง|support|end of|\beol\b|release notes|\b(?:go|next|express|three|spring|rails|react|flutter|unity|expo|java|ruby|electron) ?\d/i;
const FIRM = new Set('openai stripe supabase'.split(' ')), PKG = /\bnpm\b|\bsdk\b|package|library|client|\bjs\b|\bnode/i; // ชื่อบริษัทที่มีแพ็กเกจชื่อเดียวกัน
async function versions(Q, o) {
  const plain = Q.said.length > 3 && !TECH.test(Q.text), ws = Q.said.filter(w => !(plain && VAGUE.has(w)) && !(FIRM.has(w) && !PKG.test(Q.text))), eol = ws.map(w => EOL[w]).find(Boolean), npm = ws.map(w => NPM[w]).find(Boolean); if (!eol && !npm) return null;
  const [e, n] = await Promise.all([eol && J(`https://endoflife.date/api/${eol}.json`, o).catch(() => null), npm && J(`https://registry.npmjs.org/-/package/${npm.replace('/', '%2f')}/dist-tags`, o).catch(() => null)]), out = [];
  if (n?.latest) out.push(`npm ${npm}: latest ${n.latest}${Object.entries(n).filter(([k]) => /^(next|canary|rc|beta|lts)$/.test(k)).map(([k, v]) => `, ${k} ${v}`).join('')}`);
  if (Array.isArray(e) && e.length) out.push(`${eol} release cycles:\n` + e.slice(0, 7).map(c => `${c.releaseLabel || c.cycle}${c.latest ? `: latest ${c.latest}${c.latestReleaseDate ? ` (${c.latestReleaseDate})` : ''}` : ''}, released ${c.releaseDate || '?'}${c.lts ? `, LTS${typeof c.lts === 'string' ? ' since ' + c.lts : ''}` : ''}${c.eol ? `, end of life ${c.eol === true ? 'reached' : c.eol}` : ''}`).join('\n'));
  const major = v => String(v || '').match(/\d+/)?.[0], got = new Set([...Object.values(n || {}).map(major), ...(Array.isArray(e) ? e.flatMap(c => [major(c.cycle), major(c.releaseLabel)]) : [])]), asked = (Q.model || []).map(m => m[1].split('_')[0]); // ถามรุ่นที่ยังไม่มีในรายการ (Windows 12): บอกได้แค่ว่ารุ่นล่าสุดคืออะไร
  return out.length ? { ...(asked.length && !asked.some(v => got.has(v)) ? { soft: 1 } : {}), title: `${eol || npm} versions: latest release and support dates`, url: eol ? `https://endoflife.date/${eol}` : `https://www.npmjs.com/package/${npm}`, content: out.join('\n') } : null;
}
// ---------- วิกิพีเดีย: ย่อหน้าแรกของเรื่องที่ตรงที่สุด ----------
async function wiki(Q, o) {
  const lang = Q.thai ? 'th' : 'en', ask = (p, timeout = o.timeout) => J(`https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', explaintext: '1', format: 'json', formatversion: '2', ...p })}`, { ...o, timeout }), q = Q.thai ? Q.text.replace(/(คืออะไร|คือใคร|ใครคือ|หมายถึงอะไร|\?)/g, ' ').trim().slice(0, 200) : Q.key.join(' ').slice(0, 200);
  const d = await ask({ generator: 'search', gsrsearch: q, gsrlimit: '4', prop: 'extracts|info', exintro: '1', exlimit: '4', inprop: 'url' }), m = matcher(Q), hits = (d.query?.pages || []).filter(p => p.extract?.length > 80).map(p => { const x = m([...words(p.title, 200), '|', ...words(p.extract, 1500)]); return { ...p, on: x.on, s: m(words(p.title, 200)).rel + .6 * x.rel - .05 * p.index }; }).filter(p => p.on >= .5).sort((a, b) => b.s - a.s).slice(0, 2);
  return Promise.all(hits.map(async p => { // คำตอบมักอยู่กลางบทความ: อ่านทั้งบทความแล้วให้ตัวคัดท่อนเลือก · อ่านไม่ทันใช้ย่อหน้าแรก
    const left = (o.until || Date.now() + o.timeout) - Date.now() - 150, full = left < 350 ? '' : await ask({ prop: 'extracts', exsectionformat: 'wiki', titles: p.title }, left).then(x => x.query?.pages?.[0]?.extract || '', () => ''); return { title: `${p.title} (Wikipedia)`, url: p.fullurl, content: full.length > p.extract.length ? full.slice(0, 90000).replace(/^=+ *(.+?) *=+$/gm, '## $1') : p.extract, soft: 1 };
  }));
}
// ---------- งานวิจัย: arXiv (ขอไม่เกินครั้งละ 3 วินาที จึงถามเฉพาะเมื่อพูดถึงงานวิจัย) ----------
const PAPER = /\barxiv\b|\bpreprints?\b|\b(?:research )?papers?\b|งานวิจัย|เปเปอร์/i, NOTPAPER = new Set('arxiv paper papers preprint preprints research the a an of on in for and about latest new best'.split(' '));
let paperAt = 0;
async function papers(Q, o) {
  const ws = [...new Set(Q.key.map(w => w.toLowerCase()).filter(w => /^[a-z][a-z0-9.-]+$/.test(w) && !NOTPAPER.has(w)))].slice(0, 6); if (!ws.length || Date.now() - paperAt < 3000) return null; paperAt = Date.now();
  const r = await grab(`https://export.arxiv.org/api/query?search_query=${ws.map(w => 'all:' + encodeURIComponent(w)).join('+AND+')}&max_results=5&sortBy=${Q.fresh ? 'submittedDate' : 'relevance'}`, { ...o, accept: 'application/atom+xml,*/*;q=0.5' }), t = (x, k) => unent(new RegExp(`<${k}>([^]*?)</${k}>`).exec(x)?.[1] || '').replace(/\s+/g, ' ').trim();
  return r.text.split('<entry>').slice(1).map(x => ({ title: `${t(x, 'title')} (arXiv)`, url: t(x, 'id').replace(/^http:/, 'https:'), content: `${t(x, 'published').slice(0, 10)} · ${[...x.matchAll(/<name>([^<]+)/g)].slice(0, 4).map(m => unent(m[1])).join(', ')}\n${t(x, 'summary')}`, soft: 1 })).filter(x => /^https:\/\/arxiv\.org\/abs\//.test(x.url)).slice(0, 4);
}

// ---------- แหล่งที่อ่านเตรียมไว้ ----------
// งานทุกนาทีอ่านแล้วเก็บในคลัง (keepFacts) ลูกค้าถามเมื่อไรก็ได้ทันที เว็บต้นทางของไทยตอบช้า 1-3 วินาทีหรือล่มเป็นพัก ๆ ก็ไม่กระทบ
// every = อ่านใหม่ทุกกี่นาที ณ เวลานั้น · keep = ต้นทางเงียบ ใช้ค่าเดิมต่อได้ไม่เกินกี่ชั่วโมง (ข้อความบอกวันเวลาของข้อมูลเสมอ)
const thHour = t => new Date(t + 7 * 36e5).getUTCHours();
export const FIXED = {
  gold: { get: goldGet, every: t => (thHour(t) >= 8 && thHour(t) < 19 ? 4 : 30), keep: 14 }, oil: { get: oilGet, every: () => 15, keep: 14 }, fx: { get: fxGet, every: () => 120, keep: 96 },
  lotto: { get: o => lottoGet(o), every: t => (thHour(t) >= 14 && thHour(t) < 18 ? 3 : 60), keep: 48 }, // ผลออกบ่ายสองครึ่งถึงสี่โมงเย็น
  holidays: { get: o => daysOff([thYear(), thYear() + 1], o), every: () => 720, keep: 720 }, dust: { get: dustGet, every: () => 20, keep: 6 }, quake: { get: quakeGet, every: () => 8, keep: 8 },
};
const kept = (id, say) => async (Q, o) => { const d = await o.data(id); return d ? [say(Q, d.v)].flat().filter(Boolean).map(x => ({ ...x, at: d.at })) : null; };
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(no, Math.max(1, ms), new Error('slow')); })]).finally(() => clearTimeout(t)); };
export async function keepFacts(env, { now = Date.now(), timeout = 9000, call = indexCall(env) } = {}) { // เรียกทุกนาที อ่านเฉพาะแหล่งที่ถึงเวลา · พลาดแล้วลองใหม่ใน 3 นาที
  const have = await call('facts', { ids: Object.keys(FIXED), light: true }), old = (id, k) => (now - (have[id]?.[k] || 0)) / 6e4 + .4, due = Object.keys(FIXED).filter(id => old(id, 'at') >= FIXED[id].every(now) && old(id, 'tried') >= 3), out = {};
  await Promise.all(due.map(async id => { const v = await within(FIXED[id].get({ timeout, until: Date.now() + timeout }), timeout + 500).catch(e => { console.log('facts', id, e.message); return null; }); out[id] = !!v; await call('fact', { id, v, at: Date.now() }).catch(() => {}); })); return out;
}

// คำที่แค่พ้องกัน (ไอดอล ท่าอากาศยาน บอลยูโร สีทอง) และคำถามถึงปีก่อน ๆ ต้องไม่ได้ค่าของวันนี้ เพราะค่าสดขึ้นเป็นผลแรกเสมอ
const MONEY = /ดอลลาร์|ดอลล่าร์|(?<!ไอ)ดอล(?!ฟ|ลี่|ลา)|usd|dollar|ยูโร(?!ป)|\beuros?\b|\beur\b|เยน|\bjpy\b|\byen\b|ปอนด์|\bgbp\b|\bpounds?\b|หยวน|\bcny\b|\brmb\b|yuan|เงินวอน|วอนเกาหลี|\bkrw\b|\bwon\b|\bsgd\b|\bhkd\b|\baud\b|ริงกิต|\bmyr\b|รูปี|\binr\b|ฟรังก์|\bchf\b|เงิน(?:สิงคโปร์|ฮ่องกง|ออสเตรเลีย|เกาหลี|ญี่ปุ่น|จีน)/i;
const YEAR = new RegExp(`(?<![\\d.,]|(?:${MONEY.source}) ?)(25\\d\\d|20[0-2]\\d|19\\d\\d)(?![\\d.,]*\\d)(?! ?(?:${MONEY.source}|บาท|\\bbaht|\\bthb|เหรียญ|กรัม|ลิตร|คน|ชิ้น))`, 'gi'); // 2,500 ดอลลาร์ ไม่ใช่ปี 2500
const oldYear = t => { const now = thYear(), y = [...t.matchAll(YEAR)].map(m => (+m[1] < 2400 ? +m[1] + 543 : +m[1])); return y.length > 0 && !y.some(n => n >= now); };
const NOW = { // [เข้าข่าย, ไม่เข้าข่าย]
  gold: [/ราคาทอง|ทองคำ|ทองแท่ง|ทองรูปพรรณ|ทองวันนี้|บาทละ.*ทอง|(?<!อ่าง|บัว|เงิน|สี|อู่|ผ้า|กรอบ)ทอง(?!หล่อ|ผา|ม้วน|หยอด|หยิบ|แดง|เหลือง|เอก|หลาง|กวาว|พูน).{0,12}(?:บาทละ|กรัมละ|ขึ้น|ลง|เท่าไ|กี่บาท)|gold prices?|price of gold/i, /หุ้น|เหรียญทอง|ลงทะเบียน|ทองคำขาว|ลูกโลกทองคำ|สุพรรณหงส์|bitcoin/i],
  oil: [/น้ำมัน(?!มะกอก|หอม|พืช|มะพร้าว|ปลา|ตับ|เครื่อง|เกียร์|เบรก|หมู|งา|กัญ|รำ|นวด|ไพล|ปาล์ม|ถั่ว|ทอด|ใส่ผม|ระเหย|เหลือง|มวย)|ดีเซล|แก๊สโซฮอล|เบนซิน|e20|e85|gasohol|(?:thai\w*|bangkok).{0,20}(?:diesel|gasoline|petrol|fuel)|(?:diesel|gasoline|petrol|fuel)\b.{0,30}(?:thai|bangkok)/i, /ผัด|ทอด|สูตร|อาหาร|กระทะ|เปลี่ยนถ่าย|คราบ|รถดีเซล|เครื่องยนต์|vin diesel/i],
  fx: [MONEY, /บอล|นัด|กิโล|กก\.|น้ำหนัก|เค้ก|ขนมปัง|\bkg\b|premier league|who won/i],
  weather: [/อากาศ|ฝนตก|ฝนจะตก|พยากรณ์|อุณหภูมิ|กี่องศา|weather|forecast|will it rain/i, /สายการบิน|อากาศยาน|(?:ทัพ|ทหาร|เรือ)อากาศ|มลพิษ|เครื่องปรับ|ดวง|ราศี|ไพ่|ยอดขาย|หุ้น|เศรษฐกิจ|เตาอบ|ตู้เย็น|ร่างกาย|เค้ก|คุกกี้|ขนม|sales|revenue|stock|market|demand|gdp|oven/i],
}, asks = (id, t) => NOW[id][0].test(t) && !NOW[id][1].test(t) && !oldYear(t);

export const LIVE = [
  ['gold', Q => asks('gold', Q.text), kept('gold', gold)],
  ['oil', Q => asks('oil', Q.text) && /ราคา|ลิตร|ขึ้น|ลง|พรุ่งนี้|วันนี้|เท่าไ|price|cost|today|tomorrow/i.test(Q.text), kept('oil', oil)],
  ['fx', Q => !oldYear(Q.text) && (/อัตราแลกเปลี่ยน|ค่าเงิน|แลกเงิน|เรทเงิน|exchange rate/i.test(Q.text) || (asks('fx', Q.text) && /บาท|thb|\bbaht\b|เท่าไ|กี่/i.test(Q.text))), kept('fx', fx)],
  ['lotto', Q => /หวย|สลากกินแบ่ง|ลอตเตอรี่|ล็อตเตอรี่|รางวัลที่ ?1|เลขท้าย|\b(?:thai\w*|glo)\b.{0,24}\blott(?:ery|o)|\blott(?:ery|o)\b.{0,40}\bthai/i.test(Q.text) && !/หวยออนไลน์|หวยหุ้น|หวยลาว|หวยฮานอย|ฝัน|เลขเด็ด/.test(Q.text), async (Q, o) => {
    const at = dateIn(Q.text); if (!at) return kept('lotto', lotto)(Q, o); const last = await o.data('lotto', true), [y, m, d] = String(last?.v.date || '').split('-').map(Number); // ถามถึงงวดล่าสุดพอดี: ใช้ค่าที่อ่านไว้แล้ว
    const x = d === at.d && m === at.m && (!at.y || y === at.y) ? last.v : await lottoGet(o, at); return x && lotto(Q, x);
  }],
  ['holidays', Q => (/(?:วันหยุด|หยุดยาว|นักขัตฤกษ์).{0,24}(?:ราชการ|ธนาคาร|ปี|25\d\d|20\d\d|วันไหน|กี่วัน|วันอะไร|อะไรบ้าง|เดือน)|(?:ราชการ|ธนาคาร).{0,12}(?:หยุด|เปิด).{0,12}(?:วันไหน|กี่วัน|ไหม|มั้ย|หรือเปล่า|วันที่|ปีใหม่|สงกรานต์)|(?:สงกรานต์|ปีใหม่|ตรุษจีน|บูชา|จักรี|ฉัตรมงคล|ปิยมหาราช|รัฐธรรมนูญ).{0,16}(?:หยุดกี่|หยุดวันไหน|หยุดไหม)|(?:public|bank) holidays?.{0,30}(?:thai|20\d\d)|thai.{0,20}holidays?/i.test(Q.text)) && !/ที่พัก|โรงแรม|ที่เที่ยว|ร้าน|คลินิก|โรงพยาบาล|ตั๋ว|ลาพักร้อน|ค่าจ้าง|ค่าแรง|โอที/.test(Q.text), holidays],
  ['coin', Q => (Object.values(COIN).some(c => c[1].test(Q.text)) || /คริปโต|crypto/i.test(Q.text)) && /ราคา|เท่าไ|กี่บาท|วันนี้|ตอนนี้|price|worth/i.test(Q.text) && !oldYear(Q.text), coin],
  ['weather', Q => asks('weather', Q.text) && (/วันนี้|พรุ่งนี้|ตอนนี้|คืนนี้|เย็นนี้|สัปดาห์|ฝน(?:จะ)?ตก(?:ไหม|มั้ย|หรือเปล่า|รึเปล่า)|today|tomorrow|tonight|now|week/i.test(Q.text) || placeIn(Q.text)) && !DUSTY.test(Q.text), weather],
  ['dust', Q => DUSTY.test(Q.text) && (/วันนี้|ตอนนี้|ล่าสุด|เช้านี้|เย็นนี้|เท่าไ|กี่|today|now|current|latest/i.test(Q.text) || placeIn(Q.text)) && !oldYear(Q.text) && !/เครื่อง|หน้ากาก|ไรฝุ่น|ดูดฝุ่น|แพ้ฝุ่น|เกิดจาก|สาเหตุ|ป้องกัน|กฎหมาย|purifier|mask/i.test(Q.text), kept('dust', dust)],
  ['quake', Q => /แผ่นดินไหว|earthquake/i.test(Q.text) && /วันนี้|ล่าสุด|เมื่อ|ตอนนี้|ที่ไหน|กี่ริกเตอร์|ไหม|มั้ย|today|latest|now|recent|last/i.test(Q.text) && !oldYear(Q.text) && !/รับมือ|ป้องกัน|สาเหตุ|เกิดจาก|ประกัน|วิธี|insurance|how to/i.test(Q.text), kept('quake', quake)],
  ['versions', Q => VERSION.test(Q.text), versions],
  ['papers', Q => PAPER.test(Q.text) && !/paper ?(?:size|craft|cut|mario|plane)|wallpaper|กระดาษ/i.test(Q.text), papers],
  ['talks', Q => TALK.test(Q.text) && !Q.site.length && !/ราคาทอง|หวย|ข่าว/.test(Q.text) && talkWords(Q).length > 0, talks],
  ['wiki', Q => !Q.fresh && !Q.site.length && Q.hard.length > 0 && Q.hard.length <= 10, wiki],
];
// คำถามนี้ถามค่าที่แหล่งสดของเราตอบตรง ๆ (ไม่นับวิกิพีเดีย รุ่นซอฟต์แวร์ งานวิจัย และงานเขียนหรือเขียนโค้ดที่แค่พูดถึง) → แชตเริ่มค้นให้ตั้งแต่ก่อนโมเดลคิด
export const making = text => text.length > 160 || /เขียน|โค้ด|ฟังก์ชัน|แต่ง|แปล|แคปชั่?น|ออกแบบ|สคริปต์|\b(?:write|code|function|script|api|app|python|javascript|react|sql|translate)\b/i.test(text); // งานเขียน งานโค้ด งานแปล: ไม่ใช่คำถามที่ต้องค้นก่อนตอบ
export const liveAsked = text => { if (making(text)) return false; const Q = parseQuery(text); return LIVE.some(([id, when]) => (FIXED[id] || id === 'coin' || id === 'weather') && when(Q)); };
export async function liveFacts(Q, { timeout = 2200, call = null } = {}) { // แหล่งที่ช้าเกินเวลาถูกข้าม แหล่งที่มาทันยังได้ใช้ · call = คลังที่มีค่าอ่านเตรียมไว้
  const on = LIVE.filter(([, when]) => { try { return when(Q); } catch { return false; } }), until = Date.now() + timeout, ids = on.map(x => x[0]).filter(id => FIXED[id]);
  const saved = call && ids.length ? within(call('facts', { ids }, 900), 900).catch(() => ({})) : {}, data = async (id, any) => { // ค่าที่เตรียมไว้ยังใหม่ → ใช้เลย · เก่าแล้ว → อ่านจากต้นทาง ไม่ทันค่อยใช้ค่าเดิม · any = ขอดูค่าที่มีอยู่เท่านั้น
    const f = FIXED[id], old = (await saved)[id]; if (any) return old?.v ? old : null; const age = old?.v ? Date.now() - old.at : 1e15, left = until - Date.now(); if (age < (f.every(Date.now()) + 4) * 6e4) return old;
    const v = await within(f.get({ timeout: left, until }), left).catch(e => { console.log('live', id, e.message); return null; }); if (!v) return age < f.keep * 36e5 ? old : null; if (call) call('fact', { id, v }).catch(() => {}); return { v, at: Date.now() };
  };
  const got = await Promise.all(on.map(async ([id, , run]) => { try { const r = await within(run(Q, { timeout, until, data }), timeout + 60); return (Array.isArray(r) ? r : r ? [r] : []).map(x => ({ ...x, live: id })); } catch (e) { console.log('live', id, e.message); return []; } }));
  return got.flat();
}
