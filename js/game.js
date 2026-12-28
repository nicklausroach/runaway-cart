{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const AISLE = 7.0, GATE = 400, G = 16, SLOTS = 10;

// ---------- renderer, sky, light ----------
let R;
try { R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('msg').textContent = 'This game needs WebGL, which this browser has turned off.'; throw e; }
let ratio = Math.min(devicePixelRatio || 1, 2);
R.setPixelRatio(ratio); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
document.body.prepend(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .2, 520);
scene.fog = new THREE.Fog('#cfe9f5', 70, 215);

const THEMES = [
  { name: 'High noon', top: '#2584dd', hor: '#cdeaf6', sun: '#fff1d2', si: 3.4, sky: '#cfe6ff', gnd: '#8d8577', hi: 1.5, dir: [.55, .9, .35], lamp: 0, cloud: '#ffffff' },
  { name: 'Golden hour', top: '#5a77c4', hor: '#ffc583', sun: '#ffa95c', si: 3.4, sky: '#e8c9d8', gnd: '#a5745a', hi: 1.25, dir: [-.8, .5, .25], lamp: .15, cloud: '#ffd9b8' },
  { name: 'Late night', top: '#0c1440', hor: '#47407f', sun: '#a9bcff', si: 1.5, sky: '#7d8ae0', gnd: '#3c3560', hi: 1.25, dir: [.4, .9, .4], lamp: 1, cloud: '#4a4a86' },
  { name: 'Early bird', top: '#5f9bd6', hor: '#ffd3c4', sun: '#ffd0b0', si: 2.7, sky: '#dfe2ff', gnd: '#9b8a88', hi: 1.45, dir: [.8, .55, .1], lamp: .1, cloud: '#fff0ea' },
].map(t => ({ ...t, ...Object.fromEntries(['top', 'hor', 'sun', 'sky', 'gnd', 'cloud'].map(k => [k, new THREE.Color(t[k])])), dir: V(...t.dir).normalize() }));
const cur = { ...THEMES[0] }; for (const k of ['top', 'hor', 'sun', 'sky', 'gnd', 'cloud']) cur[k] = cur[k].clone(); cur.dir = cur.dir.clone();
cur.dir.set(.62, .62, -.6).normalize(); // title screen: light the storefront
let theme = 0;
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: cur.top }, hor: { value: cur.hor }, sun: { value: cur.sun }, dir: { value: cur.dir }, night: { value: 0 } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,dir;uniform float night;
  void main(){vec3 n=normalize(d);float h=clamp(n.y*2.1,0.,1.);vec3 c=mix(hor,top,pow(h,.7));
  vec3 s=normalize(vec3(dir.x*.75,.26,-1.));float a=dot(n,s);c+=sun*(smoothstep(.9975,.9985,a)*.9+pow(max(a,0.),40.)*.28);
  vec3 q=floor(n*150.);float r=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);c+=night*step(.9985,r)*smoothstep(.1,.4,n.y);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(460, 32, 18), skyMat); sky.frustumCulled = false; scene.add(sky);
const hemi = new THREE.HemisphereLight('#fff', '#888', 1.5), sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 40, bottom: -18, near: 1, far: 130 });
scene.add(hemi, sun, sun.target);
{ // soft reflections for paint and chrome
  const s = new THREE.Scene(), m = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }), g = new THREE.SphereGeometry(10, 24, 16), c = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, k = y > 0 ? new THREE.Color('#e9f5ff').lerp(new THREE.Color('#4f97dc'), y) : new THREE.Color('#6b6a68'); c.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, m));
  const pm = new THREE.PMREMGenerator(R), env = pm.fromScene(s, .02).texture; MAT.car.envMap = MAT.metal.envMap = env; pm.dispose();
}
const clouds = new THREE.Group(), cloudMat = new THREE.MeshBasicMaterial({ color: cur.cloud, fog: false }); cloudMat.color = cur.cloud;
for (let i = 0; i < 11; i++) {
  const p = []; for (let k = 0; k < 5; k++) p.push(part(sph(1, 10), '#fff', (k - 2) * 9 + rnd(-3, 3), rnd(0, 4), 0, 0, 0, 0, [rnd(8, 13), rnd(3, 6), 5]));
  const m = new THREE.Mesh(merge(p), cloudMat); m.position.set((i - 5) * 62 + rnd(-20, 20), rnd(75, 150), -400 + Math.abs(i - 5) * 24); clouds.add(m);
}
scene.add(clouds);
const hillMat = new THREE.MeshBasicMaterial({ fog: false }), hills = new THREE.Mesh(merge(Array.from({ length: 16 }, (_, i) => part(sph(1, 14), '#fff', (i - 7.5) * 52, -6, -330 + Math.abs(i - 7.5) * 14, 0, 0, 0, [rnd(45, 70), rnd(20, 44), 12]))), hillMat);
scene.add(hills);

// ---------- ground and chunks ----------
const tarTex = asphalt(); tarTex.repeat.set(50, 60);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 600), new THREE.MeshStandardMaterial({ map: tarTex, roughness: .95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const flatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const glowTex = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,220,150,.9)'); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const beamTex = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 128, 4, 64, 128, 124); g.addColorStop(0, 'rgba(255,244,205,1)'); g.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(44, 128); x.lineTo(4, 0); x.lineTo(124, 0); x.lineTo(84, 128); x.fill(); });
const add = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o });
const poolMat = add({ map: glowTex }), beamMat = add({ map: beamTex }), bulbMat = add({ map: glowTex, side: THREE.DoubleSide });
const poolGeo = new THREE.PlaneGeometry(21, 21).rotateX(-Math.PI / 2), beamGeo = new THREE.PlaneGeometry(5, 11).rotateX(-Math.PI / 2), bulbGeo = new THREE.PlaneGeometry(2.6, 2.6);

const BAKED = [...Array.from({ length: 4 }, () => bakeChunk(false)), ...Array.from({ length: 2 }, () => bakeChunk(true))];
const STRIPS = Array.from({ length: 4 }, (_, i) => makeStrip(i));
const chunks = new Map();
const isCross = i => i >= 2 && i % 3 === 2;
function addChunk(i) {
  const b = isCross(i) ? BAKED[4 + (i / 3 | 0) % 2] : BAKED[i % 4], g = new THREE.Group();
  const fl = new THREE.Mesh(b.flat, flatMat); fl.receiveShadow = true;
  g.add(mesh(b.cars, MAT.car), mesh(b.misc), fl);
  for (const s of [-1, 1]) {
    const pool = new THREE.Mesh(poolGeo, poolMat); pool.position.set(s * 12, .04, -.2); g.add(pool);
    for (const e of [-1, 1]) { const u = new THREE.Mesh(bulbGeo, bulbMat); u.position.set(s * 13 + e * 1.05, 7.3, .1); g.add(u); }
    const st = STRIPS[(i + (s > 0 ? 2 : 0)) % 4].clone(); st.position.x = s * 47; if (s > 0) { st.rotation.y = Math.PI; st.position.z = -CHUNK; } g.add(st);
  }
  g.position.z = -i * CHUNK; scene.add(g); chunks.set(i, { g, b });
}
// the store you roll out of
const store = new THREE.Group();
{
  const E = -4; // entrance offset
  const p = [part(box(60, 9, 12), '#efe4cf', 0, 4.5, 19), part(box(60.4, 2.6, .5), '#1c5fc4', 0, 7.2, 12.9), part(box(16, 11.6, 13), '#1c5fc4', E, 5.8, 18.6), part(box(12, 4.4, .3), '#22384c', E, 2.2, 12.05), part(box(14, .35, 3.4), '#ffd21f', E, 4.7, 10.8)];
  for (const s of [-1, 1]) { p.push(part(box(s < 0 ? 14 : 22, 3.6, .3), '#2d4a60', s < 0 ? -21.5 : 16, 2.4, 12.9), part(cyl(.2, .2, 4.6, 10), '#fff', E + s * 6.4, 2.3, 9.4)); for (let k = 0; k < 6; k++) p.push(part(box(.16, 3.6, .1), '#fff', s < 0 ? -28 + k * 2.6 : 6 + k * 4, 2.4, 12.7)); }
  for (const x of [-3, 0, 3]) p.push(part(box(.14, 4.4, .1), '#fff', E + x, 2.2, 11.85));
  store.add(mesh(merge(p)));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 3.6), new THREE.MeshStandardMaterial({ roughness: .7 })); s.position.set(E, 8.6, 12.05); s.rotation.y = Math.PI; store.add(s); store.sign = s;
  const offers = [['2 for 1', '#ffd21f', '#e4261c'], ['Fresh corn', '#fff', '#1c7a3e'], ['Ice cream', '#ff8fb5', '#5b1b33'], ['Big melons', '#1c7a3e', '#fff']]; store.offers = [];
  offers.forEach(([t, b, f], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2), new THREE.MeshStandardMaterial({ roughness: .7 })); m.position.set([-24, -17.6, 8, 18][i], 2.5, 12.6); m.rotation.y = Math.PI; store.add(m); store.offers.push([m, t, b, f]); });
  for (let k = 0; k < 7; k++) { const c = strayCart('#e4261c'); c.position.set(-14.5, 0, 9.6 - k * .34); store.add(c); }
}
scene.add(store);

