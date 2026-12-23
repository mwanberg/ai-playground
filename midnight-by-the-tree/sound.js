/* Every sound is made here, in the browser. How each voice is built, and why:
   - Phones play little below about 500 Hz, so nothing that matters lives only down there.
   - Struck metal starts with a tap and a burst of clashing overtones that die at once, leaving a pure tone.
   - Real bells ring in near-identical pairs, which beat slowly against each other. That is the warble.
   - Jingles and mark trees are crowds of small events. What sells them is that no two are alike. */
window.crowds = (() => {
  // the two sounds made of hundreds of small ones. Drawn once, early, as plain numbers
  const SR = 44100,
    TAU = Math.PI * 2,
    R = Math.random,
    rnd = (a, b) => a + R() * (b - a),
    kept = {};
  const level = (a, peak) => {
    let m = 0;
    for (const d of a) for (const x of d) m = Math.max(m, Math.abs(x));
    for (const d of a) for (let i = 0; i < d.length; i++) d[i] *= peak / (m || 1);
    return a;
  };
  // a ringing sine written straight into a buffer: far cheaper than an oscillator when there are hundreds
  const ringInto = (d, at, f, g, tau, sr, ph = 0) => {
    const w = (TAU * f) / sr,
      r = Math.exp(-1 / (tau * sr)),
      k = 2 * Math.cos(w) * r,
      r2 = r * r;
    let y1 = (Math.sin(ph - w) / r) * g,
      y2 = (Math.sin(ph - 2 * w) / r2) * g;
    const n = Math.min(d.length, at + Math.floor(tau * 7 * sr));
    for (let i = at; i < n; i++) {
      const y = k * y1 - r2 * y2;
      d[i] += y * Math.min(1, (i - at) / 40);
      y2 = y1;
      y1 = y;
    }
  };
  /* A strap of sleigh bells: thirty-two jingles, each with its own voice, knocked about at random by every step of a trot.
     Each step throws energy in; the energy drains away, and the fewer knocks are left the softer they are. */
  const jingles = () => {
    const n = Math.floor(7.4 * SR),
      d = new Float32Array(n),
      len = Math.floor(0.24 * SR),
      bells = [],
      beats = [],
      dt = 0.001;
    let e = 0,
      k = 0;
    for (let i = 0; i < 32; i++) {
      const h = new Float32Array(len),
        f = 2250 * Math.pow(2, rnd(0, 0.72)),
        tau = rnd(0.022, 0.046);
      ringInto(h, 0, f, 1, tau, SR);
      ringInto(h, 0, f * rnd(1.012, 1.03), 0.5, tau * 0.9, SR);
      ringInto(h, 0, f * rnd(1.95, 2.25), 0.62, tau * 0.7, SR);
      ringInto(h, 0, f * rnd(2.6, 3.1), 0.34, tau * 0.45, SR);
      bells.push(h);
    }
    for (let a = 0, i = 0; a < 7.2; a += 0.315 + rnd(-0.014, 0.014), i++) {
      beats.push([a, (i % 2 ? 0.82 : 1) * rnd(0.85, 1.1)]);
      beats.push([a + 0.15 + rnd(-0.012, 0.012), rnd(0.3, 0.55)]);
    } // step, and the bounce after it
    for (let t = 0; t < 7.35; t += dt) {
      while (k < beats.length && beats[k][0] <= t) e = Math.min(1.25, e + beats[k++][1]);
      e *= Math.exp(-dt / 0.052);
      let want = e * 430 * dt;
      while (want > 0) {
        if (R() < want) {
          const h = bells[Math.floor(R() * 32)],
            at = Math.floor((t + R() * dt) * SR),
            g = Math.pow(e, 0.8) * rnd(0.2, 1),
            m = Math.min(len, n - at);
          for (let j = 0; j < m; j++) d[at + j] += h[j] * g;
        }
        want -= 1;
      }
    }
    return level([d], 0.8);
  };
  // A mark tree: thirty small bars, brushed upward from left to right. A real one has no key; this one is tuned to D, E, F sharp,
  // A and B, two or three bars to a note and no two quite alike, so it shimmers without souring the star's chord
  const FIVE = [
      1760, 1975.53, 2349.32, 2637.02, 2959.96, 3520, 3951.07, 4698.64, 5274.04, 5919.91, 7040, 7902.13,
    ],
    nearest = (f) => FIVE.reduce((a, b) => (Math.abs(Math.log(b / f)) < Math.abs(Math.log(a / f)) ? b : a));
  const shimmer = () => {
    const n = Math.floor(4.2 * SR),
      l = new Float32Array(n),
      r = new Float32Array(n),
      N = 30;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1),
        at = Math.floor((1.15 * Math.pow(u, 0.85) + rnd(0, 0.018)) * SR),
        f = nearest(1850 * Math.pow(4.1, u)) * Math.pow(2, rnd(-13, 13) / 1200),
        g = (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * rnd(0.6, 1) * (1 - 0.45 * u),
        tau = rnd(0.34, 0.55) * (1.25 - 0.55 * u),
        a = 0.25 + 0.5 * u;
      for (const [d, q] of [
        [l, 1 - a],
        [r, a],
      ]) {
        ringInto(d, at, f, g * q, tau, SR, rnd(0, TAU));
        ringInto(d, at, f * 1.0021, g * q * 0.5, tau, SR, rnd(0, TAU));
        if (f * 2.756 < 15000) ringInto(d, at, f * 2.756, g * q * 0.22, tau * 0.3, SR);
      }
    }
    return level([l, r], 0.8);
  };
  const hiss = () => {
    const d = new Float32Array(2 * SR);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    return [d];
  };
  const room = () => {
    const n = Math.floor(3.4 * SR),
      out = []; // a soft, carpeted room with a long quiet tail
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(n);
      let l = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n,
          k = 0.55 * (1 - t) * (1 - t) + 0.05;
        l += (R() * 2 - 1 - l) * k;
        d[i] = l * Math.pow(1 - t, 3.2) * Math.min(1, i / 400);
      }
      out.push(d);
    }
    return out;
  };
  const get = (k, f) => kept[k] || (kept[k] = f());
  return {
    SR,
    jingles: () => get('j', jingles),
    shimmer: () => get('s', shimmer),
    hiss: () => get('h', hiss),
    room: () => get('r', room),
  };
})();

