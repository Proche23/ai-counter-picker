"use strict";
/* The region particles (theme.js turns them on, off and still), drawn on their own thread: theme.js hands this
   file the canvas (an OffscreenCanvas, in a Web Worker), so nothing the page does (a pick being drawn, the
   analysis arriving, a long list) can make the particles stutter. Where a browser can't do that, theme.js loads
   this same file on the page and draws there, as before.
   One canvas behind the page (over the champion art and its dark wash, under everything else) with a light field
   for the region, in the theme's own colours: Hextech sparks, Noxus embers, Freljord snow, Ionia petals, Shurima
   sand, Targon stars, Void motes drawn to the centre... About 20-70 particles (fewer on a small window). It
   answers the mouse: particles part around the pointer and are swept along when it moves (Targon's stars near it
   join up into constellations), and a click on empty space casts the region's own burst there (a puff of snow, a
   swirl of petals, rising embers or bubbles; the Void's motes are pulled in instead).
   Messages (theme.js): init {canvas, W, H, dpr} · size {W, H, dpr} · theme {id, cols: {name: "r,g,b"}} ·
   state {field, full} (field: on, the page in view, no game running; full: Full effects, else it holds still) ·
   ptr {x, y, vx, vy} · ptrOff · burst {x, y, o} · cast {x, y, k} · sig {x, y} (the region's signature moment) ·
   quality {dens, fps, res, extras, idle} (2026-12-12, theme.js's governor: how many particles (share of the
   region's), at most how many frames a second, the canvas's resolution (share of the screen's), the extras
   (Targon's constellations and shooting stars, the regions' moments) and idle (no mouse or keys for a while:
   30 frames a second at most). stats answers {frames, slow, worst, cost (ms of drawing a frame, mean), cap (its frame
   budget), ...} so the governor can tell a struggling machine from a busy moment. */
