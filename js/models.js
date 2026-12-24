// Geometry builders. Everything faces -z ("forward"). Units are metres.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n);
const sph = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * .7));

// One coloured, placed part of a merged model
function part(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    s ? V(...s) : V(1, 1, 1));
  g = g.index ? g.toNonIndexed() : g.clone();
  g.applyMatrix4(m);
  return { g, c };
}
// Bar between two points
const UP = V(0, 1, 0);
function bar(a, b, r, c, n = 4) {
  const d = b.clone().sub(a), g = cyl(r, r, d.length(), n).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return { g, c };
}
// Merge parts into one vertex-coloured geometry (one draw call)
function merge(parts) {
  let n = 0;
  for (const p of parts) n += p.g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), k = new THREE.Color();
  let o = 0;
  for (const { g, c } of parts) {
    pos.set(g.attributes.position.array, o);
    nor.set(g.attributes.normal.array, o);
    if (g.attributes.color) col.set(g.attributes.color.array, o);
    else { k.set(c); for (let i = 0; i < g.attributes.position.count * 3; i += 3) { col[o + i] = k.r; col[o + i + 1] = k.g; col[o + i + 2] = k.b; } }
    o += g.attributes.position.count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

const MAT = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }),
  car: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .15 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .45 }),
};
const solidMats = {};
const solid = c => solidMats[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
function mesh(g, m = MAT.matte, cast = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; }

// ---------- cars ----------
// Side profiles as [forward, up]
const CARS = {
  sedan: { hl: 2.3, h: 1.45, wz: 1.38, body: [[-2.2, .3], [-2.27, .86], [-2.1, .97], [.95, .97], [2.05, .8], [2.25, .62], [2.22, .3]], cab: [[-1.75, .94], [-1.12, 1.42], [.3, 1.42], [1.12, .94]], roof: [-1.1, .28] },
  hatch: { hl: 1.95, h: 1.55, wz: 1.2, body: [[-1.88, .3], [-1.92, .95], [-1.8, 1.02], [.85, 1.0], [1.72, .84], [1.92, .62], [1.88, .3]], cab: [[-1.8, 1], [-1.45, 1.52], [.2, 1.52], [1.0, .98]], roof: [-1.43, .18] },
  suv: { hl: 2.35, h: 1.8, wz: 1.42, body: [[-2.28, .38], [-2.32, 1.02], [-2.2, 1.12], [1.0, 1.12], [2.1, 1.02], [2.32, .82], [2.3, .38]], cab: [[-2.18, 1.1], [-1.95, 1.75], [.35, 1.75], [1.1, 1.1]], roof: [-1.93, .33] },
  pickup: { hl: 2.65, h: 1.78, wz: 1.65, body: [[-2.6, .42], [-2.62, 1.05], [1.25, 1.08], [2.4, 1.02], [2.62, .85], [2.6, .42]], cab: [[-.75, 1.05], [-.6, 1.72], [.75, 1.72], [1.4, 1.05]], roof: [-.58, .73], bed: 1 },
  van: { hl: 2.7, h: 2.3, wz: 1.7, body: [[-2.62, .35], [-2.65, 2.2], [-2.5, 2.27], [1.2, 2.27], [1.95, 1.2], [2.6, 1.0], [2.65, .35]], cab: [[1.05, 1.25], [1.1, 1.98], [1.34, 2.0], [1.88, 1.25]], roof: null },
};
const PAINT = ['#d9341f', '#f4f2ec', '#1e5fbf', '#23262b', '#9aa3a8', '#e9b21a', '#1c7a63', '#7c2230', '#6fb2d6', '#e4d7bd'];
function extrude(pts, w, bevel = .06) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelThickness: bevel, bevelSize: bevel * .7, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(Math.PI / 2);
  return g;
}
const carCache = {};
function carGeo(type, paint) {
  const key = type + paint;
  if (carCache[key]) return carCache[key];
  const t = CARS[type], p = [];
  p.push(part(extrude(t.body, 1.82), paint));
  p.push(part(extrude(t.cab, type === 'van' ? 1.88 : 1.56, .05), '#1b2a36'));
  if (t.roof) {
    const [a, b] = t.roof, top = Math.max(...t.cab.map(q => q[1]));
    p.push(part(box(1.42, .05, b - a + .1), paint, 0, top + .04, -(a + b) / 2));
    p.push(part(box(1.6, top - .95, .09), paint, 0, (top + .95) / 2, -(a + b) / 2));
  }
  if (t.bed) p.push(part(box(1.5, .06, 1.65), '#17191c', 0, 1.1, 1.72));
  const L = t.hl, ly = type === 'suv' || type === 'pickup' ? .84 : .7;
  for (const s of [-1, 1]) {
    p.push(part(box(.36, .15, .08), '#fff6d8', s * .64, ly - .02, -L + .02));
    p.push(part(box(.3, .16, .08), '#c4121a', s * .7, ly + .1, L - .01));
    p.push(part(box(.14, .12, .2), paint, s * .98, 1.02, type === 'van' ? -1.6 : -.85));
    for (const z of [-t.wz, t.wz]) {
      p.push(part(cyl(.34, .34, .24, 14), '#15161a', s * .82, .34, z, 0, 0, Math.PI / 2));
      p.push(part(cyl(.19, .19, .26, 8), '#b9bec4', s * .82, .34, z, 0, 0, Math.PI / 2));
    }
  }
  p.push(part(box(1.0, .16, .06), '#22252a', 0, ly - .06, -L));
  p.push(part(box(.42, .14, .04), '#f3f3ea', 0, .55, L + .02));
  p.push(part(box(1.7, .12, 4), '#101114', 0, .32, 0, 0, 0, 0, [1, 1, L / 2.35]));
  return carCache[key] = merge(p);
}

