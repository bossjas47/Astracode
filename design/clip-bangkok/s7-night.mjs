// one shot at night: two fingers (or the wheel) go in on the trains around Siam
import { hand } from './hand.mjs'; import { ready, mid } from './lib3.mjs';
export default async R => { const { p, J } = R; await ready(p); const h = await hand(R), n = +process.env.N || 94, [x, y] = mid(await p.locator('.map-label[data-station="suk:CEN"]').boundingBox()); await R.on(); await R.step(33); await R.frames(4); R.mark('night');
  if (J.w < 700) await h.pinch([x, y], 104, 104 * (+process.env.Z || 2.4), 14, n); else await h.wheel(x + 40, y + 46, -(+process.env.ZW || 640), n);
  R.mark('still'); await R.frames(+process.env.B || 14); };
