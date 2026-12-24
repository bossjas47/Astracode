// the first version turned slowly by hand, for the scene where the second request is typed
import { hand } from './hand.mjs';
export default async R => { const { p } = R; await p.waitForFunction(() => window.atlasMetrics?.ready && document.fonts.status === 'loaded', null, { timeout: 40000 }); await p.waitForTimeout(3500); const h = await hand(R), b = await p.locator('canvas').boundingBox(); await R.on(); await R.step(33); await h.drag([b.x + b.width * .3, b.y + b.height * .8], [b.x + b.width * .3 + 230, b.y + b.height * .8 + 24], +process.env.N || 112); };