// ---------- the rider and the cart ----------
const hero = new THREE.Group(), cart = new THREE.Group(); scene.add(hero); hero.add(cart);
cart.add(mesh(merge(cartParts()), MAT.metal));
const wheels = WHEELS.map(([x, z]) => { const w = mesh(merge(wheelParts()), MAT.matte); w.position.set(x, 0, z); cart.add(w); return w; });
const rider = makePerson({ shirt: '#f7b81c', hood: 1, sleeves: true, pants: '#35507f', skin: '#dda47c', hair: '#4a2a18', eyes: '#3f6b7a', stubble: 1, cap: '#e4261c', shoe: '#e4261c' }); hero.add(rider);
const SLOT = Array.from({ length: SLOTS }, (_, i) => ({ p: V([-.13, .12, 0, -.13, .12, 0, -.1, .12, -.02, .03][i], i < 5 ? .6 : i < 8 ? .76 : .9, [.2, .16, -.02, -.24, -.28, .2, -.06, -.12, -.3, .08][i]), r: rnd(-.6, .6) }));
const stock = SLOT.map((s, i) => { const m = mesh(GROCERY[(i * 3 + 1) % 8](), MAT.matte); m.position.copy(s.p); m.rotation.set(rnd(-.2, .2), s.r, rnd(-.2, .2)); m.scale.setScalar(1.05); cart.add(m); return m; });
// the very long receipt trailing behind
const RN = 26, ribGeo = new THREE.PlaneGeometry(.15, 1, 1, RN);
const ribTex = canvasTex(64, 1024, (x, w, h) => { x.fillStyle = '#fffef8'; x.fillRect(0, 0, w, h); x.fillStyle = '#44464d'; for (let y = 10; y < h; y += 13) { x.fillRect(6, y, rnd(14, 34), 4); x.fillRect(46, y, 12, 4); } });
const ribbon = new THREE.Mesh(ribGeo, new THREE.MeshStandardMaterial({ map: ribTex, side: THREE.DoubleSide, roughness: .9 })); ribbon.castShadow = true; ribbon.frustumCulled = false; scene.add(ribbon);
function drawRibbon(t) {
  const p = ribGeo.attributes.position, len = Math.min(4.2, 1.1 + S.cents / 2500), sp = clamp(P.v / 14, .12, 1.2);
  for (let i = 0; i <= RN; i++) {
    const k = i / RN, a = t * (5 + sp * 7) - k * 9, fl = k * (1.25 - Math.min(1, sp)) * 1.4;
    const x = P.x + .33 - P.vx * k * len * .06 + Math.sin(a) * .16 * k, y = Math.max(.05, P.y + 1.02 - fl + Math.sin(a * 1.3 + 1) * .13 * k), z = P.z + .5 + k * len * Math.min(1, sp + .1);
    p.setXYZ(i * 2, x - .06, y + Math.sin(a) * .04, z); p.setXYZ(i * 2 + 1, x + .07, y - Math.sin(a) * .04, z);
  }
  p.needsUpdate = true; ribGeo.computeVertexNormals();
}

// ---------- confetti, dust, sparks and spilled food ----------
const BN = 160, bits = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .8 }), BN), bit = Array.from({ length: BN }, () => ({ l: 0, p: V(0, -9, 0), v: V(0, 0, 0), s: 0 })); let bi = 0;
bits.frustumCulled = false; scene.add(bits); const _m = new THREE.Matrix4(), _c = new THREE.Color(), _e = new THREE.Euler();
function burst(x, y, z, n, cols, sp = 3, s = .08, up = 3, life = .8) {
  for (let i = 0; i < n; i++) { const b = bit[bi]; b.p.set(x, y, z); b.v.set(rnd(-sp, sp), rnd(.2, 1) * up, rnd(-sp, sp) - P.v * .4); b.l = b.m = life * rnd(.6, 1.2); b.s = s * rnd(.6, 1.4); bits.setColorAt(bi, _c.set(pick(cols))); bi = (bi + 1) % BN; }
  bits.instanceColor.needsUpdate = true;
}
const debris = [];
function spill(n) {
  for (let i = 0; i < n; i++) {
    const m = mesh(GROCERY[rnd(8) | 0](), MAT.matte); m.position.set(P.x + rnd(-.2, .2), P.y + 1, P.z - .2); scene.add(m);
    debris.push({ m, v: V(rnd(-4, 4), rnd(3, 7), -Math.abs(P.v) * rnd(.5, 1.1) - 2), w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)) });
  }
}

// ---------- state ----------
const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, v: 0, st: 0, yaw: 0, roll: 0, phase: 0, slick: 0, inv: 0, items: 6, air: 0, stun: 0 };
const S = { mode: 'title', t: 0, time: 40, cents: 0, lvl: 0, combo: 0, ct: 0, next: 60, gate: GATE, shake: 0, end: 0, best: 0, n: {}, mute: false };
try { S.best = +localStorage.getItem('runaway-cart-best') || 0; S.mute = localStorage.getItem('runaway-cart-mute') === '1'; } catch (e) { }
const In = { l: 0, r: 0, k: 0, b: 0, tx: 0, tk: 0, tb: 0, px: 0, pk: 0, pb: 0 };
let obs = [];
const money = c => '$' + (c / 100).toFixed(2);

const pops = $('pops');
function say(t, cls = '') { const d = document.createElement('div'); d.textContent = t; d.className = cls; pops.append(d); while (pops.children.length > 3) pops.firstChild.remove(); setTimeout(() => d.remove(), cls === 'gate' ? 2200 : 1150); }
const earn = (k, c) => { S.cents += c; const n = S.n[k] ||= { c: 0, n: 0 }; n.c += c; n.n++; };

// ---------- obstacles ----------
function put(kind, m, x, z, hw, hl, h, extra = {}) {
  const o = { kind, m, x, z, y: 0, yaw: 0, hw, hl, h, gap: 9, vx: 0, vz: 0, wake: 1e9, awake: false, ...extra };
  m.position.set(x, 0, z); m.rotation.y = o.yaw; scene.add(m); obs.push(o); return o;
}
function makeCar(type, x, z, yaw, extra) {
  const t = CARS[type], g = new THREE.Group(); g.add(mesh(carGeo(type, pick(PAINT)), MAT.car));
  const b = new THREE.Mesh(beamGeo, beamMat); b.position.set(0, .05, -t.hl - 5.4); g.add(b);
  return put('car', g, x, z, .93, t.hl, t.h, { yaw, solid: 1, loss: 3, ...extra });
}
const redLamp = new THREE.MeshBasicMaterial({ color: '#ff2a1c' }), whiteLamp = new THREE.MeshBasicMaterial({ color: '#ffffff' });
function rearLamps(o, mat) { const L = [-1, 1].map(s => { const m = new THREE.Mesh(box(.34, .2, .06), mat); m.position.set(s * .7, .85, o.hl + .05); m.visible = false; o.m.add(m); return m; }); return on => L.forEach(m => m.visible = on); }
const pickup = (x, z, y = .75, ice) => { const m = mesh(ice ? iceGeo() : GROCERY[rnd(8) | 0]()); m.scale.setScalar(ice ? 1.35 : 2.1); put(ice ? 'ice' : 'food', m, x, z, .5, .5, 2, { base: y, seed: rnd(9) }); };
const row = (x, z, n = 4) => { for (let i = 0; i < n; i++) pickup(x, z - i * 2.4); };

