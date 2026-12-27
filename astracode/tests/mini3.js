// three.js ฉบับจิ๋วสำหรับเทสต์ในเบราว์เซอร์ (เทสต์ปิดเน็ตไว้ โหลดตัวจริงไม่ได้): มีเท่าที่การแตะชิ้นส่วนใช้ และวาดกล่องเป็นรูปทรงแบนลง canvas
const bus = window.__THREE_DEVTOOLS__, tell = d => bus?.dispatchEvent(new CustomEvent('observe', { detail: d }));
export class Matrix4 {
  constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  clone() { const m = new Matrix4(); m.elements = [...this.elements]; return m; }
  copy(m) { this.elements = [...m.elements]; return this; }
  multiplyMatrices(p, q) { const a = p.elements, b = q.elements, o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; this.elements = o; return this; }
  multiply(m) { return this.multiplyMatrices(this, m); }
  determinant() { const e = this.elements; return e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]); }
  invert() { // Gauss–Jordan
    const e = this.elements, a = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => e[c * 4 + r]).concat([0, 1, 2, 3].map(c => +(c === r))));
    for (let c = 0; c < 4; c++) { let p = c; for (let r = c; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r; [a[c], a[p]] = [a[p], a[c]]; const d = a[c][c]; a[c] = a[c].map(x => x / d); for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; a[r] = a[r].map((x, i) => x - f * a[c][i]); } }
    this.elements = Array.from({ length: 16 }, (_, i) => a[i % 4][4 + (i >> 2)]); return this;
  }
}
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  applyMatrix4(m) { const e = m.elements, { x, y, z } = this, w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); return this.set((e[0] * x + e[4] * y + e[8] * z + e[12]) * w, (e[1] * x + e[5] * y + e[9] * z + e[13]) * w, (e[2] * x + e[6] * y + e[10] * z + e[14]) * w); }
  unproject(c) { return this.applyMatrix4(c.projectionMatrix.clone().invert()).applyMatrix4(c.matrixWorld); }
}
export class Object3D {
  constructor() { Object.defineProperties(this, { position: { enumerable: true, value: new Vector3() }, scale: { enumerable: true, value: new Vector3(1, 1, 1) }, modelViewMatrix: { value: new Matrix4() }, normalMatrix: { value: {} } }); Object.assign(this, { name: '', parent: null, children: [], visible: true, matrixWorld: new Matrix4() }); }
  add(...l) { for (const o of l) { o.parent = this; this.children.push(o); } return this; }
  traverse(f) { f(this); for (const c of this.children) c.traverse(f); }
  updateMatrixWorld() { const m = new Matrix4(), { x, y, z } = this.position, s = this.scale; m.elements = [s.x, 0, 0, 0, 0, s.y, 0, 0, 0, 0, s.z, 0, x, y, z, 1]; this.matrix = m; this.matrixWorld = this.parent ? new Matrix4().multiplyMatrices(this.parent.matrixWorld, m) : m; if (this.isCamera) this.matrixWorldInverse = this.matrixWorld.clone().invert(); for (const c of this.children) c.updateMatrixWorld(); }
}
export class Group extends Object3D { isGroup = true; }
export class Scene extends Object3D { isScene = true; constructor() { super(); tell(this); } }
export class PerspectiveCamera extends Object3D { isCamera = true; constructor(fov = 50, aspect = 1, n = .1, f = 100) { super(); const t = 1 / Math.tan(fov * Math.PI / 360); this.projectionMatrix = new Matrix4(); this.projectionMatrix.elements = [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; } }
export class BoxGeometry {
  type = 'BoxGeometry'; index = null; drawRange = { start: 0, count: Infinity };
  constructor(w = 1, h = 1, d = 1) { this.parameters = { width: w, height: h, depth: d }; const p = [], q = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], s = [w / 2, h / 2, d / 2]; for (const [n, u, v] of q) for (const k of [-1, 1]) for (const [a, b] of k > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { const x = [0, 0, 0]; x[n] = k * s[n]; x[u] = a * s[u]; x[v] = b * s[v]; p.push(...x); } this.attributes = { position: { array: new Float32Array(p), itemSize: 3, count: p.length / 3, version: 0 } }; }
}
export class MeshStandardMaterial { visible = true; side = 0; constructor({ color = '#888888' } = {}) { this.color = { getHexString: () => color.slice(1) }; } }
export class Mesh extends Object3D { isMesh = true; constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; } }
export class InstancedMesh extends Mesh { isInstancedMesh = true; instanceColor = null; constructor(g, m, count) { super(g, m); this.count = count; this.instanceMatrix = { array: new Float32Array(count * 16) }; } setMatrixAt(i, m) { this.instanceMatrix.array.set(m.elements, i * 16); } }
export class WebGLRenderer {
  constructor({ canvas } = {}) { this.domElement = canvas || document.createElement('canvas'); this.info = { render: { calls: 0, triangles: 0 } }; tell(this); }
  setSize(w, h) { this.domElement.width = w; this.domElement.height = h; }
  setRenderTarget(t) { this.target = t || null; }
  getRenderTarget() { return this.target || null; }
  render(scene, cam) {
    scene.updateMatrixWorld(); cam.updateMatrixWorld(); const c = this.domElement, g = c.getContext('2d'), VP = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), l = []; g.fillStyle = '#bfe3ff'; g.fillRect(0, 0, c.width, c.height);
    scene.traverse(o => { if (o.isMesh) l.push(o); }); for (const o of l) { const M = VP.clone().multiply(o.matrixWorld), a = o.geometry.attributes.position.array, P = []; for (let i = 0; i < a.length; i += 3) { const v = new Vector3(a[i], a[i + 1], a[i + 2]).applyMatrix4(M); P.push([(v.x + 1) / 2 * c.width, (1 - v.y) / 2 * c.height]); } g.fillStyle = '#' + o.material.color.getHexString(); for (let i = 0; i < P.length; i += 3) { g.beginPath(); for (const [x, y] of P.slice(i, i + 3)) g.lineTo(x, y); g.fill(); } }
  }
}