// ---------- shopping cart ----------
function cartParts(accent = '#e4261c') {
  const p = [], M = '#c9d0d6';
  // basket corners: [x, y, z]; the rear (+z) is wider and taller
  const T = [[-.29, 1.0, .42], [.29, 1.0, .42], [.23, .93, -.55], [-.23, .93, -.55]].map(a => V(...a));
  const B = [[-.24, .52, .36], [.24, .52, .36], [.19, .58, -.46], [-.19, .58, -.46]].map(a => V(...a));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, n = i % 2 ? 11 : 7;
    p.push(bar(T[i], T[j], .014, M, 5), bar(B[i], B[j], .011, M));
    for (let k = 0; k <= n; k++) p.push(bar(T[i].clone().lerp(T[j], k / n), B[i].clone().lerp(B[j], k / n), .0055, M, 3));
    for (let h = 1; h < 4; h++) p.push(bar(T[i].clone().lerp(B[i], h / 4), T[j].clone().lerp(B[j], h / 4), .0055, M, 3));
  }
  for (let k = 1; k < 7; k++) p.push(bar(B[0].clone().lerp(B[1], k / 7), B[3].clone().lerp(B[2], k / 7), .006, M, 3));
  // frame, foot rail, handle
  for (const s of [-1, 1]) {
    p.push(bar(V(s * .27, 1.02, .5), V(s * .25, .2, .4), .016, M, 5));
    p.push(bar(V(s * .25, .2, .44), V(s * .19, .2, -.46), .016, M, 5));
    p.push(bar(V(s * .19, .2, -.46), V(s * .2, .55, -.2), .014, M, 5));
    p.push(bar(V(s * .29, 1.0, .42), V(s * .27, 1.06, .53), .016, M, 5));
    p.push(part(box(.07, .09, .07), accent, s * .23, .93, -.55));
  }
  p.push(bar(V(-.27, .22, .46), V(.27, .22, .46), .02, M, 6));
  for (let k = -2; k <= 2; k++) p.push(bar(V(k * .08, .2, .42), V(k * .07, .2, -.46), .007, M, 3));
  p.push(bar(V(-.3, 1.06, .53), V(.3, 1.06, .53), .026, accent, 8));
  p.push(part(box(.44, .2, .015), accent, 0, .88, .37, -.2));
  p.push(part(box(.34, .13, .012), accent, 0, .78, -.53, .1));
  return p;
}
function wheelParts() {
  return [part(cyl(.065, .065, .035, 12), '#24262b', 0, .065, .03, 0, 0, Math.PI / 2), part(cyl(.03, .03, .04, 8), '#e8e8e8', 0, .065, .03, 0, 0, Math.PI / 2),
    part(box(.05, .1, .05), '#9aa3a8', 0, .15, .01)];
}
const WHEELS = [[-.19, -.44], [.19, -.44], [-.25, .38], [.25, .38]];
let strayGeo = {};
function strayCart(accent) {
  if (!strayGeo[accent]) {
    const p = cartParts(accent);
    for (const [x, z] of WHEELS) for (const w of wheelParts()) { w.g.translate(x, 0, z); p.push(w); }
    strayGeo[accent] = merge(p);
  }
  return mesh(strayGeo[accent], MAT.metal);
}

