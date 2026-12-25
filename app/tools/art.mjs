// ไอคอน ผลึก และจุดไฟของแอป มาจากไฟล์ของเว็บเราเอง (public/app.js, dots.js, v1.js) → src/ui/art.ts · รันซ้ำเมื่อเว็บเปลี่ยนภาพ: node tools/art.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const web = f => readFileSync(new URL('../../astracode/public/' + f, import.meta.url), 'utf8');
const NAMES = 'news tag branch search globe web filetext folder pen filecode trash layers download py image play star msg wrench server monitor check bulb users refresh sidebar menu x plus up stop down right newchat more file clip camera sparkles code copy thumbup thumbdown volume bell pin share mic user inbox wallet alert clock shield lock logout hand eye settings activity key coupon palette expand book undo terminal rotate smartphone bank bookmark deep plug brush laptop archive flag'.split(' ');
const ICONS = JSON.parse(web('app.js').match(/const ICONS = (\{.*?\});\n/s)[1]);
const attrs = s => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
const shapes = svg => [...svg.matchAll(/<(path|circle|rect)\s([^>]*?)\/?>/g)].map(m => [m[1], attrs(m[2])]);
// ไอคอนที่เว็บไม่มีในชุด: วาดเองตามเส้นเดียวกัน (24×24 เส้น 1.75)
const OWN = {
  sidebar: '<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M9.5 4.5v15"/>', archive: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1.5"/><path d="M5 9v8.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  flag: '<path d="M5.5 21V4.5s1.5-1 4-1 4.500 2 7 2 3-1 3-1v9s-1 1-3 1-4.500-2-7-2-4 1-4 1"/>', bookmark: '<path d="M7 4.500h10a1 1 0 0 1 1 1V20l-6-4-6 4V5.500a1 1 0 0 1 1-1z"/>', key: '<circle cx="8" cy="15.500" r="4"/><path d="M11 12.500l8-8M16 7.500l2.500 2.500"/>',
  deep: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M20 20l-4.800-4.800M10.500 7.500v6M7.500 10.500h6"/>', plug: '<path d="M9 3.500v4.500M15 3.500v4.500M6.500 8h11v2.500a5.500 5.500 0 0 1-11 0zM12 16v4.500"/>', brush: '<path d="M19.500 4.500c-4 1.500-8 5-9.800 8.600l1.700 1.700c3.600-1.800 7.100-5.800 8.600-9.800zM9.300 14.500c-2.300-.3-3.300 1.200-3.500 3-.1 1-.8 1.700-1.800 2 3.200 1 6.900.2 7-3.300"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.800"/><path d="M3 18.500h18"/>', web: null,
};
const icons = Object.fromEntries(NAMES.map(n => { const src = ICONS[n] || OWN[n]; if (!src) throw new Error('ไม่มีไอคอน ' + n); return [n, shapes(src)]; }));

// ---------- ผลึก: เรียกตัววาดของเว็บด้วย "กระดาน" ที่จดว่าช่องไหนสีอะไร ----------
const box = vm.createContext({ window: {}, document: { documentElement: { dataset: {}, hasAttribute: () => false }, querySelectorAll: () => [] }, matchMedia: () => ({ matches: false }), navigator: {}, console, Math, requestAnimationFrame: () => 0, MutationObserver: class { observe() {} }, IntersectionObserver: class { observe() {} }, ResizeObserver: class { observe() {} }, addEventListener: () => {} });
box.window = box; vm.runInContext(web('dots.js'), box); const { crystal } = box.DOTS;
const round = h => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) / 10) * 10).toString(16).padStart(2, '0')).join(''); // ลดจำนวนสี: หนึ่งสี = หนึ่งเส้นทางใน SVG
function frame(mood, t, power) {
  const cells = new Map();
  crystal((x, y, col, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < -1 || y < -1 || x > 24 || y > 24 || a < .35) return; cells.set(x + ',' + y, round(col)); }, mood, t, power, () => {});
  const by = {}; for (const [k, col] of cells) (by[col] ||= []).push(k.split(',').map(Number)); // 26×26 ช่อง เริ่มที่ -1
  return Object.entries(by).map(([col, list]) => [col, list.sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([x, y]) => String.fromCharCode(66 + x, 66 + y)).join('')]); // สองตัวอักษรต่อช่อง: A = -1
}
const pet = { idle: [frame('idle', 1, .46), frame('idle', 4.15, .46)], think: [.2, .75, 1.5, 2.3].map(t => frame('think', t, .6)), work: [.05, .25].map(t => frame('work', t, .6)), ask: [frame('ask', .2, .5), frame('ask', .8, .5)], done: [.1, .3].map(t => frame('done', t, .6)), sleep: [frame('sleep', .4, .2), frame('sleep', 1.4, .2)], fail: [frame('fail', 1, .2)] };
const blue = web('v1.js').match(/atob\('([A-Za-z0-9+/=]+)'\)/)[1]; if (Buffer.from(blue, 'base64').length !== 1024) throw new Error('blue noise');

writeFileSync(new URL('../src/ui/art.ts', import.meta.url), `// สร้างจาก tools/art.mjs ห้ามแก้มือ
export type Shape = [tag: 'path' | 'circle' | 'rect', attrs: Record<string, string>];
export type IconName = ${NAMES.map(n => `'${n}'`).join(' | ')};
export const ICONS = ${JSON.stringify(icons)} as unknown as Record<IconName, Shape[]>;
export type Mood = ${Object.keys(pet).map(n => `'${n}'`).join(' | ')};
/** หนึ่งเฟรม = [สี, ช่องของสีนั้น (สองตัวอักษรต่อช่อง: x, y เริ่มที่ 'A')] */
export type Frame = [color: string, cells: string][];
export const PET = ${JSON.stringify(pet)} as unknown as Record<Mood, Frame[]>;
/** เกณฑ์ติดดับของช่องไฟ 32×32 (blue noise) */
export const BLUE = '${blue}';
`);
console.log('icons', NAMES.length, 'pet colours', Object.values(pet).map(f => f.map(x => x.length).join('/')).join(' '));