window.makeSound = function (ctx) {
  const TAU = Math.PI * 2,
    now = () => ctx.currentTime,
    R = Math.random,
    rnd = (a, b) => a + R() * (b - a);
  const out = ctx.createGain();
  out.gain.value = 1;
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -14;
  squash.ratio.value = 3;
  squash.attack.value = 0.004;
  squash.release.value = 0.3;
  out.connect(squash);
  squash.connect(ctx.destination);
  const dry = ctx.createGain(),
    wet = ctx.createGain();
  dry.connect(out);
  wet.gain.value = 1;

  const bufs = {},
    crowd = (k) =>
      bufs[k] ||
      (bufs[k] = (() => {
        const a = window.crowds[k](),
          b = ctx.createBuffer(a.length, a[0].length, window.crowds.SR);
        a.forEach((d, i) => b.copyToChannel(d, i));
        return b;
      })());
  const white = crowd('hiss');
  {
    // A convolver only takes a buffer at the context's own sample rate, so the echo is resampled when the rates differ
    const a = window.crowds.room(),
      k = window.crowds.SR / ctx.sampleRate,
      n = Math.floor(a[0].length / k),
      ir = ctx.createBuffer(2, n, ctx.sampleRate);
    a.forEach((d, c) => {
      if (k === 1) return ir.copyToChannel(d, c);
      const o = ir.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const x = i * k,
          j = x | 0,
          f = x - j;
        o[i] = d[j] * (1 - f) + (d[j + 1] || 0) * f;
      }
    });
    const v = ctx.createConvolver();
    v.buffer = ir;
    wet.connect(v);
    const g = ctx.createGain();
    g.gain.value = 0.8;
    v.connect(g);
    g.connect(out);
  }
  const pan = (x) => {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, x));
    return p;
  };
  const filt = (type, f, q) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q) b.Q.value = q;
    return b;
  };
  let sd, sw; // Every sound passes through this pair, so a reset can silence the ones already scheduled
  const fresh = () => {
    sd = ctx.createGain();
    sw = ctx.createGain();
    sd.connect(dry);
    sw.connect(wet);
  };
  fresh();
  const send = (node, d, w) => {
    const a = ctx.createGain(),
      b = ctx.createGain();
    a.gain.value = d;
    b.gain.value = w;
    node.connect(a);
    node.connect(b);
    a.connect(sd);
    b.connect(sw);
  };
  const ping = (dest, f, t, g, dec, type) => {
    const o = ctx.createOscillator(),
      e = ctx.createGain();
    if (type) o.type = type;
    o.frequency.value = f;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.003);
    e.gain.exponentialRampToValueAtTime(g * 0.001 + 1e-6, t + dec);
    o.connect(e);
    e.connect(dest);
    o.start(t);
    o.stop(t + dec + 0.05);
  };

  // a very short knock of noise: the mallet, the clapper, a heel
  const tap = (dest, t, g, f, q, d) => {
    const n = ctx.createBufferSource(),
      b = filt('bandpass', f, q),
      e = ctx.createGain();
    n.buffer = white;
    e.gain.setValueAtTime(g, t);
    e.gain.exponentialRampToValueAtTime(g * 0.001 + 1e-6, t + d);
    n.connect(b);
    b.connect(e);
    e.connect(dest);
    n.start(t, R() * 1.7, d + 0.02);
  };
  // two sines a fraction of a hertz apart
  const pair = (dest, f, t, g, dec, beat) => {
    ping(dest, f - beat / 2, t, g * 0.56, dec);
    ping(dest, f + beat / 2, t, g * 0.44, dec * 0.94);
  };
  const curve = (param, fn, t, dur, n = 64) => {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = fn(i / (n - 1));
    param.setValueAtTime(c[0], t);
    param.setValueCurveAtTime(c, t + 0.001, dur);
  };
  const S = {};
  // D major with its 6th and 9th: any two of these sound well together
  S.scale = [
    293.66, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98, 1760,
    2349.32,
  ];
  // the baubles: glass and small metal, high enough for a phone's speaker
  S.bell = (f, vel, x, kind, t = now(), damp = 1) => {
    // damp under 1: a finger laid on the metal, for quick figures
    const p = pan(x * 0.7),
      len = Math.min(3.6, 1100 / f + 1.3) * damp,
      v = vel * rnd(0.93, 1.05),
      hard = 0.55 + 0.5 * Math.min(1, vel); // Struck harder, it rings brighter
    const br = hard * (kind === 's' ? 1.45 : kind === 'd' ? 0.65 : 1),
      low = Math.max(0, Math.min(1, (640 - f) / 340)); // low bars lean on their overtones
    if (kind === 'f') {
      pair(p, f, t, 0.21 * v, len * 0.7, 0.9);
      ping(p, f * 2, t, (0.012 + 0.07 * low) * v, len * 0.3);
      tap(p, t, 0.16 * v, 620, 1.2, 0.03);
      send(p, 0.7, 0.55);
      return;
    } // felt: a soft thumb of sound
    pair(p, f, t, 0.23 * v, len, rnd(0.9, 1.5));
    ping(p, f, t, 0.07 * v, len * 0.22);
    ping(p, f * 2.0, t, (0.022 + 0.13 * low) * v, len * 0.5);
    ping(p, f * 2.756, t, (0.06 + 0.05 * low) * v * br * rnd(0.85, 1.15), len * 0.26);
    if (f * 5.404 < 15000) ping(p, f * 5.404, t, 0.034 * v * br * rnd(0.8, 1.2), len * 0.09 + 0.03);
    if (f * 8.933 < 15000) ping(p, f * 8.933, t, 0.016 * v * br, 0.05);
    tap(p, t, 0.15 * v * br, Math.min(7800, 2600 + f * 2.2), 1.1, 0.011);
    send(p, 0.75, 0.55);
  };
  // the star: a run of small glass notes up to one long, shimmering one. Purer than the baubles, so it is clearly its own voice
  S.star = (v, t = now()) => {
    const p = pan(0),
      glass = (f, at, g, dec) =>
        [
          [0.9985, 0.5],
          [1.0015, 0.5],
          [2.002, 0.2],
          [3, 0.1],
          [4.01, 0.035],
        ].forEach(([m, a], i) => ping(p, f * m, at, g * a * v, dec * [1, 1, 0.6, 0.36, 0.2][i]));
    [880, 1174.66, 1479.98, 1760].forEach((f, i) => glass(f, t + i * 0.095, 0.13 + i * 0.015, 1.5 + i * 0.2));
    glass(2349.32, t + 0.4, 0.24, 5);
    glass(1174.66, t + 0.4, 0.13, 4.2);
    glass(1479.98, t + 0.43, 0.1, 3.8);
    glass(587.33, t + 0.4, 0.09, 3.4);
    {
      const n = ctx.createBufferSource(),
        g = ctx.createGain();
      n.buffer = crowd('shimmer');
      g.gain.value = 0.15 * v;
      n.connect(g);
      send(g, 0.55, 0.8);
      n.start(t + 0.02);
    }
    send(p, 0.7, 0.95);
  };
  S.swell = (sec, g = 1, t = now()) => {
    // warmth under the lights as they come up
    const lp = filt('lowpass', 420);
    lp.frequency.linearRampToValueAtTime(1300, t + sec);
    lp.frequency.linearRampToValueAtTime(400, t + sec * 2);
    [146.83, 220, 293.66, 369.99, 440, 659.26].forEach((f, i) =>
      [-3, 3].forEach((c) => {
        const o = ctx.createOscillator(),
          e = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = f;
        o.detune.value = c + rnd(-1, 1);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime((0.03 * g) / (1 + i * 0.22), t + sec * (0.55 + i * 0.08));
        e.gain.linearRampToValueAtTime(0, t + sec * 2);
        o.connect(e);
        e.connect(lp);
        o.start(t);
        o.stop(t + sec * 2 + 0.1);
      }),
    );
    send(lp, 0.5, 0.6);
  };
  // They come by along a line, nearest halfway. Loudness carries the distance; the echo stays put while the direct sound grows, so near is clear and far is hazy
  S.sleigh = (dur, peak, from, to, t = now()) => {
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      lp = filt('lowpass', 3000),
      p = ctx.createStereoPanner(),
      dr = ctx.createGain(),
      wt = ctx.createGain(),
      at = 0.5,
      far = 3.6;
    const near = (u) => 1 / Math.sqrt(1 + Math.pow((u - at) * far, 2) * (u < at ? 1 : 1.5));
    const edge = (u) => ss(-0.04, 0.09, u) * (1 - ss(0.7, 1, u)),
      ss = (a, b, x) => {
        x = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return x * x * (3 - 2 * x);
      };
    s.buffer = crowd('jingles');
    s.playbackRate.setValueAtTime(1.012, t);
    s.playbackRate.linearRampToValueAtTime(0.988, t + dur);
    curve(g.gain, (u) => peak * 0.8 * Math.pow(near(u), 1.05) * edge(u), t, dur);
    curve(lp.frequency, (u) => 1900 + 6200 * Math.pow(near(u), 1.6) * Math.min(1, peak + 0.1), t, dur);
    curve(p.pan, (u) => from + (to - from) * ss(0, 1, u), t, dur);
    curve(dr.gain, (u) => 0.1 + 0.75 * Math.pow(near(u), 1.4) * Math.min(1, peak + 0.05), t, dur);
    wt.gain.value = 0.75;
    s.connect(g);
    g.connect(lp);
    lp.connect(p);
    p.connect(dr);
    p.connect(wt);
    dr.connect(sd);
    wt.connect(sw);
    s.start(t, rnd(0, 0.6));
    s.stop(t + dur + 0.1);
  };
  S.breath = (sec, v, t = now()) => {
    const s = ctx.createBufferSource(),
      f = filt('bandpass', 260, 0.9),
      g = ctx.createGain(),
      p = ctx.createStereoPanner();
    s.buffer = white;
    s.loop = true;
    f.frequency.setValueAtTime(260, t);
    f.frequency.linearRampToValueAtTime(820, t + sec * 0.4);
    f.frequency.linearRampToValueAtTime(240, t + sec);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + sec * 0.4);
    g.gain.linearRampToValueAtTime(0, t + sec);
    p.pan.setValueAtTime(-0.6, t);
    p.pan.linearRampToValueAtTime(0.5, t + sec);
    s.connect(f);
    f.connect(g);
    g.connect(p);
    send(p, 0.7, 0.5);
    s.start(t);
    s.stop(t + sec + 0.1);
  };
  // Its overtones are tuned to B minor (B, D, F sharp). A real bell's tenth would be a D sharp, which rubs against every D we play
  S.church = (v, t = now()) => {
    // a village away: the clapper's clang, a note the ear completes from 2, 3 and 4, and a long hum underneath
    const lp = filt('lowpass', 2300),
      p = pan(0.35),
      f = 246.94;
    [
      [0.5, 0.26, 8.5, 0.35],
      [1, 0.34, 6, 0.6],
      [1.189, 0.27, 4.6, 0.75],
      [1.498, 0.12, 3.4, 0.8],
      [2, 0.5, 4.2, 0.9],
      [2.378, 0.1, 2.2, 1.2],
      [2.997, 0.3, 2.4, 1.3],
      [4, 0.2, 1.5, 1.6],
    ].forEach(([m, a, d, beat]) => pair(lp, f * m, t, a * 0.32 * v, d, beat));
    [
      [5.43, 0.09, 0.5],
      [6.79, 0.07, 0.34],
      [8.21, 0.05, 0.22],
    ].forEach(([m, a, d]) => ping(lp, f * m, t, a * 0.3 * v, d));
    tap(lp, t, 0.16 * v, 1700, 0.9, 0.035);
    lp.connect(p);
    send(p, 0.22, 0.95);
  };
  S.cut = () => {
    const o = [sd, sw];
    o.forEach((g) => g.gain.setTargetAtTime(0, now(), 0.22));
    fresh();
    setTimeout(() => o.forEach((g) => g.disconnect()), 2500);
  };
  S.mute = (off) => out.gain.setTargetAtTime(off ? 0 : 1, now(), 0.12);
  return S;
};