const SPAWN = {
  cones(z) { const s = pick([-1, 1]), n = 5; for (let i = 0; i < n; i++) put('cone', mesh(coneGeo()), s * (AISLE - .6 - i * 1.5), z - i * 1.7, .2, .2, .7, { knock: 1, loss: 0, slow: .9 }); row(-s * 4, z - 2, 3); },
  strays(z) {
    for (let i = 0; i < 2 + S.lvl / 2; i++) { const s = pick([-1, 1]); put('cart', strayCart(pick(['#1f6fd0', '#2b8a5b', '#e4261c'])), rnd(-5, 5), z - i * 5, .32, .56, 1, { yaw: rnd(6.3), knock: 1, loss: 1, slow: .62, vx: s * rnd(.4, 1.6), vz: rnd(0, 1.6), wake: 60, roll: 1 }); }
  },
  walkers(z) {
    const s = pick([-1, 1]), n = 1 + (Math.random() * (1.6 + S.lvl * .4) | 0);
    for (let i = 0; i < Math.min(n, 4); i++) put('person', randomPerson(), s * (AISLE - rnd(.2, 3)), z - i * rnd(1.4, 2.6), .28, .28, 1.75, { yaw: s * Math.PI / 2, vx: -s * rnd(1.1, 1.9), knock: 1, loss: 2, slow: .55, wake: 42, ph: rnd(6) });
  },
  oncoming(z) { makeCar(pick(['sedan', 'suv', 'hatch', 'van']), -3.6 + rnd(-.5, .5), z - 20, Math.PI, { vz: 6 + S.lvl * .5, drive: 1, wake: 130 }); row(3.6, z, 4); },
  slowpoke(z) { const o = makeCar(pick(['sedan', 'pickup', 'van']), 3.6 + rnd(-.6, .4), z, 0, { vz: -4.5, drive: 1, wake: 50 }); o.lamps = rearLamps(o, redLamp); row(-3.6, z - 6, 4); },
  reverser(z) {
    let best; for (const [i, c] of chunks) for (const g of c.b.gaps) { const gz = -i * CHUNK + g.z; if (!best || Math.abs(gz - z) < Math.abs(best.z - z)) best = { s: g.s, z: gz }; }
    if (!best || Math.abs(best.z - z) > 22) return SPAWN.walkers(z);
    const o = makeCar(pick(['sedan', 'suv', 'hatch', 'pickup']), best.s * 10.35, best.z, -best.s * Math.PI / 2, { rev: 1, s: best.s, bp: 0 }); o.lamps = rearLamps(o, whiteLamp);
  },
  train(z) {
    const s = pick([-1, 1]), g = new THREE.Group(); for (let i = 0; i < 9; i++) { const c = strayCart('#e4261c'); c.position.z = -1.9 + i * .42; g.add(c); }
    const w = makePerson({ shirt: '#e8e6df', pants: '#23262b', skin: pick(SKIN), hair: pick(HAIR), vest: 1, cap: '#ff7a18' }); w.position.z = 2.55; g.add(w);
    put('train', g, s * 9, z, .35, 2.7, 1.05, { yaw: s * Math.PI / 2, vx: -s * 1.7, solid: 1, loss: 2, wake: 44, worker: w, ph: 0 });
  },
  bump(z) { put('bump', mesh(bumpGeo(), MAT.matte, false), 0, z, AISLE, .4, .1); row(rnd(-4, 4), z - 4, 3); },
  ramp(z) {
    const x = rnd(-3.6, 3.6); put('ramp', mesh(rampGeo()), x, z, 1.3, 0, 0, { len: 4 });
    makeCar(pick(['sedan', 'hatch']), x, z - 9.6, Math.PI / 2 * pick([1, -1]), {}); for (let i = 0; i < 4; i++) pickup(x, z - 7 - i * 2.2, 2.4 - Math.abs(i - 1) * .35);
  },
  puddle(z) {
    const p = []; for (let i = 0; i < 7; i++) p.push(part(new THREE.CircleGeometry(rnd(.5, 1.3), 18), '#e9f4ff', rnd(-1.3, 1.3), .03, rnd(-1.2, 1.2), -Math.PI / 2));
    p.push(part(box(.2, .3, .2), '#fff', .8, .13, .4, 1.5), part(box(.21, .1, .21), '#1f6fd0', .8, .13, .42, 1.5));
    const x = rnd(-4, 4); put('puddle', mesh(merge(p), MAT.milk ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), false), x, z, 1.7, 1.6, .1);
  },
  island(z) { const x = rnd(-3, 3); put('island', mesh(islandGeo()), x, z, .75, 1.5, 7, { solid: 1, loss: 3 }); row(x + (x > 0 ? -3.4 : 3.4), z + 3, 3); },
  coolbag(z) { pickup(rnd(-5, 5), z, .5, 1); },
};
function crossTraffic(i) {
  const n = Math.random() < .3 + S.lvl * .15 ? 2 : 1;
  for (let k = 0; k < n; k++) { const s = k ? -lastS : pick([-1, 1]); lastS = s; makeCar(pick(['sedan', 'suv', 'pickup', 'van']), s * 40, -i * CHUNK - 20 + s * 2.4, s * Math.PI / 2, { cross: s, off: rnd(.86, 1.12) }); }
}
let lastS = 1;
const DECK = ['cones', 'walkers', 'strays', 'reverser', 'oncoming', 'ramp', 'slowpoke', 'bump', 'train', 'puddle', 'island'];
let deck = [];
function spawnAt(d) {
  const inCh = d % CHUNK, ci = d / CHUNK | 0;
  if (isCross(ci) && inCh > 5 && inCh < 35) { S.next = (ci + 1) * CHUNK - 2; return; }
  const g = d % GATE; if (g < 14 || g > GATE - 14) { S.next = d + 15; return; }
  if (!deck.length) deck = DECK.filter((_, i) => i < 6 + S.lvl * 3 || Math.random() < .25).sort(() => Math.random() - .5);
  SPAWN[deck.pop()](-d);
  if (Math.random() < .16) SPAWN.coolbag(-d - 9);
  S.next = d + Math.max(17, 29 - S.lvl * 2) + rnd(-2, 5);
}
let gateObj;
const bannerTex = {};
function placeGate(d) {
  if (!gateObj) {
    gateObj = new THREE.Group(); const p = [];
    for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) p.push(part(cyl(.42, .42, 1, 16), k % 2 ? '#fff' : '#e4261c', s * 7.6, .5 + k, 0)); }
    p.push(part(box(16, 2.1, .7), '#1c6fe0', 0, 6.9, 0), part(box(16.3, .2, .8), '#fff', 0, 7.95, 0), part(box(16.3, .2, .8), '#fff', 0, 5.85, 0));
    for (let i = 0; i < 28; i++) p.push(part(box(.5, .02, .5), i % 2 ? '#1b1c20' : '#fff', -6.75 + (i >> 1) * 1.0 + (i % 2) * .5, .03, 0), part(box(.5, .02, .5), i % 2 ? '#fff' : '#1b1c20', -6.75 + (i >> 1) * 1.0 + (i % 2) * .5, .03, .5));
    gateObj.add(mesh(merge(p))); const f = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.7), new THREE.MeshBasicMaterial({ map: signTex('Cart return', '#1c6fe0', '#ffd21f', 1024, 124) })); f.position.set(0, 6.9, .37); gateObj.add(f); scene.add(gateObj);
  }
  gateObj.position.z = -d;
}

