// the opening of the page: the buildings rise the first time it is shown
import { poll } from './lib3.mjs';
export default async R => { const { p } = R; await p.evaluate(() => { const l = document.querySelector('#loading'), go = () => { if (!window.__on) { window.__on = 1; VT.on(); } }; if (window.atlasMetrics?.tiles && l?.hidden) go(); new MutationObserver(go).observe(l, { childList: true, characterData: true, subtree: true, attributes: true }); });
  await poll(p, () => !!window.__on); R.mark('open'); await R.frames(+process.env.N || 150); };
