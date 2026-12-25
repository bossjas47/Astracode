// ---------- ตัวค้นเว็บของเราเอง: แหล่งข้อมูลสด ----------
// ตัวเลขที่เปลี่ยนทุกวัน (ทอง น้ำมัน เงินตรา หวย อากาศ รุ่นซอฟต์แวร์) อ่านจากเจ้าของข้อมูลโดยตรงตอนถาม ไม่รอคลัง
// ทุกแหล่งเปิดให้อ่านฟรีไม่ต้องมี key · แหล่งไหนล่มหรือช้าเกินเวลาก็ข้ามไป คำตอบจากคลังยังอยู่
import { grab } from './searchbot.js';
import { normText, pageFacts } from './webtext.js';

const num = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const thDay = t => { const d = new Date(t + 7 * 36e5); return `${d.getUTCDate()} ${TH_MONTH[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`; };
export function dateIn(text) { // "16 ธ.ค. 69" / "1 ธันวาคม 2569" → { d, m, y (ค.ศ.) }
  const m = new RegExp(`(\\d{1,2}) (${TH_MONTH.join('|')})(?: (\\d{4}))?`).exec(normText(text)); if (!m || +m[1] > 31) return null;
  const y = m[3] ? (+m[3] > 2400 ? +m[3] - 543 : +m[3]) : 0; return { d: +m[1], m: TH_MONTH.indexOf(m[2]) + 1, y };
}
const J = async (url, o) => { const r = await grab(url, { accept: 'application/json,*/*;q=0.5', ...o }); if (r.status !== 200) throw new Error(url.slice(0, 60) + ' ' + (r.err || r.status)); return JSON.parse(r.text); };

