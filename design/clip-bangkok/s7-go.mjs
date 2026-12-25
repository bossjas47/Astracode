// one shot: tap Siam, choose where to go, ride along
import { hand } from './hand.mjs'; import { ready, mid, nap } from './lib3.mjs';
export default async R => { const { p } = R; await ready(p); const h = await hand(R), tall = R.J.w < 700, press = async (l, b = 9, a = 0) => { const [x, y] = mid(await l.boundingBox()); if (tall) await h.tap(x, y, b, a); else { const from = R.last || [x + 160, y + 120]; await R.frames(b, k => { const e = h.ease(k); R.ptr = [from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e, k > .85 ? 1 : 0]; }); await p.mouse.click(x, y); R.last = [x, y]; if (a) await R.frames(a, () => { R.ptr = [x, y, 0]; }); } };
  await R.on(); await R.step(33); await R.frames(4); R.mark('station'); await press(p.locator('.map-label[data-station="suk:CEN"]'), 12, +process.env.CARD || 16);
  R.mark('pick'); await press(p.locator('#destination-link'), 12, 8); const word = process.env.TO || 'ทองหล่อ'; const parts = [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(word)].map(q => q.segment); for (const g of parts) { await p.keyboard.insertText(g); await R.frames(4); } await R.frames(8);
  await press(p.locator('#destination-options [data-index]').first(), 10, 0); R.mark('route'); await R.frames(+process.env.ROUTE || 46);
  R.mark('board'); await press(p.locator('#ride'), 12, 0); R.mark('ride'); await R.frames(+process.env.RIDE || 130); };
