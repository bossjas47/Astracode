export const bounds = [100.47, 13.69, 100.60, 13.82];
export const width = (bounds[2] - bounds[0]) * 108.13;
export const depth = (bounds[3] - bounds[1]) * 110.63;
export const grid = 8;
export const inside = ([lon, lat]) => lon >= bounds[0] && lon <= bounds[2] && lat >= bounds[1] && lat <= bounds[3];
export const project = ([lon, lat]) => [(lon - (bounds[0] + bounds[2]) / 2) * 108.13, ((bounds[1] + bounds[3]) / 2 - lat) * 110.63];
export const quantize = (value, span) => Math.max(0, Math.min(65535, Math.round((value / span + .5) * 65535)));
export const dequantize = (value, span) => (value / 65535 - .5) * span;
export const distance = (start, end) => Math.hypot(start[0] - end[0], start[1] - end[1]);
export const inModel = ([east, south]) => Math.abs(east) <= width / 2 + 1e-7 && Math.abs(south) <= depth / 2 + 1e-7;
export function segmentPoint(point, start, end) {
  const east = end[0] - start[0], south = end[1] - start[1];
  const lengthSquared = east * east + south * south;
  const fraction = lengthSquared ? Math.max(0, Math.min(1, ((point[0] - start[0]) * east + (point[1] - start[1]) * south) / lengthSquared)) : 0;
  const position = [start[0] + fraction * east, start[1] + fraction * south];
  return { fraction, position, error: distance(point, position) };
}
export function clipSegment(start, end) {
  let from = 0, to = 1;
  for (const [axis, span] of [[0, width], [1, depth]]) {
    const delta = end[axis] - start[axis];
    if (!delta) { if (Math.abs(start[axis]) > span / 2) return null; continue; }
    const first = (-span / 2 - start[axis]) / delta, last = (span / 2 - start[axis]) / delta;
    from = Math.max(from, Math.min(first, last));
    to = Math.min(to, Math.max(first, last));
    if (from > to) return null;
  }
  const sample = fraction => start.map((value, axis) => value + (end[axis] - value) * fraction);
  return [sample(from), sample(to)];
}