// ---------- ทองคำ: สมาคมค้าทองคำ ----------
export const goldRows = text => [...text.matchAll(/(\d\d?\/\d\d?\/\d{4}) (\d\d?:\d\d) \| (\d+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([\d,.]+) \| ([+-]?[\d,.]+)/g)].map(m => m.slice(1)).sort((a, b) => +b[2] - +a[2]);
async function gold(Q, o) {
  const url = 'https://classic.goldtraders.or.th/UpdatePriceList.aspx', r = await grab(url, o), rows = r.status === 200 ? goldRows(pageFacts(r.text, url).text) : [];
  if (!rows.length) return null; const [d, t, n, bb, bs, jb, js, spot, usd, diff] = rows[0];
  return { title: `ราคาทองคำวันที่ ${d} ประกาศครั้งที่ ${n} (สมาคมค้าทองคำ)`, url, content: `ทองคำ 96.5% ประกาศครั้งที่ ${n} เวลา ${t} น. วันที่ ${d}\nทองคำแท่ง: รับซื้อ ${bb} บาท ขายออก ${bs} บาท (ต่อบาททองคำ)\nทองรูปพรรณ: รับซื้อ ${jb} บาท ขายออก ${js} บาท (ยังไม่รวมค่ากำเหน็จ)\nเปลี่ยนจากประกาศก่อนหน้า ${diff} บาท · Gold Spot ${spot} ดอลลาร์ต่อออนซ์ · ${usd} บาทต่อดอลลาร์${rows.length > 1 ? '\nประกาศก่อนหน้าในวันเดียวกัน: ' + rows.slice(1, 12).map(x => `ครั้งที่ ${x[2]} เวลา ${x[1]} แท่งขายออก ${x[4]} (${x[9]})`).join(' · ') : ''}` };
}
// ---------- น้ำมัน: บางจาก (มีราคาวันพรุ่งนี้) ----------
async function oil(Q, o) {
  const [x] = await J('https://oil-price.bangchak.co.th/ApiOilPrice2/th', o), list = JSON.parse(x.OilList || '[]').filter(p => p.PriceToday); if (!list.length) return null;
  const diff = list.filter(p => Math.abs(p.PriceTomorrow - p.PriceToday) > .001);
  return { title: `ราคาน้ำมันบางจาก วันที่ ${x.OilDateNow} และราคาพรุ่งนี้`, url: 'https://www.bangchak.co.th/th/oilprice', content: `ราคาขายปลีก กทม. บาทต่อลิตร ข้อมูลวันที่ ${x.OilDateNow} (${x.OilRemark || ''})\n${list.map(p => `${p.OilName}: วันนี้ ${num(p.PriceToday)} พรุ่งนี้ ${num(p.PriceTomorrow)}`).join('\n')}\n${diff.length ? 'พรุ่งนี้ราคาเปลี่ยน: ' + diff.map(p => `${p.OilName} ${p.PriceTomorrow > p.PriceToday ? '+' : ''}${num(p.PriceTomorrow - p.PriceToday)}`).join(', ') : 'ยังไม่มีประกาศเปลี่ยนราคาสำหรับวันพรุ่งนี้'}\nประกาศปรับราคาล่าสุดเมื่อ ${x.OilPriceDate} ${x.OilPriceTime} น. ${x.OilRemark2 || ''}` };
}
// ---------- อัตราแลกเปลี่ยน: ธนาคารกลางยุโรป (อัตราอ้างอิงรายวัน) ----------
const CUR = { USD: ['ดอลลาร์สหรัฐ', /ดอลลาร์|ดอลล่าร์|ดอล(?!ฟ)|usd|dollar/i], EUR: ['ยูโร', /ยูโร|eur\b|euro/i], JPY: ['เยน', /เยน|jpy|\byen\b/i], GBP: ['ปอนด์', /ปอนด์|gbp|pound/i], CNY: ['หยวน', /หยวน|cny|rmb|yuan/i], KRW: ['วอน', /เงินวอน|วอนเกาหลี|krw|\bwon\b/i], SGD: ['ดอลลาร์สิงคโปร์', /สิงคโปร์|sgd/i], HKD: ['ดอลลาร์ฮ่องกง', /ฮ่องกง|hkd/i], AUD: ['ดอลลาร์ออสเตรเลีย', /ออสเตรเลีย|aud\b/i], MYR: ['ริงกิต', /ริงกิต|myr/i], INR: ['รูปี', /รูปี|inr\b/i], CHF: ['ฟรังก์สวิส', /ฟรังก์|chf/i] };
async function fx(Q, o) {
  const url = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', r = await grab(url, { ...o, accept: '*/*' }), day = /time=['"](\d{4}-\d\d-\d\d)/.exec(r.text)?.[1], rate = Object.fromEntries([...r.text.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)/g)].map(m => [m[1], +m[2]])); rate.EUR = 1;
  if (!day || !rate.THB) return null; const asked = Object.keys(CUR).filter(c => CUR[c][1].test(Q.text)), rows = [...new Set([...asked, ...Object.keys(CUR)])].filter(c => rate[c]);
  return { title: `อัตราแลกเปลี่ยนเงินบาท ${day} (อัตราอ้างอิงธนาคารกลางยุโรป)`, url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html', content: `อัตราอ้างอิงประจำวันที่ ${day}\n${rows.map(c => { const v = rate.THB / rate[c]; return `1 ${c} (${CUR[c][0]}) = ${v < 1 ? v.toFixed(4) : num(v)} บาท`; }).join('\n')}\nราคาที่ธนาคารหรือร้านแลกเงินใช้ซื้อขายจริงต่างจากนี้เล็กน้อย` };
}
// ---------- สลากกินแบ่ง: สำนักงานสลากฯ ----------
async function lotto(Q, o) {
  const at = dateIn(Q.text), two = n => String(n).padStart(2, '0'), y = at ? at.y || new Date(Date.now() + 7 * 36e5).getUTCFullYear() : 0, post = b => ({ ...o, method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
  const d = await postJson('https://www.glo.or.th/api/' + (at ? 'checking/getLotteryResult' : 'lottery/getLatestLottery'), at ? { date: two(at.d), month: two(at.m), year: String(y) } : {}, o), x = d?.response?.result || d?.response, p = x?.data; void post; if (!p?.first?.number?.length) return null;
  const v = k => (p[k]?.number || []).map(n => n.value).join(' '), row = (k, name) => (v(k) ? `${name}: ${v(k)}` : '');
  return { title: `ผลสลากกินแบ่งรัฐบาล งวดวันที่ ${thDay(Date.parse(x.date + 'T00:00:00+07:00'))}`, url: 'https://www.glo.or.th/mission/reward-payment/check-reward', content: [`งวดวันที่ ${thDay(Date.parse(x.date + 'T00:00:00+07:00'))}`, row('first', 'รางวัลที่ 1'), row('near1', 'ข้างเคียงรางวัลที่ 1'), row('last3f', 'เลขหน้า 3 ตัว'), row('last3b', 'เลขท้าย 3 ตัว'), row('last2', 'เลขท้าย 2 ตัว'), row('second', 'รางวัลที่ 2'), row('third', 'รางวัลที่ 3')].filter(Boolean).join('\n') };
}
async function postJson(url, body, { timeout = 2500 } = {}) { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) }); if (!r.ok) throw new Error('post ' + r.status); return r.json(); }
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
// ---------- รุ่นของซอฟต์แวร์: endoflife.date + npm ----------
const EOL = { node: 'nodejs', nodejs: 'nodejs', python: 'python', php: 'php', next: 'nextjs', nextjs: 'nextjs', react: 'react', vue: 'vue', vuejs: 'vue', angular: 'angular', nuxt: 'nuxt', laravel: 'laravel', django: 'django', rails: 'rails', ruby: 'ruby', go: 'go', golang: 'go', rust: 'rust', java: 'oracle-jdk', kotlin: 'kotlin', postgresql: 'postgresql', postgres: 'postgresql', mysql: 'mysql', mariadb: 'mariadb', mongodb: 'mongodb', redis: 'redis', sqlite: 'sqlite', ubuntu: 'ubuntu', debian: 'debian', kubernetes: 'kubernetes', docker: 'docker-engine', nginx: 'nginx', tailwind: 'tailwind-css', tailwindcss: 'tailwind-css', bootstrap: 'bootstrap', jquery: 'jquery', wordpress: 'wordpress', drupal: 'drupal', magento: 'magento', dotnet: 'dotnet', csharp: 'dotnet', spring: 'spring-boot', flutter: 'flutter', electron: 'electron', unity: 'unity', godot: 'godot', android: 'android', ios: 'ios', macos: 'macos', windows: 'windows', iphone: 'iphone', bun: 'bun', deno: 'deno', symfony: 'symfony', numpy: 'numpy', pandas: 'pandas', elasticsearch: 'elasticsearch', rabbitmq: 'rabbitmq', kafka: 'apache-kafka', eslint: 'eslint', gradle: 'gradle', npm: 'npm', pnpm: 'pnpm', yarn: 'yarn', terraform: 'terraform' };
const NPM = { next: 'next', nextjs: 'next', react: 'react', vue: 'vue', vuejs: 'vue', nuxt: 'nuxt', svelte: 'svelte', sveltekit: '@sveltejs/kit', angular: '@angular/core', tailwind: 'tailwindcss', tailwindcss: 'tailwindcss', vite: 'vite', vitest: 'vitest', typescript: 'typescript', eslint: 'eslint', prettier: 'prettier', prisma: 'prisma', drizzle: 'drizzle-orm', express: 'express', nestjs: '@nestjs/core', fastify: 'fastify', hono: 'hono', astro: 'astro', remix: '@remix-run/react', electron: 'electron', expo: 'expo', wrangler: 'wrangler', playwright: 'playwright', puppeteer: 'puppeteer', jest: 'jest', zod: 'zod', threejs: 'three', three: 'three', d3: 'd3', chartjs: 'chart.js', socketio: 'socket.io', mongoose: 'mongoose', bun: 'bun', pnpm: 'pnpm', webpack: 'webpack', rollup: 'rollup', turbo: 'turbo', shadcn: 'shadcn', supabase: '@supabase/supabase-js', stripe: 'stripe', openai: 'openai', langchain: 'langchain', zustand: 'zustand', redux: '@reduxjs/toolkit', axios: 'axios' };
const VERSION = /เวอร์ชั่?น|รุ่นล่าสุด|รุ่นใหม่|ตัวล่าสุด|version|latest|newest|release|changelog|breaking|\blts\b|support(?:ed)? until|end of (?:life|support)|\beol\b/i;
async function versions(Q, o) {
  const ws = Q.terms.map(t => t.w), eol = ws.map(w => EOL[w]).find(Boolean), npm = ws.map(w => NPM[w]).find(Boolean); if (!eol && !npm) return null;
  const [e, n] = await Promise.all([eol && J(`https://endoflife.date/api/${eol}.json`, o).catch(() => null), npm && J(`https://registry.npmjs.org/-/package/${npm.replace('/', '%2f')}/dist-tags`, o).catch(() => null)]), out = [];
  if (n?.latest) out.push(`npm ${npm}: latest ${n.latest}${Object.entries(n).filter(([k]) => /^(next|canary|rc|beta|lts)$/.test(k)).map(([k, v]) => `, ${k} ${v}`).join('')}`);
  if (Array.isArray(e) && e.length) out.push(`${eol} release cycles:\n` + e.slice(0, 7).map(c => `${c.releaseLabel || c.cycle}${c.latest ? `: latest ${c.latest}${c.latestReleaseDate ? ` (${c.latestReleaseDate})` : ''}` : ''}, released ${c.releaseDate || '?'}${c.lts ? `, LTS${typeof c.lts === 'string' ? ' since ' + c.lts : ''}` : ''}${c.eol ? `, end of life ${c.eol === true ? 'reached' : c.eol}` : ''}`).join('\n'));
  return out.length ? { title: `${eol || npm} versions: latest release and support dates`, url: eol ? `https://endoflife.date/${eol}` : `https://www.npmjs.com/package/${npm}`, content: out.join('\n') } : null;
}
// ---------- วิกิพีเดีย: ย่อหน้าแรกของเรื่องที่ตรงที่สุด ----------
async function wiki(Q, o) {
  const lang = Q.thai ? 'th' : 'en', q = Q.hard.map(t => t.w).join(' ').slice(0, 200), d = await J(`https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: Q.thai ? Q.text.replace(/(คืออะไร|คือใคร|ใครคือ|หมายถึงอะไร|\?)/g, ' ').trim().slice(0, 200) : q, gsrlimit: '3', prop: 'extracts|info', exintro: '1', explaintext: '1', exlimit: '3', inprop: 'url', format: 'json', formatversion: '2' })}`, o);
  return (d.query?.pages || []).sort((a, b) => a.index - b.index).filter(p => p.extract?.length > 80).slice(0, 2).map(p => ({ title: `${p.title} (Wikipedia)`, url: p.fullurl, content: p.extract.slice(0, 1200), soft: 1 }));
}

export const LIVE = [
  ['gold', Q => /ราคาทอง|ทองคำ|ทองแท่ง|ทองรูปพรรณ|ทองวันนี้|บาทละ.*ทอง|gold price|price of gold/i.test(Q.text) && !/หุ้น|เหรียญทอง|bitcoin/i.test(Q.text), gold],
  ['oil', Q => /น้ำมัน(?!มะกอก|หอม|พืช|มะพร้าว|ปลา|เครื่อง|หมู|งา|กัญ|รำ|นวด)|ดีเซล|แก๊สโซฮอล|เบนซิน|e20|e85/i.test(Q.text) && /ราคา|ลิตร|ขึ้น|ลง|พรุ่งนี้|วันนี้|เท่าไ/.test(Q.text), oil],
  ['fx', Q => /อัตราแลกเปลี่ยน|ค่าเงิน|แลกเงิน|เรทเงิน|exchange rate/i.test(Q.text) || (Object.values(CUR).some(c => c[1].test(Q.text)) && /บาท|thb|เท่าไ|กี่/i.test(Q.text)), fx],
  ['lotto', Q => /หวย|สลากกินแบ่ง|ลอตเตอรี่|ล็อตเตอรี่|รางวัลที่ ?1|เลขท้าย/.test(Q.text) && !/หวยออนไลน์|หวยหุ้น|หวยลาว|หวยฮานอย|ฝัน|เลขเด็ด/.test(Q.text), lotto],
  ['weather', Q => /อากาศ|ฝนตก|ฝนจะตก|พยากรณ์|อุณหภูมิ|กี่องศา|weather|forecast/i.test(Q.text) && (/วันนี้|พรุ่งนี้|ตอนนี้|สัปดาห์|today|tomorrow|now|week/i.test(Q.text) || placeIn(Q.text)) && !/สายการบิน|มลพิษ|เครื่องปรับ/.test(Q.text), weather],
  ['versions', Q => VERSION.test(Q.text), versions],
  ['wiki', Q => !Q.fresh && !Q.site.length && Q.hard.length > 0 && Q.hard.length <= 7, wiki],
];
export async function liveFacts(Q, { timeout = 2200 } = {}) {
  const on = LIVE.filter(([, when]) => { try { return when(Q); } catch { return false; } });
  const got = await Promise.all(on.map(async ([id, , run]) => { try { const r = await run(Q, { timeout }); return (Array.isArray(r) ? r : r ? [r] : []).map(x => ({ ...x, live: id })); } catch (e) { console.log('live', id, e.message); return []; } }));
  return got.flat();
}
