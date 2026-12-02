"use strict";
/* Music for each region: quiet, and made here in the browser while it plays (Web Audio). Nothing is downloaded,
   and none of it is anyone else's music: each region has its own scale, instruments, tempo and sounds of the
   place, and the notes are chosen as it goes. Hextech crystal bells, Piltover's music box and clockwork, Zaun's
   chemtech pulse and steam, Noxian war drums, Demacian brass, Freljord wind and ice bells, an Ionian koto and
   flute, a Shuriman oud and hand drum, Targon's starlight, the Shadow Isles' tolling bell and whispers, a
   Bilgewater squeezebox over the waves, Bandle's marimba, Ixtal's kalimba and birds, the Void's drone.
   Switching region crossfades to its music.
   It starts after your first click or key press (no page may play sound before that), plays quietly, rests
   while the page is hidden, in champ select (the client plays its own music) and while your game runs, and
   the music button next to Theme turns it off and on
   (remembered on this device). With several of the site's tabs open, only the one you used last plays. */
(() => {
  if (/tracker\.html$/i.test(location.pathname)) return;   // (the small tracker window over the client stays silent)
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const KEY = "acp-music", HINT = "acp-music-hint";
  const root = document.documentElement;
  const readLS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const VOLUME = 0.5;   // the whole mix (each part is quieter still: see the regions)

  // ----------------------------------------------------------------------------------------- the regions
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
    harmonic: [0, 2, 3, 5, 7, 8, 11], penta: [0, 2, 4, 7, 9], insen: [0, 1, 5, 7, 10], whole: [0, 2, 4, 6, 8, 10],
  };
  // level (dB: measured so every region is equally quiet), bpm, steps a bar, scale, root (MIDI), the chords
  // (scale degrees, `bars` bars each), reverb, and the parts:
  // pad (held chords), bass (x root, o fifth, 8 octave, - hold, . rest), arp (chord tones 0-3), lead (a tune
  // made of short motifs, each played twice), perc ([sound, pattern, volume]), tex (a sound of the place),
  // extra (now and then: a shooting star, birds, a bell...).
  const REGIONS = {
    hextech: { level: -5.3, bpm: 80, steps: 8, scale: "dorian", root: 57, prog: [0, 5, 3, 6], bars: 2, verb: 0.5,
      pad: { inst: "warm", oct: 0, vol: 0.045 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.06 },
      arp: { inst: "glass", oct: 1, pat: [0, 1, 2, 1, 3, 2, 1, 2], prob: 0.7, vol: 0.02 },
      lead: { inst: "bell", oct: 1, density: 0.3, vol: 0.035 }, tex: { kind: "hum", vol: 0.02 }, extra: { kind: "spark", prob: 0.03 } },
    piltover: { level: 2.4, bpm: 100, steps: 8, scale: "major", root: 62, prog: [0, 4, 5, 3], bars: 2, verb: 0.35,
      pad: { inst: "warm", oct: -1, vol: 0.03, cutoff: 1300 }, bass: { inst: "pluckBass", oct: -2, pat: "x...o...", vol: 0.06 },
      lead: { inst: "box", oct: 1, density: 0.5, vol: 0.04 },
      perc: [["tick", "x.x.x.x.", 0.03], ["tock", ".x.x.x.x", 0.025]], extra: { kind: "ratchet", prob: 0.02 } },
    zaun: { level: 2.0, bpm: 92, steps: 8, scale: "phrygian", root: 52, prog: [0, 0, 1, 6], bars: 2, verb: 0.3,
      pad: { inst: "warm", oct: -1, vol: 0.028, cutoff: 650 }, bass: { inst: "acid", oct: -1, pat: "x.xx.x.x", vol: 0.05 },
      lead: { inst: "square", oct: 1, density: 0.22, vol: 0.022 },
      perc: [["kick", "x...x...", 0.07], ["clank", "......x.", 0.025]], tex: { kind: "steam", vol: 0.016 }, extra: { kind: "drip", prob: 0.05 } },
    noxus: { level: -5.0, bpm: 68, steps: 8, scale: "harmonic", root: 50, prog: [0, 5, 4, 0], bars: 2, verb: 0.45,
      pad: { inst: "choir", oct: 0, vol: 0.04 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.06 },
      lead: { inst: "brass", oct: 0, density: 0.16, vol: 0.032, long: true },
      perc: [["drum", "x..x..x.", 0.1], ["lowdrum", "x.......", 0.09]], tex: { kind: "embers", vol: 0.012 } },
    demacia: { level: -2.5, bpm: 76, steps: 8, scale: "major", root: 55, prog: [0, 3, 4, 0, 5, 3, 4, 4], bars: 2, verb: 0.5,
      pad: { inst: "brass", oct: 0, vol: 0.028 }, bass: { inst: "sub", oct: -2, pat: "x---o---", vol: 0.055 },
      lead: { inst: "horn", oct: 1, density: 0.26, vol: 0.032, leaps: true },
      perc: [["timpani", "x.......", 0.06]], extra: { kind: "fanfare", prob: 0.012 } },
    freljord: { level: -3.6, bpm: 58, steps: 8, scale: "dorian", root: 50, prog: [0, 3, 6, 4], bars: 2, verb: 0.65,
      pad: { inst: "air", oct: 0, vol: 0.04 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.05 },
      lead: { inst: "glass", oct: 2, density: 0.18, vol: 0.03 }, tex: { kind: "wind", vol: 0.03 }, extra: { kind: "ice", prob: 0.03 } },
    ionia: { level: 3.2, bpm: 70, steps: 8, scale: "insen", root: 52, prog: [0, 0, 3, 2], bars: 2, verb: 0.55,
      pad: { inst: "air", oct: 0, vol: 0.026 }, bass: { inst: "koto", oct: -1, pat: "x.......", vol: 0.04 },
      lead: { inst: "koto", oct: 1, density: 0.42, vol: 0.045 }, lead2: { inst: "flute", oct: 1, density: 0.08, vol: 0.022, long: true },
      tex: { kind: "wind", vol: 0.01 }, extra: { kind: "chime", prob: 0.03 } },
    shurima: { level: -0.5, bpm: 84, steps: 8, scale: "hijaz", root: 50, prog: [0, 0, 1, 0], bars: 2, verb: 0.4,
      pad: { inst: "warm", oct: -1, vol: 0.03, fifths: true, cutoff: 800 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.05 },
      lead: { inst: "oud", oct: 1, density: 0.45, vol: 0.042 },
      perc: [["doum", "x..x..x.", 0.05], ["tek", "..x..xx.", 0.03]], tex: { kind: "wind", vol: 0.013 } },
    targon: { level: -3.3, bpm: 52, steps: 8, scale: "lydian", root: 57, prog: [0, 1, 0, 4], bars: 2, verb: 0.7,
      pad: { inst: "air", oct: 0, vol: 0.045 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.04 },
      arp: { inst: "glass", oct: 2, pat: [0, 2, 3, 1, 2, 3, 0, 2], prob: 0.35, vol: 0.014 },
      lead: { inst: "bell", oct: 2, density: 0.15, vol: 0.026 }, tex: { kind: "space", vol: 0.008 }, extra: { kind: "shooting", prob: 0.02 } },
    shadowisles: { level: -2.8, bpm: 48, steps: 8, scale: "phrygian", root: 48, prog: [0, 1, 0, 4], bars: 2, verb: 0.7,
      pad: { inst: "choir", oct: 0, vol: 0.034, detune: 22 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.05 },
      lead: { inst: "box", oct: 1, density: 0.15, vol: 0.028, detune: 30 },
      tex: { kind: "whisper", vol: 0.016 }, extra: { kind: "toll", every: 4 } },
    bilgewater: { level: 3.9, bpm: 96, steps: 6, scale: "dorian", root: 55, prog: [0, 6, 0, 4], bars: 2, verb: 0.35,
      pad: { inst: "reed", oct: -1, vol: 0.018, stabs: "x..x.." }, bass: { inst: "pluckBass", oct: -2, pat: "x..o..", vol: 0.06 },
      lead: { inst: "reed", oct: 1, density: 0.5, vol: 0.032 }, tex: { kind: "waves", vol: 0.03 }, extra: { kind: "creak", prob: 0.015 } },
    bandle: { level: 9.1, bpm: 116, steps: 8, scale: "penta", root: 60, prog: [0, 3, 1, 4], bars: 2, verb: 0.3,
      bass: { inst: "pluckBass", oct: -2, pat: "x.o.x.o.", vol: 0.055 },
      lead: { inst: "marimba", oct: 1, density: 0.55, vol: 0.045 }, arp: { inst: "marimba", oct: 0, pat: [0, 1, 2, 1, 0, 1, 2, 3], prob: 0.4, vol: 0.02 },
      perc: [["shaker", ".x.x.x.x", 0.02]], extra: { kind: "boing", prob: 0.025 } },
    ixtal: { level: 4.5, bpm: 96, steps: 8, scale: "lydian", root: 55, prog: [0, 1, 0, 6], bars: 2, verb: 0.4,
      pad: { inst: "air", oct: 0, vol: 0.022 }, bass: { inst: "pluckBass", oct: -2, pat: "x..x..x.", vol: 0.05 },
      lead: { inst: "kalimba", oct: 1, density: 0.45, vol: 0.045 },
      perc: [["hand", "x..x.x..", 0.045], ["shaker", "xxxxxxxx", 0.01]], tex: { kind: "insects", vol: 0.008 }, extra: { kind: "chirp", prob: 0.05 } },
    void: { level: -4.5, bpm: 46, steps: 8, scale: "whole", root: 49, prog: [0, 1, 0, 2], bars: 2, verb: 0.75,
      pad: { inst: "warm", oct: 0, vol: 0.032, wobble: true, cutoff: 700 }, bass: { inst: "sub", oct: -2, pat: "x-------", vol: 0.05 },
      lead: { inst: "alien", oct: 1, density: 0.14, vol: 0.026 }, tex: { kind: "rumble", vol: 0.035 }, extra: { kind: "glitch", prob: 0.04 } },
  };

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

  // ------------------------------------------------------------------------------------- the player
  // One Player per audio context: it schedules a region's notes a little ahead of time (realtime: a timer asks
  // every 60 ms for the next 0.3 s; a test render asks once for the whole length).
  class Player {
    constructor(ctx, out) {
      this.ctx = ctx;
      this.out = out;
      this.live = !("startRendering" in ctx);   // (not a test render)
      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.verb = ctx.createConvolver();
      this.verb.buffer = this.impulse(3.4, 2.6);
      this.verb.connect(out);
      this.cur = null;
    }
    impulse(sec, decay) {   // a room: noise dying away (a little darker as it goes)
      const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < n; i++) {
          const k = i / n;
          lp += (Math.random() * 2 - 1 - lp) * (0.9 - 0.75 * k);
          d[i] = lp * Math.pow(1 - k, decay);
        }
      }
      return b;
    }
    // -- a region: its own bus (crossfaded), its sounds of the place, and where it is in its music
    start(id, at, def = REGIONS[id] || REGIONS.hextech) {   // (def: tests may pass a region's parts of their own)
      const ctx = this.ctx;
      at = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      if (this.cur) this.stopRegion(this.cur, at);
      const bus = ctx.createGain(), send = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, at);
      bus.gain.exponentialRampToValueAtTime(Math.pow(10, (def.level || 0) / 20), at + 1.8);   // (each region as loud as the others)
      send.gain.value = def.verb;
      bus.connect(this.out);
      bus.connect(send);
      send.connect(this.verb);
      const r = { id, def, bus, send, t: at + 0.05, step: 0, scale: SCALES[def.scale], motif: null, plays: 0,
        motif2: null, plays2: 0, last: 3, last2: 4, held: [], loops: [] };
      r.stepDur = 60 / def.bpm / 2;   // (a step is an eighth note)
      if (def.tex) this.texture(r, def.tex, at);
      this.cur = r;
      return r;
    }
    stopRegion(r, at) {
      const g = r.bus.gain;
      g.cancelScheduledValues(at);
      g.setValueAtTime(Math.max(g.value, 0.0001), at);
      g.exponentialRampToValueAtTime(0.0001, at + 1.6);
      for (const s of r.loops) { try { s.stop(at + 1.8); } catch (e) { /* already stopped */ } }
      if (this.live) setTimeout(() => { r.bus.disconnect(); r.send.disconnect(); }, (at - this.ctx.currentTime + 2.2) * 1000);
      if (this.cur === r) this.cur = null;
    }
    schedule(until) {
      const r = this.cur;
      if (!r) return;
      const now = this.ctx.currentTime;
      if (r.t < now) r.t = now + 0.05;   // (back from a pause: carry on from here, not with the notes it missed)
      while (r.t < until) {
        this.step(r, r.step, r.t);
        r.t += r.stepDur;
        r.step++;
      }
    }
    // -- music theory, just enough
    note(r, deg, oct = 0) {
      const sc = r.scale, n = sc.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n;
      return r.def.root + 12 * (o + oct) + sc[i];
    }
    chordAt(r, step) {
      const def = r.def, bar = Math.floor(step / def.steps);
      return def.prog[Math.floor(bar / def.bars) % def.prog.length];
    }
    chordTones(d) { return [d, d + 2, d + 4, d + 7]; }
    // a motif: 2 bars of scale degrees (or rests), moving mostly by step, longer leaps for the horn
    makeMotif(r, part, last) {
      const def = r.def, n = def.steps * 2, out = new Array(n).fill(null);
      let deg = last;
      for (let s = 0; s < n; s++) {
        const strong = s % (def.steps === 6 ? 3 : 4) === 0;
        const p = part.density * (strong ? 1.5 : s % 2 ? 0.6 : 1);
        if (Math.random() > p) continue;
        const jump = part.leaps && Math.random() < 0.35 ? pick([-4, -3, 3, 4]) : pick([-2, -1, -1, 0, 1, 1, 2]);
        deg = Math.max(-2, Math.min(9, deg + jump));
        out[s] = deg;
      }
      return out;
    }
    lead(r, part, key, step, t, local) {
      const len = r.def.steps * 2, pos = step % len;
      if (pos === 0 || !r[key]) {
        const plays = key === "motif" ? "plays" : "plays2";
        if (!r[key] || r[plays] >= 2) {
          r[key] = this.makeMotif(r, part, key === "motif" ? r.last : r.last2);
          r[plays] = 0;
        } else if (Math.random() < 0.3) {   // the second time, one note may change
          const i = r[key].findIndex((x, j) => x !== null && j > 1 && Math.random() < 0.4);
          if (i > 0) r[key][i] += pick([-1, 1]);
        }
        if (pos === 0) r[plays]++;
      }
      let deg = r[key][pos];
      if (deg === null) return;
      const chord = this.chordTones(local);
      const strong = pos % (r.def.steps === 6 ? 3 : 4) === 0;
      if (strong && !chord.some((c) => ((c - deg) % r.scale.length + r.scale.length) % r.scale.length === 0)) deg += pick([-1, 1]);   // (a chord tone on the beat)
      if (key === "motif") r.last = deg; else r.last2 = deg;
      let next = pos + 1;
      while (next < len && r[key][next] === null && next - pos < (part.long ? 6 : 3)) next++;
      const dur = (next - pos) * r.stepDur * (part.long ? 1 : 0.9);
      this.play(r, part.inst, hz(this.note(r, deg, part.oct) + (part.detune ? rnd(-part.detune, part.detune) / 100 : 0)), t, dur, part.vol * rnd(0.8, 1.1));
    }
    step(r, step, t) {
      const def = r.def, pos = step % def.steps, bar = Math.floor(step / def.steps);
      const local = this.chordAt(r, step), newChord = pos === 0 && bar % def.bars === 0;
      const hum = () => t + rnd(0, 0.012);   // (a little human timing)
      if (def.pad && !def.pad.stabs && newChord) {   // held chords, crossfading into the next
        const len = def.bars * def.steps * r.stepDur;
        const tones = def.pad.fifths ? [local, local + 4] : this.chordTones(local).slice(0, 3);
        for (const d of tones) this.play(r, def.pad.inst, hz(this.note(r, d, def.pad.oct)), t, len + 0.6, def.pad.vol, def.pad);
      }
      if (def.pad?.stabs && def.pad.stabs[pos] === "x") {
        for (const d of this.chordTones(local).slice(0, 3)) this.play(r, def.pad.inst, hz(this.note(r, d, def.pad.oct)), hum(), r.stepDur * 1.6, def.pad.vol * 1.6);
      }
      if (def.bass) {
        const ch = def.bass.pat[pos];
        if (ch && ch !== "." && ch !== "-") {
          const rest = def.bass.pat.slice(pos + 1).search(/[xo8.]/);   // (held through the dashes after it)
          const n = rest < 0 ? def.steps : pos + 1 + rest;
          const deg = ch === "o" ? local + 4 : local, oct = def.bass.oct + (ch === "8" ? 1 : 0);
          this.play(r, def.bass.inst, hz(this.note(r, deg, oct)), t, (n - pos) * r.stepDur, def.bass.vol);
        }
      }
      if (def.arp && Math.random() < def.arp.prob) {
        const i = def.arp.pat[pos % def.arp.pat.length];
        this.play(r, def.arp.inst, hz(this.note(r, this.chordTones(local)[i], def.arp.oct)), hum(), r.stepDur * 2, def.arp.vol * rnd(0.7, 1));
      }
      if (def.lead) this.lead(r, def.lead, "motif", step, hum(), local);
      if (def.lead2 && bar % 4 >= 2) this.lead(r, def.lead2, "motif2", step, hum(), local);
      for (const [kind, pat, vol] of def.perc || []) {
        const p = pat[pos % pat.length];
        if (p === "x" || (p === "." && Math.random() < 0.04)) this.hit(r, kind, hum(), vol * (p === "x" ? rnd(0.85, 1.1) : 0.5));
      }
      const ex = def.extra;
      if (ex && (ex.every ? pos === 0 && bar % ex.every === 0 : Math.random() < ex.prob)) this.extra(r, ex.kind, t, local);
    }
    // -- the instruments: a few oscillators, a filter and an envelope each
    env(g, t, a, peak, hold, rel) {
      g.gain.value = 0;   // (silent until it starts: a noise burst could otherwise leak one loud sample at its first frame)
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      if (hold > a) g.gain.setValueAtTime(peak, t + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(hold, a) + rel);
      return t + Math.max(hold, a) + rel + 0.05;
    }
    osc(type, f, t, end, dest, detune = 0) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (detune) o.detune.setValueAtTime(detune, t);
      o.connect(dest);
      o.start(t);
      o.stop(end);
      return o;
    }
    gain(dest, v = 1) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }
    filter(type, f, q, dest) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
    noiseSrc(t, end, dest) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      s.loopStart = Math.random();
      s.connect(dest);
      s.start(t, Math.random() * 1.5);
      if (end) s.stop(end);
      return s;
    }
    play(r, inst, f, t, dur, vol, opt = {}) {
      const ctx = this.ctx, out = r.bus;
      switch (inst) {
        case "warm": {   // a soft pad: two detuned saws, filtered
          const g = this.gain(out), lp = this.filter("lowpass", opt.cutoff || 950, 0.4, g);
          const end = this.env(g, t, Math.min(1.4, dur / 3), vol, dur - 0.8, 1.6);
          const a = this.osc("sawtooth", f, t, end, lp, -7), b = this.osc("sawtooth", f, t, end, lp, 7);
          if (opt.wobble) for (const o of [a, b]) o.detune.linearRampToValueAtTime(rnd(-40, 40), t + dur);   // (the Void bends)
          break;
        }
        case "choir": {   // voices: triangle and sine with a slow vibrato
          const g = this.gain(out), lp = this.filter("lowpass", 1500, 0.5, g);
          const end = this.env(g, t, Math.min(1.6, dur / 3), vol, dur - 0.8, 1.8);
          const vib = ctx.createOscillator(), vg = ctx.createGain();
          vib.frequency.value = rnd(4.2, 5.4);
          vg.gain.value = 4;
          vib.connect(vg);
          vib.start(t);
          vib.stop(end);
          const d = opt.detune || 6;
          for (const [ty, k, dt] of [["triangle", 1, -d], ["sine", 2, d], ["triangle", 1, d]]) {
            const o = this.osc(ty, f * k, t, end, k === 2 ? this.gain(lp, 0.3) : lp, dt);
            vg.connect(o.detune);
          }
          break;
        }
        case "air": {   // breath of a pad: sines, slow in and out
          const g = this.gain(out);
          const end = this.env(g, t, Math.min(2.2, dur / 2.5), vol, dur - 1, 2.4);
          this.osc("sine", f, t, end, g, rnd(-4, 4));
          this.osc("sine", f * 2, t, end, this.gain(g, 0.25), rnd(-6, 6));
          this.osc("triangle", f, t, end, this.gain(g, 0.3), 5);
          break;
        }
        case "brass": case "horn": {   // a saw opening up through its filter
          const g = this.gain(out), lp = this.filter("lowpass", 300, 1.2, g);
          const atk = inst === "horn" ? 0.12 : Math.min(0.9, dur / 4);
          const end = this.env(g, t, atk, vol, dur - 0.1, inst === "horn" ? 0.5 : 1.2);
          lp.frequency.setValueAtTime(300, t);
          lp.frequency.linearRampToValueAtTime(inst === "horn" ? 1900 : 1300, t + atk + 0.1);
          lp.frequency.linearRampToValueAtTime(900, t + Math.max(dur, atk + 0.2));
          const o = this.osc("sawtooth", f, t, end, lp);
          if (inst === "horn" && dur > 0.5) {   // a vibrato that comes in late
            const v = ctx.createOscillator(), vg = ctx.createGain();
            v.frequency.value = 5;
            vg.gain.setValueAtTime(0, t);
            vg.gain.linearRampToValueAtTime(9, t + dur);
            v.connect(vg);
            vg.connect(o.detune);
            v.start(t);
            v.stop(end);
          }
          this.osc("sawtooth", f, t, end, lp, 8);
          break;
        }
        case "reed": {   // a squeezebox: detuned squares, a little tremolo
          const g = this.gain(out), lp = this.filter("lowpass", 1700, 0.7, g);
          const end = this.env(g, t, 0.05, vol, dur - 0.05, 0.18);
          this.osc("square", f, t, end, this.gain(lp, 0.5), -6);
          this.osc("square", f, t, end, this.gain(lp, 0.5), 6);
          this.osc("sawtooth", f / 2, t, end, this.gain(lp, 0.25));
          break;
        }
        case "bell": case "alien": {   // FM: a bell (an odd ratio for the Void)
          const g = this.gain(out), end = this.env(g, t, 0.004, vol, 0.004, inst === "alien" ? 2.6 : 2.2);
          const car = this.osc("sine", f, t, end, g);
          const mod = ctx.createOscillator(), mg = ctx.createGain();
          mod.frequency.value = f * (inst === "alien" ? rnd(1.37, 1.45) : 3.5);
          mg.gain.setValueAtTime(f * 2.2, t);
          mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 1.5);
          mod.connect(mg);
          mg.connect(car.frequency);
          mod.start(t);
          mod.stop(end);
          break;
        }
        case "glass": {   // a glassy ping
          const g = this.gain(out), end = this.env(g, t, 0.003, vol, 0.003, 1.3);
          this.osc("sine", f, t, end, g);
          this.osc("sine", f * 2.01, t, end, this.gain(g, 0.18));
          break;
        }
        case "box": {   // a music box
          const g = this.gain(out), end = this.env(g, t, 0.002, vol, 0.002, 0.95);
          this.osc("sine", f, t, end, g);
          this.osc("sine", f * 4, t, Math.min(end, t + 0.25), this.gain(g, 0.12));
          break;
        }
        case "koto": case "oud": case "pluck": {   // a plucked string: bright, then dark; the pitch settles as it starts
          const g = this.gain(out), lp = this.filter("lowpass", inst === "oud" ? 1500 : 3200, 0.9, g);
          const decay = inst === "koto" ? 1.2 : inst === "oud" ? 0.75 : 0.6;
          const end = this.env(g, t, 0.003, vol, 0.003, decay);
          lp.frequency.setValueAtTime(inst === "oud" ? 1500 : 3200, t);
          lp.frequency.exponentialRampToValueAtTime(inst === "oud" ? 450 : 700, t + decay * 0.6);
          const o = this.osc(inst === "oud" ? "sawtooth" : "triangle", f, t, end, lp);
          o.detune.setValueAtTime(inst === "oud" ? -55 : 28, t);
          o.detune.linearRampToValueAtTime(0, t + 0.05);
          if (inst === "koto") this.osc("sine", f * 2, t, t + 0.4, this.gain(g, 0.2));
          break;
        }
        case "marimba": {
          const g = this.gain(out), end = this.env(g, t, 0.002, vol, 0.002, 0.5);
          this.osc("sine", f, t, end, g);
          const h = this.gain(g, 0.0001);
          h.gain.setValueAtTime(0.3, t);
          h.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
          this.osc("sine", f * 4, t, t + 0.15, h);
          break;
        }
        case "kalimba": {
          const g = this.gain(out), end = this.env(g, t, 0.002, vol, 0.002, 0.95);
          this.osc("sine", f, t, end, g);
          this.osc("sine", f * 5.4, t, t + 0.18, this.gain(g, 0.12));
          break;
        }
        case "flute": {   // a breathy flute: a sine with a vibrato and a little air
          const g = this.gain(out), end = this.env(g, t, 0.14, vol, dur - 0.1, 0.3);
          const o = this.osc("sine", f, t, end, g);
          const v = ctx.createOscillator(), vg = ctx.createGain();
          v.frequency.value = 5.2;
          vg.gain.setValueAtTime(0, t);
          vg.gain.linearRampToValueAtTime(14, t + Math.max(0.3, dur));
          v.connect(vg);
          vg.connect(o.detune);
          v.start(t);
          v.stop(end);
          const bp = this.filter("bandpass", f * 2, 6, this.gain(g, 0.35));
          this.noiseSrc(t, end, bp);
          break;
        }
        case "square": {   // Zaun's chemtech lead: two squares, short
          const g = this.gain(out), lp = this.filter("lowpass", 2100, 1, g);
          const end = this.env(g, t, 0.004, vol, 0.05, 0.28);
          this.osc("square", f, t, end, lp, -9);
          this.osc("square", f, t, end, lp, 9);
          break;
        }
        case "sub": {   // a low, round bass
          const g = this.gain(out), end = this.env(g, t, 0.08, vol, dur - 0.1, 0.5);
          this.osc("sine", f, t, end, g);
          this.osc("triangle", f, t, end, this.gain(g, 0.25));
          break;
        }
        case "pluckBass": {
          const g = this.gain(out), lp = this.filter("lowpass", 700, 1, g);
          const end = this.env(g, t, 0.005, vol, 0.005, Math.min(0.6, dur + 0.1));
          this.osc("triangle", f, t, end, lp);
          this.osc("sine", f, t, end, this.gain(g, 0.5));
          break;
        }
        case "acid": {   // Zaun's pulse: a resonant saw, its filter snapping open and shut
          const g = this.gain(out), lp = this.filter("lowpass", 200, 9, g);
          const end = this.env(g, t, 0.004, vol, 0.02, 0.32);
          lp.frequency.setValueAtTime(rnd(700, 1100), t);
          lp.frequency.exponentialRampToValueAtTime(180, t + 0.22);
          this.osc("sawtooth", f, t, end, lp);
          break;
        }
        default: break;
      }
    }
    // -- the drums and knocks
    hit(r, kind, t, vol) {
      const out = r.bus;
      const thump = (f0, f1, decay, v) => {
        const g = this.gain(out), end = this.env(g, t, 0.003, v, 0.003, decay);
        const o = this.osc("sine", f0, t, end, g);
        o.frequency.exponentialRampToValueAtTime(f1, t + decay * 0.5);
      };
      const tick = (type, f, q, decay, v) => {
        const g = this.gain(out), end = this.env(g, t, 0.001, v, 0.001, decay);
        this.noiseSrc(t, end, this.filter(type, f, q, g));
      };
      switch (kind) {
        case "drum": thump(130, 52, 0.55, vol); tick("lowpass", 700, 0.7, 0.12, vol * 0.5); break;
        case "lowdrum": thump(82, 40, 0.9, vol); break;
        case "kick": thump(95, 44, 0.32, vol); break;
        case "timpani": thump(98, 88, 1.3, vol); tick("lowpass", 380, 0.6, 0.25, vol * 0.4); break;
        case "doum": thump(118, 78, 0.32, vol); break;
        case "tek": tick("bandpass", 3600, 2, 0.05, vol); break;
        case "hand": thump(190, 120, 0.22, vol); tick("bandpass", 900, 2, 0.04, vol * 0.4); break;
        case "tick": tick("highpass", 3800, 0.7, 0.025, vol); break;
        case "tock": tick("bandpass", 1300, 3, 0.035, vol); break;
        case "shaker": tick("highpass", 5500, 0.7, 0.05, vol); break;
        case "clank": {
          const g = this.gain(out), end = this.env(g, t, 0.002, vol, 0.002, 0.5);
          const car = this.osc("sine", 310, t, end, g), mod = this.ctx.createOscillator(), mg = this.ctx.createGain();
          mod.frequency.value = 310 * 2.71;
          mg.gain.value = 500;
          mod.connect(mg);
          mg.connect(car.frequency);
          mod.start(t);
          mod.stop(end);
          break;
        }
        default: break;
      }
    }
    // -- now and then, a sound of the place
    extra(r, kind, t, local) {
      const out = r.bus;
      const sweep = (f0, f1, d, v, type = "sine") => {
        const g = this.gain(out), end = this.env(g, t, 0.01, v, d * 0.5, d * 0.6);
        const o = this.osc(type, f0, t, end, g);
        o.frequency.exponentialRampToValueAtTime(f1, t + d);
      };
      switch (kind) {
        case "shooting": sweep(2600, 700, 0.9, 0.012); break;
        case "chirp": for (let i = 0; i < 3; i++) { const t0 = t + i * 0.11; const g = this.gain(out), end = this.env(g, t0, 0.005, 0.01, 0.02, 0.05); const o = this.osc("sine", 2100, t0, end, g); o.frequency.exponentialRampToValueAtTime(3300, t0 + 0.06); } break;
        case "boing": sweep(320, 760, 0.25, 0.018, "triangle"); break;
        case "drip": sweep(1700, 600, 0.09, 0.02); break;
        case "toll": this.play(r, "bell", hz(this.note(r, 0, -1)), t, 3, 0.03); break;
        case "glitch": for (let i = 0; i < 4; i++) this.play(r, "alien", rnd(900, 2400), t + i * 0.05, 0.05, 0.006); break;
        case "spark": case "ice": case "chime":
          for (let i = 0; i < (kind === "spark" ? 2 : 3); i++) this.play(r, "glass", hz(this.note(r, local + pick([0, 2, 4, 7]), kind === "ice" ? 3 : 2)), t + i * rnd(0.07, 0.16), 0.5, 0.012);
          break;
        case "fanfare": [0, 2, 4].forEach((d, i) => this.play(r, "horn", hz(this.note(r, local + d, 1)), t + i * r.stepDur, r.stepDur * (i === 2 ? 3 : 1), 0.022)); break;
        case "ratchet": for (let i = 0; i < 6; i++) this.hit(r, "tick", t + i * 0.045, 0.02); break;
        case "creak": {
          const g = this.gain(out), end = this.env(g, t, 0.25, 0.012, 0.6, 0.5), bp = this.filter("bandpass", 320, 14, g);
          bp.frequency.linearRampToValueAtTime(520, t + 0.9);
          this.noiseSrc(t, end, bp);
          break;
        }
        default: break;
      }
    }
    // -- the sound of the place, all the time: noise shaped and swelling slowly, or a low hum
    texture(r, tex, t) {
      const ctx = this.ctx, out = r.bus;
      const lfo = (f, depth, param, base) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f;
        g.gain.value = depth;
        o.connect(g);
        g.connect(param);
        if (base !== undefined) param.value = base;
        o.start(t);
        r.loops.push(o);
      };
      const g = this.gain(out, tex.vol);
      const noise = (type, f, q) => { const fl = this.filter(type, f, q, g); r.loops.push(this.noiseSrc(t, 0, fl)); return fl; };
      switch (tex.kind) {
        case "wind": { const fl = noise("bandpass", 600, 1.4); lfo(0.07, 320, fl.frequency, 620); lfo(0.11, tex.vol * 0.6, g.gain, tex.vol); break; }
        case "steam": { const fl = noise("highpass", 2600, 0.7); void fl; lfo(0.23, tex.vol * 0.8, g.gain, tex.vol); break; }
        case "waves": { const fl = noise("lowpass", 520, 0.6); lfo(0.085, tex.vol * 0.9, g.gain, tex.vol); lfo(0.05, 180, fl.frequency, 560); break; }
        case "whisper": { const fl = noise("bandpass", 1800, 4); lfo(0.6, tex.vol * 0.7, g.gain, tex.vol); lfo(0.13, 700, fl.frequency, 1800); break; }
        case "insects": { noise("bandpass", 5200, 9); lfo(23, tex.vol * 0.8, g.gain, tex.vol); break; }
        case "embers": { noise("bandpass", 2400, 1.2); lfo(7.3, tex.vol * 0.9, g.gain, tex.vol); break; }
        case "hum": case "space": case "rumble": {
          const base = r.def.root + (tex.kind === "space" ? 12 : -24);
          for (const [k, dt] of [[1, -3], [1, 3], [tex.kind === "rumble" ? 1.5 : 2, 0]]) {
            const o = ctx.createOscillator();
            o.type = tex.kind === "rumble" && k === 1 ? "sawtooth" : "sine";
            o.frequency.value = hz(base) * k;
            o.detune.value = dt;
            o.connect(tex.kind === "rumble" ? this.filter("lowpass", 160, 0.8, g) : g);
            o.start(t);
            r.loops.push(o);
          }
          lfo(tex.kind === "space" ? 0.3 : 0.05, tex.vol * 0.5, g.gain, tex.vol);
          break;
        }
        default: break;
      }
    }
  }

  // ----------------------------------------------------------------------------- playing it on the page
  let ctx = null, master = null, player = null, timer = 0, playing = false, region = null;
  let on = readLS(KEY) !== "off";   // (on until you turn it off)
  let ours = true;   // (another of the site's tabs took over the music)
  let picking = false;   // (your League client is in champ select: it plays its own music then)
  const tab = Math.random().toString(36).slice(2);
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("acp-music") : null;
  const themeId = () => (window.ACPTheme?.current?.() || root.dataset.theme || "hextech");
  const allowed = () => on && ours && !picking && !document.hidden && !root.classList.contains("in-game");
  function build() {
    if (ctx) return true;
    try { ctx = new AC({ latencyHint: "playback" }); } catch (e) { return false; }
    master = ctx.createGain();
    master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();   // (a soft limiter: nothing ever jumps out)
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.3;
    master.connect(comp);
    comp.connect(ctx.destination);
    player = new Player(ctx, master);
    return true;
  }
  function tick() {
    if (!player || !playing) return;
    if (region !== themeId()) { region = themeId(); player.start(region, ctx.currentTime + 0.05); }
    player.schedule(ctx.currentTime + 0.3);
  }
  function play() {
    if (!allowed() || playing || !build()) return paint();
    // (the browser lets it start only after a click or a key press: until then resume() waits, and begins then)
    if (ctx.state !== "running") { ctx.resume().then(begin, () => {}); return paint(); }
    begin();
  }
  function begin() {
    if (playing || !ctx || ctx.state !== "running") return paint();
    if (!allowed()) {   // (turned off, hidden or a game started while it was waiting)
      ctx.suspend().catch(() => {});
      return paint();
    }
    playing = true;
    if (!player.cur || region !== themeId()) { region = themeId(); player.start(region, ctx.currentTime + 0.05); }
    const g = master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(Math.max(g.value, 0.0001), ctx.currentTime);
    g.exponentialRampToValueAtTime(VOLUME, ctx.currentTime + 2.5);
    clearInterval(timer);
    timer = setInterval(tick, 60);
    tick();
    chan?.postMessage({ t: "play", tab });
    hint();
    paint();
  }
  function pause() {
    clearInterval(timer);
    timer = 0;
    if (!ctx || !playing) return paint();
    playing = false;
    const g = master.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(g.value, 0.0001), now);
    g.exponentialRampToValueAtTime(0.0001, now + 0.8);
    setTimeout(() => { if (!playing && ctx.state === "running") ctx.suspend().catch(() => {}); }, 900);
    paint();
  }
  const update = () => (allowed() ? play() : pause());
  function setOn(v) {
    on = !!v;
    writeLS(KEY, on ? "on" : "off");
    if (on) ours = true;
    update();
  }
  function hint() {   // the first time it plays: what it is, and where it's turned off
    if (readLS(HINT)) return;
    writeLS(HINT, "1");
    setTimeout(() => window.acpToast?.("Music: each region has its own, played quietly. The music button next to Theme turns it off.", { ms: 9000 }), 600);
  }

  // the button next to Theme: on (a note) or off (the note, crossed out)
  const NOTE = '<path d="M6 12.2V3.4l7-1.4v8.6"/><circle cx="4.4" cy="12.3" r="1.7"/><circle cx="11.4" cy="10.7" r="1.7"/>';
  const OFF = '<path d="M2 2l12 12"/>';
  function paint() {
    document.querySelectorAll("[data-music-btn]").forEach((b) => {
      const name = window.ACPTheme?.THEMES?.find((t) => t.id === themeId())?.name || "this region";
      b.classList.toggle("off", !on);
      b.classList.toggle("live", playing);
      b.setAttribute("aria-pressed", String(on));
      b.innerHTML = `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${NOTE}${on ? "" : OFF}</svg><span class="mu-label">Music</span>`;
      b.title = !on ? `Music is off. Click to play ${name}'s music, quietly (remembered on this device)`
        : playing ? `Music: ${name}'s, played quietly. Click to turn it off (remembered on this device)`
          : !ours ? "Music is playing in another of the site's tabs. Click here to turn it off, or anywhere on this page to bring it here"
            : root.classList.contains("in-game") ? "Music rests while your game is running. Click to turn it off"
              : picking ? "Music rests in champ select (the client plays its own) and comes back after. Click to turn it off"
              : `Music: ${name}'s, played quietly from your first click on the page. Click here to start it now`;
    });
  }
  function addButtons() {
    document.querySelectorAll("[data-theme-btn]").forEach((tb) => {
      if (tb.nextElementSibling?.matches?.("[data-music-btn]")) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mu-btn";
      b.dataset.musicBtn = "";
      b.setAttribute("aria-label", "Music");
      b.addEventListener("click", () => {
        if (on && !playing && allowed()) return play();   // (on, but waiting for a first click: this is it)
        setOn(!on);
      });
      tb.after(b);
    });
    paint();
  }

  // a click or a key press is what lets a page play sound: the first one starts it (and brings it to this tab)
  const wake = (e) => {
    if (e.target?.closest?.("[data-music-btn]")) return;   // (the button does its own thing)
    if (!on) return;
    if (!ours) ours = true;
    if (!playing) play();
  };
  for (const ev of ["pointerdown", "pointerup", "keydown"]) document.addEventListener(ev, wake, { passive: true, capture: true });   // (a tap counts on its way up)
  document.addEventListener("visibilitychange", update);
  document.addEventListener("acp-ingame", () => { update(); paint(); });
  document.addEventListener("acp-client", (e) => {   // (app.js: what your League client is doing)
    const cs = e.detail?.phase === "ChampSelect";
    if (cs !== picking) { picking = cs; update(); paint(); }
  });
  document.addEventListener("acp-theme", () => { if (playing) tick(); paint(); });
  chan?.addEventListener("message", (e) => {
    if (e.data?.t === "play" && e.data.tab !== tab) { ours = false; pause(); }
  });
  window.addEventListener("storage", (e) => { if (e.key === KEY) { on = e.newValue !== "off"; if (!on) pause(); paint(); } });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addButtons); else addButtons();

  // For checking the music without a speaker: render(id, seconds) plays a region into an offline buffer and
  // returns its loudness (rms and peak, in dBFS) and the buffer.
  // weighted: true measures it the way ears hear loudness (roughly LUFS: K-weighted, from 2 s in, after the fade-in).
  async function render(id, seconds = 12, opt = {}) {
    const sr = 44100, off = new OfflineAudioContext(2, sr * seconds, sr);
    const out = off.createGain();
    out.gain.value = VOLUME;
    let to = off.destination;
    if (opt.weighted) {
      const hp = off.createBiquadFilter(), sh = off.createBiquadFilter();
      hp.type = "highpass"; hp.frequency.value = 38; hp.Q.value = 0.5;
      sh.type = "highshelf"; sh.frequency.value = 1680; sh.gain.value = 4;
      hp.connect(sh);
      sh.connect(off.destination);
      to = hp;
    }
    out.connect(to);
    const p = new Player(off, out);
    p.start(id, 0, opt.def);
    p.schedule(seconds);
    const buf = await off.startRendering();
    let sum = 0, peak = 0, bad = 0;
    const from = opt.weighted ? Math.min(sr * 2, buf.length >> 1) : 0;
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = from; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) { bad++; continue; } sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    }
    const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
    return { id, rms: db(Math.sqrt(sum / ((buf.length - from) * 2))), peak: db(peak), bad, buffer: buf };
  }
  window.ACPMusic = { on: () => on, playing: () => playing, set: setOn, render, regions: Object.keys(REGIONS), REGIONS };
})();
