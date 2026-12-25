// the time ruler pulled from the afternoon through the golden hour into the night: quick at both ends, slow while the light is gold
import { hand } from './hand.mjs'; import { ready } from './lib3.mjs';
const K = [[0, 960], [.15, 1016], [.42, 1050], [.68, 1080], [.86, 1108], [1, 1205]];
// monotone cubic through the keys, so the hand never stops and never goes back
const path = (() => { const n = K.length, d = K.slice(1).map((b, i) => (b[1] - K[i][1]) / (b[0] - K[i][0])), m = [0, ...d.slice(1).map((v, i) => 2 * d[i] * v / (d[i] + v)), 0]; return x => { let i = 0; while (i < n - 2 && x > K[i + 1][0]) i++; const [a, p] = K[i], [b, q] = K[i + 1], h = b - a, t = (x - a) / h; return p * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + q * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1); }; })();
export default async R => { const { p } = R; await ready(p); const r = await p.locator('#time').boundingBox(), y = r.y + r.height / 2, tall = R.J.w < 700, x = m => r.x + r.width * m / 1440, n = +process.env.N || 104; await R.on(); await R.step(33);
  const cdp = await R.c.newCDPSession(p), touch = (type, X) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: X === undefined ? [] : [{ x: X, y, id: 0, radiusX: 8, radiusY: 8, force: .6 }] });
  await R.frames(+process.env.A || 4); R.mark('drag'); if (tall) { await touch('touchStart', x(960)); await touch('touchMove', x(960) + 24); await touch('touchMove', x(960)); } else { await p.mouse.move(x(960), y); await p.mouse.down(); }
  await R.frames(n, async k => { const X = x(path(k)); R.ptr = [X, y, 1]; if (tall) await touch('touchMove', X); else await p.mouse.move(X, y); });
  if (tall) await touch('touchEnd'); else await p.mouse.up(); R.ptr = null; R.mark('end'); await R.frames(+process.env.B || 14); };