// ---------- hits ----------
function probe(o, px, pz, r) {
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = px - o.x, dz = pz - o.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
  const qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hl, o.hl); let nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz);
  if (d < 1e-5) { const ex = o.hw - Math.abs(lx), ez = o.hl - Math.abs(lz); if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; d = -ex; } else { nx = 0; nz = Math.sign(lz) || 1; d = -ez; } } else { nx /= d; nz /= d; }
  return { d: d - r, nx: nx * c + nz * s, nz: -nx * s + nz * c };
}
function nearest(o) { const a = probe(o, P.x - P.yaw * -.4, P.z - .3, .3), b = probe(o, P.x, P.z + .55, .3); return a.d < b.d ? a : b; }
function crash(loss, word) {
  S.shake = Math.max(S.shake, loss ? .55 : .2); S.combo = 0;
  if (P.inv > 0) return;
  rumble(loss ? .6 : .3, 180);
  if (loss && P.items <= 0) return finish('wipe', 'Wiped out with an empty cart', V(P.vx * .4, 4.6, -Math.max(8, S.hv * .8)));
  const n = Math.min(loss, P.items);
  if (n) { Sound.splat(); spill(n); P.items -= n; P.inv = 1.8; say(word, 'bad'); $('bag').classList.add('hit'); setTimeout(() => $('bag').classList.remove('hit'), 500); }
}
// After a head-on hit, slide round whichever side has room (or the side being steered to)
const reach = o => o.hw * Math.abs(Math.cos(o.yaw)) + o.hl * Math.abs(Math.sin(o.yaw)) + .5;
function escape(o) {
  const ex = reach(o), open = [-1, 1].filter(d => Math.abs(o.x + d * ex) < AISLE);
  if (!open.length) { P.ghost = 1; return; }
  const want = Math.sign(In.r - In.l + In.tx + In.px);
  P.esc = { o, t: 0, d: open.includes(want) ? want : open.sort((a, b) => Math.abs(o.x + a * ex - P.x) - Math.abs(o.x + b * ex - P.x))[0] };
}
function slideOut(dt) {
  const e = P.esc; if (!e) return; const tx = clamp(e.o.x + e.d * reach(e.o), -AISLE, AISLE); e.t += dt;
  if (P.stun > 0) return;
  if ((tx - P.x) * e.d <= .02 || e.o.dead || e.t > 1.5) { if (e.t > 1.5) P.ghost = 1; P.esc = null; P.vx *= .3; P.v = Math.max(P.v, 6); return; }
  P.vx = e.d * 7; P.v = Math.max(P.v, 0);
}
// Last resort: no progress for over a second while touching something solid lets you roll through it
function unjam(dt) {
  if (S.t - P.touch < .3) { if (!P.jt) { P.jt = S.t; P.jz = P.z; } else if (S.t - P.jt > 1.4) { if (P.jz - P.z < 3) { P.ghost = 1; P.esc = null; P.v = Math.max(P.v, 6); } P.jt = 0; } } else P.jt = 0;
  if (P.ghost > 0) { P.ghost -= dt; P.inv = Math.max(P.inv, .2); }
}
function carHit(o, n) {
  const run = o.stop ? 0 : 1, cv = V(run * (o.cross ? -o.cross * 10.5 : o.rev && o.go && S.t - o.go > .55 ? -o.s * 3.7 : 0), 0, run * (o.drive && o.awake ? o.cv ?? o.vz : 0));
  const me = V(P.vx, 0, -P.v), rel = me.clone().sub(cv).length(), struck = cv.x * n.nx + cv.z * n.nz > 2; // was it coming at us?
  o.stop = 1; o.skid = cv; o.lamps?.(o.drive); // the driver slams on the brakes
  const vel = me.multiplyScalar(.72).addScaledVector(cv, .75); vel.y = 2.6 + rel * .16;
  // the cart stops against the bumper, or is shunted along by it
  P.v = n.nz > .5 ? -Math.min(4, P.v * .2) - cv.z * .5 : P.v * .5 - cv.z * .5; P.vx = n.nx * 3 + cv.x * .7; P.esc = null;
  Sound.at(o.x - P.x).crash(); Sound.glass(); Sound.brakes(); if (o.drive || o.cross) Sound.horn(); else Sound.alarm();
  burst(P.x, .9, P.z - .6, 26, ['#ffd21f', '#fff', '#ff8a1c', '#bfe3ff'], 6, .07, 6);
  say(pick(struck ? ['Flattened!', 'Watch the road!', 'Right of way!'] : ['Fender bender!', 'My insurance!', 'Cleanup, aisle 5!']), 'bad');
  if (P.items) { spill(P.items); P.items = 0; }
  finish('wipe', struck ? 'Hit by a car' : 'You hit a car', vel, n);
}
function hit(o, n) {
  S.hv = Math.max(0, P.v);
  if (o.solid && P.ghost > 0) { P.ghost = Math.max(P.ghost, .15); return; }
  if (o.solid) {
    if (P.y > o.h - .45 && P.vy <= 0 && o.kind !== 'island') { P.y = Math.max(P.y, o.h); P.vy = 6.2; P.air = .01; earn('Roof bounces', 200); say('Roof bounce +$2.00'); Sound.roof(); Sound.boing(); if (o.kind === 'car') Sound.alarm(); o.squash = 1; o.passed = 1; return; }
    if (P.y > o.h) return;
    if (o.kind === 'car' && n.d > -.06) return; // paint-swapping close still counts as a miss
    P.x -= n.nx * n.d; P.z -= n.nz * n.d; o.passed = 1; P.touch = S.t;
    if (o.kind === 'car') return carHit(o, n);
    if (P.esc?.o === o) { P.v = 0; return; } // already sliding round this one
    const sp = P.v, snd = Sound.at(o.x - P.x);
    const lose = (loss, word) => { crash(o.hurt ? 0 : loss, word); o.hurt = 1; }; // each thing can only cost you once
    if (n.nz > .5) {
      if (o.kind !== 'island') { o.vx = o.vz = 0; o.stop = 1; }
      P.v = -clamp(sp * .22, 1.2, 4); P.stun = .22; escape(o);
      if (o.kind === 'island') snd.pole(); else snd.crash(); if (sp > 9) Sound.glass();
      if (o.drive) Sound.horn(); if (o.rev || o.cross) Sound.alarm();
      burst(P.x, .8, P.z - .8, 16, ['#ffd21f', '#fff', '#ff8a1c'], 5, .07, 5);
      lose(sp > 6 ? o.loss : 1, o.kind === 'island' ? 'Who put that there?' : pick(['Cleanup, aisle 5!', 'Fender bender!', 'My insurance!']));
    } else {
      if (n.nx) P.vx = Math.sign(n.nx) * Math.max(3.5, Math.abs(P.vx) * .5);
      if (!(o.scr > S.t)) { P.v = Math.max(P.v * .93, Math.min(P.v, 6)); snd.scrape(); burst(P.x - n.nx * .4, .6, P.z, 8, ['#ffd21f', '#fff'], 3, .05); lose(1, 'Scrape!'); }
      o.scr = S.t + .4;
    }
  } else if (o.knock) {
    if (P.y > o.h) return;
    o.fly = { vx: P.vx * .6 + rnd(-2, 2) + (o.x - P.x) * 4, vy: rnd(3.5, 6), vz: -Math.max(3, P.v * .85), wx: rnd(-8, 8), wz: rnd(-8, 8) }; o.passed = 1; P.v *= o.slow;
    if (o.kind === 'person') { Sound.at(o.x - P.x).yelp(1); Sound.clatter(); burst(o.x, 1, o.z, 10, ['#4fa03c', '#d9a866', '#ff8a1c'], 3, .09, 4); crash(o.loss, pick(['Sorry!', 'Excuse me!', 'So sorry!'])); }
    else { if (o.kind === 'cone') { Sound.at(o.x - P.x).bonk(); say('Bonk'); } else Sound.at(o.x - P.x).cartHit(); crash(o.loss, 'Cart attack!'); }
  }
}
const drop = o => { scene.remove(o.m); o.dead = 1; };

