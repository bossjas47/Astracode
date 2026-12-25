// the opening of the page: the buildings rise the first time it is shown, then a finger (or the mouse) turns the city
import { hand } from './hand.mjs'; import { poll } from './lib3.mjs';
export default async R => { const { p, J } = R, h = await hand(R), tall = J.w < 700; await p.evaluate(() => { const l = document.querySelector('#loading'), go = () => { if (!window.__on) { window.__on = 1; VT.on(); } }; if (window.atlasMetrics?.tiles && l?.hidden) go(); new MutationObserver(go).observe(l, { childList: true, characterData: true, subtree: true, attributes: true }); });
  await poll(p, () => !!window.__on); R.mark('open'); await R.frames(+process.env.N || 28); R.mark('turn'); const n = +process.env.T || 66, dx = +process.env.DX || (tall ? 250 : 330);
  if (tall) await h.finger([J.w * .86, J.h * .60], [J.w * .86 - dx, J.h * .60 + (+process.env.DY || -20)], n); else await h.drag([J.w * .70, J.h * .60], [J.w * .70 - dx, J.h * .60 + (+process.env.DY || -20)], n);
  R.mark('still'); await R.frames(+process.env.B || 20); };
