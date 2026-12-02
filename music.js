"use strict";
/* Music for each region: several songs a region, played by real instruments (recorded samples: strings, horns,
   choir, timpani, taiko, harp, koto, shakuhachi, accordion...) and put together here in the browser while
   they play (Web Audio). Each song is a little symphony of its own: it opens quietly, builds, peaks with the
   whole orchestra and drums, and settles again, and its tune is made of short motifs that end each phrase on
   a long note. None of it is anyone else's music: each region has its own scales, instruments and feel,
   exaggerated on purpose (Noxian war drums and brass, Demacian horns, a Freljord cello and choir, an Ionian
   shakuhachi and koto, a Shuriman sitar over hand drums, Targon's choir and bells, Shadow Isles' tolling bell,
   a Bilgewater squeezebox and fiddle in 6/8, Bandle's pizzicato and bassoon, Ixtal's marimba and pan flute),
   and electronic sounds only where they belong (Zaun's chemtech, the Void, a little Hextech).
   The instruments are the Musyng Kite General MIDI soundfont (CC BY-SA 3.0), fetched from midi-js-soundfonts
   as each song needs them (a few notes an instrument, each repitched to its neighbours); without them the
   music falls back to its own synthesized instruments.
   The music button next to Theme opens the music panel: on and off, the region's songs (a list and a Next
   button), the volume, and a link to Riot's official music of the region. It starts after your first click
   or key press (no page may play sound before that), rests while the page is hidden, in champ select (the
   client plays its own music) and while your game runs, and with several of the site's tabs open only the
   one you used last plays. Your choices are remembered on this device. */