function stepObs(o, dt) {
  const ahead = P.z - o.z; // metres in front of the player
  if (!o.awake && ahead < o.wake) o.awake = true;
  if (o.fly) {
    const f = o.fly; f.vy -= G * dt; o.x += f.vx * dt; o.y += f.vy * dt; o.z += f.vz * dt; if (o.y < 0) { o.y = 0; f.vy *= -.35; f.vx *= .6; f.vz *= .6; f.wx *= .5; f.wz *= .5; if (Math.abs(f.vy) < 1) f.vy = 0; }
    o.m.rotation.x += f.wx * dt; o.m.rotation.z += f.wz * dt; if (o.kind === 'person') o.m.flail(S.t);
  } else if (o.kind === 'food' || o.kind === 'ice') {
    o.m.rotation.y = S.t * 2.4 + o.seed; o.y = o.base - .25 + Math.sin(S.t * 4 + o.seed) * .1;
    if (Math.abs(P.x - o.x) < 1.05 && Math.abs(P.z - .2 - o.z) < 1.2 && Math.abs(P.y + .7 - o.base) < 1.35) {
      drop(o); burst(o.x, 1, o.z, 6, ['#fff', '#ffd21f'], 2, .06, 3, .5); S.pc = (S.pc || 0) + 1;
      if (o.kind === 'ice') { S.time = Math.min(60, S.time + 5); say('Bag of ice! +5 seconds'); Sound.ice(); } else { Sound.pick(S.pc); earn('Groceries grabbed', 25); if (P.items < SLOTS && S.pc % 3 === 0) P.items++; }
      return;
    }
  } else if (o.awake) {
    if (o.kind === 'person') {
      const scared = ahead < 4 + P.v * .42 && ahead > -1 && Math.abs(o.x + o.vx * .5 - P.x) < 1.9;
      if (scared) { if (!o.sc) { o.sc = 1; Sound.at(o.x - P.x).yelp(); } o.m.panic(S.t); } else { o.x += o.vx * dt; o.m.walk(S.t * 6.5 + o.ph); if (Math.abs(o.x) > 9 && ahead < 0) o.vx = 0; }
    } else if (o.kind === 'cart') {
      o.x += o.vx * dt; o.z += o.vz * dt; o.yaw += o.vx * .12 * dt; if (Math.abs(o.x) > AISLE - .5) { o.vx *= -1; o.x = clamp(o.x, -AISLE + .5, AISLE - .5); }
    } else if (o.kind === 'train') { o.x += o.vx * dt; o.ph += dt * 7; o.worker.pose(V(0, .9, .1), V(0, 1.32, -.12), [V(-.24, 1.06, -.42), V(.24, 1.06, -.42)], [V(-.1, .07 + Math.max(0, Math.cos(o.ph)) * .1, .1 - Math.sin(o.ph) * .32), V(.1, .07 + Math.max(0, -Math.cos(o.ph)) * .1, .1 + Math.sin(o.ph) * .32)]); if (Math.abs(o.x) > 14 && o.x * o.vx > 0) o.vx = 0; }
    else if (o.drive && !o.stop) {
      const dir = Math.sign(o.vz), block = obs.some(q => q !== o && !q.dead && !q.fly && (q.solid || q.knock) && Math.abs(q.x - o.x) < 1.2 + q.hw && (q.z - o.z) * dir > 0 && (q.z - o.z) * dir < 9);
      if (o.lamps) { if (!o.bt || S.t > o.bt) { o.br = !o.br; o.bt = S.t + (o.br ? rnd(.6, 1.2) : rnd(1.5, 3)); } }
      const slow = block || o.br; if (slow && !o.was && ahead > 0 && ahead < 40) Sound.at(o.x - P.x).brakes(); o.was = slow; o.cv = lerp(o.cv ?? o.vz, block ? 0 : slow ? o.vz * .25 : o.vz, 1 - Math.exp(-4 * dt)); o.z += o.cv * dt; o.lamps?.(slow);
      if (dir > 0 && !o.hk && ahead < 34 && ahead > 0 && Math.abs(o.x - P.x) < 1.9) { o.hk = 1; Sound.at(o.x - P.x).horn(); }
    } else if (o.rev && !o.stop) {
      if (!o.go && ahead < 9 + P.v * 2.5) { o.go = S.t; Sound.at(o.x - P.x).ignition(); }
      if (o.go) { const t = S.t - o.go; o.lamps(t % .3 < .2 || t > .6); if (t > o.bp && ahead > 0) { o.bp += .34; Sound.at(o.x - P.x).beep(); } if (t > .55) { const e = o.s * 2.6, d = o.x - e; o.x -= Math.sign(d) * Math.min(Math.abs(d), 3.7 * dt); if (Math.abs(d) < 3.4) o.yaw = lerp(o.yaw, -o.s * (Math.PI / 2 - .55), 1 - Math.exp(-1.6 * dt)); if (Math.abs(d) < .05) { o.stop = 1; o.lamps(false); } } }
    } else if (o.cross && !o.stop) {
      if (!o.go && ahead < Math.max(8, P.v) * 3.7 * o.off) { o.go = 1; if (Math.abs(ahead) < 70) Sound.at(o.x - P.x).horn(); }
      if (o.go) o.x -= o.cross * 10.5 * dt; if (o.x * o.cross < -44) drop(o);
    }
  }
  if (o.skid && o.skid.lengthSq() > .01) { o.x += o.skid.x * dt; o.z += o.skid.z * dt; o.skid.multiplyScalar(Math.exp(-5 * dt)); }
  if (o.squash) { o.squash = Math.max(0, o.squash - dt * 2.5); o.m.scale.y = 1 - Math.sin(o.squash * Math.PI) * .2; }
  o.m.position.set(o.x, o.y, o.z); if (!o.fly && o.kind !== 'food' && o.kind !== 'ice') o.m.rotation.y = o.yaw;
  if (S.mode === 'play' && !o.fly && !o.dead && Math.abs(ahead) < 9) {
    if (o.kind === 'puddle') { if (!o.passed && P.y < .1 && Math.abs(P.x - o.x) < 1.7 && Math.abs(P.z - o.z) < 1.6) { o.passed = 1; P.slick = 1.5; P.vx += pick([-1, 1]) * 2.5; Sound.splash(); burst(P.x, .1, P.z, 14, ['#fff', '#dcefff'], 3, .08, 4); say('Spilled milk!', 'bad'); } }
    else if (o.kind === 'bump') { if (!o.passed && P.z < o.z + .3) { o.passed = 1; if (P.y < .15) { P.vy = Math.min(5.2, 1 + P.v * .2); P.air = .01; Sound.thump(); if (Math.random() < .5 && P.v > 17 && P.items > 2) { spill(1); P.items--; } } } }
    else if (o.solid || o.knock) {
      const n = nearest(o); if (P.y < o.h) o.gap = Math.min(o.gap, n.d);
      if (n.d < 0) hit(o, n);
      else if (!o.passed && ahead < -1.2 - Math.min(o.hl, 1)) { o.passed = 1; if (o.gap < 2.5 && P.v > 9) Sound.at((o.x - P.x) * 3).swish(); if (o.gap < .85 && P.v > 8 && o.kind !== 'cone') { S.combo++; S.ct = 4.5; const c = 100 * S.combo; earn('Near misses', c); say((S.combo > 1 ? `Near miss ×${S.combo} ` : 'Near miss ') + '+' + money(c)); Sound.miss(S.combo); } }
    }
  }
  if (ahead < -22) drop(o);
}