// ---------- groceries ----------
const GROCERY = [
  () => [part(box(.17, .24, .17), '#fdfdfb', 0, .12), part(box(.172, .08, .172), '#1f6fd0', 0, .1), part(box(.17, .07, .1), '#fdfdfb', 0, .27)],               // milk
  () => [part(box(.24, .34, .09), '#f2a413', 0, .17), part(box(.16, .12, .1), '#d9261c', 0, .22), part(cyl(.05, .05, .1, 10), '#fff3c9', 0, .1, 0, Math.PI / 2)], // cereal
  () => [part(sph(.16, 14), '#2f8f3a', 0, .16, 0, 0, 0, 0, [1.25, 1, 1]), part(sph(.162, 14), '#1a5c27', 0, .16, 0, 0, 0, 0, [.3, 1, 1]), part(sph(.162, 14), '#1a5c27', 0, .16, 0, 0, 0, 0, [.8, 1.0, .3])], // watermelon
  () => [0, 1, 2].map(i => part(new THREE.TorusGeometry(.14, .035, 6, 10, 2), '#ffd630', 0, .14, i * .055 - .055, .15 * (i - 1), 0, 3.7)),                         // bananas
  () => [part(cyl(.05, .05, .5, 9), '#c98a45', 0, .27, 0, .1, 0, .25), part(cyl(.075, .06, .34, 8), '#f1e3c4', -.02, .18, 0, .1, 0, .25)],                       // baguette
  () => [part(cyl(.07, .07, .2, 12), '#e0242c', 0, .1), part(cyl(.025, .07, .09, 12), '#e0242c', 0, .245), part(cyl(.027, .027, .04, 8), '#fff', 0, .3)],         // soda
  () => [[-.07, 0], [.07, 0], [0, .08], [0, -.07], [0, 0, 1]].map(([x, z, u]) => part(sph(.075, 9), '#ff8a1c', x, u ? .18 : .075, z)),                            // oranges
  () => [part(cyl(.09, .1, .22, 9), '#d99a2b', 0, .12), ...[0, 1, 2, 3, 4].map(i => part(new THREE.ConeGeometry(.035, .18, 4), '#2f9a45', Math.sin(i * 1.26) * .04, .3, Math.cos(i * 1.26) * .04, Math.cos(i * 1.26) * .5, 0, -Math.sin(i * 1.26) * .5))], // pineapple
].map(f => { let g; return () => g ||= merge(f()); });
let iceG;
const iceGeo = () => iceG ||= merge([part(box(.42, .5, .24), '#bfeaff', 0, .27), part(box(.43, .18, .25), '#1c6fe0', 0, .27), part(new THREE.ConeGeometry(.12, .16, 8), '#e8f8ff', 0, .58, 0, Math.PI)]);

// ---------- street furniture ----------
let coneG;
const coneGeo = () => coneG ||= merge([part(box(.42, .05, .42), '#e8501c', 0, .025), part(cyl(.035, .16, .62, 12), '#ff6a1f', 0, .35), part(cyl(.085, .115, .14, 12), '#fff', 0, .4)]);
let islandG;
const islandGeo = () => islandG ||= merge([part(box(1.5, .2, 3), '#cfcac0', 0, .1), part(box(1.2, .06, 2.7), '#6f9a4a', 0, .21),
  part(cyl(.32, .36, .9, 12), '#f2c21a', 0, .6), part(cyl(.07, .1, 7, 8), '#4d5359', 0, 4), part(box(1.6, .12, .3), '#4d5359', 0, 7.4), part(sph(.28, 8), '#4f8f3c', -.3, .4, 1), part(sph(.32, 8), '#5a9c45', .25, .4, -1)]);
let bumpG;
const bumpGeo = () => bumpG ||= merge(Array.from({ length: 12 }, (_, i) => part(cyl(.42, .42, 1.2, 14, 1), i % 2 ? '#f4c71d' : '#2a2c30', -6.6 + i * 1.2, -.29, 0, 0, 0, Math.PI / 2)));
let rampG;
const rampGeo = () => {
  if (rampG) return rampG;
  const s = extrude([[0, 0], [4, 1.1], [4, 0]], 2.6, .01), p = [part(s, '#c9954f')];
  for (let i = 0; i < 4; i++) p.push(part(box(2.3, .02, .28), i % 2 ? '#e4261c' : '#fff', 0, .3 + i * .22, -(1 + i * .8), .268));
  return rampG = merge(p);
};