(() => {
  if (/tracker\.html$/i.test(location.pathname)) return;   // (the small tracker window over the client stays silent)
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const KEY = "acp-music", HINT = "acp-music-hint2", VOL_KEY = "acp-music-vol", SONG_KEY = "acp-music-song";
  const root = document.documentElement;
  const readLS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const SF = "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/";   // (Musyng Kite: CC BY-SA 3.0)
  const CREDIT = "Instruments: the Musyng Kite soundfont (CC BY-SA 3.0), from midi-js-soundfonts by gleitz.";

  // ----------------------------------------------------------------------------------- instruments
  // name: [soundfont instrument, attack s, release s, held (a long note keeps sounding), loudness, synth stand-in]
  const INST = {
    strings: ["string_ensemble_1", 0.35, 1.1, true, 1, "warm"], strings2: ["string_ensemble_2", 0.5, 1.4, true, 1, "warm"],
    trem: ["tremolo_strings", 0.2, 0.9, true, 0.9, "warm"], pizz: ["pizzicato_strings", 0.003, 0.5, false, 1.1, "pluck"],
    violin: ["violin", 0.08, 0.5, true, 0.9, "flute"], viola: ["viola", 0.1, 0.6, true, 0.9, "warm"],
    cello: ["cello", 0.09, 0.7, true, 1, "warm"], contrabass: ["contrabass", 0.08, 0.6, true, 1.1, "sub"],
    fiddle: ["fiddle", 0.03, 0.35, true, 0.85, "reed"],
    choir: ["choir_aahs", 0.45, 1.4, true, 0.9, "choir"], oohs: ["voice_oohs", 0.5, 1.5, true, 0.9, "choir"],
    synthchoir: ["synth_choir", 0.6, 1.6, true, 0.8, "choir"],
    horn: ["french_horn", 0.12, 0.7, true, 1, "horn"], trumpet: ["trumpet", 0.05, 0.4, true, 0.8, "horn"],
    trombone: ["trombone", 0.08, 0.5, true, 0.9, "brass"], tuba: ["tuba", 0.06, 0.5, true, 1.1, "sub"],
    brass: ["brass_section", 0.1, 0.6, true, 0.9, "brass"], hit: ["orchestra_hit", 0.003, 1.2, false, 0.8, "brass"],
    flute: ["flute", 0.08, 0.4, true, 0.9, "flute"], piccolo: ["piccolo", 0.05, 0.3, true, 0.7, "flute"],
    panflute: ["pan_flute", 0.1, 0.5, true, 0.9, "flute"], shaku: ["shakuhachi", 0.15, 0.6, true, 0.9, "flute"],
    ocarina: ["ocarina", 0.06, 0.4, true, 0.9, "flute"], recorder: ["recorder", 0.05, 0.35, true, 0.8, "flute"],
    oboe: ["oboe", 0.05, 0.35, true, 0.8, "reed"], clarinet: ["clarinet", 0.05, 0.35, true, 0.9, "reed"],
    bassoon: ["bassoon", 0.04, 0.35, true, 1, "reed"], englishhorn: ["english_horn", 0.06, 0.4, true, 0.85, "reed"],
    shanai: ["shanai", 0.04, 0.35, true, 0.7, "reed"], bagpipe: ["bagpipe", 0.1, 0.4, true, 0.6, "reed"],
    accordion: ["accordion", 0.04, 0.3, true, 0.8, "reed"],
    harp: ["orchestral_harp", 0.003, 1.6, false, 1, "pluck"], koto: ["koto", 0.003, 1.3, false, 1, "koto"],
    shamisen: ["shamisen", 0.003, 0.6, false, 1, "koto"], sitar: ["sitar", 0.003, 1.2, false, 0.9, "oud"],
    nylon: ["acoustic_guitar_nylon", 0.003, 1, false, 1, "pluck"], banjo: ["banjo", 0.003, 0.6, false, 0.9, "pluck"],
    dulcimer: ["dulcimer", 0.003, 1, false, 0.9, "pluck"], upright: ["acoustic_bass", 0.005, 0.5, false, 1.2, "pluckBass"],
    piano: ["acoustic_grand_piano", 0.003, 1.2, false, 0.9, "bell"], harpsi: ["harpsichord", 0.003, 0.6, false, 0.8, "pluck"],
    organ: ["church_organ", 0.15, 0.8, true, 0.6, "warm"],
    celesta: ["celesta", 0.003, 1.2, false, 0.9, "bell"], glock: ["glockenspiel", 0.003, 1.2, false, 0.7, "glass"],
    musicbox: ["music_box", 0.003, 1.3, false, 0.9, "box"], vibes: ["vibraphone", 0.003, 1.6, false, 0.9, "bell"],
    marimba: ["marimba", 0.003, 0.6, false, 1, "marimba"], xylo: ["xylophone", 0.003, 0.5, false, 0.8, "marimba"],
    kalimba: ["kalimba", 0.003, 0.9, false, 1, "kalimba"], tubular: ["tubular_bells", 0.003, 2.6, false, 0.8, "bell"],
    steeldrum: ["steel_drums", 0.003, 0.7, false, 0.8, "marimba"], tinkle: ["tinkle_bell", 0.003, 1.2, false, 0.6, "glass"],
    timp: ["timpani", 0.003, 1.6, false, 1.2, null], taiko: ["taiko_drum", 0.003, 1.1, false, 1.2, null],
    tom: ["melodic_tom", 0.003, 0.6, false, 1, null], woodblock: ["woodblock", 0.002, 0.2, false, 0.7, null],
    agogo: ["agogo", 0.002, 0.4, false, 0.6, null], revcym: ["reverse_cymbal", 0.01, 0.3, false, 0.7, null],
    birds: ["bird_tweet", 0.01, 0.5, false, 0.4, null], sea: ["seashore", 0.8, 1.5, false, 0.5, null],
    synthbass: ["synth_bass_2", 0.005, 0.3, false, 0.9, "acid"], saw: ["lead_2_sawtooth", 0.01, 0.3, true, 0.5, "square"],
    halo: ["pad_7_halo", 0.8, 1.8, true, 0.7, "air"], sweep: ["pad_8_sweep", 0.8, 1.8, true, 0.7, "warm"],
    bowed: ["pad_5_bowed", 0.7, 1.6, true, 0.7, "air"], metallic: ["pad_6_metallic", 0.6, 1.6, true, 0.6, "air"],
    atmos: ["fx_4_atmosphere", 0.4, 1.8, true, 0.6, "air"], crystal: ["fx_3_crystal", 0.01, 1.6, false, 0.6, "glass"],
    echoes: ["fx_7_echoes", 0.3, 1.8, true, 0.6, "air"], scifi: ["fx_8_scifi", 0.3, 1.8, true, 0.6, "alien"],
    goblins: ["fx_6_goblins", 0.3, 1.8, true, 0.6, "alien"], rain: ["fx_1_rain", 0.3, 1.8, true, 0.5, "glass"],
    distgtr: ["distortion_guitar", 0.005, 0.4, true, 0.5, "square"],
  };
  // where each instrument really plays (MIDI): a note outside is moved by octaves into it (a contrabass never
  // goes below its low E, a glockenspiel never sounds low)
  const RANGE = {
    contrabass: [28, 67], tuba: [28, 65], upright: [28, 60], cello: [36, 76], viola: [48, 88], violin: [55, 100], fiddle: [55, 96],
    trombone: [40, 72], horn: [34, 77], trumpet: [54, 82], brass: [40, 80], bassoon: [34, 75], clarinet: [50, 91], oboe: [58, 91],
    englishhorn: [52, 84], flute: [60, 96], piccolo: [74, 108], panflute: [60, 96], shaku: [55, 86], ocarina: [60, 90],
    recorder: [60, 96], shanai: [60, 91], choir: [48, 79], oohs: [48, 79], synthchoir: [48, 84], harp: [24, 103],
    celesta: [60, 108], glock: [79, 108], musicbox: [60, 96], xylo: [65, 108], marimba: [45, 96], kalimba: [55, 90],
    vibes: [53, 89], tubular: [60, 77], timp: [38, 57], sitar: [48, 84], koto: [48, 84], shamisen: [50, 84],
    accordion: [48, 84], banjo: [48, 84], nylon: [40, 83], synthbass: [28, 60], birds: [60, 96],
  };
  const fold = (alias, m) => {
    const r = RANGE[alias];
    if (!r) return m;
    while (m < r[0]) m += 12;
    while (m > r[1]) m -= 12;
    return m;
  };

  // ------------------------------------------------------------------------------------------ songs
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
    mixo: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], penta: [0, 2, 4, 7, 9], mpenta: [0, 3, 5, 7, 10],
    insen: [0, 1, 5, 7, 10], whole: [0, 2, 4, 6, 8, 10],
  };
  // A song: bpm, steps a bar (8 eighths, or 6 for 6/8 and waltzes), scale, root (MIDI), the chords (scale degrees,
  // `bars` bars each), reverb, its form (how full each phrase is: 0 quiet .. 3 everything; a phrase is once round
  // the chords) and its parts. A part plays from intensity `at` (up to `up`):
  //   pad: held chords (voice: triad, power, full)   bass: x root, o fifth, 3 third, 8 octave, - hold, . rest
  //   ost: an ostinato of chord tones (0-4, . rest)   stab: short chords on x   lead: a tune of motifs
  //   perc: a drum on x (X loud, r a roll), a sampled one (i, at MIDI m, or tuned to the chord) or a made one (h)
  //   impact: the whole band's hit when a fuller part starts
  // i instrument (INST, or ~ and a made sound), o octave, v loudness, pan, det (cents of drift), len (steps).
  // `big`: a swell (a reversed cymbal) leads into the fullest parts. lvl: dB, so every song is as loud.
  const F7 = [0, 1, 2, 3, 2, 3, 1], F8 = [0, 1, 1, 2, 3, 3, 2, 1], F10 = [0, 1, 2, 2, 3, 1, 2, 3, 3, 1];
  const SONGS = {
    hextech: [
      { n: "Crystal Workshop", lvl: 2.5, bpm: 86, steps: 8, sc: "dorian", root: 57, prog: [0, 5, 3, 6], bars: 2, verb: 0.45, form: F7, big: true, tex: { kind: "hum", vol: 0.014 }, ex: { kind: "spark", prob: 0.03 },
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.8, at: 0 }, { k: "ost", i: "celesta", o: 1, p: "0123.21.", v: 0.7, at: 1, pan: 0.3 },
          { k: "bass", i: "synthbass", o: -2, p: "x.x.x.x.", v: 0.7, at: 1 }, { k: "lead", i: "vibes", o: 1, d: 0.32, v: 0.9, at: 2, pan: -0.2 },
          { k: "perc", h: "kick", p: "x...x...", v: 0.8, at: 2 }, { k: "perc", h: "tick", p: "..x...x.", v: 0.6, at: 2 },
          { k: "lead", i: "horn", o: 0, d: 0.16, v: 0.8, at: 3, long: true, pan: 0.25 }, { k: "pad", i: "choir", o: 0, v: 0.5, at: 3 },
          { k: "impact", i: "hit", o: 0, v: 0.6, at: 3 }] },
      { n: "Hextech Engines", lvl: 5.5, bpm: 96, steps: 8, sc: "minor", root: 50, prog: [0, 5, 2, 6], bars: 2, verb: 0.35, form: F8, big: true, tex: { kind: "hum", vol: 0.012 },
        parts: [{ k: "pad", i: "trem", o: 0, v: 0.6, at: 0 }, { k: "bass", i: "~acid", o: -1, p: "x.xx.x.x", v: 0.9, at: 1 },
          { k: "ost", i: "piano", o: 1, p: "0.2.1.2.", v: 0.6, at: 1, pan: -0.25 }, { k: "lead", i: "cello", o: 0, d: 0.2, v: 1, at: 2, long: true },
          { k: "perc", h: "kick", p: "x..x..x.", v: 0.9, at: 2 }, { k: "perc", h: "clank", p: "....x...", v: 0.7, at: 2 },
          { k: "perc", i: "taiko", m: 48, p: "x.......x..x....", v: 0.8, at: 3 }, { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.8, at: 3, long: true, pan: 0.2 },
          { k: "impact", i: "hit", o: 0, v: 0.6, at: 3 }] },
      { n: "Hexgate Lullaby", lvl: 10, bpm: 66, steps: 8, sc: "lydian", root: 60, prog: [0, 1, 5, 4], bars: 2, verb: 0.6, form: [0, 1, 2, 2, 1, 2, 0], ex: { kind: "spark", prob: 0.04 },
        parts: [{ k: "pad", i: "strings2", o: -1, v: 0.7, at: 0 }, { k: "ost", i: "musicbox", o: 1, p: "0.2.31.2", v: 0.8, at: 0, pan: 0.2 },
          { k: "ost", i: "harp", o: 0, p: "0123", v: 0.6, at: 1, pan: -0.3 }, { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.7, at: 1 },
          { k: "lead", i: "flute", o: 1, d: 0.22, v: 0.8, at: 2, long: true }] },
    ],
    piltover: [
      { n: "City of Progress", lvl: 5.5, bpm: 108, steps: 8, sc: "major", root: 62, prog: [0, 4, 5, 3], bars: 2, verb: 0.35, form: F8, big: true,
        parts: [{ k: "pad", i: "strings", o: -1, v: 0.6, at: 0 }, { k: "ost", i: "pizz", o: 0, p: "0.1.2.1.", v: 0.9, at: 0, pan: -0.3 },
          { k: "perc", i: "woodblock", m: 76, p: "x.x.x.x.", v: 0.5, at: 1, pan: 0.4 }, { k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.9, at: 1 },
          { k: "lead", i: "clarinet", o: 1, d: 0.42, v: 0.9, at: 2, pan: 0.15 }, { k: "perc", i: "timp", tune: true, o: -2, p: "x.......", v: 0.7, at: 2 },
          { k: "stab", i: "brass", o: 0, p: "x.....x.", v: 0.7, at: 3, pan: 0.2 }, { k: "lead", i: "trumpet", o: 0, d: 0.2, v: 0.7, at: 3, long: true, pan: 0.3 },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Hexclock Waltz", lvl: 11.5, bpm: 138, steps: 6, sc: "major", root: 65, prog: [0, 3, 4, 0, 5, 1, 4, 4], bars: 1, verb: 0.4, form: F10, ex: { kind: "ratchet", prob: 0.015 },
        parts: [{ k: "bass", i: "upright", o: -2, p: "x.....", v: 0.9, at: 0 }, { k: "stab", i: "pizz", o: 0, p: "..x.x.", v: 0.8, at: 0, pan: -0.2 },
          { k: "pad", i: "strings2", o: 0, v: 0.5, at: 1 }, { k: "lead", i: "oboe", o: 1, d: 0.4, v: 0.9, at: 1, pan: 0.2 },
          { k: "ost", i: "glock", o: 2, p: "0.....", v: 0.5, at: 2 }, { k: "lead", i: "flute", o: 1, d: 0.25, v: 0.7, at: 3, pan: -0.25 },
          { k: "perc", h: "tick", p: "x.x.x.", v: 0.5, at: 2 }] },
      { n: "Brass and Brilliance", lvl: 4.5, bpm: 100, steps: 8, sc: "lydian", root: 58, prog: [0, 1, 4, 5], bars: 2, verb: 0.4, form: F7, big: true,
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.7, at: 0 }, { k: "ost", i: "harp", o: 0, p: "01231321", v: 0.6, at: 0, pan: -0.3 },
          { k: "bass", i: "tuba", o: -2, p: "x...o...", v: 0.8, at: 1 }, { k: "lead", i: "horn", o: 0, d: 0.3, v: 1, at: 2, leaps: true, long: true },
          { k: "perc", h: "tock", p: "x.x.x.x.", v: 0.4, at: 1 }, { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.8, at: 2 },
          { k: "lead", i: "trumpet", o: 1, d: 0.18, v: 0.7, at: 3, long: true, pan: 0.3 }, { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
    ],
    zaun: [
      { n: "Chemtech Undercity", lvl: 6.5, bpm: 94, steps: 8, sc: "phrygian", root: 52, prog: [0, 0, 1, 6], bars: 2, verb: 0.3, form: F8, big: true, tex: { kind: "steam", vol: 0.014 }, ex: { kind: "drip", prob: 0.05 },
        parts: [{ k: "pad", i: "trem", o: -1, v: 0.6, at: 0 }, { k: "bass", i: "~acid", o: -1, p: "x.xx.x.x", v: 1, at: 1 },
          { k: "perc", h: "kick", p: "x...x...", v: 1, at: 1 }, { k: "perc", h: "clank", p: "......x.", v: 0.8, at: 1 },
          { k: "lead", i: "cello", o: 0, d: 0.2, v: 1.1, at: 2, long: true }, { k: "ost", i: "saw", o: 1, p: "0.0.2.1.", v: 0.5, at: 2, pan: 0.3 },
          { k: "stab", i: "distgtr", o: -1, p: "x..x..x.", v: 0.6, at: 3, pan: -0.3 }, { k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 0.9, at: 3 },
          { k: "impact", i: "hit", o: 0, v: 0.6, at: 3 }] },
      { n: "Sump Works", lvl: 7, bpm: 102, steps: 8, sc: "harmonic", root: 50, prog: [0, 5, 4, 0], bars: 2, verb: 0.3, form: F8, big: true, tex: { kind: "steam", vol: 0.012 },
        parts: [{ k: "bass", i: "synthbass", o: -2, p: "x.x..x.x", v: 1, at: 0 }, { k: "ost", i: "piano", o: 0, p: "0.0.1.2.", v: 0.6, at: 1, pan: -0.2 },
          { k: "perc", h: "kick", p: "x..x..x.", v: 1, at: 1 }, { k: "perc", h: "tek", p: "..x...x.", v: 0.6, at: 1 },
          { k: "lead", i: "saw", o: 1, d: 0.3, v: 0.6, at: 2 }, { k: "pad", i: "strings", o: 0, v: 0.6, at: 2 },
          { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.8, at: 3, long: true, pan: 0.2 }, { k: "perc", i: "taiko", m: 45, p: "x...x.x.", v: 0.9, at: 3 },
          { k: "impact", i: "hit", o: -1, v: 0.6, at: 3 }] },
      { n: "Gray Rain", lvl: 1, bpm: 70, steps: 8, sc: "minor", root: 48, prog: [0, 5, 2, 4], bars: 2, verb: 0.5, form: [0, 1, 2, 2, 3, 1, 0], tex: { kind: "steam", vol: 0.008 }, ex: { kind: "drip", prob: 0.07 },
        parts: [{ k: "pad", i: "rain", o: 0, v: 0.6, at: 0 }, { k: "ost", i: "piano", o: 1, p: "0.2.1...", v: 0.7, at: 0, pan: 0.2 },
          { k: "bass", i: "~sub", o: -2, p: "x-------", v: 0.8, at: 0 }, { k: "lead", i: "cello", o: 0, d: 0.18, v: 1, at: 2, long: true },
          { k: "pad", i: "trem", o: 0, v: 0.5, at: 2 }, { k: "perc", h: "kick", p: "x.......", v: 0.7, at: 3 }, { k: "lead", i: "violin", o: 1, d: 0.12, v: 0.6, at: 3, long: true, pan: -0.3 }] },
    ],
    noxus: [
      { n: "Might of the Empire", lvl: 5, bpm: 76, steps: 8, sc: "harmonic", root: 50, prog: [0, 5, 3, 4], bars: 2, verb: 0.45, form: F7, big: true, tex: { kind: "embers", vol: 0.01 },
        parts: [{ k: "pad", i: "choir", o: 0, v: 0.7, at: 0, voice: "power" }, { k: "ost", i: "cello", o: -1, p: "0.0.00.0", v: 0.9, at: 1, len: 0.8 },
          { k: "bass", i: "contrabass", o: -2, p: "x.x.x.x.", v: 0.8, at: 1 }, { k: "perc", i: "taiko", m: 45, p: "X..x..x.", v: 1.1, at: 1 },
          { k: "lead", i: "brass", o: 0, d: 0.2, v: 1, at: 2, long: true }, { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.9, at: 2 },
          { k: "perc", i: "taiko", m: 52, p: "....x..xx.x.x..x", v: 0.8, at: 3 }, { k: "lead", i: "trumpet", o: 0, d: 0.14, v: 0.7, at: 3, long: true, pan: 0.3 },
          { k: "pad", i: "trombone", o: -1, v: 0.6, at: 3, voice: "power" }, { k: "impact", i: "hit", o: 0, v: 0.8, at: 3 }] },
      { n: "Blood and Iron", lvl: 6, bpm: 90, steps: 8, sc: "phrygian", root: 52, prog: [0, 1, 0, 6], bars: 2, verb: 0.4, form: F8, big: true,
        parts: [{ k: "perc", i: "taiko", m: 45, p: "x.x.x..x", v: 1, at: 0 }, { k: "perc", h: "tick", p: "..x...x.", v: 0.5, at: 1 },
          { k: "pad", i: "trem", o: 0, v: 0.6, at: 1 }, { k: "bass", i: "tuba", o: -2, p: "x..x..x.", v: 0.8, at: 1 },
          { k: "lead", i: "horn", o: 0, d: 0.24, v: 1, at: 2, long: true }, { k: "pad", i: "oohs", o: 0, v: 0.6, at: 2, voice: "power" },
          { k: "stab", i: "brass", o: 0, p: "x..x....", v: 0.8, at: 3 }, { k: "perc", i: "timp", tune: true, o: -2, p: "r.......", v: 0.9, at: 3 },
          { k: "impact", i: "hit", o: 0, v: 0.8, at: 3 }] },
      { n: "Trifarian Dirge", lvl: 4, bpm: 60, steps: 8, sc: "minor", root: 45, prog: [0, 5, 6, 4], bars: 2, verb: 0.55, form: [0, 1, 2, 3, 2, 1], big: true,
        parts: [{ k: "pad", i: "oohs", o: 1, v: 0.7, at: 0 }, { k: "bass", i: "tuba", o: -1, p: "x-------", v: 0.8, at: 0 },
          { k: "lead", i: "cello", o: 0, d: 0.16, v: 1, at: 1, long: true }, { k: "perc", i: "taiko", m: 43, p: "x.......x.......", v: 1, at: 1 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 2 }, { k: "lead", i: "trombone", o: 0, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 1, at: 3 }, { k: "impact", i: "hit", o: -1, v: 0.7, at: 3 }] },
    ],
    demacia: [
      { n: "Banners of Silver", lvl: 2.5, bpm: 84, steps: 8, sc: "major", root: 55, prog: [0, 3, 4, 0, 5, 3, 4, 4], bars: 1, verb: 0.5, form: F7, big: true,
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.8, at: 0 }, { k: "ost", i: "harp", o: 0, p: "0123.321", v: 0.6, at: 0, pan: -0.3 },
          { k: "bass", i: "contrabass", o: -2, p: "x---o---", v: 0.8, at: 1 }, { k: "lead", i: "horn", o: 0, d: 0.28, v: 1.1, at: 2, leaps: true, long: true },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.8, at: 2 }, { k: "lead", i: "trumpet", o: 1, d: 0.16, v: 0.7, at: 3, long: true, pan: 0.3 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 3 }, { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
      { n: "The Great City", lvl: 10, bpm: 100, steps: 8, sc: "mixo", root: 60, prog: [0, 6, 3, 0], bars: 2, verb: 0.45, form: F8, big: true, ex: { kind: "fanfare", prob: 0.01 },
        parts: [{ k: "ost", i: "pizz", o: 0, p: "0.0.1.2.", v: 0.8, at: 0 }, { k: "pad", i: "strings2", o: 0, v: 0.6, at: 0 },
          { k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.9, at: 0 }, { k: "perc", h: "tick", p: "x.xxx.x.", v: 0.4, at: 1 },
          { k: "stab", i: "brass", o: 0, p: "x.....x.", v: 0.8, at: 2 }, { k: "lead", i: "trumpet", o: 0, d: 0.3, v: 0.9, at: 2, leaps: true, pan: 0.2 },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x..x....", v: 0.8, at: 3 }, { k: "lead", i: "horn", o: 0, d: 0.14, v: 0.8, at: 3, long: true, pan: -0.2 },
          { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
      { n: "Petricite Vigil", lvl: 7, bpm: 64, steps: 8, sc: "lydian", root: 53, prog: [0, 1, 4, 0], bars: 2, verb: 0.6, form: [0, 1, 2, 3, 2, 1],
        parts: [{ k: "pad", i: "organ", o: 0, v: 0.6, at: 0 }, { k: "pad", i: "choir", o: 0, v: 0.6, at: 1 },
          { k: "ost", i: "harp", o: 1, p: "0.1.2.1.", v: 0.6, at: 1, pan: -0.3 }, { k: "lead", i: "horn", o: 0, d: 0.18, v: 1, at: 2, long: true },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 2 }, { k: "perc", i: "timp", tune: true, o: -2, p: "r...............", v: 0.8, at: 3 }] },
    ],
    freljord: [
      { n: "Frostguard Hymn", lvl: 4.5, bpm: 60, steps: 8, sc: "dorian", root: 50, prog: [0, 3, 6, 4], bars: 2, verb: 0.65, form: F7, big: true, tex: { kind: "wind", vol: 0.026 }, ex: { kind: "ice", prob: 0.03 },
        parts: [{ k: "pad", i: "oohs", o: 0, v: 0.8, at: 0 }, { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 0 },
          { k: "lead", i: "cello", o: 0, d: 0.18, v: 1.1, at: 1, long: true }, { k: "ost", i: "harp", o: 0, p: "0.2.3.2.", v: 0.5, at: 1, pan: -0.3 },
          { k: "perc", i: "taiko", m: 43, p: "x.......x..x....", v: 1, at: 2 }, { k: "lead", i: "panflute", o: 1, d: 0.16, v: 0.7, at: 2, long: true, pan: 0.3 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 3, voice: "power" }, { k: "lead", i: "horn", o: 0, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "impact", i: "taiko", m: 40, v: 1, at: 3 }] },
      { n: "Avarosan March", lvl: 5, bpm: 92, steps: 8, sc: "minor", root: 52, prog: [0, 6, 5, 6], bars: 2, verb: 0.5, form: F8, big: true, tex: { kind: "wind", vol: 0.02 },
        parts: [{ k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 1, at: 0 }, { k: "ost", i: "cello", o: -1, p: "0.00.0.0", v: 0.8, at: 1, len: 0.8 },
          { k: "bass", i: "contrabass", o: -2, p: "x.x.x.x.", v: 0.7, at: 1 }, { k: "lead", i: "fiddle", o: 1, d: 0.34, v: 0.9, at: 2 },
          { k: "pad", i: "choir", o: 0, v: 0.7, at: 2, voice: "power" }, { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.9, at: 3, long: true },
          { k: "perc", i: "taiko", m: 52, p: "....x.x.....x.xx", v: 0.8, at: 3 }, { k: "impact", i: "hit", o: 0, v: 0.7, at: 3 }] },
      { n: "Under the Ice", lvl: 10, bpm: 50, steps: 8, sc: "minor", root: 45, prog: [0, 5, 3, 4], bars: 2, verb: 0.75, form: [0, 1, 2, 1, 2, 0], tex: { kind: "wind", vol: 0.03 }, ex: { kind: "ice", prob: 0.05 },
        parts: [{ k: "pad", i: "strings2", o: 0, v: 0.7, at: 0 }, { k: "ost", i: "celesta", o: 2, p: "0...2...", v: 0.5, at: 0, pan: 0.3 },
          { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.7, at: 1 }, { k: "lead", i: "panflute", o: 1, d: 0.14, v: 0.8, at: 1, long: true },
          { k: "pad", i: "oohs", o: 1, v: 0.5, at: 2 }] },
    ],
    ionia: [
      { n: "First Lands Dawn", lvl: 6.5, bpm: 70, steps: 8, sc: "insen", root: 52, prog: [0, 0, 3, 2], bars: 2, verb: 0.55, form: F7, tex: { kind: "wind", vol: 0.01 }, ex: { kind: "chime", prob: 0.03 },
        parts: [{ k: "pad", i: "strings2", o: 0, v: 0.6, at: 0 }, { k: "lead", i: "koto", o: 1, d: 0.4, v: 1, at: 0, pan: -0.2 },
          { k: "bass", i: "koto", o: -1, p: "x.......", v: 0.7, at: 1 }, { k: "lead", i: "shaku", o: 1, d: 0.12, v: 0.9, at: 2, long: true, pan: 0.2 },
          { k: "perc", i: "taiko", m: 48, p: "x.......x.x.....", v: 0.7, at: 2 }, { k: "ost", i: "harp", o: 0, p: "0.1.2.3.", v: 0.5, at: 3 },
          { k: "pad", i: "oohs", o: 0, v: 0.5, at: 3 }] },
      { n: "Blade Dance", lvl: 3.5, bpm: 106, steps: 8, sc: "insen", root: 57, prog: [0, 3, 0, 4], bars: 2, verb: 0.45, form: F8, big: true, tex: { kind: "wind", vol: 0.012 },
        parts: [{ k: "ost", i: "shamisen", o: 0, p: "0.0102.0", v: 0.9, at: 0, pan: -0.2 }, { k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 1, at: 0 },
          { k: "perc", i: "woodblock", m: 72, p: "..x...x.", v: 0.5, at: 1, pan: 0.4 }, { k: "lead", i: "shaku", o: 1, d: 0.22, v: 1, at: 2, long: true },
          { k: "pad", i: "strings", o: 0, v: 0.6, at: 1 }, { k: "bass", i: "contrabass", o: -2, p: "x...x...", v: 0.7, at: 2 },
          { k: "perc", i: "taiko", m: 52, p: "....x.xx", v: 0.8, at: 3 }, { k: "lead", i: "koto", o: 1, d: 0.4, v: 0.8, at: 3, pan: 0.3 },
          { k: "impact", i: "taiko", m: 40, v: 1, at: 3 }] },
      { n: "Monastery of Hirana", lvl: 10, bpm: 56, steps: 8, sc: "penta", root: 55, prog: [0, 3, 1, 4], bars: 2, verb: 0.65, form: [0, 1, 2, 1, 2, 0], ex: { kind: "chime", prob: 0.04 },
        parts: [{ k: "pad", i: "oohs", o: 0, v: 0.6, at: 0 }, { k: "ost", i: "koto", o: 0, p: "0.2.1.3.", v: 0.7, at: 0, pan: -0.25 },
          { k: "lead", i: "flute", o: 1, d: 0.16, v: 0.8, at: 1, long: true }, { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.6, at: 1 },
          { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............................", v: 0.4, at: 2 }] },
    ],
    shurima: [
      { n: "Sun Disc Rising", lvl: 4, bpm: 86, steps: 8, sc: "hijaz", root: 50, prog: [0, 0, 1, 0], bars: 2, verb: 0.45, form: F7, big: true, tex: { kind: "wind", vol: 0.012 },
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.6, at: 0, voice: "power" }, { k: "lead", i: "sitar", o: 1, d: 0.4, v: 1, at: 0, pan: -0.2 },
          { k: "perc", h: "doum", p: "x..x..x.", v: 0.9, at: 1 }, { k: "perc", h: "tek", p: "..x..xx.", v: 0.7, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 1 }, { k: "perc", i: "taiko", m: 45, p: "x.......x..x....", v: 0.9, at: 2 },
          { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.9, at: 3, long: true, pan: 0.2 }, { k: "pad", i: "choir", o: 0, v: 0.7, at: 3, voice: "power" },
          { k: "impact", i: "hit", o: 0, v: 0.7, at: 3 }] },
      { n: "Dunes of the Ascended", lvl: 6.5, bpm: 98, steps: 8, sc: "hijaz", root: 52, prog: [0, 1, 0, 6], bars: 2, verb: 0.4, form: F8, big: true, tex: { kind: "wind", vol: 0.014 },
        parts: [{ k: "ost", i: "nylon", o: 0, p: "0.010.20", v: 0.8, at: 0, pan: -0.25 }, { k: "perc", h: "doum", p: "x..x.x..", v: 0.9, at: 0 },
          { k: "perc", h: "tek", p: ".xx..xxx", v: 0.5, at: 1 }, { k: "lead", i: "shanai", o: 1, d: 0.3, v: 0.8, at: 2, pan: 0.2 },
          { k: "pad", i: "strings", o: 0, v: 0.6, at: 1 }, { k: "bass", i: "upright", o: -2, p: "x..x..x.", v: 0.9, at: 2 },
          { k: "perc", i: "taiko", m: 45, p: "x...x.x.", v: 0.9, at: 3 }, { k: "lead", i: "horn", o: 0, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "impact", i: "hit", o: 0, v: 0.7, at: 3 }] },
      { n: "Tomb of the Emperors", lvl: 8, bpm: 60, steps: 8, sc: "phrygian", root: 45, prog: [0, 1, 0, 5], bars: 2, verb: 0.6, form: [0, 1, 2, 3, 2, 1], big: true, tex: { kind: "wind", vol: 0.016 },
        parts: [{ k: "pad", i: "oohs", o: 1, v: 0.7, at: 0 }, { k: "bass", i: "cello", o: -1, p: "x-------", v: 0.8, at: 0 },
          { k: "lead", i: "sitar", o: 1, d: 0.22, v: 0.9, at: 1 }, { k: "perc", i: "taiko", m: 41, p: "x.......x.......", v: 1, at: 1 },
          { k: "pad", i: "trem", o: 0, v: 0.5, at: 2 }, { k: "lead", i: "trombone", o: 0, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............", v: 0.4, at: 3 }] },
    ],
    targon: [
      { n: "The Mountain's Ascent", lvl: 6, bpm: 60, steps: 8, sc: "lydian", root: 57, prog: [0, 1, 0, 4], bars: 2, verb: 0.7, form: F7, big: true, ex: { kind: "shooting", prob: 0.02 },
        parts: [{ k: "pad", i: "choir", o: 0, v: 0.7, at: 0 }, { k: "ost", i: "harp", o: 0, p: "01231321", v: 0.6, at: 1, pan: -0.3 },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.7, at: 1 }, { k: "lead", i: "horn", o: 0, d: 0.18, v: 1, at: 2, long: true, leaps: true },
          { k: "pad", i: "strings", o: 0, v: 0.6, at: 2 }, { k: "ost", i: "glock", o: 2, p: "0...2...", v: 0.4, at: 2, pan: 0.3 },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x.......r.......", v: 0.9, at: 3 }, { k: "lead", i: "trumpet", o: 1, d: 0.12, v: 0.6, at: 3, long: true },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Aspect of Twilight", lvl: 11.5, bpm: 50, steps: 8, sc: "lydian", root: 55, prog: [0, 1, 5, 4], bars: 2, verb: 0.8, form: [0, 1, 2, 2, 1, 0], ex: { kind: "shooting", prob: 0.03 },
        parts: [{ k: "pad", i: "halo", o: 0, v: 0.7, at: 0 }, { k: "lead", i: "celesta", o: 1, d: 0.24, v: 0.8, at: 0, pan: 0.2 },
          { k: "pad", i: "oohs", o: 1, v: 0.5, at: 0 }, { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.6, at: 1 },
          { k: "ost", i: "harp", o: 1, p: "0.2.3...", v: 0.5, at: 2, pan: -0.3 }, { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............", v: 0.4, at: 2 }] },
      { n: "Solari Dawn", lvl: 5, bpm: 82, steps: 8, sc: "major", root: 60, prog: [0, 4, 5, 3], bars: 2, verb: 0.55, form: F8, big: true,
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.7, at: 0 }, { k: "ost", i: "pizz", o: 0, p: "0.1.2.1.", v: 0.7, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x...o...", v: 0.8, at: 1 }, { k: "lead", i: "trumpet", o: 0, d: 0.24, v: 0.9, at: 2, long: true },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 2 }, { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.8, at: 2 },
          { k: "lead", i: "horn", o: 0, d: 0.14, v: 0.8, at: 3, long: true, pan: -0.2 }, { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
    ],
    shadowisles: [
      { n: "Black Mist", lvl: 6.5, bpm: 54, steps: 8, sc: "phrygian", root: 48, prog: [0, 1, 0, 4], bars: 2, verb: 0.7, form: F7, big: true, tex: { kind: "whisper", vol: 0.014 }, ex: { kind: "toll", every: 4 },
        parts: [{ k: "pad", i: "oohs", o: 0, v: 1.1, at: 0, det: 18 }, { k: "pad", i: "trem", o: 0, v: 0.5, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 1 }, { k: "lead", i: "musicbox", o: 1, d: 0.2, v: 0.8, at: 2, det: 30, pan: 0.2 },
          { k: "lead", i: "trombone", o: -1, d: 0.1, v: 0.8, at: 3, long: true }, { k: "perc", i: "taiko", m: 41, p: "x.......x.......", v: 0.9, at: 3 },
          { k: "impact", i: "hit", o: -1, v: 0.6, at: 3 }] },
      { n: "The Harrowing", lvl: 6.5, bpm: 74, steps: 8, sc: "harmonic", root: 50, prog: [0, 5, 4, 0], bars: 2, verb: 0.55, form: F8, big: true, tex: { kind: "whisper", vol: 0.012 },
        parts: [{ k: "ost", i: "cello", o: -1, p: "0000.0.0", v: 0.9, at: 0, len: 0.8 }, { k: "pad", i: "choir", o: 0, v: 0.7, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x.x.x.x.", v: 0.7, at: 1 }, { k: "perc", i: "taiko", m: 43, p: "x..x..x.", v: 1, at: 2 },
          { k: "lead", i: "organ", o: 0, d: 0.16, v: 0.8, at: 2, long: true }, { k: "pad", i: "trem", o: 1, v: 0.5, at: 3 },
          { k: "perc", i: "tubular", tune: true, o: 0, p: "x.......", v: 0.4, at: 3 }, { k: "impact", i: "hit", o: 0, v: 0.7, at: 3 }] },
      { n: "Waltz of the Ruined", lvl: 14.5, bpm: 84, steps: 6, sc: "harmonic", root: 52, prog: [0, 3, 4, 0, 5, 1, 4, 4], bars: 1, verb: 0.6, form: F10, tex: { kind: "whisper", vol: 0.01 },
        parts: [{ k: "bass", i: "pizz", o: -1, p: "x.....", v: 0.9, at: 0 }, { k: "stab", i: "pizz", o: 0, p: "..x.x.", v: 0.7, at: 0, pan: -0.2 },
          { k: "lead", i: "musicbox", o: 1, d: 0.4, v: 0.8, at: 0, det: 25, pan: 0.2 }, { k: "pad", i: "oohs", o: 0, v: 0.5, at: 1, det: 15 },
          { k: "lead", i: "violin", o: 1, d: 0.3, v: 0.7, at: 2, long: true }, { k: "pad", i: "trem", o: 0, v: 0.4, at: 3 }] },
    ],
    bilgewater: [
      { n: "Slaughter Docks Shanty", lvl: 9, bpm: 108, steps: 6, sc: "dorian", root: 55, prog: [0, 6, 0, 4], bars: 2, verb: 0.35, form: F8, tex: { kind: "waves", vol: 0.026 }, ex: { kind: "creak", prob: 0.015 },
        parts: [{ k: "bass", i: "upright", o: -2, p: "x..o..", v: 1, at: 0 }, { k: "stab", i: "accordion", o: 0, p: "x..x..", v: 0.6, at: 0 },
          { k: "perc", h: "hand", p: "x..x.x", v: 0.8, at: 1 }, { k: "perc", i: "woodblock", m: 74, p: "..x..x", v: 0.4, at: 1, pan: 0.4 },
          { k: "lead", i: "fiddle", o: 1, d: 0.42, v: 0.9, at: 2, pan: -0.2 }, { k: "lead", i: "accordion", o: 1, d: 0.3, v: 0.7, at: 3, pan: 0.2 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 3, voice: "power" }] },
      { n: "Serpent Isles at Night", lvl: 12, bpm: 78, steps: 6, sc: "minor", root: 52, prog: [0, 5, 3, 4], bars: 2, verb: 0.5, form: F7, tex: { kind: "waves", vol: 0.03 }, ex: { kind: "creak", prob: 0.02 },
        parts: [{ k: "ost", i: "banjo", o: 0, p: "0.1.2.", v: 0.6, at: 0, pan: 0.25 }, { k: "pad", i: "accordion", o: 0, v: 0.4, at: 1 },
          { k: "bass", i: "upright", o: -2, p: "x.....", v: 0.9, at: 1 }, { k: "lead", i: "fiddle", o: 1, d: 0.26, v: 0.8, at: 2, long: true },
          { k: "perc", h: "hand", p: "x.....", v: 0.6, at: 2 }, { k: "pad", i: "oohs", o: 0, v: 0.5, at: 3 }] },
      { n: "Bounty Hunter's Jig", lvl: 7, bpm: 132, steps: 6, sc: "dorian", root: 57, prog: [0, 0, 6, 6, 3, 3, 4, 4], bars: 1, verb: 0.3, form: F10, tex: { kind: "waves", vol: 0.016 },
        parts: [{ k: "lead", i: "fiddle", o: 1, d: 0.55, v: 0.9, at: 0 }, { k: "ost", i: "banjo", o: 0, p: "0.1.2.", v: 0.6, at: 1, pan: 0.3 },
          { k: "bass", i: "upright", o: -2, p: "x..o..", v: 1, at: 1 }, { k: "perc", h: "hand", p: "x.xx.x", v: 0.8, at: 1 },
          { k: "stab", i: "accordion", o: 0, p: "..x..x", v: 0.6, at: 2, pan: -0.3 }, { k: "lead", i: "piccolo", o: 1, d: 0.3, v: 0.5, at: 3 }] },
    ],
    bandle: [
      { n: "Yordle Mischief", lvl: 10, bpm: 116, steps: 8, sc: "major", root: 60, prog: [0, 3, 1, 4], bars: 2, verb: 0.3, form: F8, ex: { kind: "boing", prob: 0.025 },
        parts: [{ k: "ost", i: "pizz", o: 0, p: "0.1.2.1.", v: 0.9, at: 0 }, { k: "bass", i: "bassoon", o: -2, p: "x.o.x.o.", v: 0.9, at: 0 },
          { k: "lead", i: "xylo", o: 1, d: 0.45, v: 0.9, at: 1, pan: 0.2 }, { k: "perc", i: "woodblock", m: 76, p: "..x...x.", v: 0.5, at: 2, pan: -0.4 },
          { k: "lead", i: "clarinet", o: 1, d: 0.25, v: 0.7, at: 2, pan: -0.2 }, { k: "ost", i: "glock", o: 2, p: "0...2...", v: 0.4, at: 3 },
          { k: "pad", i: "strings", o: 0, v: 0.5, at: 3 }] },
      { n: "Portal Hop", lvl: 8, bpm: 126, steps: 8, sc: "lydian", root: 62, prog: [0, 1, 0, 4], bars: 2, verb: 0.3, form: F8, ex: { kind: "boing", prob: 0.03 },
        parts: [{ k: "ost", i: "marimba", o: 0, p: "01230123", v: 0.8, at: 0 }, { k: "bass", i: "tuba", o: -2, p: "x...o...", v: 0.9, at: 1 },
          { k: "stab", i: "pizz", o: 0, p: "..x...x.", v: 0.6, at: 1 }, { k: "lead", i: "piccolo", o: 1, d: 0.4, v: 0.6, at: 2 },
          { k: "ost", i: "celesta", o: 1, p: "0.2.3.2.", v: 0.5, at: 3, pan: 0.3 }, { k: "perc", h: "shaker", p: ".x.x.x.x", v: 0.6, at: 2 }] },
      { n: "Toadstool Lullaby", lvl: 5.5, bpm: 80, steps: 8, sc: "penta", root: 65, prog: [0, 3, 1, 2], bars: 2, verb: 0.5, form: [0, 1, 2, 2, 1, 0],
        parts: [{ k: "ost", i: "musicbox", o: 0, p: "0.2.1.3.", v: 1.2, at: 0 }, { k: "ost", i: "kalimba", o: -1, p: "0...1...", v: 1.1, at: 0, pan: -0.3 },
          { k: "lead", i: "ocarina", o: 0, d: 0.24, v: 0.8, at: 1, long: true }, { k: "pad", i: "oohs", o: -1, v: 0.5, at: 1 },
          { k: "bass", i: "pizz", o: -2, p: "x...o...", v: 0.7, at: 2 }] },
    ],
    ixtal: [
      { n: "Emerald Canopy", lvl: 9, bpm: 96, steps: 8, sc: "lydian", root: 55, prog: [0, 1, 0, 6], bars: 2, verb: 0.4, form: F8, tex: { kind: "insects", vol: 0.007 }, ex: { kind: "birds", prob: 0.05 },
        parts: [{ k: "ost", i: "marimba", o: 0, p: "0.12.1.2", v: 0.8, at: 0 }, { k: "perc", h: "hand", p: "x..x.x..", v: 0.8, at: 1 },
          { k: "perc", i: "agogo", m: 72, p: "x...x.x.", v: 0.4, at: 1, pan: 0.4 }, { k: "bass", i: "upright", o: -2, p: "x..x..x.", v: 0.8, at: 1 },
          { k: "lead", i: "panflute", o: 1, d: 0.3, v: 0.9, at: 2 }, { k: "pad", i: "strings", o: 0, v: 0.5, at: 2 },
          { k: "lead", i: "kalimba", o: 1, d: 0.3, v: 0.6, at: 3, pan: -0.3 }, { k: "perc", i: "taiko", m: 48, p: "x.......x.x.....", v: 0.8, at: 3 }] },
      { n: "Elemental Rite", lvl: 5, bpm: 104, steps: 8, sc: "dorian", root: 50, prog: [0, 6, 0, 3], bars: 2, verb: 0.4, form: F8, big: true, tex: { kind: "insects", vol: 0.006 },
        parts: [{ k: "perc", i: "tom", m: 45, p: "x.x.xx.x", v: 0.8, at: 0 }, { k: "perc", i: "taiko", m: 43, p: "x.......", v: 1, at: 1 },
          { k: "pad", i: "trem", o: 0, v: 0.5, at: 0 }, { k: "lead", i: "ocarina", o: 1, d: 0.3, v: 0.9, at: 2 },
          { k: "bass", i: "contrabass", o: -2, p: "x..x..x.", v: 0.8, at: 2 }, { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.8, at: 3, long: true },
          { k: "impact", i: "taiko", m: 40, v: 1, at: 3 }] },
      { n: "Hidden Temple", lvl: 11.5, bpm: 66, steps: 8, sc: "dorian", root: 57, prog: [0, 3, 4, 3], bars: 2, verb: 0.55, form: [0, 1, 2, 2, 1, 0], tex: { kind: "insects", vol: 0.006 }, ex: { kind: "birds", prob: 0.04 },
        parts: [{ k: "ost", i: "kalimba", o: 0, p: "0.2.1.3.", v: 0.8, at: 0 }, { k: "pad", i: "strings2", o: -1, v: 0.5, at: 0 },
          { k: "lead", i: "flute", o: 1, d: 0.2, v: 0.8, at: 1, long: true }, { k: "ost", i: "harp", o: 0, p: "0123", v: 0.5, at: 2, pan: -0.3 },
          { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.6, at: 2 }] },
    ],
    void: [
      { n: "Hunger Below", lvl: 8, bpm: 46, steps: 8, sc: "whole", root: 49, prog: [0, 1, 0, 2], bars: 2, verb: 0.75, form: F7, big: true, tex: { kind: "rumble", vol: 0.012 }, ex: { kind: "glitch", prob: 0.04 },
        parts: [{ k: "pad", i: "trombone", o: -1, v: 0.6, at: 0, voice: "full" }, { k: "pad", i: "trem", o: 0, v: 0.5, at: 1, det: 20 },
          { k: "pad", i: "scifi", o: 0, v: 0.5, at: 1 }, { k: "lead", i: "~alien", o: 1, d: 0.14, v: 0.8, at: 2 },
          { k: "pad", i: "choir", o: 0, v: 0.5, at: 2, det: 25 }, { k: "perc", i: "taiko", m: 40, p: "x...............", v: 1, at: 3 },
          { k: "impact", i: "hit", o: -1, v: 0.6, at: 3 }] },
      { n: "Abyssal Tide", lvl: 5, bpm: 72, steps: 8, sc: "phrygian", root: 45, prog: [0, 1, 0, 6], bars: 2, verb: 0.6, form: F8, big: true, tex: { kind: "rumble", vol: 0.01 },
        parts: [{ k: "bass", i: "synthbass", o: -1, p: "x.x.x.xx", v: 0.9, at: 0 }, { k: "pad", i: "goblins", o: 0, v: 0.5, at: 1 },
          { k: "pad", i: "contrabass", o: -1, v: 0.6, at: 1 }, { k: "lead", i: "saw", o: 1, d: 0.2, v: 0.5, at: 2, det: 20 },
          { k: "perc", h: "kick", p: "x..x....", v: 0.9, at: 2 }, { k: "lead", i: "brass", o: -1, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "perc", i: "taiko", m: 41, p: "x.......x..x....", v: 0.9, at: 3 }] },
      { n: "The Watchers", lvl: 9.5, bpm: 40, steps: 8, sc: "whole", root: 44, prog: [0, 2, 1, 0], bars: 2, verb: 0.8, form: [0, 1, 2, 3, 1], big: true, tex: { kind: "rumble", vol: 0.014 }, ex: { kind: "glitch", prob: 0.03 },
        parts: [{ k: "pad", i: "echoes", o: 0, v: 0.6, at: 0 }, { k: "pad", i: "oohs", o: 0, v: 0.5, at: 1, det: 30 },
          { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............", v: 0.4, at: 1 }, { k: "lead", i: "cello", o: -1, d: 0.12, v: 0.9, at: 2, long: true, det: 15 },
          { k: "pad", i: "tuba", o: -1, v: 0.6, at: 3, voice: "power" }, { k: "perc", i: "taiko", m: 38, p: "x...............", v: 1, at: 3 }] },
    ],
  };
  // Riot's own music for each region, on YouTube (a search: the region's official themes)
  const OFFICIAL = (name) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`League of Legends ${name} theme official music`)}`;

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
  const DYN = [0.78, 0.88, 1, 1.12];   // (each part a little louder as the song fills out)
  const SECTION = [2, 1.45, 1.12, 1];   // (and the conductor lifts the thin parts, so a quiet opening isn't lost under the room)

  // ------------------------------------------------------------------------------------- the samples
  // Decoded once and shared by every audio context (an AudioBuffer isn't tied to one).
  const NOTE_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const noteName = (m) => `${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}`;
  const BANK = new Map();   // soundfont instrument -> Map(midi -> AudioBuffer | Promise | null)
  let decoder = null;
  const getDecoder = () => decoder || (decoder = new OfflineAudioContext(1, 1, 44100));
  let failures = 0;
  const queue = [];
  let active = 0;
  function pump() {
    while (active < 6 && queue.length) {
      const job = queue.shift();
      active++;
      job().finally(() => { active--; pump(); });
    }
  }
  function loadNote(file, m) {
    let notes = BANK.get(file);
    if (!notes) BANK.set(file, (notes = new Map()));
    if (notes.has(m)) return Promise.resolve(notes.get(m));
    const p = new Promise((res) => {
      queue.push(async () => {
        try {
          const r = await fetch(`${SF}${file}-mp3/${noteName(m)}.mp3`);
          if (!r.ok) throw new Error(String(r.status));
          const buf = await getDecoder().decodeAudioData(await r.arrayBuffer());
          notes.set(m, buf);
          res(buf);
        } catch (e) {
          failures++;
          notes.set(m, null);
          res(null);
        }
      });
      pump();
    });
    notes.set(m, p);
    return p;
  }
  function nearest(file, m) {   // the loaded note closest to m
    const notes = BANK.get(file);
    if (!notes) return null;
    let best = null, bd = 99;
    for (const [k, b] of notes) {
      if (!(b instanceof AudioBuffer)) continue;
      const d = Math.abs(k - m);
      if (d < bd) { bd = d; best = [k, b]; }
    }
    return bd <= 7 ? best : null;
  }
  function songNotes(song) {   // [file, midi] for every note a song may ask of its sampled instruments
    const out = new Map();
    const want = (alias, lo, hi, every = 4) => {   // (a note every `every` semitones over where the part plays)
      const inst = INST[alias];
      if (!inst) return;
      const set = out.get(inst[0]) || new Set();
      for (let m = lo; m <= hi; m++) set.add(Math.max(21, Math.min(108, Math.round(fold(alias, m) / every) * every)));
      out.set(inst[0], set);
    };
    for (const p of song.parts) {
      const base = song.root + 12 * (p.o || 0);
      if (p.m) want(p.i, p.m, p.m, 1);
      else if (p.k === "lead") want(p.i, base - 4, base + 18);
      else if (p.k === "bass") want(p.i, base - 1, base + 18);
      else if (p.k === "perc" || p.k === "impact") want(p.i, base - 1, base + 12);
      else want(p.i, base - 1, base + 22);
    }
    if (song.big) want("revcym", 60, 60, 1);
    if (song.ex?.kind === "birds") want("birds", 72, 84);
    if (song.ex?.kind === "toll") want("tubular", song.root, song.root);
    if (song.ex?.kind === "fanfare") want("trumpet", song.root + 12, song.root + 24);
    return [...out].flatMap(([f, set]) => [...set].map((m) => [f, m]));
  }
  function loadSong(song) {
    return Promise.all(songNotes(song).map(([f, m]) => loadNote(f, m)));
  }

  // ------------------------------------------------------------------------------------- the player
  // One Player per audio context: it schedules a song's notes a little ahead of time (realtime: a timer asks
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
      this.verb.buffer = this.impulse(4.2, 2.8);   // (a concert hall's tail)
      this.verb.connect(out);
      this.cur = null;
      this.onEnd = null;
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
    // -- a song: its own bus (crossfaded), its sounds of the place, and where it is in its music
    start(song, at) {
      const ctx = this.ctx;
      at = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      if (this.cur) this.stopSong(this.cur, at);
      const fade = ctx.createGain(), bus = ctx.createGain(), send = ctx.createGain();
      fade.gain.setValueAtTime(0.0001, at);
      fade.gain.exponentialRampToValueAtTime(Math.pow(10, (song.lvl || 0) / 20), at + 2);   // (every song as loud as the others)
      bus.gain.value = SECTION[song.form[0]];
      send.gain.value = song.verb;
      bus.connect(fade);
      fade.connect(this.out);
      fade.connect(send);
      send.connect(this.verb);
      const r = { song, bus, fade, send, t: at + 0.05, step: 0, scale: SCALES[song.sc], loops: [], state: [], pans: [] };
      r.stepDur = 60 / song.bpm / 2;   // (a step is an eighth note)
      r.phraseLen = song.prog.length * song.bars * song.steps;
      const once = r.phraseLen * song.form.length;
      r.endStep = once * (once * r.stepDur < 150 ? 2 : 1);   // (then the next song: about 2-5 minutes each)
      for (const p of song.parts) {
        let dest = bus;
        if (p.pan && ctx.createStereoPanner) { dest = ctx.createStereoPanner(); dest.pan.value = p.pan; dest.connect(bus); }
        r.pans.push(dest);
        r.state.push({ motif: null, plays: 0, last: 2 + Math.floor(Math.random() * 3) });
      }
      if (song.tex) this.texture(r, song.tex, at);
      this.cur = r;
      return r;
    }
    stopSong(r, at) {
      const g = r.fade.gain;
      g.cancelScheduledValues(at);
      g.setValueAtTime(Math.max(g.value, 0.0001), at);
      g.exponentialRampToValueAtTime(0.0001, at + 2.2);
      for (const s of r.loops) { try { s.stop(at + 2.4); } catch (e) { /* already stopped */ } }
      if (this.live) setTimeout(() => { r.fade.disconnect(); r.send.disconnect(); }, (at - this.ctx.currentTime + 3) * 1000);
      if (this.cur === r) this.cur = null;
    }
    schedule(until) {
      const r = this.cur;
      if (!r) return;
      const now = this.ctx.currentTime;
      if (r.t < now) r.t = now + 0.05;   // (back from a pause: carry on from here, not with the notes it missed)
      while (r.t < until && this.cur === r) {
        if (r.step >= r.endStep && this.onEnd) { this.onEnd(r.t); return; }
        this.step(r, r.step, r.t);
        r.t += r.stepDur;
        r.step++;
      }
    }
    where(r) {   // for the panel: which part of the song (0 quiet .. 3 everything)
      const ph = Math.floor(r.step / r.phraseLen);
      return r.song.form[ph % r.song.form.length];
    }
    // -- music theory, just enough
    note(r, deg, oct = 0) {
      const sc = r.scale, n = sc.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n;
      return r.song.root + 12 * (o + oct) + sc[i];
    }
    chordAt(r, step) {
      const s = r.song, bar = Math.floor(step / s.steps);
      return s.prog[Math.floor(bar / s.bars) % s.prog.length];
    }
    chordTones(d) { return [d, d + 2, d + 4, d + 7, d + 9]; }
    // a motif: 2 bars of scale degrees (or rests), moving mostly by step, longer leaps for the horn
    makeMotif(r, part, last) {
      const s = r.song, n = s.steps * 2, out = new Array(n).fill(null);
      let deg = last;
      for (let i = 0; i < n; i++) {
        const strong = i % (s.steps === 6 ? 3 : 4) === 0;
        const p = part.d * (strong ? 1.5 : i % 2 ? 0.6 : 1);
        if (Math.random() > p) continue;
        const jump = part.leaps && Math.random() < 0.35 ? pick([-4, -3, 3, 4]) : pick([-2, -1, -1, 0, 1, 1, 2]);
        deg = Math.max(-2, Math.min(9, deg + jump));
        out[i] = deg;
      }
      return out;
    }
    lead(r, part, st, step, t, local, vol) {
      const s = r.song, len = s.steps * 2, pos = step % len, inPh = step % r.phraseLen;
      if (inPh >= r.phraseLen - s.steps) {   // the phrase's last bar: one long note on the chord (a cadence)
        if (inPh === r.phraseLen - s.steps) {
          const deg = local + (Math.abs(st.last - local - 4) < Math.abs(st.last - local) ? 4 : 0) + (st.last > local + 6 ? 7 : 0);
          st.last = deg;
          this.voice(r, part, deg, t, s.steps * r.stepDur * 0.95, vol * 1.05);
        }
        return;
      }
      if (pos === 0 || !st.motif) {
        if (!st.motif || st.plays >= 2) {
          st.motif = this.makeMotif(r, part, st.last);
          st.plays = 0;
        } else if (Math.random() < 0.3) {   // the second time, one note may change
          const i = st.motif.findIndex((x, j) => x !== null && j > 1 && Math.random() < 0.4);
          if (i > 0) st.motif[i] += pick([-1, 1]);
        }
        if (pos === 0) st.plays++;
      }
      let deg = st.motif[pos];
      if (deg === null) return;
      const chord = this.chordTones(local), n = r.scale.length;
      const strong = pos % (s.steps === 6 ? 3 : 4) === 0;
      if (strong && !chord.some((c) => ((c - deg) % n + n) % n === 0)) deg += pick([-1, 1]);   // (a chord tone on the beat)
      st.last = deg;
      let next = pos + 1;
      while (next < len && st.motif[next] === null && next - pos < (part.long ? 6 : 3)) next++;
      const dur = (next - pos) * r.stepDur * (part.long ? 1 : 0.9);
      this.voice(r, part, deg, t, dur, vol * rnd(0.85, 1.08));
    }
    voice(r, part, deg, t, dur, vol) {
      this.sound(r, part, this.note(r, deg, part.o || 0), t, dur, vol);
    }
    step(r, step, t) {
      const s = r.song, pos = step % s.steps, bar = Math.floor(step / s.steps);
      const ph = Math.floor(step / r.phraseLen), inPh = step % r.phraseLen;
      const level = s.form[ph % s.form.length], next = s.form[(ph + 1) % s.form.length], prev = ph ? s.form[(ph - 1) % s.form.length] : -1;
      const local = this.chordAt(r, step), newChord = pos === 0 && bar % s.bars === 0;
      const hum = () => t + rnd(0, 0.012);   // (a little human timing)
      const dyn = DYN[level];
      if (inPh === 0 && step) {   // a new section: the conductor's balance follows it over a bar
        const g = r.bus.gain;
        g.setValueAtTime(SECTION[prev], t);
        g.linearRampToValueAtTime(SECTION[level], t + s.steps * r.stepDur);
      }
      s.parts.forEach((p, idx) => {
        if (level < (p.at || 0) || level > (p.up ?? 9)) return;
        const v = (p.v ?? 1) * dyn;
        switch (p.k) {
          case "pad": {
            if (!newChord) return;
            const len = s.bars * s.steps * r.stepDur;
            const tones = p.voice === "power" ? [local, local + 4, local + 7] : p.voice === "full" ? this.chordTones(local).slice(0, 4) : this.chordTones(local).slice(0, 3);
            for (const d of tones) this.voice(r, p, d, t, len + 0.4, v * 0.55);
            return;
          }
          case "bass": {
            const ch = p.p[pos % p.p.length];
            if (!ch || ch === "." || ch === "-") return;
            const rest = p.p.slice(pos + 1).search(/[xo38.]/);   // (held through the dashes after it)
            const n = rest < 0 ? s.steps - pos : 1 + rest;
            const deg = ch === "o" ? local + 4 : ch === "3" ? local + 2 : local;
            this.sound(r, p, this.note(r, deg, (p.o || 0) + (ch === "8" ? 1 : 0)), t, n * r.stepDur, v);
            return;
          }
          case "ost": {
            const ch = p.p[step % p.p.length];
            if (ch === undefined || ch === "." || ch === "-") return;
            this.voice(r, p, this.chordTones(local)[+ch] ?? local, hum(), r.stepDur * (p.len || 1.6), v * 0.7);
            return;
          }
          case "stab": {
            if (p.p[pos % p.p.length] !== "x") return;
            for (const d of this.chordTones(local).slice(0, 3)) this.voice(r, p, d, hum(), r.stepDur * 1.2, v * 0.5);
            return;
          }
          case "lead": this.lead(r, p, r.state[idx], step, hum(), local, v); return;
          case "perc": {
            const ch = p.p[step % p.p.length];
            if (ch !== "x" && ch !== "X" && ch !== "r") return;
            const loud = ch === "X" ? 1.3 : 1;
            const m = p.tune ? this.note(r, local, p.o || 0) : p.m;
            const hit = (tt, k) => (p.h ? this.hit(r, p.h, tt, 0.07 * v * k) : this.sound(r, p, m, tt, 0.6, v * k));
            if (ch === "r") for (let i = 0; i < 8; i++) hit(t + i * r.stepDur / 4, 0.4 + i * 0.08);   // (a roll, swelling)
            else hit(hum(), loud * rnd(0.88, 1.06));
            return;
          }
          case "impact": {   // the whole band at once, when the song gets fuller
            if (inPh !== 0 || prev >= level) return;
            if (p.m) this.sound(r, p, p.m, t, 1.5, v);
            else for (const d of [local, local + 4, local + 7]) this.voice(r, p, d, t, 1.4, v * 0.6);
            this.hit(r, "crash", t, 0.05 * v);
            return;
          }
          default: return;
        }
      });
      // a swell into the fullest part: a reversed cymbal ending on its first beat
      if (s.big && next === 3 && level < 3 && inPh === r.phraseLen - s.steps) this.swell(r, t + s.steps * r.stepDur);
      const ex = s.ex;
      if (ex && (ex.every ? pos === 0 && bar % ex.every === 0 : Math.random() < ex.prob)) this.extra(r, ex.kind, t, local);
    }
    // -- a sampled instrument (or its synthesized stand-in, while its notes load or if they can't)
    sound(r, part, midi, t, dur, vol) {
      const alias = part.i || "", idx = r.song.parts.indexOf(part), dest = r.pans[idx] || r.bus;
      if (alias.startsWith("~")) return this.play(r, alias.slice(1), hz(midi), t, dur, vol * 0.045, part, dest);
      const inst = INST[alias];
      if (!inst) return;
      const [file, atk, rel, held, trim, stand] = inst;
      midi = fold(alias, midi);
      const got = nearest(file, midi);
      if (!got) return stand ? this.play(r, stand, hz(midi), t, dur, vol * 0.04, part, dest) : this.hit(r, "drum", t, vol * 0.06);
      const [m0, buf] = got, ctx = this.ctx;
      let rate = Math.pow(2, (midi - m0) / 12);
      if (part.det) rate *= Math.pow(2, rnd(-part.det, part.det) / 1200);
      const peak = vol * trim * 0.6;
      const g = ctx.createGain();
      g.connect(dest);
      const D = buf.duration / rate;
      const len = held ? Math.max(dur, 0.05) : Math.min(D, Math.max(dur, 0.3) + rel);
      const end = this.env(g, t, Math.min(atk, len / 2), peak, held ? len : Math.min(len, 0.02), rel);
      if (!held || len + rel < D - 0.15) {
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.playbackRate.value = rate;
        s.connect(g);
        s.start(t);
        s.stop(end);
        return;
      }
      // a long note on a short sample: the sample's middle again and again, each crossfading into the next
      const off = Math.min(0.45, buf.duration * 0.3), seg = (buf.duration - off - 0.1) / rate, fade = Math.min(0.35, seg / 3);
      const piece = (when, from, upto, fadeIn) => {
        const pg = ctx.createGain();
        pg.connect(g);
        pg.gain.setValueAtTime(fadeIn ? 0.0001 : 1, when);
        if (fadeIn) pg.gain.linearRampToValueAtTime(1, when + fade);
        pg.gain.setValueAtTime(1, Math.max(when + fade, upto - fade));
        pg.gain.linearRampToValueAtTime(0.0001, upto);
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.playbackRate.value = rate;
        s.connect(pg);
        s.start(when, from);
        s.stop(upto + 0.02);
      };
      piece(t, 0, Math.min(end, t + D - 0.1), false);
      for (let at = t + D - 0.1 - fade; at < end; at += seg - fade) piece(at, off, Math.min(end, at + seg), true);
    }
    swell(r, at) {   // a reversed cymbal, timed to end on `at`
      const got = nearest(INST.revcym[0], 60), ctx = this.ctx;
      if (got) {
        const buf = got[1], s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = buf;
        g.gain.value = 0.16;
        s.connect(g);
        g.connect(r.bus);
        const start = Math.max(ctx.currentTime, at - buf.duration);
        s.start(start, Math.max(0, buf.duration - (at - start)));
        return;
      }
      const g = this.gain(r.bus), lp = this.filter("bandpass", 800, 0.7, g);   // (made: noise rising)
      const t = Math.max(ctx.currentTime, at - 2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.02, at);
      g.gain.linearRampToValueAtTime(0.0001, at + 0.05);
      lp.frequency.setValueAtTime(400, t);
      lp.frequency.exponentialRampToValueAtTime(6000, at);
      this.noiseSrc(t, at + 0.1, lp);
    }
    // -- the made instruments: a few oscillators, a filter and an envelope each (Zaun, the Void, and stand-ins)
    env(g, t, a, peak, hold, rel) {
      g.gain.value = 0;   // (silent until it starts: a noise burst could otherwise leak one loud sample at its first frame)
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + Math.max(a, 0.002));
      if (hold > a) g.gain.setValueAtTime(Math.max(peak, 0.0002), t + hold);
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
    play(r, inst, f, t, dur, vol, opt = {}, out = r.bus) {
      const ctx = this.ctx;
      switch (inst) {
        case "warm": {   // a soft pad: two detuned saws, filtered
          const g = this.gain(out), lp = this.filter("lowpass", opt.cutoff || 950, 0.4, g);
          const end = this.env(g, t, Math.min(1.4, dur / 3), vol, dur - 0.8, 1.6);
          this.osc("sawtooth", f, t, end, lp, -7);
          this.osc("sawtooth", f, t, end, lp, 7);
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
          for (const [ty, k, dt] of [["triangle", 1, -6], ["sine", 2, 6], ["triangle", 1, 6]]) {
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
          break;
        }
        case "brass": case "horn": {   // a saw opening up through its filter
          const g = this.gain(out), lp = this.filter("lowpass", 300, 1.2, g);
          const atk = inst === "horn" ? 0.12 : Math.min(0.9, dur / 4);
          const end = this.env(g, t, atk, vol, dur - 0.1, inst === "horn" ? 0.5 : 1.2);
          lp.frequency.setValueAtTime(300, t);
          lp.frequency.linearRampToValueAtTime(inst === "horn" ? 1900 : 1300, t + atk + 0.1);
          lp.frequency.linearRampToValueAtTime(900, t + Math.max(dur, atk + 0.2));
          this.osc("sawtooth", f, t, end, lp);
          this.osc("sawtooth", f, t, end, lp, 8);
          break;
        }
        case "reed": {   // a squeezebox: detuned squares
          const g = this.gain(out), lp = this.filter("lowpass", 1700, 0.7, g);
          const end = this.env(g, t, 0.05, vol, dur - 0.05, 0.18);
          this.osc("square", f, t, end, this.gain(lp, 0.5), -6);
          this.osc("square", f, t, end, this.gain(lp, 0.5), 6);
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
        case "koto": case "oud": case "pluck": {   // a plucked string: bright, then dark
          const g = this.gain(out), lp = this.filter("lowpass", inst === "oud" ? 1500 : 3200, 0.9, g);
          const decay = inst === "koto" ? 1.2 : inst === "oud" ? 0.75 : 0.6;
          const end = this.env(g, t, 0.003, vol, 0.003, decay);
          lp.frequency.setValueAtTime(inst === "oud" ? 1500 : 3200, t);
          lp.frequency.exponentialRampToValueAtTime(inst === "oud" ? 450 : 700, t + decay * 0.6);
          const o = this.osc(inst === "oud" ? "sawtooth" : "triangle", f, t, end, lp);
          o.detune.setValueAtTime(inst === "oud" ? -55 : 28, t);
          o.detune.linearRampToValueAtTime(0, t + 0.05);
          break;
        }
        case "marimba": case "kalimba": {
          const g = this.gain(out), end = this.env(g, t, 0.002, vol, 0.002, inst === "marimba" ? 0.5 : 0.95);
          this.osc("sine", f, t, end, g);
          this.osc("sine", f * (inst === "marimba" ? 4 : 5.4), t, t + 0.15, this.gain(g, 0.15));
          break;
        }
        case "flute": {   // a breathy flute: a sine with a vibrato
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
          break;
        }
        case "square": {   // a chemtech lead: two squares, short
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
    // -- the made drums and knocks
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
        case "kick": thump(95, 44, 0.32, vol); break;
        case "crash": tick("highpass", 3200, 0.5, 1.8, vol); break;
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
        case "birds": {
          if (nearest(INST.birds[0], 76)) { this.sound(r, { i: "birds" }, 72 + Math.floor(rnd(0, 12)), t, 0.8, 0.5); break; }
          for (let i = 0; i < 3; i++) { const t0 = t + i * 0.11; const g = this.gain(out), end = this.env(g, t0, 0.005, 0.01, 0.02, 0.05); const o = this.osc("sine", 2100, t0, end, g); o.frequency.exponentialRampToValueAtTime(3300, t0 + 0.06); }
          break;
        }
        case "boing": sweep(320, 760, 0.25, 0.018, "triangle"); break;
        case "drip": sweep(1700, 600, 0.09, 0.02); break;
        case "toll": this.sound(r, { i: "tubular" }, this.note(r, 0, 0), t, 3, 0.5); break;
        case "glitch": for (let i = 0; i < 4; i++) this.play(r, "alien", rnd(900, 2400), t + i * 0.05, 0.05, 0.006); break;
        case "spark": case "ice": case "chime":
          for (let i = 0; i < (kind === "spark" ? 2 : 3); i++) this.play(r, "glass", hz(this.note(r, local + pick([0, 2, 4, 7]), kind === "ice" ? 3 : 2)), t + i * rnd(0.07, 0.16), 0.5, 0.012);
          break;
        case "fanfare": [0, 2, 4].forEach((d, i) => this.sound(r, { i: "trumpet" }, this.note(r, local + d, 1), t + i * r.stepDur, r.stepDur * (i === 2 ? 3 : 1), 0.45)); break;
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
      const ctx = this.ctx, out = r.fade;   // (the room: not lifted with the thin parts)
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
        case "steam": { noise("highpass", 2600, 0.7); lfo(0.23, tex.vol * 0.8, g.gain, tex.vol); break; }
        case "waves": { const fl = noise("lowpass", 520, 0.6); lfo(0.085, tex.vol * 0.9, g.gain, tex.vol); lfo(0.05, 180, fl.frequency, 560); break; }
        case "whisper": { const fl = noise("bandpass", 1800, 4); lfo(0.6, tex.vol * 0.7, g.gain, tex.vol); lfo(0.13, 700, fl.frequency, 1800); break; }
        case "insects": { noise("bandpass", 5200, 9); lfo(23, tex.vol * 0.8, g.gain, tex.vol); break; }
        case "embers": { noise("bandpass", 2400, 1.2); lfo(7.3, tex.vol * 0.9, g.gain, tex.vol); break; }
        case "hum": case "rumble": {
          const base = r.song.root - 24;
          for (const [k, dt] of [[1, -3], [1, 3], [tex.kind === "rumble" ? 1.5 : 2, 0]]) {
            const o = ctx.createOscillator();
            o.type = tex.kind === "rumble" && k === 1 ? "sawtooth" : "sine";
            o.frequency.value = hz(base) * k;
            o.detune.value = dt;
            o.connect(tex.kind === "rumble" ? this.filter("lowpass", 160, 0.8, g) : g);
            o.start(t);
            r.loops.push(o);
          }
          lfo(0.05, tex.vol * 0.5, g.gain, tex.vol);
          break;
        }
        default: break;
      }
    }
  }

  // ----------------------------------------------------------------------------- playing it on the page
  let ctx = null, master = null, player = null, timer = 0, playing = false, region = null, loading = false;
  let on = readLS(KEY) !== "off";   // (on until you turn it off)
  let vol = parseFloat(readLS(VOL_KEY) ?? "0.5");
  vol = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.5;
  let ours = true;   // (another of the site's tabs took over the music)
  let picking = false;   // (your League client is in champ select: it plays its own music then)
  let chosen = {};   // region -> the song playing (or picked) there
  try { chosen = JSON.parse(readLS(SONG_KEY) || "{}") || {}; } catch (e) { chosen = {}; }
  const tab = Math.random().toString(36).slice(2);
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("acp-music") : null;
  const themeId = () => (window.ACPTheme?.current?.() || root.dataset.theme || "hextech");
  const songsOf = (id) => SONGS[id] || SONGS.hextech;
  const songIdx = (id) => { const n = songsOf(id).length, i = chosen[id] | 0; return ((i % n) + n) % n; };
  const regionName = (id = themeId()) => window.ACPTheme?.THEMES?.find((t) => t.id === id)?.name || "this region";
  const allowed = () => on && ours && !picking && !document.hidden && !root.classList.contains("in-game");
  const gainFor = (v) => 2 * v * v;   // (50% is the old level; the slider feels even from quiet to loud)
  function build() {
    if (ctx) return true;
    try { ctx = new AC({ latencyHint: "playback" }); } catch (e) { return false; }
    master = ctx.createGain();
    master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();   // (a soft limiter: nothing ever jumps out)
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.3;
    master.connect(comp);
    comp.connect(ctx.destination);
    player = new Player(ctx, master);
    player.onEnd = () => nextSong(true);
    return true;
  }
  let want = "";   // (the song asked for last: a slow load that finishes late doesn't start an older one)
  async function startSong(id, at) {
    const song = songsOf(id)[songIdx(id)], key = `${id}/${song.n}`;
    want = key;
    region = id;
    loading = true;
    paintPanel();
    const t0 = performance.now();
    await Promise.race([loadSong(song), new Promise((res) => setTimeout(res, 7000))]);   // (a slow connection waits 7 s at most)
    if (want !== key) return;
    loading = false;
    if (!playing || !player) return paintPanel();
    player.start(song, Math.max(ctx.currentTime + 0.05, at ?? 0));
    const later = songsOf(id)[(songIdx(id) + 1) % songsOf(id).length];   // (the next one, ready in the background)
    if (performance.now() - t0 < 7000) setTimeout(() => loadSong(later), 4000);
    paintPanel();
  }
  function nextSong(auto) {
    const id = themeId();
    chosen[id] = songIdx(id) + 1;
    writeLS(SONG_KEY, JSON.stringify(chosen));
    if (player?.cur) player.stopSong(player.cur, ctx.currentTime);
    if (playing) startSong(id, ctx.currentTime + (auto ? 0.4 : 0.6));
    paint();
  }
  function chooseSong(i) {
    const id = themeId();
    chosen[id] = i;
    writeLS(SONG_KEY, JSON.stringify(chosen));
    if (player?.cur) player.stopSong(player.cur, ctx.currentTime);
    if (!on) setOn(true);
    else if (playing) startSong(id, ctx.currentTime + 0.6);
    else play();
    paint();
  }
  function tick() {
    if (!player || !playing) return;
    if (region !== themeId()) { if (player.cur) player.stopSong(player.cur, ctx.currentTime); startSong(themeId(), ctx.currentTime + 0.3); }
    player.schedule(ctx.currentTime + 0.3);
    if (popEl && Math.random() < 0.1) paintPanel();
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
    if (!player.cur || region !== themeId()) startSong(themeId(), ctx.currentTime + 0.05);
    const g = master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(Math.max(g.value, 0.0001), ctx.currentTime);
    g.exponentialRampToValueAtTime(Math.max(0.0001, gainFor(vol)), ctx.currentTime + 2.5);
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
  function setVolume(v) {
    vol = Math.max(0, Math.min(1, v));
    writeLS(VOL_KEY, String(Math.round(vol * 100) / 100));
    if (ctx && playing) {
      const g = master.gain, now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(g.value, 0.0001), now);
      g.exponentialRampToValueAtTime(Math.max(0.0001, gainFor(vol)), now + 0.15);
    }
  }
  function hint() {   // the first time it plays: what it is, and where its panel is
    if (readLS(HINT)) return;
    writeLS(HINT, "1");
    setTimeout(() => window.acpToast?.("Music: each region has its own songs, played by an orchestra. The music button next to Theme opens the volume, the song list and Next.", { ms: 9000 }), 600);
  }

  // ------------------------------------------------------------------- the button, and the music panel
  const NOTE = '<path d="M6 12.2V3.4l7-1.4v8.6"/><circle cx="4.4" cy="12.3" r="1.7"/><circle cx="11.4" cy="10.7" r="1.7"/>';
  const OFF = '<path d="M2 2l12 12"/>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function status() {
    if (!on) return "Off";
    if (!ours) return "Playing in another of the site's tabs: click anywhere on this page to bring it here";
    if (root.classList.contains("in-game")) return "Resting while your game runs";
    if (picking) return "Resting in champ select (the client plays its own music)";
    if (loading) return "Tuning the orchestra (loading the instruments)...";
    if (!playing) return "Starts with your next click on the page";
    const r = player?.cur;
    return r ? ["Quiet opening", "Building", "Full", "Everything: the climax"][player.where(r)] : "Playing";
  }
  function paint() {
    document.querySelectorAll("[data-music-btn]").forEach((b) => {
      const name = regionName(), song = songsOf(themeId())[songIdx(themeId())].n;
      b.classList.toggle("off", !on);
      b.classList.toggle("live", playing);
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-expanded", String(!!popEl && popFor === b));
      b.innerHTML = `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${NOTE}${on ? "" : OFF}</svg><span class="mu-label">Music</span>`;
      if (popEl && popFor === b) {   // (its tip would cover the open panel)
        b.removeAttribute("title");
        delete b.dataset.tip;
        return;
      }
      b.title = !on ? `Music is off. Click for the music panel: ${name}'s songs, the volume and Next`
        : `Music: ${name}, "${song}". Click for the volume, the song list and Next`;
    });
    paintPanel();
  }
  let popEl = null, popFor = null;
  function closePanel() {
    if (!popEl) return;
    popEl.remove();
    popEl = null;
    popFor?.setAttribute("aria-expanded", "false");
    popFor = null;
    paint();   // (the button's tip back)
  }
  function placePanel() {
    if (!popEl || !popFor) return;
    const b = popFor.getBoundingClientRect(), w = Math.min(320, innerWidth - 32);
    popEl.style.width = `${w}px`;
    popEl.style.top = `${Math.round(b.bottom + 8)}px`;
    popEl.style.left = `${Math.round(Math.max(16, Math.min(innerWidth - 16 - w, b.right - w)))}px`;
  }
  function openPanel(btn) {
    if (!btn) return;
    if (popEl) { const same = popFor === btn; closePanel(); if (same) return paint(); }
    styles();
    popFor = btn;
    popEl = document.createElement("div");
    popEl.className = "mu-pop";
    popEl.setAttribute("role", "dialog");
    popEl.setAttribute("aria-label", "Music");
    popEl.innerHTML = `
      <div class="mu-head"><svg class="i" viewBox="0 0 16 16" aria-hidden="true">${NOTE}</svg><b>Music</b><span class="mu-region"></span>
        <label class="chk mu-on" title="Music on or off (remembered on this device)"><input type="checkbox"> On</label></div>
      <div class="mu-row"><select class="mu-song" aria-label="Song"></select>
        <button type="button" class="mu-next" title="Skip to the region's next song"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l7 5-7 5z"/><path d="M12 3v10"/></svg>Next</button></div>
      <div class="mu-row"><svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5"/></svg>
        <input type="range" class="mu-vol" min="0" max="100" step="1" aria-label="Volume"><span class="mu-volv"></span></div>
      <div class="mu-state" aria-live="polite"></div>
      <a class="mu-official" target="_blank" rel="noopener"></a>
      <p class="mu-credit">${esc(CREDIT)} The songs are made for this site, in each region's style.</p>`;
    document.body.append(popEl);
    popEl.querySelector(".mu-on input").addEventListener("change", (e) => setOn(e.target.checked));
    popEl.querySelector(".mu-song").addEventListener("change", (e) => chooseSong(+e.target.value));
    popEl.querySelector(".mu-next").addEventListener("click", () => { if (!on) setOn(true); nextSong(false); if (!playing) play(); });
    const range = popEl.querySelector(".mu-vol");
    range.addEventListener("input", () => { setVolume(range.value / 100); popEl.querySelector(".mu-volv").textContent = `${range.value}%`; });
    placePanel();
    document.getElementById("acp-tip")?.classList.remove("on");   // (fx.js's tooltip bubble, if it's showing)
    paint();
    if (on && !playing && allowed()) play();   // (the click on the button is the first click)
  }
  function paintPanel() {
    if (!popEl) return;
    const id = themeId(), list = songsOf(id), i = songIdx(id), name = regionName(id);
    popEl.querySelector(".mu-region").textContent = name;
    const chk = popEl.querySelector(".mu-on input");
    if (chk.checked !== on) chk.checked = on;
    const sel = popEl.querySelector(".mu-song");
    if (sel.dataset.region !== id) {
      sel.dataset.region = id;
      sel.innerHTML = list.map((s, k) => `<option value="${k}">${esc(s.n)}</option>`).join("");
    }
    if (+sel.value !== i && document.activeElement !== sel) sel.value = String(i);
    const range = popEl.querySelector(".mu-vol");
    if (document.activeElement !== range) { range.value = String(Math.round(vol * 100)); popEl.querySelector(".mu-volv").textContent = `${range.value}%`; }
    popEl.querySelector(".mu-state").textContent = status();
    const a = popEl.querySelector(".mu-official");
    a.href = OFFICIAL(name);
    a.innerHTML = `Riot's official ${esc(name)} music <span aria-hidden="true">&#8599;</span>`;
  }
  function styles() {
    if (document.getElementById("mu-css")) return;
    const st = document.createElement("style");
    st.id = "mu-css";
    st.textContent = `
.mu-pop { position: fixed; z-index: 65; padding: 12px 14px 10px; background: var(--bg1, #0a1428); color: var(--text, #cdbe91);
  border: 1px solid var(--edge-hi, #785a28); box-shadow: var(--shadow, 0 8px 30px rgba(0,0,0,.45)); font-size: 13px; }
.mu-pop .i { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; flex: none; color: var(--accent, #c8aa6e); }
.mu-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.mu-head b { color: var(--accent-hi, #f0e6d2); font-weight: 600; letter-spacing: .02em; }
.mu-region { color: var(--text-dim, #8c8a82); }
.mu-on { margin-left: auto; display: flex; align-items: center; gap: 6px; cursor: pointer; }
.mu-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.mu-song { flex: 1; min-width: 0; }
.mu-next { display: inline-flex; align-items: center; gap: 5px; padding: 0 10px; height: var(--ctl-sm, 28px); }
.mu-next svg { width: 12px; height: 12px; fill: currentColor; stroke: currentColor; stroke-width: 1.6; }
.mu-vol { flex: 1; min-width: 0; }
.mu-volv { width: 3.2em; text-align: right; color: var(--text-dim, #8c8a82); font-variant-numeric: tabular-nums; }
.mu-state { color: var(--text-dim, #8c8a82); min-height: 1.3em; margin: 2px 0 8px; }
.mu-official { color: var(--energy, #0ac8b9); text-decoration: none; }
.mu-official:hover, .mu-official:focus-visible { text-decoration: underline; }
.mu-credit { margin: 8px 0 0; font-size: 11px; line-height: 1.35; color: var(--text-dim, #8c8a82); opacity: .8; }`;
    document.head.append(st);
  }
  function addButtons() {
    document.querySelectorAll("[data-theme-btn]").forEach((tb) => {
      if (tb.nextElementSibling?.matches?.("[data-music-btn]")) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mu-btn";
      b.dataset.musicBtn = "";
      b.setAttribute("aria-label", "Music");
      b.setAttribute("aria-haspopup", "dialog");
      b.addEventListener("click", () => openPanel(b));
      tb.after(b);
    });
    paint();
  }
  document.addEventListener("pointerdown", (e) => { if (popEl && !popEl.contains(e.target) && !e.target.closest?.("[data-music-btn]")) closePanel(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && popEl) { const b = popFor; closePanel(); b?.focus(); } });
  addEventListener("resize", placePanel);
  addEventListener("scroll", placePanel, { passive: true });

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
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) { on = e.newValue !== "off"; if (!on) pause(); paint(); }
    if (e.key === VOL_KEY) { const v = parseFloat(e.newValue); if (Number.isFinite(v)) { vol = v; paintPanel(); } }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addButtons); else addButtons();

  // For checking the music without a speaker: render(id, seconds, {song}) plays a song into an offline buffer and
  // returns its loudness (rms and peak, in dBFS) and the buffer. weighted: true measures it the way ears hear
  // loudness (roughly LUFS: K-weighted, from 2 s in, after the fade-in). from: start that many steps in.
  async function render(id, seconds = 12, opt = {}) {
    const song = opt.def || songsOf(id)[opt.song | 0];
    await loadSong(song);
    const sr = 44100, off = new OfflineAudioContext(2, sr * seconds, sr);
    const out = off.createGain();
    out.gain.value = opt.gain ?? 0.5;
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
    const r = p.start(song, 0);
    if (opt.from) { r.step = opt.from; r.bus.gain.value = SECTION[song.form[Math.floor(opt.from / r.phraseLen) % song.form.length]]; }
    p.schedule(seconds);
    const buf = await off.startRendering();
    let sum = 0, peak = 0, bad = 0;
    const from = opt.weighted ? Math.min(sr * 2, buf.length >> 1) : 0;
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = from; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) { bad++; continue; } sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    }
    const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
    return { id, song: song.n, rms: db(Math.sqrt(sum / ((buf.length - from) * 2))), peak: db(peak), bad, buffer: buf };
  }
  window.ACPMusic = { on: () => on, playing: () => playing, set: setOn, volume: () => vol, setVolume, next: () => nextSong(false),
    song: () => songsOf(themeId())[songIdx(themeId())].n, render, SONGS, INST, loadSong, songNotes, failures: () => failures,
    open: () => openPanel(document.querySelector("[data-music-btn]")) };
})();
