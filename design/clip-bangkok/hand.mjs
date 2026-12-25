// a hand on the page while recording: one or two fingers through real touch events, wheel and mouse for the desktop picture (wheel turns are sent inside the page: a slow full-size drawing loses some of the browser's own)
export const hand = async R => { const cdp = await R.c.newCDPSession(R.p), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id, radiusX: 8, radiusY: 8, force: .6 })) });
  const e = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  return { ease: e,
    // finger(from, to, frames): one finger slides · show = draw the fingertip in the film
    async finger(a, b, n, show = 1) { await send('touchStart', [a]); await R.frames(n, async k => { const q = e(k), P = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; if (show) R.ptr = [...P, 1]; await send('touchMove', [P]); }); await send('touchEnd', []); R.ptr = null; },
    // pinch(centre, d0, d1, turn degrees, frames)
    async pinch(c, d0, d1, turn, n, show = 1) { const at = k => { const q = e(k), d = d0 + (d1 - d0) * q, r = (turn * q - 35) * Math.PI / 180; return [[c[0] + Math.cos(r) * d / 2, c[1] + Math.sin(r) * d / 2], [c[0] - Math.cos(r) * d / 2, c[1] - Math.sin(r) * d / 2]]; }; await send('touchStart', at(0)); await R.frames(n, async k => { const P = at(k); if (show) R.ptr = [...P[0], 1, ...P[1]]; await send('touchMove', P); }); await send('touchEnd', []); R.ptr = null; },
    async tap(x, y, before = 6, after = 0) { await R.frames(before, k => { R.ptr = [x, y, k > .6 ? 1 : 0]; }); await R.p.touchscreen.tap(x, y); R.ptr = null; if (after) await R.frames(after); },
    async wheel(x, y, total, n) { await R.p.mouse.move(x, y); let done = 0; await R.frames(n, async k => { const q = total * e(k); await R.p.evaluate(([x, y, d]) => document.elementFromPoint(x, y).dispatchEvent(new WheelEvent('wheel', { deltaY: d, clientX: x, clientY: y, bubbles: true, cancelable: true })), [x, y, q - done]); done = q; R.ptr = [x, y, 0]; }); },
    async drag(a, b, n, o = {}) { await R.p.mouse.move(...a); await R.p.mouse.down(o); await R.frames(n, async k => { const q = e(k), P = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; R.ptr = [...P, 1]; await R.p.mouse.move(...P); }); await R.p.mouse.up(o); }
  }; };
