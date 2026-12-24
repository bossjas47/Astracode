// the time ruler pulled from the afternoon into the night
import { hand } from './hand.mjs'; import { ready } from './lib3.mjs';
export default async R => { const { p } = R; await ready(p); const h = await hand(R), r = await p.locator('#time').boundingBox(), y = r.y + r.height / 2, at = m => r.x + r.width * m / 1440, tall = R.J.w < 700; await R.on(); await R.step(33);
  await R.frames(+process.env.A || 14); R.mark('drag'); const n = +process.env.N || 78; if (tall) await h.finger([at(960), y], [at(+process.env.TO || 1225), y], n); else await h.drag([at(960), y], [at(+process.env.TO || 1225), y], n); R.mark('end'); await R.frames(+process.env.B || 32); };
