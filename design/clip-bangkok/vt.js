// virtual time for a page: the page runs normally until VT.on(); after that nothing moves unless VT.step(ms) is called
(() => {
  const R = { now: performance.now.bind(performance), Date, raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window), ci: window.clearInterval.bind(window) };
  let on = false, t = 0, wall = 0, id = 1e6, q = new Map(), timers = new Map(), clockAt = null; const live = new Map();
  const nowP = () => on ? t : R.now(), nowD = () => on ? wall + (t - base) : (clockAt === null ? R.Date.now() : clockAt + R.now()); let base = 0;
  performance.now = nowP;
  class D extends R.Date { constructor(...a) { if (a.length) super(...a); else super(nowD()); } static now() { return Math.round(nowD()); } } window.Date = D;
  window.requestAnimationFrame = f => { if (on) { const k = ++id; q.set(k, f); return k; } const k = ++id; live.set(k, { f, r: R.raf(ts => { live.delete(k); if (on) q.set(k, f); else f(ts); }) }); return k; };
  window.cancelAnimationFrame = k => { q.delete(k); const l = live.get(k); if (l) { R.caf(l.r); live.delete(k); } };
  window.setTimeout = (f, d = 0, ...a) => { const k = ++id; const run = () => { timers.delete(k); typeof f === 'function' ? f(...a) : 0; }; const o = { at: nowP() + (+d || 0), run }; if (!on) o.r = R.st(() => { if (on) return; run(); }, d); timers.set(k, o); return k; };
  window.clearTimeout = k => { const o = timers.get(k); if (o) { if (o.r) R.ct(o.r); timers.delete(k); } else R.ct(k); };
  window.setInterval = (f, d = 0, ...a) => { const k = ++id, p = Math.max(4, +d || 0), o = { at: nowP() + p, run: () => { o.at += p; f(...a); } }; o.r2 = R.si(() => { if (on) return; o.at = R.now() + p; f(...a); }, p); timers.set(k, o); return k; };
  window.clearInterval = k => { const o = timers.get(k); if (o) { if (o.r2) R.ci(o.r2); timers.delete(k); } else R.ci(k); };
  const anims = () => { for (const a of document.getAnimations({ subtree: true })) if (a.playState === 'running') { a.pause(); a.__t = +a.currentTime || 0; } };
  window.VT = {
    setClock(ms) { clockAt = ms - R.now(); }, // before the page starts: what "now" is
    on() { if (on) return; wall = nowD(); t = base = R.now(); on = true; for (const [k, l] of live) { q.set(k, l.f); } anims(); },
    async step(ms) { t += ms; for (const [, o] of [...timers].sort((a, b) => a[1].at - b[1].at)) { let g = 0; while (timers.size && o.at <= t && g++ < 50) { const was = o.at; o.run(); if (o.at === was) break; } } const c = [...q]; q = new Map(); for (const [, f] of c) f(t);
      for (const a of document.getAnimations({ subtree: true })) { if (a.playState === 'running') { a.pause(); a.__t = +a.currentTime || 0; } if (a.__t === undefined) continue; a.__t += ms; const e = a.effect?.getComputedTiming?.(); if (e && a.__t >= e.endTime) a.finish(); else a.currentTime = a.__t; } await 0; return t; },
    pending: () => ({ raf: q.size, timers: timers.size })
  };
})();