// ---------- people ----------
const capsules = {};
const capsule = (r, l) => capsules[r + '/' + l] ||= new THREE.CapsuleGeometry(r, l, 5, 12); // l: joint to joint
const _d = V(0, 0, 0), _q = new THREE.Quaternion();
function seg(m, a, b, len) {
  _d.subVectors(b, a); const l = _d.length() || .001;
  m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, _d.divideScalar(l)); m.scale.y = l / len;
}
function knee(a, b, l1, l2, pole) { // two-bone IK; b is clamped to reach
  const d = b.clone().sub(a); let L = d.length();
  if (L > (l1 + l2) * .995) { L = (l1 + l2) * .995; d.setLength(L); b.copy(a).add(d); }
  d.normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, x).addScaledVector(p, h);
}
// Smooth body shapes: stacked ellipses [y, rx, rz, zOffset]; paint(y, z, x) may colour each vertex
function loft(rings, n = 18, paint, keep) {
  const pos = [], idx = [], N = rings.length;
  for (const [y, rx, rz, z = 0] of rings) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; pos.push(Math.sin(a) * rx, y, z + Math.cos(a) * rz); }
  const mid = (a, b, c) => [(pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3, (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3];
  const face = (a, b, c) => { if (!keep || keep(...mid(a, b, c))) idx.push(a, b, c); };
  for (let r = 0; r < N - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; face(a, a + 1, b + 1); face(a, b + 1, b); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const no = g.attributes.normal; // weld the seam
  for (let r = 0; r < N; r++) { const a = r * (n + 1), b = a + n, v = V(no.getX(a) + no.getX(b), no.getY(a) + no.getY(b), no.getZ(a) + no.getZ(b)).normalize(); no.setXYZ(a, v.x, v.y, v.z); no.setXYZ(b, v.x, v.y, v.z); }
  g = g.toNonIndexed();
  if (paint) { const q = g.attributes.position, c = [], k = new THREE.Color(); for (let i = 0; i < q.count; i++) { k.set(paint(q.getY(i), q.getZ(i), q.getX(i))); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
  return g;
}
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
// Limb from [t 0..1 from the near joint, radius], rounded at both ends, centred on its length (near joint at the bottom)
function limb(len, prof, c, extra = []) {
  const r0 = prof[0][1], r1 = prof.at(-1)[1], y = t => (t - .5) * len;
  const rings = [[y(0) - r0, .002, .002], [y(0) - r0 * .7, r0 * .7, r0 * .7], ...prof.map(([t, r]) => [y(t), r, r]), [y(1) + r1 * .7, r1 * .7, r1 * .7], [y(1) + r1, .002, .002]];
  return merge([part(loft(rings, 12), c), ...extra.map(([t, r, h, k]) => part(cyl(r, r, h, 12), k, 0, y(t), 0))]);
}
const HEAD = [[-.118, .012, .012, -.06], [-.112, .034, .03, -.056], [-.095, .05, .05, -.042], [-.062, .063, .076, -.018], [-.02, .072, .09, -.006], [.02, .076, .096, 0], [.055, .078, .099, .005], [.09, .071, .092, .008], [.115, .052, .07, .01], [.13, .026, .036, .012], [.134, .002, .002, .012]];
const bodyCache = {};
const cached = (k, f) => bodyCache[k] ||= f();
function headGeo(o) {
  const s = o.skin, dark = mix(s, '#5a1f14', .28), lip = mix(s, '#a0382f', .5), p = [];
  // face, with a blush on the cheeks and stubble along the jaw
  p.push(part(loft(HEAD, 26, (y, z, x) => {
    if (o.stubble && y < -.045 && z < .035) return mix(s, o.hair, .42);
    if (z < -.06 && Math.abs(x) > .03 && y > -.045 && y < 0) return mix(s, '#d8553f', .16);
    return s;
  }), s));
  p.push(part(loft([[-.195, .05, .046, .034], [-.16, .047, .05, .022], [-.07, .048, .052, .012]], 14), s));
  // nose: bridge, tip, nostrils
  p.push(part(sph(.014, 8), s, 0, .004, -.1, .28, 0, 0, [.8, 2.2, 1]), part(sph(.0165, 10), s, 0, -.024, -.112), part(sph(.011, 8), s, -.013, -.027, -.102), part(sph(.011, 8), s, .013, -.027, -.102));
  p.push(part(sph(.022, 10), lip, 0, -.062, -.0845, 0, 0, 0, [1.15, .26, .5]), part(sph(.02, 10), lip, 0, -.071, -.083, 0, 0, 0, [1.0, .34, .5]), ...[-1, 1].map(e => part(box(.026, .0028, .006), mix(lip, '#2a0d0a', .6), e * .0115, -.0655, -.0915, 0, e * -.25, e * .24)));
  for (const e of [-1, 1]) {
    p.push(part(sph(.0155, 12), '#fbf8f2', e * .031, .02, -.083, 0, 0, 0, [1.15, .8, .8]), part(sph(.0082, 10), o.eyes || '#4b3421', e * .0305, .0195, -.0935, 0, 0, 0, [1, 1, .5]), part(sph(.0042, 8), '#0c0c0e', e * .0305, .0195, -.0972, 0, 0, 0, [1, 1, .4]), part(sph(.0016, 6), '#fff', e * .0305 + .003, .0225, -.0985));
    p.push(part(new THREE.SphereGeometry(.0172, 12, 6, 0, 6.3, 0, 1.25), dark, e * .031, .0205, -.0825, -.22, 0, 0, [1.16, .86, .84])); // upper lid
    p.push(part(box(.034, .0065, .01), o.hair, e * .033, .0445, -.0915, 0, e * .28, e * -.1));
    p.push(part(sph(.026, 10), s, e * .078, -.002, .012, 0, e * .35, 0, [.35, 1.15, .75]), part(sph(.014, 8), dark, e * .084, -.002, .008, 0, e * .35, 0, [.3, 1.1, .7]));
  }
  // hair follows the skull; the hairline drops from brow to nape
  const grow = (k, up) => HEAD.map(([y, a, b, z], i) => [y * 1.02 + up, a * k + (i % 2) * .0025, b * k + (i % 2) * .002, z + .004]);
  const line = (x, y, z) => y > (z < -.05 ? .072 : z < .015 ? .03 : -.085);
  p.push(part(loft(grow(1.09, .004), 26, null, line), o.hair));
  if (o.cap) { // baseball cap, worn backwards
    p.push(part(loft([[.045, .0915, .1125, .008], ...HEAD.filter(r => r[0] > .05).map(([y, a, b, z]) => [y * 1.05 + .012, a * 1.17, b * 1.14, z + .003])], 26), o.cap));
    p.push(part(cyl(.088, .088, .009, 18), mix(o.cap, '#000', .25), 0, .062, .098, .22, 0, 0, [.95, 1, 1.05]), part(sph(.009, 6), o.cap, 0, .155, .014));
    p.push(part(loft([[.046, .0925, .1135, .008], [.062, .093, .114, .008]], 26), mix(o.cap, '#000', .2)));
  } else if (o.bun) p.push(part(sph(.048, 12), o.hair, 0, .105, .098));
  else if (o.long) p.push(part(loft([[-.23, .05, .02, .075], [-.19, .085, .035, .068], [-.08, .092, .05, .06], [.03, .088, .06, .045]], 16), o.hair));
  else p.push(part(sph(.05, 10), o.hair, .012, .105, -.05, .3, 0, -.25, [1.35, .6, 1])); // swept fringe
  return merge(p);
}
function torsoGeo(o) { // y runs from hips (-.21) to shoulders (+.21)
  const c = o.shirt, d = mix(c, '#000', .16), p = [];
  p.push(part(loft([[-.3, .16, .125], [-.297, .176, .139, .003], [-.25, .179, .141, .003], [-.18, .168, .13, .002], [-.08, .154, .116, -.002], [.04, .163, .119, -.004], [.13, .176, .118, -.002], [.18, .172, .108, .002], [.215, .14, .09, .01], [.25, .085, .07, .018], [.265, .062, .062, .022]], 24, y => y < -.245 ? d : c), c));
  if (o.hood) {
    p.push(part(new THREE.TorusGeometry(.082, .032, 8, 20), d, 0, .245, .03, Math.PI / 2 - .35, 0, 0, [1.1, 1, 1]), part(sph(.095, 14), c, 0, .16, .115, .25, 0, 0, [1.3, .95, .45]), part(sph(.07, 12), d, 0, .235, .1, .5, 0, 0, [1.1, .5, .6]));
    p.push(part(box(.2, .1, .03), d, 0, -.17, -.112, .04), part(box(.16, .012, .034), c, 0, -.12, -.112, .04));
    for (const e of [-1, 1]) p.push(part(cyl(.0045, .0045, .13, 6), '#fff', e * .035, .14, -.118, .06, 0, e * .05), part(cyl(.006, .006, .02, 6), '#d8d8d8', e * .032, .07, -.12));
  } else p.push(part(new THREE.TorusGeometry(.064, .011, 6, 18), d, 0, .255, .02, Math.PI / 2 - .2));
  if (o.vest) {
    const fluo = y => (y > -.12 && y < -.075) || (y > .0 && y < .045) ? '#eef3d2' : '#ff7a18';
    p.push(part(loft([[-.27, .184, .146, .003], [-.18, .174, .136, .002], [-.121, .164, .128], [-.119, .164, .128], [-.076, .163, .126], [-.074, .163, .126], [-.001, .168, .128], [.001, .168, .128], [.044, .172, .129], [.046, .173, .129], [.14, .184, .127], [.19, .176, .115, .002]], 24, fluo), 0));
  }
  return merge(p);
}
function pelvisGeo(o) {
  const d = mix(o.pants, '#000', .22), p = [part(loft([[-.17, .06, .06], [-.145, .125, .1], [-.09, .155, .118, .006], [-.02, .152, .114, .004], [.05, .135, .1]], 22), o.pants)];
  for (const e of [-1, 1]) p.push(part(box(.075, .085, .01), d, e * .07, -.115, .117, -.06), part(box(.076, .008, .012), mix(o.pants, '#fff', .25), e * .07, -.076, .122));
  return merge(p);
}
function shoeGeo(c) { // rounded trainer, toe at -z, ankle above the origin
  const lay = r => part(loft(r, 16).rotateX(-Math.PI / 2), 0), p = [];
  const up = lay([[-.082, .01, .02], [-.078, .036, .04], [-.04, .043, .05], [.03, .046, .044], [.1, .05, .032, -.006], [.15, .043, .024, -.01], [.176, .02, .013, -.014], [.18, .002, .002, -.014]]); up.c = c; p.push(up);
  const so = lay([[-.09, .012, .013, -.036], [-.085, .043, .017, -.036], [.02, .046, .015, -.037], [.11, .056, .015, -.037], [.165, .044, .015, -.036], [.19, .012, .012, -.034]]); so.c = '#fbfaf5'; p.push(so);
  p.push(part(cyl(.046, .05, .05, 12), mix(c, '#000', .2), 0, .035, .035));
  for (let i = 0; i < 3; i++) p.push(part(box(.05, .007, .01), '#fff', 0, .043 - i * .008, -.03 - i * .026, -.3));
  return merge(p);
}
function handGeo(s, side) { // relaxed grip around a bar that runs along x
  const p = [part(sph(.036, 12), s, 0, .012, .022, .3, 0, 0, [1.12, .62, 1.05])], d = mix(s, '#5a1f14', .1);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .0185, r = i === 3 ? .0085 : .0098; p.push(bar(V(x, .02, -.004), V(x, .008, -.032), r, s, 7), bar(V(x, .008, -.032), V(x, -.022, -.03), r * .95, d, 7), part(sph(r, 7), s, x, .008, -.032), part(sph(r, 7), s, x, .02, -.004), part(sph(r * .95, 7), d, x, -.022, -.03)); }
  p.push(bar(V(-side * .03, .006, .02), V(-side * .036, -.02, -.006), .0105, s, 7), part(sph(.0105, 7), s, -side * .036, -.02, -.006));
  return merge(p);
}
const WRIST = V(0, .35, .94).normalize(), _back = V(0, 0, 0);
function makePerson(o) {
  const g = new THREE.Group(), add = geo => { const m = mesh(geo, MAT.matte); g.add(m); return m; };
  const k2 = (n, ...a) => n + a.join(), cuff = mix(o.shirt, '#000', .16), hem = mix(o.pants, '#fff', .16);
  const torso = add(cached(k2('t', o.shirt, o.hood, o.vest), () => torsoGeo(o))), pelvis = add(cached(k2('p', o.pants), () => pelvisGeo(o)));
  const head = add(cached(k2('h', o.skin, o.hair, o.cap, o.bun, o.long, o.stubble, o.eyes), () => headGeo(o))); head.scale.setScalar(1.14);
  const pair = f => [-1, 1].map(s => add(f(s)));
  const uA = pair(() => cached(k2('ua', o.shirt), () => limb(.28, [[0, .062], [.3, .06], [.65, .052], [1, .047]], o.shirt)));
  const lA = pair(() => cached(k2('la', o.sleeves, o.sleeves ? o.shirt : o.skin), () => o.sleeves ? limb(.25, [[0, .047], [.25, .05], [.6, .044], [.86, .04], [1, .026]], o.shirt, [[.9, .038, .05, cuff]]) : limb(.25, [[0, .041], [.25, .043], [.65, .033], [1, .025]], o.skin)));
  const uL = pair(() => cached(k2('ul', o.pants), () => limb(.44, [[0, .08], [.25, .083], [.6, .073], [.9, .061], [1, .06]], o.pants)));
  const lL = pair(() => cached(k2('ll', o.pants), () => limb(.43, [[0, .06], [.25, .064], [.55, .057], [.82, .05], [1, .046]], o.pants, [[.9, .056, .05, hem]])));
  const hands = pair(s => cached(k2('hd', o.skin, s), () => handGeo(o.skin, s))), shoes = pair(() => cached(k2('s', o.shoe || '#f0efe9'), () => shoeGeo(o.shoe || '#f0efe9')));
  if (o.bag) g.bag = add(cached('bag', () => merge([part(box(.26, .32, .16), '#d9a866', 0, -.24), part(sph(.07, 8), '#4fa03c', .05, -.06), part(cyl(.03, .03, .2, 6), '#d8a050', -.05, -.05)])));
  const kp = V(0, .1, -1), ep = V(0, -.6, .8); g.turn = 0; g.joints = {};
  g.pose = (hip, chest, h, f, look = 0) => { // h, f: [left, right] targets
    seg(torso, hip, chest, .42); pelvis.position.copy(hip);
    const dir = chest.clone().sub(hip).normalize(); pelvis.rotation.set(Math.atan2(dir.z, dir.y) * .5, 0, 0);
    head.position.copy(chest).addScaledVector(dir, .13).add(V(0, .105, -.025)); head.rotation.set(look, g.turn, 0, 'YXZ'); g.joints.head = head.position.clone();
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, sh = chest.clone().add(V(s * .165, -.03, .005)), hj = hip.clone().add(V(s * .08, -.05, 0));
      ep.x = s * .75;
      const e = knee(sh, h[i], .28, .275, ep); seg(uA[i], sh, e, .28);
      _back.subVectors(e, h[i]).normalize(); seg(lA[i], e, h[i].clone().addScaledVector(_back, .03), .25);
      hands[i].position.copy(h[i]); hands[i].quaternion.setFromUnitVectors(WRIST, _back); if (g.grip) hands[i].quaternion.slerp(_q.identity(), .65);
      const k = knee(hj, f[i], .44, .43, kp); seg(uL[i], hj, k, .44); seg(lL[i], k, f[i], .43);
      shoes[i].position.copy(f[i]).add(V(0, -.012, -.01)); shoes[i].rotation.set(f[i].r || 0, 0, 0);
      const c = i ? 'R' : 'L'; Object.assign(g.joints, { ['s' + c]: sh, ['e' + c]: e, ['h' + c]: h[i].clone(), ['j' + c]: hj, ['k' + c]: k, ['f' + c]: f[i].clone() });
    }
    if (g.bag) g.bag.position.copy(hands[1].position);
  };
  // Pose straight from ragdoll joints (the person must sit at the scene root, unrotated)
  const bx = V(0, 0, 0), by = V(0, 0, 0), bz = V(0, 0, 0), bm = new THREE.Matrix4(), aim = (q, up, right) => { by.copy(up).normalize(); bz.crossVectors(right, by).normalize(); bx.crossVectors(by, bz); q.setFromRotationMatrix(bm.makeBasis(bx, by, bz)); };
  g.limp = p => {
    const top = p.sL.clone().add(p.sR).multiplyScalar(.5), low = p.jL.clone().add(p.jR).multiplyScalar(.5), up = top.clone().sub(low).normalize(), right = p.sR.clone().sub(p.sL);
    torso.position.copy(top).add(low).multiplyScalar(.5).addScaledVector(up, .04); torso.scale.y = 1; aim(torso.quaternion, up, right);
    pelvis.position.copy(low).addScaledVector(up, .05); aim(pelvis.quaternion, up, p.jR.clone().sub(p.jL));
    head.position.copy(p.head); aim(head.quaternion, p.head.clone().sub(top), right);
    ['L', 'R'].forEach((c, i) => {
      const e = p['e' + c], h = p['h' + c], k = p['k' + c], f = p['f' + c];
      seg(uA[i], p['s' + c], e, .28); _back.subVectors(e, h).normalize(); seg(lA[i], e, h.clone().addScaledVector(_back, .03), .25);
      hands[i].position.copy(h); hands[i].quaternion.setFromUnitVectors(WRIST, _back);
      seg(uL[i], p['j' + c], k, .44); seg(lL[i], k, f, .43); shoes[i].position.copy(f); aim(shoes[i].quaternion, k.clone().sub(f), right);
    });
  };
  g.walk = (t, amp = 1) => {
    const s = Math.sin(t), c = Math.cos(t), y = .93 + Math.abs(c) * .02;
    g.pose(V(0, y, 0), V(0, y + .45, -.02), [V(-.24, .95, s * .24 * amp), V(.24, .95, o.bag ? 0 : -s * .24 * amp)],
      [V(-.1, .07 + Math.max(0, c) * .1 * amp, -s * .3 * amp), V(.1, .07 + Math.max(0, -c) * .1 * amp, s * .3 * amp)]);
  };
  g.panic = t => g.pose(V(0, .9, 0), V(0, 1.35, .05), [V(-.35, 1.85 + Math.sin(t * 25) * .06, -.1), V(.35, 1.85 + Math.cos(t * 25) * .06, -.1)], [V(-.17, .07, 0), V(.17, .07, 0)]);
  g.flail = t => g.pose(V(0, .9, 0), V(0, 1.33, 0), [V(-.45, 1.4 + Math.sin(t * 13) * .4, -.1), V(.45, 1.4 - Math.sin(t * 15) * .4, -.1)],
    [V(-.25, .2 + Math.sin(t * 11) * .15, .3), V(.25, .2, -.3 + Math.sin(t * 12) * .2)]);
  return g;
}
const SKIN = ['#f0c8a4', '#c98e62', '#8a5a3a', '#5d3a26', '#e3b188'], HAIR = ['#2a1c14', '#6b4423', '#c9c4bb', '#141418', '#b5632a'];
const randomPerson = () => makePerson({ shirt: pick(['#3d7fd6', '#d64b7a', '#3aa58a', '#f0ede4', '#8457b8', '#e58a2e']), pants: pick(['#2b3a55', '#5a5148', '#1f2226', '#8a7a5e']), skin: pick(SKIN), hair: pick(HAIR), ...pick([{ bun: 1 }, { long: 1 }, {}, {}, { stubble: 1 }]), hood: Math.random() < .25, sleeves: Math.random() < .5, bag: Math.random() < .7 });

// ---------- lot chunks: 40 m of parked cars, paint and trees, baked to one mesh ----------
const CHUNK = 40, STALL = 2.86, ROWS = [10.35, 15.6, 31, 36.2];
function treeParts(x, z, s = 1) {
  const c = pick(['#4c9a3f', '#5dab45', '#3f8a45']);
  return [part(cyl(.1 * s, .15 * s, 1.8 * s, 7), '#6d4c33', x, .9 * s, z), part(new THREE.IcosahedronGeometry(1.15 * s, 1), c, x, 2.7 * s, z), part(new THREE.IcosahedronGeometry(.85 * s, 1), c, x + .6 * s, 2.2 * s, z + .3 * s), part(new THREE.IcosahedronGeometry(.8 * s, 1), c, x - .5 * s, 3.3 * s, z - .2 * s)];
}
function bakeChunk(cross) {
  const cars = [], flat = [], misc = [], gaps = [], paint = '#eceae0';
  const line = (x, z, w, d, c = paint) => flat.push(part(new THREE.PlaneGeometry(w, d), c, x, .02, z, -Math.PI / 2));
  const free = z => cross && Math.abs(z + CHUNK / 2) < 7.6;
  for (const s of [-1, 1]) {
    ROWS.forEach((rx, r) => {
      for (let i = 0; i < 14; i++) {
        const z = -(i + .5) * STALL, x = s * rx;
        if (!free(z - STALL / 2 + .2) && !free(z + STALL / 2 - .2)) line(x, -i * STALL, 5, .11);
        if (free(z - 1.3) || free(z + 1.3)) continue;
        const front = r === 0;
        if (Math.random() < (front ? .24 : .3)) { if (front) gaps.push({ s, z }); continue; }
        const type = pick(['sedan', 'sedan', 'hatch', 'suv', 'suv', 'pickup', 'van']);
        const g = carGeo(type, pick(PAINT));
        const flip = Math.random() < .25 ? Math.PI : 0;
        cars.push(part(g, 0, x + rnd(-.12, .12), 0, z + rnd(-.12, .12), 0, (r % 2 ? 1 : -1) * s * Math.PI / 2 + flip + rnd(-.03, .03)));
      }
    });
    for (const x of [13, 33.6]) {
      line(s * x, cross ? -6 : -20, .11, cross ? 12 : 40);
      if (cross) line(s * x, -34, .11, 12);
    }
    // painted arrow, lane dashes
    if (!cross) { const z = -20; line(s * 3.6, z, .22, 2.4); flat.push(part(new THREE.CircleGeometry(.8, 3), paint, s * 3.6, .021, z - s * 1.4, -Math.PI / 2, 0, s * Math.PI / 2)); }
    else for (let k = 0; k < 7; k++) line(s * 1.05 * (k + .5), s > 0 ? -29.5 : -10.5, .6, 2.6);
    // lamp posts and planted islands
    misc.push(part(cyl(.06, .09, 7.5, 7), '#565c63', s * 13, 3.75, -.2), part(box(2.6, .12, .28), '#565c63', s * 13, 7.5, -.2), part(cyl(.3, .32, .7, 10), '#d8d3c6', s * 13, .35, -.2));
    for (const e of [-1, 1]) misc.push(part(box(.6, .1, .26), '#fff4cf', s * 13 + e * 1.05, 7.42, -.2));
    if (cross) for (const z of [-10.9, -29.1]) {
      misc.push(part(box(9.6, .18, 1.7), '#cfcac0', s * 13, .09, z), part(box(9.2, .06, 1.3), '#7aa653', s * 13, .19, z));
      misc.push(...treeParts(s * 10.5, z, rnd(.75, 1)), ...treeParts(s * 15.6, z, rnd(.8, 1.1)));
    }
  }
  return { cross, gaps, cars: merge(cars), misc: merge(misc), flat: merge(flat) };
}

// ---------- canvas textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const signTex = (text, bg, fg, w = 512, h = 128) => canvasTex(w, h, (x) => {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = h * .72; do { x.font = `${s}px "Bowlby One", Impact, sans-serif`; s -= 2; } while (x.measureText(text).width > w * .92);
  x.fillText(text, w / 2, h * .54);
});
const asphalt = () => canvasTex(512, 512, (x) => {
  x.fillStyle = '#5d6066'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = 70 + Math.random() * 60 | 0; x.fillStyle = `rgba(${v},${v + 2},${v + 8},.5)`; x.fillRect(rnd(512), rnd(512), rnd(1, 2.6), rnd(1, 2.6)); }
  for (let i = 0; i < 4; i++) { const a = rnd(90, 420), b = rnd(90, 420), r = rnd(20, 60), g = x.createRadialGradient(a, b, 2, a, b, r); g.addColorStop(0, 'rgba(30,30,36,.14)'); g.addColorStop(1, 'rgba(30,30,36,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }
  x.strokeStyle = 'rgba(35,36,42,.55)'; x.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) { let a = rnd(512), b = rnd(512); x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 9; k++) x.lineTo(a += rnd(-26, 26), b += rnd(8, 26)); x.stroke(); }
}, true);

