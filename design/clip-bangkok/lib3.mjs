// shared bits of the recording scripts for the final site
export const nap = ms => new Promise(r => setTimeout(r, ms));
export const poll = async (p, f, ms = 90000) => { const t = Date.now(); for (;;) { if (await p.evaluate(f).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('poll timed out ' + f); await nap(150); } };
export const ready = async p => { await poll(p, () => !!window.atlasMetrics?.ready && document.fonts.status === 'loaded'); await nap(2500); };
export const mid = b => [b.x + b.width / 2, b.y + b.height / 2];
