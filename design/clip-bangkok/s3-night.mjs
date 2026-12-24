// one shot at night: the city turns a little while the picture goes in on the lines around Siam
import { hand } from './hand.mjs'; import { ready } from './lib3.mjs';
export default async R => { const { p } = R; await ready(p); const h = await hand(R), J = R.J, n = +process.env.N || 90; await R.on(); await R.step(33); await R.frames(6); R.mark('night');
  if (J.w < 700) await h.pinch([J.w * .5, J.h * .5], 60, 60 * (+process.env.Z || 2.1), +process.env.TURN || 24, n); else { await h.drag([J.w * .62, J.h * .46], [J.w * .62 - (+process.env.DX || 210), J.h * .46 - 18], Math.round(n * .55)); await h.wheel(J.w * .5, J.h * .46, -(+process.env.ZW || 900), Math.round(n * .45)); }
  R.mark('still'); await R.frames(+process.env.B || 30); };