// ---------- the ride ----------
function floorAt() { for (const o of obs) if (o.kind === 'ramp') { const k = (o.z - P.z) / o.len; if (k > 0 && k < 1 && Math.abs(P.x - o.x) < o.hw + .15) return k * 1.1; } return 0; }
function ride(dt) {
  const kick = (In.k || In.tk || In.pk) && !P.air && P.stun <= 0, brake = (In.b || In.tb || In.pb) && !P.air, max = Math.min(29, 19 + S.lvl * 1.3), cruise = 9 + S.lvl * .5;
  let st = clamp(In.r - In.l + In.tx + In.px, -1, 1); P.st = lerp(P.st, st, 1 - Math.exp(-12 * dt)); if (P.kick && !kick && !P.air) Sound.hop(); P.kick = kick; P.brake = brake;
  if (kick) { const o = P.phase; P.phase += dt * 1.9; if (Math.floor(P.phase) > Math.floor(o)) { Sound.kick(); burst(P.x + .15, .05, P.z + 1.1, 3, ['#b9b4a8', '#8f8b84'], .8, .07, 1, .4); } P.v += Math.max(0, max - P.v) * .62 * dt; }
  else P.v += (cruise - P.v) * (P.v > cruise ? .11 : .75) * dt;
  if (brake) { P.v = Math.max(Math.min(P.v, 4), P.v - 15 * dt); if (Math.random() < dt * 22) { Sound.skid(); burst(P.x + .2, .05, P.z + 1, 1, ['#b9b4a8'], .6, .08, 1, .5); } }
  P.stun -= dt; P.slick -= dt; P.inv -= dt;
  const pull = S.lvl ? Math.sin(S.t * .5) * .35 : 0, want = P.stun > 0 ? P.vx : (P.st * (5.6 + Math.max(0, P.v) * .34) * (kick ? .68 : 1)) + pull;
  P.vx = lerp(P.vx, want, 1 - Math.exp(-(P.air ? 1.8 : P.slick > 0 ? 1 : 6) * dt));
  slideOut(dt); unjam(dt);
  P.x += P.vx * dt; const pz = P.z; P.z -= P.v * dt;
  if (P.z > 2) P.z = 2;
  const lim = AISLE;
  if (Math.abs(P.x) > lim) { const s = Math.sign(P.x), hard = Math.abs(P.vx) > 5.5; P.x = s * lim; if (P.vx * s > 0) { P.vx *= -.55; if (P.y < 1.4) { P.v *= hard ? .82 : .95; Sound.at(s * 6).scrape(); burst(P.x + s * .3, .7, P.z, 7, ['#ffd21f', '#fff'], 3, .05); if (hard) { Sound.alarm(); crash(1, 'Door ding!'); } S.shake = .25; } } }
  // height: ramps, bumps, air
  const f = floorAt();
  if (P.air) {
    P.air += dt; P.vy -= G * dt; P.y += P.vy * dt;
    if (P.y <= f && P.vy < 0) { if (P.air > .75) { const c = Math.round(P.air * 100); earn('Air time', c); say(`${P.air.toFixed(1)}s of air +${money(c)}`); } P.y = f; P.air = 0; S.shake = Math.max(S.shake, .22); Sound.thump(); Sound.clatter(); burst(P.x, .05, P.z, 8, ['#b9b4a8'], 2, .08, 2, .5); }
  } else if (f > 0 && f >= P.y - .1) { P.y = f; P.up = 1; }
  else if (P.up || P.vy > .5) { P.vy = P.up ? 2.6 + Math.max(0, P.v) * .27 : P.vy; if (P.up) Sound.whoosh(); P.up = 0; P.air = .01; P.y += P.vy * dt; }
  else P.y = 0;
  if (!P.air) P.vy = 0;
  // money, combo, clock, gates
  const dist = Math.max(0, pz - P.z); S.dc = (S.dc || 0) + dist * 4; if (S.dc >= 1) { const c = Math.floor(S.dc); S.dc -= c; S.cents += c; S.distC = (S.distC || 0) + c; }
  if (S.combo && (S.ct -= dt) <= 0) S.combo = 0;
  S.time -= dt; Sound.rush(S.time < 9 ? 1.25 : 1);
  if (S.time < 9 && Math.ceil(S.time) !== S.tick) { S.tick = Math.ceil(S.time); Sound.tick(S.tick); }
  if (-P.z >= S.gate) {
    S.lvl++; const t = Math.max(16, 25 - S.lvl); S.time = Math.min(60, S.time + t); S.gate += GATE; theme = S.lvl % THEMES.length;
    const c = 200 + P.items * 50; earn('Cart returns', c); say(`Lot ${S.lvl + 1}: ${THEMES[theme].name}`, 'gate'); say(`+${t} seconds, +${money(c)}`); Sound.register(); Sound.gate();
    for (const s of [-1, 1]) burst(s * 5, 4, P.z - 6, 45, ['#e4261c', '#ffd21f', '#1c6fe0', '#fff', '#ff8fb5'], 6, .14, 6, 1.9);
  }
  if (S.time <= 0 && S.mode === 'play') finish('melt');
}
function finish(why, how, vel) {
  if (S.mode !== 'play') return; self.track?.finish(why); S.mode = 'end'; S.why = why; S.how = how; S.end = 0; S.rest = 0; Sound.music(false); if (why === 'melt') Sound.melt(); Sound.end();
  if (why === 'wipe') {
    rumble(1, 450);
    if (!vel) vel = V(0, 4, -8);
    Sound.scream(); S.shake = .8; rider.visible = true;
    // the bar catches the hips while the head and shoulders keep going, so the body pitches in the direction of travel
    const flat = V(vel.x, 0, vel.z), sp = flat.length(), k = Math.min(6.5, 2.5 + sp * .22), dir = sp > .1 ? flat.clone().divideScalar(sp) : V(0, 0, -1), tw = rnd(-1.6, 1.6);
    const rag = makeRagdoll(rider, vel, (p, c) => V(0, 0, 0).addScaledVector(dir, (p.y - c.y) * k).add(V((p.z - c.z) * tw + rnd(-.5, .5), -((p.x - c.x) * dir.x + (p.z - c.z) * dir.z) * k + rnd(-.4, .4), -(p.x - c.x) * tw + rnd(-.5, .5))));
    scene.add(rider); rider.position.set(0, 0, 0); rider.rotation.set(0, 0, 0); S.f = rag; S.slow = .3; rider.limp(rag.p);
  }
}
function ending(dt) {
  S.end += dt; P.v *= Math.exp(-(S.why === 'wipe' ? 3 : 1.5) * dt); P.vx *= Math.exp(-3 * dt); P.z -= P.v * dt; P.x = clamp(P.x + P.vx * dt, -AISLE, AISLE); P.st *= .9; P.kick = P.brake = false;
  if (P.y > 0 || P.air) { P.vy -= G * dt; P.y = Math.max(0, P.y + P.vy * dt); if (!P.y) P.air = 0; }
  if (S.f) {
    const near = obs.filter(o => o.solid && !o.dead && Math.abs(o.z - S.f.c.z) < 9);
    for (const o of near) if (o.skid) { const n = nearest(o); if (n.d < 0) { P.x -= n.nx * n.d; P.z -= n.nz * n.d; } } // a skidding car shoves the cart
    S.f.step(dt, near, 7.9); rider.limp(S.f.p);
    if (S.f.thump && S.t > S.rest) { S.rest = S.t + .16; Sound.at(S.f.c.x - P.x).thump(); burst(S.f.c.x, .08, S.f.c.z, 7, ['#b9b4a8', '#8f8b84'], 1.6, .08, 1.5, .5); S.shake = Math.max(S.shake, Math.min(.4, S.f.thump * .05)); }
  }
  if (S.end > (S.why === 'wipe' ? 2.6 : 1.5) && $('over').hidden) receipt();
}
function receipt() {
  $('why').textContent = S.why === 'wipe' ? S.how : 'Your ice cream melted';
  const rows = [[`Distance, ${Math.round(-P.z)} m`, S.distC || 0], ...Object.entries(S.n).map(([k, v]) => [`${k} ×${v.n}`, v.c])];
  $('lines').replaceChildren(...rows.map(([a, c]) => { const d = document.createElement('div'), t = document.createElement('dt'), u = document.createElement('dd'); t.textContent = a; u.textContent = money(c); d.append(t, u); return d; }));
  $('sum').textContent = money(S.cents); const rec = S.cents > S.best; if (rec) { S.best = S.cents; try { localStorage.setItem('runaway-cart-best', S.best); } catch (e) { } }
  $('rec').textContent = rec ? 'A new personal best' : 'Best so far ' + money(S.best); $('over').hidden = false; Sound.printer(rows.length + 3); S.ready = performance.now() + 500; $('again').focus({ preventScroll: true });
}