(function (G) {
  const PRESETS = {
    hextech:     { kind: "glow", n: 46, size: [0.9, 2.4], vx: [-4, 4], vy: [-15, -6], sway: 9, tw: 1, cols: ["energy", "accent", "energy-hi"] },
    piltover:    { kind: "glow", n: 40, size: [0.9, 2.2], vx: [5, 13], vy: [-10, -4], sway: 5, tw: 1.4, cols: ["accent", "accent-hi", "energy"] },
    zaun:        { kind: "bubble", n: 30, size: [2, 6], vx: [-3, 3], vy: [-22, -9], sway: 14, tw: 0, cols: ["accent", "energy", "accent-hi"] },
    noxus:       { kind: "ember", n: 54, size: [0.9, 2.3], vx: [-8, 8], vy: [-36, -16], sway: 18, tw: 1.6, cols: ["energy", "accent", "energy-hi"] },
    demacia:     { kind: "glow", n: 36, size: [1.1, 2.8], vx: [-3, 3], vy: [3, 9], sway: 8, tw: 0.8, cols: ["accent-hi", "accent", "energy-hi"] },
    freljord:    { kind: "snow", n: 70, size: [1, 3.2], vx: [-7, 3], vy: [14, 34], sway: 22, tw: 0, cols: ["white", "accent-hi", "energy-hi"] },
    ionia:       { kind: "petal", n: 24, size: [4, 7], vx: [8, 20], vy: [10, 22], sway: 26, tw: 0, cols: ["accent", "accent-hi", "energy"] },
    shurima:     { kind: "glow", n: 64, size: [0.7, 1.8], vx: [26, 60], vy: [-3, 3], sway: 6, tw: 1, cols: ["accent", "accent-hi", "energy"] },
    targon:      { kind: "star", n: 72, size: [0.6, 1.9], vx: [-0.6, 0.6], vy: [-0.6, 0.6], sway: 0, tw: 2.2, cols: ["white", "accent-hi", "energy"] },
    shadowisles: { kind: "wisp", n: 16, size: [20, 48], vx: [-8, 8], vy: [-6, -2], sway: 20, tw: 0, cols: ["accent", "energy"] },
    bilgewater:  { kind: "bubble", n: 28, size: [1.5, 4.5], vx: [-4, 4], vy: [-18, -8], sway: 12, tw: 0, cols: ["energy", "accent-hi"] },
    bandle:      { kind: "glow", n: 44, size: [1.1, 2.8], vx: [-8, 8], vy: [-8, 8], sway: 14, tw: 2, cols: ["accent", "energy", "accent-hi"] },
    ixtal:       { kind: "leaf", n: 20, size: [4, 7], vx: [-10, 10], vy: [12, 24], sway: 30, tw: 0, cols: ["accent", "energy", "accent-dk"] },
    void:        { kind: "void", n: 48, size: [0.9, 2.4], vx: [0, 0], vy: [0, 0], sway: 0, tw: 1, cols: ["accent", "energy", "accent-hi"] },
  };
  const COLOUR_KEYS = ["energy", "accent", "energy-hi", "accent-hi", "white", "accent-dk"];   // (what theme.js sends)
  const GLOW = new Set(["glow", "ember", "star", "void"]);   // (these add light: drawn with "lighter")
  const PUSH = { star: 0.2, wisp: 0.6 };   // how hard the pointer pushes (stars barely move, mist drifts aside)
  const CAST = { snow: 50, petal: 36, leaf: 40, bubble: -70, ember: -80, wisp: -12 };   // a cast's pull: + falls, - rises
  const now = () => performance.now();
  const nextFrame = typeof G.requestAnimationFrame === "function" ? (f) => G.requestAnimationFrame(f) : (f) => setTimeout(() => f(now()), 16);
  const cancelFrame = typeof G.cancelAnimationFrame === "function" ? (id) => G.cancelAnimationFrame(id) : (id) => clearTimeout(id);

  function make(cv) {
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, raf = 0, last = 0, clock = 0;
    const stats = { frames: 0, slow: 0, worst: 0, cost: 0 };   // (frames drawn, gaps over 2 frame budgets, the longest gap, ms drawing)
    // (2026-12-12) the governor's settings: share of the region's particles, frames a second at most, the canvas's
    // resolution, the extras, and idle (half the frames: nobody's moving the mouse)
    const Q = { dens: 1, fps: 130, res: 1, extras: true, idle: false };
    let dprWant = 1;
    let preset = PRESETS.hextech, cols = {}, rgbs = [], sprites = [], parts = [], bursts = [], casts = [], rings = [], shooting = null;
    let fills = [];   // (each colour's fill and stroke strings, made once per theme: none are built per particle per frame)
    const near = [];   // (Targon's stars near the pointer: x, y, distance, reused every frame)
    const st = { field: false, full: false };
    const ptr = { x: 0, y: 0, vx: 0, vy: 0, on: false };   // the mouse: where, how fast
    const rnd = (a, b) => a + Math.random() * (b - a);
    function sprite(rgb, hard) {   // a soft round light, drawn once per colour and scaled for each particle
      const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(64, 64) : Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
      const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, `rgba(${rgb},1)`);
      r.addColorStop(hard ? 0.16 : 0.1, `rgba(${rgb},.85)`);
      r.addColorStop(hard ? 0.3 : 0.38, `rgba(${rgb},.22)`);
      r.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
      return c;
    }
    function colours() {
      rgbs = preset.cols.map((k) => cols[k] || "240,230,210");
      sprites = rgbs.map((rgb) => sprite(rgb, preset.kind === "ember" || preset.kind === "star"));
      fills = rgbs.map((rgb) => ({ solid: `rgb(${rgb})`, a9: `rgba(${rgb},.9)`, a85: `rgba(${rgb},.85)`, a8: `rgba(${rgb},.8)`, a5: `rgba(${rgb},.5)` }));
    }
    function sweep(list, alive) {   // (drops the finished ones in place: no new array on every frame)
      let j = 0;
      for (let i = 0; i < list.length; i++) if (alive(list[i])) list[j++] = list[i];
      list.length = j;
    }
    const liveFx = (p) => p.life < p.max;
    function spawn(p, anywhere) {
      const P = preset;
      p.s = rnd(P.size[0], P.size[1]);
      p.vx = rnd(P.vx[0], P.vx[1]);
      p.vy = rnd(P.vy[0], P.vy[1]);
      p.c = Math.floor(Math.random() * rgbs.length);
      p.ph = Math.random() * 6.283;
      p.f = rnd(0.25, 0.7);
      p.a = P.kind === "wisp" ? rnd(0.05, 0.11) : rnd(0.35, 0.9);
      p.rot = Math.random() * 6.283;
      p.vr = rnd(-1.2, 1.2);
      p.ox = p.oy = 0;   // (where the pointer has pushed it: drifts back to nothing)
      if (P.kind === "void") {   // around the centre, slowly falling in
        p.r = anywhere ? rnd(40, Math.max(W, H) * 0.62) : rnd(0.5, 0.64) * Math.max(W, H);
        p.t = Math.random() * 6.283;
        p.w = rnd(0.05, 0.16) * (Math.random() < 0.5 ? -1 : 1);
        return p;
      }
      if (anywhere) { p.x = rnd(0, W); p.y = rnd(0, H); return p; }
      // come in from the edge it's moving away from
      if (Math.abs(p.vx) > Math.abs(p.vy)) { p.x = p.vx > 0 ? -20 : W + 20; p.y = rnd(0, H); }
      else { p.y = p.vy > 0 ? -20 : H + 20; p.x = rnd(0, W); }
      return p;
    }
    function seed() {
      const area = (W * H) / (1440 * 900);
      const n = Math.round(preset.n * Q.dens * Math.min(1.35, Math.max(0.32, area)));
      parts = Array.from({ length: n }, () => spawn({}, true));
      shooting = null;
    }
    function size(w, h, dpr) {
      dprWant = dpr;
      dpr = Math.max(0.75, dpr * Q.res);   // (the governor's resolution: soft lights look the same a little smaller)
      W = w;
      H = h;
      cv.width = Math.max(1, Math.round(W * dpr));
      cv.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function drawOne(p, alpha) {
      const kind = preset.kind, x = p.x + (p.ox || 0), y = p.y + (p.oy || 0);
      if (GLOW.has(kind) || kind === "snow" || kind === "wisp") {
        const r = kind === "wisp" ? p.s : kind === "snow" ? p.s * 2.2 : p.s * 4;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites[p.c], x - r, y - r, r * 2, r * 2);
        if (kind === "star" && alpha > 0.82 && p.s > 1.3) {   // a bright star glints
          ctx.globalAlpha = (alpha - 0.82) * 3;
          ctx.fillStyle = fills[p.c].solid;
          ctx.fillRect(x - p.s * 5, y - 0.4, p.s * 10, 0.8);
          ctx.fillRect(x - 0.4, y - p.s * 5, 0.8, p.s * 10);
        }
        return;
      }
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      if (kind === "bubble") {
        ctx.strokeStyle = fills[p.c].a9;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.283); ctx.stroke();
        ctx.fillStyle = fills[p.c].a5;
        ctx.beginPath(); ctx.arc(-p.s * 0.35, -p.s * 0.35, p.s * 0.22, 0, 6.283); ctx.fill();
      } else if (kind === "petal") {
        ctx.fillStyle = fills[p.c].a85;
        ctx.scale(1, 0.55 + 0.35 * Math.sin(p.ph + clock * 2));   // (it turns as it falls)
        ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.62, 0, 0, 6.283); ctx.fill();
      } else if (kind === "leaf") {
        ctx.scale(1, 0.7 + 0.3 * Math.sin(p.ph + clock * 1.6));
        ctx.fillStyle = fills[p.c].a8;
        ctx.beginPath();
        ctx.moveTo(0, -p.s);
        ctx.quadraticCurveTo(p.s * 0.9, 0, 0, p.s);
        ctx.quadraticCurveTo(-p.s * 0.9, 0, 0, -p.s);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.25)";
        ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.moveTo(0, -p.s * 0.8); ctx.lineTo(0, p.s * 0.8); ctx.stroke();
      }
      ctx.restore();
    }
    // ---------------------------------------------------------------- the region's signature moment
    // Now and then (every 16-30 s, Full effects only), when a pick locks in, and on a double-click on empty space,
    // the region does its own thing for a few seconds: a pulse through Hextech's honeycomb, a light sweep over
    // Piltover's glass, a chemtech surge from Zaun's depths, a Noxian blade slash, Demacia's rays of light,
    // the Freljord's aurora, a spirit gust through Ionia's petals, Shurima's sun disc, a meteor shower over
    // Targon, the Black Mist rolling in, Bilgewater's waves, a Bandle portal popping open, Ixtal's elements
    // circling, a rift tearing open in the Void. Each is drawn for its few seconds only, then nothing is.
    let themeId = "hextech", sig = null, sigWait = rnd(9, 16);
    const soft = new Map();   // "r,g,b" -> a soft round light (the big glows)
    const softOf = (rgb) => { if (!soft.has(rgb)) soft.set(rgb, sprite(rgb, false)); return soft.get(rgb); };
    const hard = new Map();   // (the small bright ones)
    const hardOf = (rgb) => { if (!hard.has(rgb)) hard.set(rgb, sprite(rgb, true)); return hard.get(rgb); };
    const C = (k) => cols[k] || rgbs[0] || "240,230,210";
    const env = (k, a = 0.18, b = 0.3) => (k < a ? k / a : k > 1 - b ? Math.max(0, (1 - k) / b) : 1);   // in, hold, out
    const ease = (k) => k * k * (3 - 2 * k);
    let strip = null, stripFor = "";   // (the aurora's vertical band of colour, drawn once per theme)
    function auroraStrip() {
      const key = C("energy") + C("accent");
      if (strip && stripFor === key) return strip;
      const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(4, 128) : Object.assign(document.createElement("canvas"), { width: 4, height: 128 });
      const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, `rgba(${C("accent")},0)`);
      gr.addColorStop(0.35, `rgba(${C("accent")},.55)`);
      gr.addColorStop(0.7, `rgba(${C("energy")},.9)`);
      gr.addColorStop(1, `rgba(${C("energy")},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 4, 128);
      strip = c; stripFor = key;
      return strip;
    }
    function hexPath(x, y, r) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        if (i) ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      ctx.closePath();
    }
    function throwBits(x, y, n, rgbList, up = 1) {   // light thrown from a point (falls back down): the moments' sparks
      for (let i = 0; i < n; i++) {
        const ang = rnd(0, 6.283), v = rnd(60, 260);
        const rgb = rgbList[i % rgbList.length];
        bursts.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - rnd(40, 140) * up, s: rnd(0.7, 1.8), life: 0, max: rnd(0.6, 1.2), sp: hardOf(rgb) });
      }
    }
    const SIGS = {
      hextech: { max: 1.9, make: (x, y) => ({ x, y }), draw(s, k) {   // a pulse through the honeycomb
        const sz = 30, hw = sz * Math.sqrt(3), vh = sz * 1.5, band = 80;
        const R = 30 + ease(k) * Math.hypot(W, H) * 0.6, fade = 1 - k;
        ctx.strokeStyle = `rgb(${C("energy")})`;
        ctx.lineWidth = 1.2;
        const r0 = Math.max(-1, Math.floor((s.y - R - band) / vh)), r1 = Math.min(Math.ceil(H / vh) + 1, Math.ceil((s.y + R + band) / vh));
        const c0 = Math.max(-1, Math.floor((s.x - R - band) / hw)), c1 = Math.min(Math.ceil(W / hw) + 1, Math.ceil((s.x + R + band) / hw));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
          const cx = c * hw + (r & 1 ? hw / 2 : 0), cy = r * vh, off = Math.abs(Math.hypot(cx - s.x, cy - s.y) - R);
          if (off > band) continue;
          ctx.globalAlpha = (1 - off / band) * 0.8 * fade;
          hexPath(cx, cy, sz * 0.9);
          ctx.stroke();
        }
      } },
      piltover: { max: 1.7, make: () => ({}), draw(s, k) {   // a light sweep over glass and brass
        const span = W + H * 0.6, p = -0.25 * span + ease(k) * 1.5 * span, w = 120;
        ctx.save();
        ctx.transform(1, 0, -0.55, 1, 0, 0);
        for (const [dx, ww, a, col] of [[0, w, 0.22, "accent-hi"], [-w * 0.9, w * 0.3, 0.16, "energy"]]) {
          const g = ctx.createLinearGradient(p + dx - ww, 0, p + dx + ww, 0);
          g.addColorStop(0, `rgba(${C(col)},0)`);
          g.addColorStop(0.5, `rgba(${C(col)},${a})`);
          g.addColorStop(1, `rgba(${C(col)},0)`);
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.fillRect(p + dx - ww, 0, ww * 2, H);
        }
        ctx.restore();
      } },
      zaun: { max: 4.2, make: () => ({ b: Array.from({ length: 8 }, () => ({ x: rnd(0, W), y: H + rnd(20, 120), r: rnd(110, 230), vy: rnd(-95, -45), vx: rnd(-12, 12), c: Math.random() < 0.6 ? "accent" : "energy" })) }),
        draw(s, k, t) {   // a chemtech surge from below
          const a = env(k, 0.25, 0.45) * 0.26;
          for (const b of s.b) {
            ctx.globalAlpha = a;
            ctx.drawImage(softOf(C(b.c)), b.x + b.vx * t - b.r, b.y + b.vy * t - b.r, b.r * 2, b.r * 2);
          }
          if (!s.popped && k > 0.45) {
            s.popped = true;
            for (const b of s.b.slice(0, 4)) throwBits(b.x + b.vx * t, Math.min(H - 20, b.y + b.vy * t), 7, [C("accent"), C("energy")], 0.6);
          }
        } },
      noxus: { max: 1.6, make: (x, y) => {
          const ax = rnd(-0.1, 0.25) * W, ay = rnd(0.15, 0.6) * H, bx = ax + rnd(0.6, 0.85) * W, by = ay + rnd(-0.25, 0.25) * H;
          return { ax, ay, bx, by, cx: (ax + bx) / 2 + rnd(-60, 60), cy: (ay + by) / 2 - rnd(80, 160) };
        }, draw(s, k) {   // a blade slash, then embers off its edge
          const e = Math.min(1, k * 5), fade = k < 0.2 ? 1 : Math.max(0, 1 - (k - 0.2) / 0.8);
          const pt = (t) => [(1 - t) * (1 - t) * s.ax + 2 * (1 - t) * t * s.cx + t * t * s.bx, (1 - t) * (1 - t) * s.ay + 2 * (1 - t) * t * s.cy + t * t * s.by];
          const N = 28;
          for (const [lw, a, col] of [[12, 0.12, "accent"], [5, 0.42, "energy"], [1.6, 0.95, "accent-hi"]]) {
            ctx.strokeStyle = `rgb(${C(col)})`;
            for (let i = 0; i < N; i++) {   // (tapered: thin at both ends)
              const t0 = (i / N) * e, t1 = ((i + 1) / N) * e, [x0, y0] = pt(t0), [x1, y1] = pt(t1);
              ctx.globalAlpha = a * fade;
              ctx.lineWidth = lw * Math.sin(Math.PI * (i + 0.5) / N);
              ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            }
          }
          if (!s.sparked && e >= 1) {
            s.sparked = true;
            for (let i = 0; i < 9; i++) { const [x, y] = pt(rnd(0.1, 0.95)); throwBits(x, y, 4, [C("energy"), C("accent")], -0.4); }
          }
        } },
      demacia: { max: 4.6, make: () => ({ r: Array.from({ length: 5 }, (_, i) => ({ x: (0.12 + i * 0.19 + rnd(-0.05, 0.05)) * W, w: rnd(40, 100), tilt: rnd(-0.22, 0.12), ph: rnd(0, 6.283) })) }),
        draw(s, k, t) {   // rays of light from above
          const a0 = env(k, 0.3, 0.4);
          for (const r of s.r) {
            const sway = Math.sin(t * 0.7 + r.ph) * 18, bx = r.x + r.tilt * H + sway;
            const g = ctx.createLinearGradient(0, 0, 0, H * 0.95);
            g.addColorStop(0, `rgba(${C("accent-hi")},${0.16 * a0})`);
            g.addColorStop(0.6, `rgba(${C("accent")},${0.05 * a0})`);
            g.addColorStop(1, `rgba(${C("accent")},0)`);
            ctx.globalAlpha = 1;
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(r.x - r.w * 0.22, -10); ctx.lineTo(r.x + r.w * 0.22, -10);
            ctx.lineTo(bx + r.w, H * 0.95); ctx.lineTo(bx - r.w, H * 0.95);
            ctx.closePath(); ctx.fill();
          }
        } },
      freljord: { max: 6.5, make: () => ({ ph: rnd(0, 6.283) }), draw(s, k, t) {   // the aurora
        const N = 90, sw = (W / N) * 1.9, img = auroraStrip(), a0 = env(k, 0.25, 0.35) * 0.5;
        for (let i = 0; i < N; i++) {
          const x = (i / N) * W, u = i / N;
          const yc = Math.min(H * 0.17, 190) + Math.sin(u * 7 + t * 0.7 + s.ph) * H * 0.05 + Math.sin(u * 2.3 - t * 0.3) * H * 0.04;
          const h = H * (0.13 + 0.05 * Math.sin(u * 9 + t * 1.1));
          ctx.globalAlpha = a0 * (0.55 + 0.45 * Math.sin(u * 13 + t * 1.6 + s.ph));
          ctx.drawImage(img, 1, 0, 2, 128, x, yc - h / 2, sw, h);   // (its middle: no fading edges, no seams)
        }
      } },
      ionia: { max: 2.4, push: 260, make: () => ({ l: Array.from({ length: 10 }, () => ({ y: rnd(0.08, 0.92) * H, len: rnd(160, 320), d: rnd(0, 0.35), amp: rnd(6, 16), f: rnd(0.008, 0.016) })) }),
        draw(s, k) {   // a spirit gust: wind through the petals (they're blown along too)
          ctx.strokeStyle = `rgb(${C("accent-hi")})`;
          ctx.lineWidth = 1.2;
          for (const l of s.l) {
            const u = Math.min(1, Math.max(0, (k - l.d) / 0.6));
            if (u <= 0 || u >= 1) continue;
            const x1 = -l.len + ease(u) * (W + 2 * l.len);
            ctx.globalAlpha = 0.35 * Math.sin(Math.PI * u);
            ctx.beginPath();
            for (let j = 0; j <= 10; j++) {
              const x = x1 - l.len + (j / 10) * l.len, y = l.y + Math.sin(x * l.f) * l.amp - j * 1.5;
              if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            }
            ctx.stroke();
          }
        } },
      shurima: { max: 5, push: 120, make: () => ({ x: rnd(0.25, 0.75) * W, y: rnd(0.12, 0.24) * H }), draw(s, k, t) {   // the sun disc rises
        const a0 = env(k, 0.3, 0.4), rise = (1 - ease(Math.min(1, k * 2))) * 40, y = s.y + rise;
        ctx.globalAlpha = 0.3 * a0;
        ctx.drawImage(softOf(C("accent")), s.x - 190, y - 190, 380, 380);
        ctx.strokeStyle = `rgb(${C("accent-hi")})`;
        ctx.globalAlpha = 0.5 * a0;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(s.x, y, 34, 0, 6.283); ctx.stroke();
        ctx.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * 6.283 + t * 0.25, r1 = 46, r2 = 84 + 18 * Math.sin(t * 2 + i * 1.7);
          ctx.globalAlpha = (i % 2 ? 0.18 : 0.32) * a0;
          ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.lineTo(s.x + Math.cos(a) * r2, y + Math.sin(a) * r2); ctx.stroke();
        }
      } },
      targon: { max: 3.2, make: () => ({ m: Array.from({ length: 8 }, (_, i) => ({ d: i * 0.28 + rnd(0, 0.2), x: rnd(-0.05, 0.65) * W, y: rnd(0, 0.35) * H, vx: rnd(520, 700), vy: rnd(170, 260) })) }),
        draw(s, k, t) {   // a meteor shower
          ctx.lineWidth = 1.8;
          for (const m of s.m) {
            const u = (t - m.d) / 0.75;
            if (u <= 0 || u >= 1) continue;
            const x = m.x + m.vx * (t - m.d), y = m.y + m.vy * (t - m.d), tx = x - m.vx * 0.28, ty = y - m.vy * 0.28;
            const g = ctx.createLinearGradient(x, y, tx, ty);
            g.addColorStop(0, `rgba(${C("white")},${0.95 * (1 - u)})`);
            g.addColorStop(0.3, `rgba(${C("accent-hi")},${0.5 * (1 - u)})`);
            g.addColorStop(1, `rgba(${C("accent")},0)`);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = g;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
          }
        } },
      shadowisles: { max: 5.5, make: () => ({ b: Array.from({ length: 11 }, (_, i) => ({ x: (i / 10) * W + rnd(-60, 60), y: H + rnd(40, 140), r: rnd(140, 260), vy: rnd(-70, -35), vx: rnd(18, 40), c: i % 3 ? "accent" : "energy" })) }),
        draw(s, k, t) {   // the Black Mist rolls in from the shore
          const a = env(k, 0.3, 0.45) * 0.2;
          for (const b of s.b) {
            ctx.globalAlpha = a;
            ctx.drawImage(softOf(C(b.c)), b.x + b.vx * t - b.r, b.y + b.vy * t - b.r, b.r * 2, b.r * 2);
          }
        } },
      bilgewater: { max: 4.8, make: () => ({ ph: rnd(0, 6.283) }), draw(s, k, t) {   // waves along the bottom
        const a0 = env(k, 0.3, 0.4);
        for (let L = 0; L < 3; L++) {
          const base = H - a0 * H * (0.035 + L * 0.03), A = 10 + L * 5, f = 0.006 + L * 0.002, sp = 1.1 - L * 0.25;
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W + 24; x += 24) ctx.lineTo(x, base + Math.sin(x * f + t * sp * 2 + s.ph + L) * A);
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.globalAlpha = 0.09 + 0.04 * (2 - L);
          ctx.fillStyle = `rgb(${C(L === 1 ? "accent" : "energy")})`;
          ctx.fill();
          ctx.globalAlpha = 0.3 * a0;
          ctx.strokeStyle = `rgb(${C("energy-hi")})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      } },
      bandle: { max: 1.9, make: (x, y) => ({ x, y }), draw(s, k, t) {   // a yordle portal pops open
        const r = 64 * Math.sin(Math.PI * Math.min(1, k * 1.1));
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * 6.283 + t * 5 * (i % 2 ? 1 : -1), rr = r * (0.45 + 0.55 * ((i % 3) / 2));
          ctx.globalAlpha = 0.85 * (1 - k * 0.6);
          const sp = sprites[i % sprites.length], q = 6;
          ctx.drawImage(sp, s.x + Math.cos(a) * rr - q, s.y + Math.sin(a) * rr * 0.8 - q, q * 2, q * 2);
        }
        if (!s.popped && k > 0.5) { s.popped = true; throwBits(s.x, s.y, 34, rgbs, 1); }
      } },
      ixtal: { max: 2.8, make: (x, y) => ({ x, y }), draw(s, k, t) {   // the elements circle, then burst into leaves
        const R = 54 * (1 - 0.35 * k), keys = ["accent", "energy", "accent-hi"];
        for (let i = 0; i < 3; i++) {
          for (let j = 5; j >= 0; j--) {   // (each with its trail)
            const a = t * 3.2 - j * 0.12 + (i * 6.283) / 3, q = 16 - j * 2;
            ctx.globalAlpha = (j ? 0.22 : 0.9) * env(k, 0.15, 0.2);
            ctx.drawImage(hardOf(C(keys[i])), s.x + Math.cos(a) * R - q, s.y + Math.sin(a) * R - q, q * 2, q * 2);
          }
        }
        if (!s.cast && k > 0.85) { s.cast = true; cast(s.x, s.y, 0.8); }
      } },
      void: { max: 2.4, make: (x, y) => {
          const L = rnd(170, 300), a = rnd(-0.7, 0.7), pts = [];
          for (let i = 0; i <= 14; i++) { const u = i / 14 - 0.5; pts.push([u * L, (i % 2 ? 1 : -1) * rnd(3, 11) * Math.sin(Math.PI * (i / 14))]); }
          return { x, y, a, pts };
        }, draw(s, k) {   // a rift tears open, then closes
          const open = Math.sin(Math.PI * k), n = s.pts.length - 1;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.a);
          const edge = (sgn) => s.pts.map(([x, y], i) => [x, y + sgn * open * 20 * Math.sin(Math.PI * (i / n))]);
          const up = edge(-1), dn = edge(1).reverse();
          ctx.beginPath();
          [...up, ...dn].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 0.7 * open;
          ctx.fillStyle = "rgb(4,0,10)";
          ctx.fill();
          ctx.globalCompositeOperation = "lighter";
          for (const [lw, a, col] of [[7, 0.22, "energy"], [1.4, 0.9, "accent-hi"]]) {
            ctx.globalAlpha = a * open;
            ctx.lineWidth = lw;
            ctx.strokeStyle = `rgb(${C(col)})`;
            ctx.stroke();
          }
          ctx.restore();
          if (!s.cast && k > 0.55) { s.cast = true; cast(s.x, s.y, 0.7); }
        } },
    };
    function fireSig(x, y) {   // the region's moment, at (x, y) for the ones that happen at a point
      const S = SIGS[themeId];
      if (!S || !st.field || !st.full) return;
      x = x ?? rnd(0.2, 0.8) * W;
      y = y ?? rnd(0.25, 0.65) * H;
      sig = { S, s: S.make(x, y), life: 0 };
      sigWait = rnd(16, 30);
      if (!raf) go();
    }
    function stepSig(dt) {
      if (!sig) {
        sigWait -= dt;
        if (sigWait <= 0) { if (Q.extras) fireSig(); else sigWait = rnd(16, 30); }
        return;
      }
      sig.life += dt;
      if (sig.life >= sig.S.max) { sig = null; return; }
      if (sig.S.push) {   // (a gust: the region's own particles blown along with it)
        const g = sig.S.push * dt * Math.sin(Math.PI * (sig.life / sig.S.max));
        for (const p of parts) p.ox += g;
      }
    }
    function drawSig() {
      if (!sig) return;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1;
      sig.S.draw(sig.s, Math.min(1, sig.life / sig.S.max), sig.life);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    function step(dt) {
      stepSig(dt);
      const P = preset, cx = W * 0.5, cy = H * 0.42;
      const R = 150, push = 560 * (PUSH[P.kind] ?? 1), back = Math.min(1, dt * 1.4), still = Math.max(0, 1 - dt * 5);
      ptr.vx *= still; ptr.vy *= still;   // (a pointer that stops stops stirring; it still parts the field)
      for (const p of parts) {
        if (P.kind === "void") {
          p.t += p.w * dt * (1 + 90 / Math.max(p.r, 30));
          p.r -= dt * (10 + 1800 / Math.max(p.r, 30));
          if (p.r < 26) spawn(p, false);
          p.x = cx + Math.cos(p.t) * p.r;
          p.y = cy + Math.sin(p.t) * p.r * 0.62;
        } else {
          p.x += (p.vx + Math.sin(clock * p.f + p.ph) * P.sway) * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
          if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) spawn(p, false);
        }
        if (ptr.on) {   // near the pointer: pushed away from it, and carried the way it's moving
          const dx = p.x + p.ox - ptr.x, dy = p.y + p.oy - ptr.y, d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1, k = 1 - d / R;
            p.ox += ((dx / d) * k * k * push + ptr.vx * k * 0.3) * dt;
            p.oy += ((dy / d) * k * k * push + ptr.vy * k * 0.3) * dt;
          }
        }
        if (p.ox || p.oy) {   // ...then it drifts back to its own path
          p.ox -= p.ox * back;
          p.oy -= p.oy * back;
          if (Math.abs(p.ox) + Math.abs(p.oy) < 0.05) p.ox = p.oy = 0;
        }
      }
      for (const p of casts) {   // a cast: thrown out, slowing, then falling or rising the way the region's particles do
        p.life += dt;
        const drag = Math.max(0, 1 - dt * p.drag);
        p.vx *= drag;
        p.vy = p.vy * drag + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt * 3;
      }
      if (casts.length) sweep(casts, liveFx);
      for (const r of rings) r.life += dt;
      if (rings.length) sweep(rings, liveFx);
      if (P.kind === "star") {   // now and then a shooting star crosses the top of the sky
        if (!shooting && Q.extras && Math.random() < dt / 7) shooting = { x: rnd(W * 0.1, W * 0.7), y: rnd(10, H * 0.3), vx: rnd(380, 560), vy: rnd(90, 160), life: 0 };
        if (shooting) { shooting.life += dt; shooting.x += shooting.vx * dt; shooting.y += shooting.vy * dt; if (shooting.life > 0.9) shooting = null; }
      }
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = GLOW.has(preset.kind) ? "lighter" : "source-over";
      for (const p of parts) {
        const tw = preset.tw ? 0.55 + 0.45 * Math.sin(clock * preset.tw * p.f * 3 + p.ph) : 1;
        drawOne(p, p.a * tw);
      }
      if (preset.kind === "star" && ptr.on && st.full && Q.extras) constellations();
      drawSig();
      for (const p of casts) drawOne(p, p.a * Math.min(1, 2 * (1 - p.life / p.max)));
      if (rings.length) {   // a cast's ring: out from the point (in, for the Void)
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgb(${rgbs[0]})`;
        for (const r of rings) {
          const k = r.life / r.max, e = 1 - Math.pow(1 - k, 3);
          ctx.globalAlpha = (1 - k) * 0.75;
          ctx.lineWidth = 0.6 + 1.6 * (1 - k);
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.inward ? 4 + 116 * r.k * (1 - e) : 6 + 84 * r.k * e, 0, 6.283);
          ctx.stroke();
        }
      }
      if (shooting) {
        const g = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - shooting.vx * 0.18, shooting.y - shooting.vy * 0.18);
        g.addColorStop(0, `rgba(${rgbs[0]},${0.9 * (1 - shooting.life / 0.9)})`);
        g.addColorStop(1, `rgba(${rgbs[0]},0)`);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(shooting.x, shooting.y); ctx.lineTo(shooting.x - shooting.vx * 0.18, shooting.y - shooting.vy * 0.18); ctx.stroke();
      }
      if (bursts.length) {   // the draft-complete burst: light thrown toward the favoured team
        ctx.globalCompositeOperation = "lighter";
        for (const b of bursts) {
          const k = 1 - b.life / b.max;
          ctx.globalAlpha = Math.max(0, k) * 0.95;
          const r = b.s * 4 * (0.6 + k * 0.6);
          ctx.drawImage(b.sp, b.x - r, b.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    function constellations() {   // Targon: the stars near the pointer join up, brightest close to it
      const R = 260, LINK = 160;
      near.length = 0;
      for (const p of parts) {
        const x = p.x + p.ox, y = p.y + p.oy, d = Math.hypot(x - ptr.x, y - ptr.y);
        if (d < R) near.push(x, y, d);
      }
      ctx.strokeStyle = `rgb(${rgbs[1] || rgbs[0]})`;
      ctx.lineWidth = 0.9;
      for (let i = 0; i < near.length; i += 3) {
        for (let j = i + 3; j < near.length; j += 3) {
          const x1 = near[i], y1 = near[i + 1], d1 = near[i + 2], x2 = near[j], y2 = near[j + 1], d2 = near[j + 2], d = Math.hypot(x1 - x2, y1 - y2);
          if (d > LINK) continue;
          ctx.globalAlpha = Math.min(1, (1 - d / LINK) * (1 - Math.max(d1, d2) / R) * 1.4);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
    // Drawn on every frame of the screen, up to about 130 a second: a faster screen gets every 2nd or 3rd frame,
    // on an even beat (144 Hz: 72 a second, 240 Hz: 120). The governor can lower that (60, 45 or 30 a second),
    // and with nobody at the mouse it draws 30 a second at most: slow drifting light looks the same.
    const budget = () => 1000 / (Q.idle ? Math.min(Q.fps, 30) : Q.fps);   // (idle: 30 at most, whatever the level)
    function frame(t) {
      raf = 0;
      const want = budget();
      if (t - last < Math.max(7.5, want - 4)) { raf = nextFrame(frame); return; }
      const dt = Math.min(0.05, (t - last) / 1000);
      const gap = t - last;
      stats.frames++;
      if (gap > Math.max(34, want * 2.1)) stats.slow++;
      if (gap > stats.worst && gap < 1000) stats.worst = Math.round(gap);
      last = t;
      const t0 = now();
      clock += dt;
      const field = st.field && st.full;
      if (field) step(dt);
      else {
        casts = []; rings = []; sig = null;   // (a cast ends with the field: hidden, in game, switched off or calm)
        if (!bursts.length) { ctx.clearRect(0, 0, W, H); return; }
      }
      for (const b of bursts) { b.life += dt; b.vy += 120 * dt; b.vx *= 1 - dt * 1.4; b.x += b.vx * dt; b.y += b.vy * dt; }
      if (bursts.length) sweep(bursts, liveFx);
      if (!field) { const keep = parts; parts = []; draw(); parts = keep; } else draw();
      stats.cost += now() - t0;
      if (field || bursts.length) raf = nextFrame(frame);
    }
    function go() { last = now() - 16.7; if (!raf) raf = nextFrame(frame); }   // (from rest: its first frame draws)
    function restart() {
      if (raf) cancelFrame(raf);
      raf = 0;
      if (!st.field && !bursts.length) { ctx.clearRect(0, 0, W, H); return; }   // (hidden, in game or off: nothing runs)
      if (!st.field) return go();
      if (!st.full) {   // Calm: the same field, holding still (a burst or cast still in the air when Calm came on is dropped, not frozen there)
        bursts.length = 0; casts.length = 0; rings.length = 0; sig = null; shooting = null;
        draw();
        return;
      }
      go();
    }
    function burst(x, y, o = {}) {   // light thrown from (x, y): o.dir -1 left / 1 right / 0 all round, o.rgb, o.n
      if (!st.field || !st.full) return;
      const sp = hardOf(o.rgb || rgbs[0] || "240,230,210");   // (cached per colour: a burst no longer makes a new canvas)
      for (let i = 0; i < (o.n || 46); i++) {
        const ang = o.dir ? (o.dir > 0 ? 0 : Math.PI) + rnd(-0.9, 0.9) : rnd(0, 6.283);
        const v = rnd(140, 420);
        bursts.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - rnd(40, 160), s: rnd(0.8, 2.2), life: 0, max: rnd(0.7, 1.4), sp });
      }
      if (!raf) go();
    }
    function cast(x, y, k = 1) {   // the region's own burst at (x, y); k scales it (the portal's is bigger)
      if (!st.field || !st.full) return;
      const kind = preset.kind;
      const n = Math.round((kind === "wisp" ? 7 : kind === "petal" || kind === "leaf" ? 16 : 26) * k);
      for (let i = 0; i < n; i++) {
        const p = spawn({}, true), ang = (i / n) * 6.283 + rnd(-0.25, 0.25);
        p.life = 0;
        if (kind === "void") {   // a rift: the motes fall into the point
          const r0 = rnd(70, 130) * k;
          p.x = x + Math.cos(ang) * r0;
          p.y = y + Math.sin(ang) * r0;
          p.vx = -Math.cos(ang) * r0 * 1.6;
          p.vy = -Math.sin(ang) * r0 * 1.6;
          p.max = 0.6; p.drag = 0; p.grav = 0;
        } else {
          const v = (kind === "wisp" ? rnd(30, 70) : rnd(80, 240)) * Math.sqrt(k);
          p.x = x;
          p.y = y;
          p.vx = Math.cos(ang) * v;
          p.vy = Math.sin(ang) * v;
          p.max = rnd(0.9, 1.7); p.drag = 2.2; p.grav = CAST[kind] ?? 0;
          if (kind === "wisp") p.a = rnd(0.16, 0.28);
        }
        casts.push(p);
      }
      rings.push({ x, y, k, life: 0, max: kind === "void" ? 0.6 : 0.75, inward: kind === "void" });
      if (casts.length > 240) casts.splice(0, casts.length - 240);
      if (!raf) go();
    }
    function msg(m) {
      switch (m.t) {
        case "init": case "size": {
          const resized = m.W !== W || m.H !== H;
          size(m.W, m.H, m.dpr);
          if (m.t === "size" && resized) seed();
          restart();
          break;
        }
        case "theme":
          preset = PRESETS[m.id] || PRESETS.hextech;
          themeId = PRESETS[m.id] ? m.id : "hextech";
          sig = null; sigWait = rnd(6, 12);   // (a new region shows its moment soon)
          cols = m.cols || {};
          colours();
          casts = []; rings = [];
          seed();
          restart();
          break;
        case "state": st.field = !!m.field; st.full = !!m.full; restart(); break;
        case "quality": {   // (2026-12-12) the governor: fewer particles, fewer frames, a smaller canvas, no extras
          const dens = Math.max(0.25, Math.min(1, +m.dens || 1)), res = Math.max(0.5, Math.min(1, +m.res || 1));
          const reseed = Math.abs(dens - Q.dens) > 0.01, resize = Math.abs(res - Q.res) > 0.01;
          Object.assign(Q, { dens, res, fps: Math.max(20, Math.min(130, +m.fps || 130)), extras: m.extras !== false, idle: !!m.idle });
          if (!Q.extras) shooting = null;
          if (resize && W) size(W, H, dprWant);
          if (reseed && W) seed();
          if (resize || reseed) restart();
          break;
        }
        case "ptr": ptr.x = m.x; ptr.y = m.y; ptr.vx = m.vx; ptr.vy = m.vy; ptr.on = true; break;
        case "ptrOff": ptr.on = false; ptr.vx = ptr.vy = 0; break;
        case "burst": burst(m.x, m.y, m.o); break;
        case "cast": cast(m.x, m.y, m.k); break;
        case "sig": fireSig(m.x, m.y); break;
        case "stats": {   // (checking) how smoothly it has drawn since the last time it was asked
          const out = { ...stats, cost: stats.frames ? Math.round((stats.cost / stats.frames) * 100) / 100 : 0, cap: Math.round(budget() * 10) / 10,
                        where: typeof document === "undefined" ? "worker" : "page", running: !!raf, parts: parts.length, q: { ...Q } };
          stats.frames = stats.slow = stats.worst = 0; stats.cost = 0;
          return out;
        }
        default: break;
      }
      return null;
    }
    return { msg };
  }

  if (typeof document === "undefined") {   // in its Worker: the canvas comes with the first message
    let field = null;
    G.onmessage = (e) => {
      const m = e.data || {};
      if (m.t === "init") field = make(m.canvas);
      const out = field ? field.msg(m) : null;
      if (out) G.postMessage(out);
    };
  } else {
    G.ACPField = { make, COLOUR_KEYS };
  }
})(self);
