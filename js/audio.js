// Everything is synthesised: no sound files.
const Sound = (() => {
  let ac, out, sfx, mus, roll, rollF, noiseBuf, timer, step = 0, next = 0, muted = false, playing = false, rush = 1, cur, windG, windF, engG, engF, engO, engP;
  const init = () => {
    if (ac) { ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    sfx = ac.createGain(); sfx.connect(out); mus = ac.createGain(); mus.gain.value = .3; mus.connect(out);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    rollF = ac.createBiquadFilter(); rollF.type = 'bandpass'; rollF.Q.value = .7; roll = ac.createGain(); roll.gain.value = 0;
    n.connect(rollF); rollF.connect(roll); roll.connect(sfx); n.start(); cur = sfx;
    windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.Q.value = 1.4; windG = ac.createGain(); windG.gain.value = 0; n.connect(windF); windF.connect(windG); windG.connect(sfx);
    engG = ac.createGain(); engG.gain.value = 0; engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 380; engP = ac.createStereoPanner();
    engO = [58, 87.5].map(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.base = f; o.connect(engF); o.start(); return o; }); engF.connect(engG); engG.connect(engP); engP.connect(sfx);
  };
  const tone = (f, t, len, type = 'sine', vol = .2, to, dest = cur) => {
    if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + .02);
  };
  const noise = (t, len, f, vol, q = 1, type = 'bandpass', dest = cur) => {
    if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + len);
  };
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  // Supermarket bossa: two beats a chord, eighth-note grid
  const CH = [[48, 64, 67, 71, 74], [45, 61, 67, 71, 76], [50, 65, 69, 72, 76], [43, 65, 69, 71, 76], [52, 67, 71, 74, 79], [45, 64, 67, 73, 76], [50, 65, 69, 72, 77], [43, 62, 65, 71, 76]];
  const TUNE = [79, 0, 76, 74, 0, 71, 0, 0, 73, 0, 76, 0, 79, 0, 81, 0, 77, 0, 76, 74, 0, 72, 0, 0, 71, 0, 74, 0, 77, 0, 76, 0, 79, 0, 0, 83, 81, 0, 79, 0, 76, 0, 73, 0, 76, 0, 0, 0, 77, 76, 74, 0, 72, 0, 69, 0, 71, 0, 74, 0, 72, 0, 0, 0];
  const sched = () => {
    if (!ac || !playing) return;
    while (next < ac.currentTime + .15) {
      const e = 60 / (132 * rush) / 2, i = step % 64, c = CH[i >> 3], b = i % 8;
      if (b === 0 || b === 3 || b === 4 || b === 7) tone(hz(c[0] - (b === 3 || b === 4 ? 5 : 0)), next, e * 1.6, 'triangle', .5, 0, mus);
      if (b === 0 || b === 3 || b === 6) for (const n of c.slice(1)) tone(hz(n), next, e * 1.3, 'sine', .11, 0, mus);
      if (TUNE[i] && (step >> 6) % 2) { tone(hz(TUNE[i]), next, e * 2.2, 'sine', .26, 0, mus); tone(hz(TUNE[i] + 12), next, e, 'sine', .05, 0, mus); }
      noise(next, .04, 8000, b % 2 ? .05 : .09, 1, 'highpass', mus);
      if ([0, 3, 6].includes(b)) noise(next, .03, 2100, .22, 8, 'bandpass', mus);
      next += e; step++;
    }
  };
  const T = () => ac ? ac.currentTime : 0;
  // A voice: buzzy source through two vowel formants
  const voice = (t, f0, f1, len, va, vb, vol) => {
    if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * .35); o.frequency.exponentialRampToValueAtTime(f0 * .8, t + len);
    vib.frequency.value = 7; vg.gain.value = f0 * .025; vib.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.setValueAtTime(vol, t + len * .6); g.gain.exponentialRampToValueAtTime(.001, t + len);
    va.forEach((a, i) => { const b = ac.createBiquadFilter(), k = ac.createGain(); b.type = 'bandpass'; b.Q.value = 7; b.frequency.setValueAtTime(a, t); b.frequency.linearRampToValueAtTime(vb[i], t + len * .8); k.gain.value = [2.2, 1.4, .6][i]; o.connect(b); b.connect(k); k.connect(g); });
    g.connect(cur); o.start(t); vib.start(t); o.stop(t + len + .05); vib.stop(t + len + .05);
  };
  const AH = [800, 1250, 2600], OH = [480, 850, 2500], EE = [320, 2300, 3000];
  const LOUD = { scrape: 3, brakes: 4, swish: 3, kick: 3, skid: 4, beep: 3.5, horn: 2.2, alarm: 1.8, miss: 2, cartHit: 2, thump: 1.6, tick: 1.7, hop: 2, whoosh: 2, crash: 1.4 }; // evens out the mix
  const api = {
    init,
    ready: () => !!ac,
    music(on) { playing = on; if (!ac) return; clearInterval(timer); if (on) { next = ac.currentTime + .05; timer = setInterval(sched, 40); } },
    rush(r) { rush = r; },
    mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .02); },
    roll(v, air) { if (!ac) return; roll.gain.setTargetAtTime(air ? .0 : clamp(v / 26, 0, 1) * .34, ac.currentTime, .05); rollF.frequency.setTargetAtTime(260 + v * 46, ac.currentTime, .05); },
    wind(v, air) { if (!ac) return; windG.gain.setTargetAtTime(clamp((v - 10) / 18, 0, 1) * .16 + (air ? .16 : 0), ac.currentTime, .12); windF.frequency.setTargetAtTime(420 + v * 34 + (air ? 500 : 0), ac.currentTime, .12); },
    engine(vol, rev, pan) { if (!ac) return; const t = ac.currentTime; engG.gain.setTargetAtTime(vol * .2, t, .08); engP.pan.setTargetAtTime(pan, t, .08); engF.frequency.setTargetAtTime(260 + vol * 500, t, .1); for (const o of engO) o.frequency.setTargetAtTime(o.base * rev, t, .12); },
    hush() { for (const g of [roll, windG, engG]) g?.gain.setTargetAtTime(0, ac.currentTime, .04); },
    at(x) { if (ac) { const p = ac.createStereoPanner(); p.pan.value = clamp(x / 8, -.9, .9); p.connect(sfx); cur = p; } return api; }, // pans the next sound only
    hop() { const t = T(); tone(640, t, .09, 'triangle', .16, 480); tone(1730, t, .13, 'sine', .07); noise(t, .05, 300, .35); },
    thump() { const t = T(); tone(105, t, .2, 'sine', .55, 42); noise(t, .1, 260, .5); },
    roof() { const t = T(); tone(150, t, .22, 'triangle', .5, 88); tone(311, t, .3, 'sine', .16); noise(t, .12, 500, .5); },
    pole() { const t = T(); [523, 1377, 2210, 3140].forEach((f, i) => tone(f, t, 1.1 - i * .2, 'sine', .2 / (i + 1))); noise(t, .2, 420, .8); },
    scrape() { const t = T(); noise(t, .28, 2700, .38, 5); noise(t + .02, .22, 4300, .2, 7); tone(1480, t, .22, 'sawtooth', .025, 1130); },
    glass() { const t = T() + .05; noise(t, .16, 6200, .34, .8, 'highpass'); for (let i = 0; i < 9; i++) tone(rnd(2600, 7200), t + rnd(.4), .1, 'sine', .055); },
    splat() { const t = T() + .1; for (let i = 0; i < 3; i++) { noise(t + i * .09, .1, rnd(350, 800), .5, 2); tone(rnd(190, 280), t + i * .09, .09, 'sine', .2, 70); } },
    splash() { const t = T(); noise(t, .4, 1700, .5, .7); noise(t + .07, .5, 3600, .22, .8); for (let i = 0; i < 6; i++) tone(rnd(500, 900), t + .12 + i * .06, .06, 'sine', .07, rnd(1000, 1700)); },
    bonk() { const t = T(); tone(310, t, .16, 'sine', .45, 165); tone(620, t, .07, 'triangle', .14); noise(t, .05, 900, .3); },
    cartHit() { const t = T(); noise(t, .25, 2300, .5, 1.5); for (let i = 0; i < 10; i++) tone(rnd(1500, 5000), t + i * .028, .16, i % 2 ? 'triangle' : 'triangle', .05); },
    swish() { const t = T(); noise(t, .24, 850, .5, 1.1); noise(t + .05, .2, 480, .3, 1); },
    brakes() { const t = T(); tone(2050, t, .42, 'sawtooth', .03, 1790); noise(t, .42, 2100, .13, 9); },
    ignition() { const t = T(); for (let i = 0; i < 4; i++) noise(t + i * .075, .055, 420, .32, 2); tone(48, t + .3, .5, 'sawtooth', .2, 92); },
    ice() { const t = T(); [2093, 2637, 3136, 4186, 3520].forEach((f, i) => tone(f, t + i * .05, .28, 'sine', .1)); noise(t, .12, 5200, .2, 1, 'highpass'); },
    register() { const t = T(); noise(t, .05, 1500, .5, 2); noise(t + .09, .06, 2600, .4, 2); for (const f of [2093, 2637, 4186]) tone(f, t + .15, .85, 'sine', .11); for (let i = 0; i < 6; i++) tone(rnd(3400, 5600), t + .32 + i * .045, .07, 'triangle', .05); },
    tick(n) { const t = T(); tone(n % 2 ? 1250 : 990, t, .05, 'triangle', .07); noise(t, .025, 3200, .2, 4); if (n <= 3) tone(740, t, .22, 'triangle', .22); },
    melt() { const t = T(); for (let i = 0; i < 5; i++) tone(900 - i * 90, t + i * .16, .1, 'sine', .2, 1500 - i * 120); noise(t + .85, .3, 480, .5, 1.5); },
    printer(n) { const t = T(); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) noise(t + i * .1 + k * .02, .017, 2900 + (k % 2) * 700, .17, 5); noise(t + n * .1 + .08, .16, 4200, .34, 1); },
    chime() { const t = T(); [79, 76, 72].forEach((m, i) => { tone(hz(m), t + i * .22, .8, 'sine', .22); tone(hz(m + 12), t + i * .22, .5, 'sine', .05); }); }, // store announcement
    bird() { const t = T(), f = rnd(2600, 3800); for (let i = 0; i < 4; i++) tone(f * rnd(.92, 1.1), t + i * .1, .07, 'sine', .035, f * 1.35); },
    gull() { const t = T(); for (let i = 0; i < 3; i++) voice(t + i * .27, 820, 1280, .24, [1500, 2500, 3400], [1200, 2100, 3100], .035); },
    crickets() { const t = T(); for (let i = 0; i < 9; i++) tone(4300, t + (i / 3 | 0) * .24 + i % 3 * .035, .03, 'sine', .03); },
    farHorn() { const t = T(); for (const f of [330, 415]) tone(f, t, .3, 'triangle', .035); },
    scream() { voice(T(), 190, 430, 1.15, AH, OH, .3); },
    kick() { noise(T(), .14, 700, .4); },
    skid() { noise(T(), .1, 1500, .14, 3); },
    crash() { const t = T(); noise(t, .5, 380, 1.1, .6); for (let i = 0; i < 7; i++) tone(rnd(900, 3400), t + i * .035, .2, 'triangle', .06); tone(120, t, .3, 'sine', .7, 40); },
    clatter() { const t = T(); for (let i = 0; i < 5; i++) tone(rnd(1200, 3800), t + i * .04, .12, 'triangle', .13); noise(t, .16, 1500, .4); },
    pick(n) { const t = T(); tone(hz(76 + n % 8 * 2), t, .12, 'triangle', .2); tone(hz(83 + n % 8 * 2), t + .06, .2, 'triangle', .2); },
    miss(n) { tone(500 + n * 60, T(), .2, 'sine', .18, 1100 + n * 90); },
    gate() { const t = T();[72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * .08, .4, 'triangle', .24)); },
    horn() { const t = T(); for (const f of [392, 494]) tone(f, t, .45, 'sawtooth', .07); },
    alarm() { const t = T(); for (let i = 0; i < 6; i++) tone(i % 2 ? 760 : 980, t + i * .16, .16, 'triangle', .035); },
    beep() { tone(1050, T(), .16, 'triangle', .04); },
    boing() { tone(180, T(), .35, 'sine', .4, 620); },
    whoosh() { noise(T(), .5, 900, .3, .6); },
    yelp(hit) { const t = T(), f = pick([130, 165, 225, 270]); if (hit) voice(t, f * 1.3, f * 2, .38, AH, OH, .26); else if (Math.random() < .5) voice(t, f, f * 1.55, .42, OH, AH, .2); else voice(t, f * 1.5, f * 2.2, .5, AH, EE, .17); },
    end() { const t = T();[67, 66, 65, 60].forEach((n, i) => tone(hz(n), t + i * .22, i === 3 ? .9 : .24, 'triangle', .26)); },
  };
  // Sounds play centred unless at() was called just before
  for (const k in api) if (!['init', 'ready', 'at', 'music', 'rush', 'mute', 'roll', 'wind', 'engine', 'hush'].includes(k)) { const f = api[k]; api[k] = (...a) => { if (!ac) return; const g = ac.createGain(); g.gain.value = LOUD[k] || 1; g.connect(cur); cur = g; f(...a); cur = sfx; }; }
  return api;
})();