const SHOPS = [['Taco Shed', '#e4572e', '#fff'], ['Mattress Barn', '#1d4fa3', '#ffd21f'], ['Nails', '#d84b8c', '#fff'], ['Discount Shoes', '#ffd21f', '#1c1c1c'], ['Pet Pantry', '#2b8a5b', '#fff'], ['Laundry', '#fff', '#1d6fc0'], ['Donuts', '#ff8fb5', '#6b2a1a'], ['Vacuum Repair', '#2b2d33', '#fff']];
function makeStrip(i) { // a run of shops, 40 m long, facing +x
  const g = new THREE.Group(), p = [];
  for (let k = 0; k < 3; k++) {
    const z = -(k + .5) * 13.33, h = rnd(5.4, 7.6), wall = pick(['#e6d3b3', '#d8bfa0', '#c98f6d', '#e9e2d4', '#b7c4c4']);
    p.push(part(box(9, h, 13.3), wall, -4.5, h / 2, z), part(box(.3, .4, 13.5), '#fff', 0, h, z), part(box(.1, 2.5, 11), '#26394a', .06, 1.5, z), part(box(1.8, .15, 12), SHOPS[(i * 3 + k) % 8][1], .9, 3.2, z, 0, 0, -.25));
    const [n, bg, fg] = SHOPS[(i * 3 + k) % 8], s = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.5), new THREE.MeshStandardMaterial({ map: signTex(n, bg, fg, 512, 100), emissive: '#fff', emissiveIntensity: .12, roughness: .8 }));
    s.material.emissiveMap = s.material.map; s.position.set(.2, 4.5, z); s.rotation.y = Math.PI / 2; g.add(s);
  }
  g.add(mesh(merge(p), MAT.matte, false));
  return g;
}
