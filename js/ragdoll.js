// Verlet ragdoll: 13 joints held together by distance constraints, colliding with the ground and cars.
const RAG = ['sL', 'sR', 'jL', 'jR', 'head', 'eL', 'eR', 'hL', 'hR', 'kL', 'kR', 'fL', 'fR']; // shoulders, hips, head, elbows, hands, knees, feet
const RAD = { sL: .13, sR: .13, jL: .13, jR: .13, head: .15, eL: .06, eR: .06, hL: .05, hR: .05, kL: .08, kR: .08, fL: .06, fR: .06 };
function makeRagdoll(person, vel, spin) { // vel: launch velocity; spin(p, centre) adds velocity per joint
  person.updateWorldMatrix(true, false);
  const p = {}, c = V(0, 0, 0);
  for (const k of RAG) { p[k] = person.localToWorld(person.joints[k].clone()); c.add(p[k]); }
  c.multiplyScalar(1 / RAG.length);
  const old = {}, dt0 = 1 / 60;
  for (const k of RAG) old[k] = p[k].clone().addScaledVector(vel.clone().add(spin(p[k], c)), -dt0);
  const d = (a, b) => p[a].distanceTo(p[b]);
  const sticks = [['sL', 'sR'], ['jL', 'jR'], ['sL', 'jL'], ['sR', 'jR'], ['sL', 'jR'], ['sR', 'jL'], ['head', 'sL'], ['head', 'sR']].map(([a, b]) => [a, b, d(a, b)]);
  for (const s of ['L', 'R']) sticks.push(['s' + s, 'e' + s, .28], ['e' + s, 'h' + s, .275], ['j' + s, 'k' + s, .44], ['k' + s, 'f' + s, .43]);
  // stops: joints that may fold, but not flat
  const apart = [['head', 'jL', .58], ['head', 'jR', .58], ['sL', 'hL', .2], ['sR', 'hR', .2], ['jL', 'fL', .34], ['jR', 'fR', .34], ['kL', 'kR', .14], ['fL', 'fR', .12], ['kL', 'sL', .3], ['kR', 'sR', .3], ['head', 'hL', .2], ['head', 'hR', .2]];
  const D = V(0, 0, 0), R = { p, c, thump: 0 };
  const pull = (a, b, len, min) => {
    D.subVectors(p[b], p[a]); const l = D.length() || 1e-4; if (min && l >= len) return;
    D.multiplyScalar((l - len) / l / 2); p[a].add(D); p[b].sub(D);
  };
  const boxOut = (q, r, o, hl, zc, top) => { // push a joint out of a car-shaped box
    if (q.y - r > top) return;
    const co = Math.cos(o.yaw), si = Math.sin(o.yaw), dx = q.x - o.x, dz = q.z - o.z, lx = dx * co - dz * si, lz = dx * si + dz * co - zc;
    const px = o.hw + r - Math.abs(lx), pz = hl + r - Math.abs(lz), py = top + r - q.y; if (px <= 0 || pz <= 0) return;
    if (py < px && py < pz) { q.y += py; return 1; }
    const nx = px < pz ? Math.sign(lx) * px : 0, nz = px < pz ? 0 : Math.sign(lz) * pz; q.x += nx * co + nz * si; q.z += -nx * si + nz * co; return 1;
  };
  R.step = (dt, solids, lim) => {
    R.thump = 0;
    for (const k of RAG) {
      const q = p[k], o = old[k], vx = (q.x - o.x) * .997, vy = (q.y - o.y) * .997, vz = (q.z - o.z) * .997; o.copy(q);
      q.x += vx; q.y += vy - 16 * dt * dt; q.z += vz;
    }
    for (let it = 0; it < 10; it++) {
      for (const [a, b, l] of sticks) pull(a, b, l);
      for (const [a, b, l] of apart) pull(a, b, l, true);
      for (const k of RAG) {
        const q = p[k], r = RAD[k], o = old[k];
        for (const s of solids) {
          if (Math.abs(s.x - q.x) > 4 || Math.abs(s.z - q.z) > 4) continue;
          const car = s.kind === 'car', on = car ? (boxOut(q, r, s, s.hl, 0, Math.min(s.h, 1)) | (s.h > 1.1 ? boxOut(q, r, s, s.hl * .5, s.hl * .12, s.h) : 0)) : boxOut(q, r, s, s.hl, 0, s.h);
          if (on && !it) { o.x = lerp(o.x, q.x, .06); o.z = lerp(o.z, q.z, .06); }
        }
        if (Math.abs(q.x) > lim) q.x = Math.sign(q.x) * lim;
        if (q.y < r) { if (!it) { const v = (o.y - q.y) / dt; if (v > 2.5 && RAD[k] > .1) R.thump = Math.max(R.thump, v); o.x = lerp(o.x, q.x, .12); o.z = lerp(o.z, q.z, .12); o.y = r - (o.y - q.y) * .25; } q.y = r; }
      }
    }
    c.set(0, 0, 0); for (const k of ['sL', 'sR', 'jL', 'jR']) c.addScaledVector(p[k], .25);
  };
  return R;
}