// ---------- posing ----------
function pose(dt) {
  const t = S.t, k = 1 - Math.exp(-10 * dt), sp = Math.max(P.v, 0);
  P.yaw = lerp(P.yaw, -Math.atan2(P.vx, 9 + sp * .8) * 1.05, k); P.roll = lerp(P.roll, -P.st * .13 * Math.min(1, sp / 8), k);
  const jig = calm ? 0 : Math.sin(t * 47) * .0035 * Math.min(1, sp / 12) * (P.air ? 0 : 1);
  hero.position.set(P.x, P.y + jig, P.z); hero.rotation.set(P.air ? clamp(P.vy * .035, -.2, .28) : P.up ? .27 : 0, P.yaw, P.roll * .55);
  if (S.why === 'wipe' && S.mode === 'end') cart.rotation.z = lerp(cart.rotation.z, 1.45, k * .5), cart.position.y = lerp(cart.position.y, .28, k * .5);
  wheels.forEach((w, i) => { w.children; w.rotation.y = i < 2 ? P.yaw * -.8 + Math.sin(t * (i ? 31 : 38)) * .22 * Math.min(1, sp / 16) : 0; });
  stock.forEach((m, i) => { m.visible = i < P.items; m.position.y = SLOT[i].p.y + (P.air ? .05 * Math.min(1, P.air * 4) : Math.abs(Math.sin(t * 21 + i)) * .008 * sp / 12); });
  rider.visible = !(P.inv > 0 && S.mode === 'play' && Math.floor(P.inv * 14) % 2);
  if (S.f) { rider.grip = 0; return; }
  rider.grip = 1; rider.turn = lerp(rider.turn, S.mode === 'title' ? .1 + Math.sin(t * .6) * .22 : -P.st * .4, k);
  const L = P.st, hs = [V(-.2, 1.08, .53), V(.2, 1.08, .53)];
  let hip = V(L * .2, .97, .84), ch = V(L * .3, 1.4, .64), fl = V(-.12, .27, .5), fr = V(.12, .27, .5), look = .05;
  if (S.mode === 'title') { const b = Math.sin(t * 2.2) * .015; hip.set(.02, .95 + b, .82); ch.set(0, 1.4 + b, .66); fr.set(.2, .07 + Math.max(0, Math.sin(t * 4.4)) * .05, .98); look = -.02 + Math.sin(t * .9) * .06; }
  else if (P.air > .12) { const u = Math.min(1, (P.air - .12) * 4); hip.lerp(V(0, 1.24, 1.12), u); ch.lerp(V(0, 1.48, .72), u); fl.lerp(V(-.16, 1.05 + Math.sin(t * 14) * .07, 1.92), u); fr.lerp(V(.16, 1.1 - Math.sin(t * 14) * .07, 1.92), u); }
  else if (P.kick) { const c = P.phase % 1; hip.set(-.04 + L * .1, .87, .86); ch.set(L * .2, 1.28, .55); if (c < .5) { const u = c * 2; fr.set(.2, .06, .45 + u * 1.0); fr.r = u * .7; } else { const u = c * 2 - 1; fr.set(.2, .06 + Math.sin(u * Math.PI) * .3, 1.45 - u * 1.0); fr.r = .7 - u * .7; } }
  else if (P.brake) { hip.set(-.02, .88, .98); ch.set(0, 1.33, .84); fr.set(.24, .06, 1.12 + Math.sin(t * 50) * .01); fr.r = -.3; }
  else if (sp > 13) { hip.y -= .07; hip.z += .07; ch.y -= .1; ch.z -= .05; }
  rider.pose(hip, ch, hs, [fl, fr], look);
}
let camK = 0; const look = V(0, 1, 0);
function camera(dt) {
  const asp = innerWidth / innerHeight, tall = asp < .85;
  camK = S.mode === 'title' ? 0 : Math.min(1, camK + dt / 1.3); const e = camK * camK * (3 - 2 * camK), sp = Math.max(0, P.v);
  const tf = S.f && S.f.c, fx = tf ? tf.x : P.x, fy = tf ? tf.y * .5 : P.y, fz = tf ? lerp(P.z, tf.z, Math.min(1, S.end)) : P.z, sway = calm ? 0 : Math.sin(S.t * .5) * .25;
  // title: low three-quarter view back at the store; play: chase view
  const ang = lerp(tall ? .2 : .3, Math.PI, e), rad = lerp(tall ? 5.6 : 5, 5.3 + sp * .035 + (tall ? 1.3 : 0), e), h = lerp(.8, 2.85 + (tall ? .8 : 0), e);
  const A = ang + sway * (1 - e) * .2; const px = fx * lerp(1, .86, e) + Math.sin(A) * rad, pz = fz + .35 - Math.cos(A) * rad;
  const off = tall ? 0 : Math.min(1.75, asp * 1.02); cam.position.set(px, h + fy * .55, pz);
  look.set(fx * lerp(1, .9, e) + off * (1 - e) , lerp(tall ? 1.5 : 1.5, 1.25 + fy * .55, e), fz + lerp(.3, -7, e));
  if (S.shake > 0 && !calm) { S.shake = Math.max(0, S.shake - dt * 1.4); const s = S.shake * S.shake; cam.position.x += rnd(-s, s); cam.position.y += rnd(-s, s) * .7; }
  cam.lookAt(look); if (!calm) cam.rotateZ(-P.vx * .0045 * e);
  const fov = lerp(tall ? 60 : 50, (tall ? 72 : 58) + (calm ? 0 : sp * .62), e); if (Math.abs(fov - cam.fov) > .02 || cam.aspect !== asp) { cam.fov = fov; cam.aspect = asp; cam.updateProjectionMatrix(); }
}

function atmosphere(dt) {
  const T = THEMES[theme], k = 1 - Math.exp(-.9 * dt); for (const c of ['top', 'hor', 'sun', 'sky', 'gnd', 'cloud']) cur[c].lerp(T[c], k);
  if (S.mode !== 'title') cur.dir.lerp(T.dir, k); for (const n of ['si', 'hi', 'lamp']) cur[n] = lerp(cur[n], T[n], k);
  scene.fog.color.copy(cur.hor); hemi.color.copy(cur.sky); hemi.groundColor.copy(cur.gnd); hemi.intensity = cur.hi; sun.color.copy(cur.sun); sun.intensity = cur.si; skyMat.uniforms.night.value = Math.max(0, cur.lamp - .3);
  sun.target.position.set(P.x * .5, 0, P.z - 12); sun.position.copy(sun.target.position).addScaledVector(cur.dir, 60);
  poolMat.opacity = cur.lamp * .5; beamMat.opacity = cur.lamp * .6; bulbMat.opacity = Math.min(1, cur.lamp * 1.2); poolMat.visible = beamMat.visible = bulbMat.visible = cur.lamp > .02;
  hillMat.color.copy(cur.hor).lerp(cur.top, .42); MAT.car.envMapIntensity = MAT.metal.envMapIntensity = lerp(1, .32, cur.lamp);
  for (const o of [sky, clouds, hills]) o.position.z = P.z; ground.position.z = Math.round(P.z / 10) * 10 - 150;
}
function world() {
  const i0 = Math.max(0, Math.floor(-P.z / CHUNK) - 1), i1 = i0 + 6; for (let i = i0; i <= i1; i++) if (!chunks.has(i)) { addChunk(i); if (isCross(i) && S.mode !== 'title') crossTraffic(i); }
  for (const [i, c] of chunks) if (i < i0 || i > i1 + 1) { scene.remove(c.g); chunks.delete(i); }
  store.visible = P.z > -60; if (S.mode === 'play') { while (S.next < -P.z + 165) spawnAt(S.next); }
  if (!gateObj || -P.z > -gateObj.position.z + 12) placeGate(S.gate);
}
function loose(dt) {
  bit.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y -= 11 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .04) { b.p.y = .04; b.v.multiplyScalar(.6); } } const s = b.l > 0 ? b.s * Math.min(1, b.l / b.m * 2) : 0; _m.makeRotationFromEuler(_e.set(b.l * 9, b.l * 7, 0)).scale(_d.set(s, s, s)).setPosition(b.p); bits.setMatrixAt(i, _m); }); bits.instanceMatrix.needsUpdate = true;
  for (let i = debris.length; i--;) { const d = debris[i]; d.v.y -= G * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.z += d.w.z * dt; if (d.m.position.y < .1) { d.m.position.y = .1; d.v.y *= -.4; d.v.x *= .7; d.v.z *= .7; d.w.multiplyScalar(.6); } if (d.m.position.z > P.z + 14) { scene.remove(d.m); debris.splice(i, 1); } }
}
const pips = Array.from({ length: SLOTS }, () => { const i = document.createElement('i'); $('bag').append(i); return i; });
const memo = {}; const set = (id, v, f) => { if (memo[id] !== v) { memo[id] = v; f ? f(v) : $(id).textContent = v; } };
function hud() {
  set('cash', money(S.cents)); set('combo', S.combo > 1 ? `Combo ×${S.combo}` : `Lot ${S.lvl + 1}`); set('spd', Math.round(Math.max(0, P.v) * 1.5)); set('secs', Math.max(0, Math.ceil(S.time)));
  set('fw', Math.round(clamp(S.time / 45, 0, 1) * 200) / 200, v => $('fill').style.transform = `scaleX(${v})`); set('low', S.time < 9, v => $('ice').classList.toggle('low', v)); set('it', P.items, v => pips.forEach((p, i) => p.classList.toggle('on', i < v)));
}

// ---------- flow ----------
function reset() {
  obs.forEach(o => scene.remove(o.m)); obs = []; debris.splice(0).forEach(d => scene.remove(d.m)); for (const c of chunks.values()) scene.remove(c.g); chunks.clear();
  Object.assign(P, { x: 0, y: 0, z: 0, vx: 0, vy: 0, v: 0, st: 0, yaw: 0, roll: 0, phase: 0, slick: 0, inv: 0, items: 6, air: 0, stun: 0, up: 0, kick: 0, brake: 0, esc: null, ghost: 0, touch: -9, jt: 0 });
  Object.assign(S, { time: 40, cents: 0, lvl: 0, combo: 0, next: 60, gate: GATE, shake: 0, end: 0, n: {}, dc: 0, distC: 0, pc: 0, why: '', f: null }); theme = 0; deck = [];
  hero.add(rider); rider.position.set(0, 0, 0); rider.rotation.set(0, 0, 0); cart.rotation.set(0, 0, 0); cart.position.set(0, 0, 0); if (gateObj) placeGate(GATE);
}
function start(byPad) {
  // Safari doesn't count a controller button as permission to play sound; unlock() turns it on at the next tap
  if (byPad !== true || Sound.ready() || navigator.userActivation?.isActive) Sound.init(); Sound.mute(S.mute); reset(); self.track?.start(); S.mode = 'play'; P.v = 7; camK = 0; $('title').hidden = $('over').hidden = true; $('hud').hidden = false; Sound.music(true); Sound.chime(); say('Go!', 'gate'); if (!Sound.ready() && !S.mute) say('Tap the screen for sound'); document.activeElement?.blur();
}
function pause(on) { if (on ? S.mode !== 'play' : S.mode !== 'pause') return; self.track?.pause(on); S.mode = on ? 'pause' : 'play'; $('paused').hidden = !on; Sound.music(!on); if (on) { Sound.hush(); Object.assign(In, { l: 0, r: 0, k: 0, b: 0, tx: 0, tk: 0, tb: 0, px: 0, pk: 0, pb: 0 }); $('resume').focus(); } else document.activeElement?.blur(); }
const mute = () => { S.mute = !S.mute; Sound.mute(S.mute); showMute(); try { localStorage.setItem('runaway-cart-mute', S.mute ? '1' : '0'); } catch (e) { } };
const showMute = () => { $('waves').style.display = S.mute ? 'none' : ''; $('mute').setAttribute('aria-pressed', S.mute); };
showMute();

const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'k', KeyW: 'k', Space: 'k', ArrowDown: 'b', KeyS: 'b' };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = KEYS[e.code];
  if (S.mode === 'play') { if (k) { In[k] = 1; e.preventDefault(); } if (e.code === 'KeyP' || e.code === 'Escape') pause(true); }
  else if (e.repeat || (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter'))) { if (k && k !== 'k') e.preventDefault(); return; }
  else if (S.mode === 'pause' && ['KeyP', 'Escape', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); pause(false); }
  else if ((e.code === 'Space' || e.code === 'Enter') && (S.mode === 'title' || !$('over').hidden)) { e.preventDefault(); start(); }
  if (e.code === 'KeyM' && !e.repeat) mute();
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) In[k] = 0; });
$('go').onclick = () => start(); $('again').onclick = () => { if (performance.now() > S.ready) start(); }; $('resume').onclick = () => pause(false); $('pause').onclick = () => pause(true); $('mute').onclick = () => { mute(); $('mute').blur(); };
for (const [id, k] of [['tk', 'tk'], ['tb', 'tb']]) { const b = $(id); b.onpointerdown = e => { In[k] = 1; b.setPointerCapture(e.pointerId); }; b.onpointerup = b.onpointercancel = () => In[k] = 0; b.oncontextmenu = e => e.preventDefault(); }
let drag; const cv = R.domElement;
// iOS Safari can select text on a long press even with user-select: none, so cancel the touch itself (pointer events still fire)
for (const el of [$('touch'), cv]) el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
document.addEventListener('selectstart', e => e.preventDefault());
cv.onpointerdown = e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { if (drag?.id !== e.pointerId) return; const d = e.clientX - drag.x; In.tx = clamp(d / 55, -1, 1); if (Math.abs(d) > 70) drag.x = e.clientX - Math.sign(d) * 70; };
cv.onpointerup = cv.onpointercancel = e => { if (drag?.id === e.pointerId) { drag = null; In.tx = 0; } };
addEventListener('blur', () => pause(true)); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
const size = () => R.setSize(innerWidth, innerHeight, false); addEventListener('resize', size); size();

// ---------- game controllers ----------
// Standard layout: left stick or d-pad steers, A/RB/RT kicks, B/X/LB/LT brakes, Start pauses, Y mutes
const DEAD = .18, was = {};
let padOn = false, padId = -1, awake;
const usePad = on => { if (padOn !== on) { padOn = on; document.body.classList.toggle('pad', on); } };
function rumble(power, ms) {
  if (!padOn || calm) return;
  try { navigator.getGamepads()[padId]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power * .6 })?.catch?.(() => { }); } catch (e) { }
}
function pads() {
  let x = 0, kick = 0, brake = 0, go = false, menu = false, hush = false;
  for (const p of navigator.getGamepads?.() || []) {
    if (!p || !p.connected) continue;
    const on = i => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > .3); }, any = (...a) => a.some(on);
    const old = was[p.index] ||= {}, hit = i => { const now = on(i), h = now && !old[i]; old[i] = now; return h; };
    const a = p.axes[0] || 0; let s = Math.abs(a) > DEAD ? Math.sign(a) * (Math.abs(a) - DEAD) / (1 - DEAD) : 0;
    if (on(14)) s = -1; if (on(15)) s = 1;
    if (Math.abs(s) > Math.abs(x)) x = s;
    if (any(0, 5, 7)) kick = 1; if (any(1, 2, 4, 6)) brake = 1;
    if (hit(0)) go = true; if (hit(9)) menu = true; if (hit(3)) hush = true;
    if (s || p.buttons.some((b, i) => on(i))) { usePad(true); padId = p.index; }
  }
  if (S.mode === 'play') { In.px = clamp(x, -1, 1); In.pk = kick; In.pb = brake; if (menu) pause(true); }
  else if (go || menu) {
    if (S.mode === 'pause') pause(false);
    else if (S.mode === 'title' || (!$('over').hidden && performance.now() > S.ready)) start(true);
  }
  if (hush) mute();
  // nobody is touching the screen, so ask the phone not to dim it mid-run
  if (padOn && S.mode === 'play' && !awake && navigator.wakeLock && !document.hidden) {
    awake = true; navigator.wakeLock.request('screen').then(l => { awake = l; l.addEventListener('release', () => awake = null); }, () => { });
  }
}
addEventListener('gamepaddisconnected', e => { delete was[e.gamepad.index]; if (e.gamepad.index === padId) { usePad(false); pause(true); } });
addEventListener('pointerdown', () => usePad(false), true);
addEventListener('keydown', () => usePad(false), true);
const unlock = () => { if (Sound.ready() || S.mode === 'title') return; Sound.init(); Sound.mute(S.mute); Sound.music(S.mode === 'play'); };
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, unlock, true);

function soundscape(dt) {
  if (S.mode === 'title') return;
  const v = Math.max(0, P.v), on = S.mode === 'play'; Sound.roll(v, P.air); Sound.wind(v, P.air);
  // the closest running car hums past, panned and pitched by its approach
  let near, nd = 30; for (const o of obs) if (o.kind === 'car' && !o.stop && (o.drive || o.go)) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < nd) { nd = d; near = o; } }
  Sound.engine(near ? (1 - nd / 30) ** 2 : 0, near ? 1 + (P.z - near.z > 0 ? .12 : -.1) + (near.rev ? .25 : 0) : 1, near ? clamp((near.x - P.x) / 7, -1, 1) : 0);
  if (on && Math.random() < dt * .3) { const n = THEMES[theme].lamp > .5; Sound.at(rnd(-9, 9)); if (n) Sound.crickets(); else pick([Sound.bird, Sound.bird, Sound.gull, Sound.farHorn])(); }
}
function step(dt) {
  if (S.mode === 'pause') return; if (S.f && !calm) { S.slow = Math.min(1, S.slow + dt * .9); dt *= S.slow; } S.t += dt;
  if (S.mode === 'play') ride(dt); else if (S.mode === 'end') ending(dt);
  world(); for (const o of obs) if (!o.dead) stepObs(o, dt); obs = obs.filter(o => !o.dead);
  loose(dt); pose(dt); drawRibbon(S.t); atmosphere(dt); camera(dt); if (S.mode !== 'title') hud();
  soundscape(dt);
}
let last = 0, slowN = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; let dt = Math.min(raw, .05);
  // keep it smooth on slower machines: drop resolution, then shadows
  if (S.mode === 'play' && raw < .3) { frames++; if (raw > .024) slowN++; if (frames >= 90) { if (slowN > 55) { if (ratio > 1) { ratio = Math.max(1, ratio - .5); R.setPixelRatio(ratio); size(); } else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } } frames = slowN = 0; } }
  pads();
  if (!manual) { while (dt > 0) { const h = Math.min(dt, 1 / 60); step(h); dt -= h; } } R.render(scene, cam);
}
let manual = false;
self.game = { P, S, In, step, start, SPAWN, R, cam, get obs() { return obs; }, set manual(v) { manual = v; }, theme(i) { theme = i; }, draw() { R.render(scene, cam); } };

// signs need the web font, but never wait long for it
Promise.race([document.fonts ? document.fonts.load('40px "Bowlby One"') : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => { }).then(() => {
  store.sign.material.map = signTex('Lotta Mart', '#1c5fc4', '#ffd21f', 1024, 254); store.sign.material.needsUpdate = true;
  for (const [m, t, b, f] of store.offers) { m.material.map = signTex(t, b, f, 256, 116); m.material.needsUpdate = true; }
  if (S.best) $('best0').textContent = 'Best ' + money(S.best);
  $('msg').remove(); $('title').hidden = false; reset(); requestAnimationFrame(frame); $('go').focus({ preventScroll: true });
});
}
