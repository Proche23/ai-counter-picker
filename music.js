"use strict";
/* Music for each region, played by real instruments: recorded samples of an orchestra and of each region's own
   instruments (strings, horns, choir, timpani, taiko, harp, koto, shakuhachi, sitar, shehnai, accordion, fiddle,
   tin whistle, marimba, pan flute, saxophone...), put together here in the browser as they play (Web Audio).
   Nothing is synthesized: every sound is a recording, played in a concert hall made here (a reverb whose impulse
   response is computed on the page, so there's nothing more to download). Each note uses the instrument's own
   recording of that note (each part loads exactly the notes it can play; a note is never moved more than two
   semitones from its recording), with a little human variation: how hard it's played, when, and which
   recording when a note repeats. Strings and voices swell, brass grows and fades, winds and strings bend and
   ornament the way their players do, and every instrument sits in its place on the stage (violins and harp to
   the left, cellos and basses to the right, brass behind).
   Each region has three songs of its own, original music written for this site in that region's style and
   exaggerated on purpose: Noxian war drums and low brass, Demacian horns and fanfares, a Freljord drone, cello
   and choir in the wind, an Ionian shakuhachi and koto, a Shuriman sitar and shehnai over hand drums, Targon's
   choir and bells, the Shadow Isles' music box and reversed piano, a Bilgewater jig, Bandle's pizzicato and
   bassoon, Ixtal's marimba and birds, Zaun's electric bass, guitar and saxophone in the undercity, and the
   Void's clusters and backwards sounds. Each song opens quietly, builds, peaks and settles; its tune is short
   motifs that end each phrase on a long note.
   The instruments are the Musyng Kite General MIDI soundfont (CC BY-SA 3.0), fetched from midi-js-soundfonts as
   each song needs them. A note that doesn't load is asked for again, and stays silent until it comes.
   The music button next to Theme opens the music panel (on and off, the region's songs and Next, the volume,
   and a link to Riot's official music of the region); the volume also has its own slider in the header. It
   starts after your first click or key press, rests while the page is hidden, in champ select (the client plays
   its own music) and while your game runs, and with several of the site's tabs open only the one you used last
   plays. Your choices are remembered on this device. */
(() => {
  if (/tracker\.html$/i.test(location.pathname)) return;   // (the small tracker window over the client stays silent)
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const KEY = "acp-music", HINT = "acp-music-hint3", VOL_KEY = "acp-music-vol", SONG_KEY = "acp-music-song";
  const SRC_KEY = "acp-music-src";
  const DEFAULT_VOL = 0.35;   // (half as loud as the first version's default: gain 2 * v * v)
  const root = document.documentElement;
  const readLS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const SF = "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/";   // (Musyng Kite: CC BY-SA 3.0)
  const CREDIT = "Instruments: the Musyng Kite soundfont (CC BY-SA 3.0), from midi-js-soundfonts by gleitz.";

  // ----------------------------------------------------------------------------------- instruments
  // name: [soundfont instrument, attack s, release s, held (a long note keeps sounding), loudness, seat (pan:
  // -1 left .. 1 right, as an orchestra sits), family (str: swells; brass: grows; wind; pluck; perc; fx)]
  const INST = {
    strings: ["string_ensemble_1", 0.3, 1.0, true, 1, -0.12, "str"], strings2: ["string_ensemble_2", 0.45, 1.3, true, 1, 0.12, "str"],
    trem: ["tremolo_strings", 0.2, 0.9, true, 0.9, -0.08, "str"], pizz: ["pizzicato_strings", 0.003, 0.5, false, 1.1, -0.3, "pluck"],
    violin: ["violin", 0.07, 0.45, true, 0.9, -0.45, "str"], viola: ["viola", 0.08, 0.55, true, 0.9, 0.12, "str"],
    cello: ["cello", 0.08, 0.65, true, 1, 0.35, "str"], contrabass: ["contrabass", 0.08, 0.6, true, 1.1, 0.5, "str"],
    fiddle: ["fiddle", 0.03, 0.35, true, 0.85, -0.3, "wind"],
    choir: ["choir_aahs", 0.4, 1.3, true, 0.9, 0, "str"], oohs: ["voice_oohs", 0.45, 1.4, true, 0.9, 0, "str"],
    horn: ["french_horn", 0.1, 0.7, true, 1, -0.3, "brass"], trumpet: ["trumpet", 0.04, 0.4, true, 0.8, 0.22, "brass"],
    mtrumpet: ["muted_trumpet", 0.03, 0.35, true, 0.8, 0.25, "brass"], trombone: ["trombone", 0.07, 0.5, true, 0.9, 0.38, "brass"],
    tuba: ["tuba", 0.06, 0.5, true, 1.1, 0.5, "brass"], brass: ["brass_section", 0.08, 0.6, true, 0.9, 0.18, "brass"],
    flute: ["flute", 0.07, 0.4, true, 0.9, -0.15, "wind"], piccolo: ["piccolo", 0.05, 0.3, true, 0.7, -0.2, "wind"],
    panflute: ["pan_flute", 0.09, 0.5, true, 0.9, -0.1, "wind"], shaku: ["shakuhachi", 0.12, 0.6, true, 0.9, -0.1, "wind"],
    ocarina: ["ocarina", 0.05, 0.4, true, 0.9, 0.08, "wind"], whistle: ["whistle", 0.03, 0.3, true, 0.6, 0.15, "wind"],
    oboe: ["oboe", 0.05, 0.35, true, 0.8, 0.1, "wind"], clarinet: ["clarinet", 0.05, 0.35, true, 0.9, -0.05, "wind"],
    bassoon: ["bassoon", 0.04, 0.35, true, 1, 0.2, "wind"], englishhorn: ["english_horn", 0.06, 0.4, true, 0.85, 0.1, "wind"],
    shanai: ["shanai", 0.04, 0.35, true, 0.7, -0.1, "wind"], harmonica: ["harmonica", 0.04, 0.3, true, 0.6, 0.15, "wind"],
    accordion: ["accordion", 0.04, 0.3, true, 0.8, 0.2, "wind"],
    tenorsax: ["tenor_sax", 0.05, 0.35, true, 0.8, -0.15, "brass"], barisax: ["baritone_sax", 0.05, 0.35, true, 0.9, 0.2, "brass"],
    harp: ["orchestral_harp", 0.003, 1.6, false, 1, -0.5, "pluck"], koto: ["koto", 0.003, 1.3, false, 1, -0.25, "pluck"],
    shamisen: ["shamisen", 0.003, 0.6, false, 1, 0.2, "pluck"], sitar: ["sitar", 0.003, 1.2, false, 0.9, -0.2, "pluck"],
    nylon: ["acoustic_guitar_nylon", 0.003, 1, false, 1, -0.25, "pluck"], banjo: ["banjo", 0.003, 0.6, false, 0.9, 0.3, "pluck"],
    upright: ["acoustic_bass", 0.005, 0.5, false, 1.2, 0.3, "pluck"], ebass: ["electric_bass_finger", 0.005, 0.4, false, 1.1, 0.1, "pluck"],
    distgtr: ["distortion_guitar", 0.005, 0.4, true, 0.45, -0.35, "pluck"],
    piano: ["acoustic_grand_piano", 0.003, 1.2, false, 0.9, -0.1, "pluck"], harpsi: ["harpsichord", 0.003, 0.6, false, 0.8, -0.2, "pluck"],
    organ: ["church_organ", 0.15, 0.9, true, 0.6, 0, "str"],
    celesta: ["celesta", 0.003, 1.2, false, 0.9, -0.35, "pluck"], glock: ["glockenspiel", 0.003, 1.2, false, 0.7, 0.3, "pluck"],
    musicbox: ["music_box", 0.003, 1.3, false, 0.9, -0.2, "pluck"], vibes: ["vibraphone", 0.003, 1.6, false, 0.9, 0.25, "pluck"],
    marimba: ["marimba", 0.003, 0.6, false, 1, -0.2, "pluck"], xylo: ["xylophone", 0.003, 0.5, false, 0.8, 0.25, "pluck"],
    kalimba: ["kalimba", 0.003, 0.9, false, 1.1, 0.2, "pluck"], tubular: ["tubular_bells", 0.003, 2.6, false, 0.8, 0.15, "pluck"],
    timp: ["timpani", 0.003, 1.6, false, 1.2, 0.1, "perc"], taiko: ["taiko_drum", 0.003, 1.1, false, 1.2, -0.1, "perc"],
    tom: ["melodic_tom", 0.003, 0.6, false, 1, 0.05, "perc"], woodblock: ["woodblock", 0.002, 0.2, false, 0.7, 0.3, "perc"],
    agogo: ["agogo", 0.002, 0.4, false, 0.6, -0.3, "perc"], revcym: ["reverse_cymbal", 0.01, 0.3, false, 0.7, 0, "fx"],
    birds: ["bird_tweet", 0.01, 0.5, false, 0.4, 0, "fx"], sea: ["seashore", 0.9, 1.6, true, 0.6, 0, "fx"],
  };
  // where each instrument really plays (MIDI): a note outside is moved by octaves into it
  const RANGE = {
    contrabass: [28, 67], tuba: [28, 65], upright: [28, 60], ebass: [28, 60], cello: [36, 76], viola: [48, 88], violin: [55, 100], fiddle: [55, 96],
    strings: [36, 96], strings2: [36, 96], trem: [36, 96], pizz: [36, 96], organ: [36, 96], choir: [48, 79], oohs: [48, 79],
    trombone: [40, 72], horn: [34, 77], trumpet: [54, 82], mtrumpet: [54, 82], brass: [40, 80], tenorsax: [44, 76], barisax: [36, 69],
    bassoon: [34, 75], clarinet: [50, 91], oboe: [58, 91], englishhorn: [52, 84], flute: [60, 96], piccolo: [74, 108], panflute: [60, 96],
    shaku: [55, 86], ocarina: [60, 90], whistle: [72, 96], shanai: [60, 91], harmonica: [60, 84], accordion: [48, 84],
    harp: [24, 103], celesta: [60, 108], glock: [79, 108], musicbox: [60, 96], xylo: [65, 108], marimba: [45, 96], kalimba: [55, 90],
    vibes: [53, 89], tubular: [60, 77], piano: [21, 108], harpsi: [41, 89], timp: [38, 57], taiko: [36, 60], tom: [40, 72],
    woodblock: [60, 90], agogo: [55, 84], sitar: [48, 84], koto: [48, 84], shamisen: [50, 84], banjo: [48, 84], nylon: [40, 83],
    distgtr: [40, 84], birds: [60, 96], sea: [36, 84],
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
    mixo: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], penta: [0, 2, 4, 7, 9], yo: [0, 2, 5, 7, 9],
    insen: [0, 1, 5, 7, 10], whole: [0, 2, 4, 6, 8, 10], octatonic: [0, 1, 3, 4, 6, 7, 9, 10],
  };
  // A song: bpm, steps a bar (8 eighths, or 6 for 6/8 and waltzes), scale, root (MIDI), the chords (scale degrees,
  // `bars` bars each), how much hall, its form (how full each phrase is: 0 quiet .. 3 everything; a phrase is once
  // round the chords) and its parts. A part plays from intensity `at` (up to `up`):
  //   pad: held chords, swelling (voice: triad, power, full)   drone: the key's root and fifth, held all phrase
  //   bass: x root, o fifth, 3 third, 8 octave, - hold, . rest    ost: an ostinato of chord tones (0-4, . rest)
  //   stab: short chords on x                                     lead: a tune of motifs
  //   perc: a drum on x (X loud, r a roll), at MIDI m or tuned to the chord   impact: the band and a cymbal at once
  // i instrument, o octave, v loudness, pan (else its seat), det (cents of drift), len (steps), d (how busy a
  // tune is), leaps, long (held notes), orn (bend, grace, trill or turn: how its players ornament) and op (how
  // often), rev (played backwards, swelling into the beat). tex: a recorded sound of the place (the sea, wind),
  // ex: now and then an event (a harp glissando, birds, a bell). lvl: dB, so every song is as loud.
  const F7 = [0, 1, 2, 3, 2, 3, 1], F8 = [0, 1, 1, 2, 3, 3, 2, 1], F10 = [0, 1, 2, 2, 3, 1, 2, 3, 3, 1];
  const WIND = (vol) => ({ i: "sea", m: [40, 43, 45], vol, every: 2 });   // (the sea's roar, two octaves down: wind)
  const SEA = (vol) => ({ i: "sea", m: [57, 60, 62], vol, every: 2 });
  const SONGS = {
    hextech: [
      { n: "Crystal Workshop", lvl: 4, bpm: 88, steps: 8, sc: "dorian", root: 57, prog: [0, 5, 3, 6], bars: 2, verb: 0.45, form: F7, big: true, ex: { kind: "spark", prob: 0.04 },
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.75, at: 0 }, { k: "ost", i: "celesta", o: 1, p: "0123.21.", v: 0.65, at: 0 },
          { k: "ost", i: "harp", o: 0, p: "0.2.1.3.", v: 0.5, at: 1 }, { k: "bass", i: "pizz", o: -2, p: "x.x.x.x.", v: 0.8, at: 1 },
          { k: "lead", i: "vibes", o: 1, d: 0.32, v: 0.85, at: 2 }, { k: "perc", i: "woodblock", m: 79, p: "..x...x.", v: 0.35, at: 2 },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.7, at: 2 }, { k: "lead", i: "horn", o: 0, d: 0.16, v: 0.85, at: 3, long: true },
          { k: "pad", i: "choir", o: 0, v: 0.5, at: 3 }, { k: "impact", i: "brass", o: 0, v: 0.7, at: 3 }] },
      { n: "Hextech Engines", lvl: 4, bpm: 96, steps: 8, sc: "minor", root: 50, prog: [0, 5, 2, 6], bars: 2, verb: 0.35, form: F8, big: true,
        parts: [{ k: "pad", i: "trem", o: 0, v: 0.55, at: 0 }, { k: "ost", i: "contrabass", o: -1, p: "0.00.0.0", v: 0.8, at: 1, len: 0.7 },
          { k: "ost", i: "piano", o: 1, p: "0.2.1.2.", v: 0.55, at: 1 }, { k: "lead", i: "cello", o: 0, d: 0.2, v: 1, at: 2, long: true, orn: "bend", op: 0.2 },
          { k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 0.9, at: 2 }, { k: "perc", i: "agogo", m: 57, p: "....x...", v: 0.45, at: 2 },
          { k: "perc", i: "tom", m: 50, p: "......xx", v: 0.4, at: 3 }, { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.85, at: 3, long: true },
          { k: "perc", i: "timp", tune: true, o: -2, p: "r.......", v: 0.7, at: 3 }, { k: "impact", i: "brass", o: 0, v: 0.7, at: 3 }] },
      { n: "Hexgate Lullaby", lvl: 8.5, bpm: 66, steps: 8, sc: "lydian", root: 60, prog: [0, 1, 5, 4], bars: 2, verb: 0.6, form: [0, 1, 2, 2, 1, 2, 0], ex: { kind: "spark", prob: 0.04 },
        parts: [{ k: "pad", i: "strings2", o: -1, v: 0.75, at: 0 }, { k: "ost", i: "musicbox", o: 1, p: "0.2.31.2", v: 0.9, at: 0 },
          { k: "ost", i: "harp", o: 0, p: "0123", v: 0.55, at: 1 }, { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.7, at: 1 },
          { k: "lead", i: "flute", o: 1, d: 0.22, v: 0.8, at: 2, long: true, orn: "trill", op: 0.2 },
          { k: "ost", i: "glock", o: 2, p: "0.......2.......", v: 0.35, at: 2 }] },
    ],
    piltover: [
      { n: "City of Progress", lvl: 3.5, bpm: 108, steps: 8, sc: "major", root: 62, prog: [0, 4, 5, 3], bars: 2, verb: 0.35, form: F8, big: true,
        parts: [{ k: "pad", i: "strings", o: -1, v: 0.6, at: 0 }, { k: "ost", i: "pizz", o: 0, p: "0.1.2.1.", v: 0.9, at: 0 },
          { k: "perc", i: "woodblock", m: 77, p: "x.x.x.x.", v: 0.35, at: 1 }, { k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.9, at: 1 },
          { k: "lead", i: "clarinet", o: 1, d: 0.42, v: 0.9, at: 2, orn: "grace", op: 0.2 }, { k: "perc", i: "timp", tune: true, o: -2, p: "x.......", v: 0.7, at: 2 },
          { k: "stab", i: "brass", o: 0, p: "x.....x.", v: 0.7, at: 3 }, { k: "lead", i: "trumpet", o: 0, d: 0.2, v: 0.75, at: 3, long: true },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Hexclock Waltz", lvl: 7, bpm: 138, steps: 6, sc: "major", root: 65, prog: [0, 3, 4, 0, 5, 1, 4, 4], bars: 1, verb: 0.4, form: F10, ex: { kind: "ratchet", prob: 0.015 },
        parts: [{ k: "bass", i: "upright", o: -2, p: "x.....", v: 0.9, at: 0 }, { k: "stab", i: "pizz", o: 0, p: "..x.x.", v: 0.8, at: 0 },
          { k: "pad", i: "strings2", o: 0, v: 0.5, at: 1 }, { k: "lead", i: "oboe", o: 1, d: 0.4, v: 0.9, at: 1, orn: "turn", op: 0.2 },
          { k: "perc", i: "woodblock", m: 80, p: "x.x.x.", v: 0.3, at: 2 }, { k: "ost", i: "glock", o: 2, p: "0.....", v: 0.45, at: 2 },
          { k: "stab", i: "harpsi", o: 0, p: "..x.x.", v: 0.5, at: 3 }, { k: "lead", i: "flute", o: 1, d: 0.25, v: 0.7, at: 3, orn: "trill", op: 0.15 }] },
      { n: "Brass and Brilliance", lvl: 4, bpm: 100, steps: 8, sc: "lydian", root: 58, prog: [0, 1, 4, 5], bars: 2, verb: 0.4, form: F7, big: true,
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.7, at: 0 }, { k: "ost", i: "harp", o: 0, p: "01231321", v: 0.6, at: 0 },
          { k: "bass", i: "tuba", o: -2, p: "x...o...", v: 0.8, at: 1 }, { k: "perc", i: "woodblock", m: 74, p: "x.x.x.x.", v: 0.25, at: 1 },
          { k: "lead", i: "horn", o: 0, d: 0.3, v: 1, at: 2, leaps: true, long: true }, { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.8, at: 2 },
          { k: "lead", i: "trumpet", o: 1, d: 0.18, v: 0.7, at: 3, long: true }, { k: "stab", i: "brass", o: 0, p: "x..x....", v: 0.6, at: 3 },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
    ],
    zaun: [
      { n: "Chemtech Undercity", lvl: -0.5, bpm: 94, steps: 8, sc: "phrygian", root: 52, prog: [0, 0, 1, 6], bars: 2, verb: 0.3, form: F8, big: true, ex: { kind: "drip", prob: 0.05 },
        parts: [{ k: "pad", i: "trem", o: -1, v: 0.5, at: 0 }, { k: "bass", i: "ebass", o: -2, p: "x.xx.x.x", v: 0.9, at: 1 },
          { k: "perc", i: "taiko", m: 43, p: "x...x...", v: 1, at: 1 }, { k: "perc", i: "agogo", m: 55, p: "......x.", v: 0.5, at: 1 },
          { k: "lead", i: "cello", o: 0, d: 0.2, v: 1.05, at: 2, long: true, orn: "bend", op: 0.3 }, { k: "stab", i: "distgtr", o: -1, p: "x..x..x.", v: 0.55, at: 2, voice: "power" },
          { k: "ost", i: "mtrumpet", o: 0, p: "0.0.2.1.", v: 0.45, at: 3 }, { k: "perc", i: "tom", m: 48, p: "....x.xx", v: 0.5, at: 3 },
          { k: "impact", i: "brass", o: -1, v: 0.7, at: 3 }] },
      { n: "Sump Works", lvl: -2, bpm: 102, steps: 8, sc: "harmonic", root: 50, prog: [0, 5, 4, 0], bars: 2, verb: 0.3, form: F8, big: true, ex: { kind: "drip", prob: 0.04 },
        parts: [{ k: "bass", i: "ebass", o: -2, p: "x.x..x.x", v: 1, at: 0 }, { k: "ost", i: "piano", o: -1, p: "0.0.1.2.", v: 0.6, at: 1 },
          { k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 1, at: 1 }, { k: "perc", i: "woodblock", m: 70, p: "..x...x.", v: 0.45, at: 1 },
          { k: "lead", i: "barisax", o: 0, d: 0.3, v: 0.85, at: 2, orn: "bend", op: 0.3 }, { k: "pad", i: "strings", o: 0, v: 0.55, at: 2 },
          { k: "stab", i: "distgtr", o: -1, p: "x...x.x.", v: 0.5, at: 3, voice: "power" }, { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.8, at: 3, long: true },
          { k: "perc", i: "timp", tune: true, o: -2, p: "r.......", v: 0.7, at: 3 }, { k: "impact", i: "brass", o: -1, v: 0.7, at: 3 }] },
      { n: "Gray Rain", lvl: 5.5, bpm: 70, steps: 8, sc: "minor", root: 48, prog: [0, 5, 2, 4], bars: 2, verb: 0.5, form: [0, 1, 2, 2, 3, 1, 0], ex: { kind: "drip", prob: 0.08 },
        parts: [{ k: "ost", i: "piano", o: 1, p: "0.2.1...", v: 0.75, at: 0 }, { k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.9, at: 0 },
          { k: "perc", i: "woodblock", m: 68, p: "....x...", v: 0.2, at: 1 }, { k: "lead", i: "tenorsax", o: 0, d: 0.2, v: 0.85, at: 1, long: true, orn: "bend", op: 0.35 },
          { k: "pad", i: "strings", o: 0, v: 0.5, at: 2 }, { k: "lead", i: "harmonica", o: 1, d: 0.12, v: 0.55, at: 3, long: true, orn: "bend", op: 0.3 }] },
    ],
    noxus: [
      { n: "Might of the Empire", lvl: 1.5, bpm: 76, steps: 8, sc: "harmonic", root: 50, prog: [0, 5, 3, 4], bars: 2, verb: 0.45, form: F7, big: true,
        parts: [{ k: "pad", i: "choir", o: 0, v: 0.75, at: 0, voice: "power" }, { k: "ost", i: "cello", o: -1, p: "0.0.00.0", v: 0.9, at: 1, len: 0.8 },
          { k: "bass", i: "contrabass", o: -2, p: "x.x.x.x.", v: 0.8, at: 1 }, { k: "perc", i: "taiko", m: 45, p: "X..x..x.", v: 1.1, at: 1 },
          { k: "lead", i: "brass", o: 0, d: 0.2, v: 1, at: 2, long: true }, { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.9, at: 2 },
          { k: "perc", i: "taiko", m: 52, p: "....x..xx.x.x..x", v: 0.8, at: 3 }, { k: "perc", i: "agogo", m: 57, p: "x.......x.......", v: 0.45, at: 3 },
          { k: "lead", i: "trumpet", o: 0, d: 0.14, v: 0.7, at: 3, long: true }, { k: "pad", i: "trombone", o: -1, v: 0.6, at: 3, voice: "power" },
          { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
      { n: "Blood and Iron", lvl: 1.5, bpm: 90, steps: 8, sc: "phrygian", root: 52, prog: [0, 1, 0, 6], bars: 2, verb: 0.4, form: F8, big: true,
        parts: [{ k: "perc", i: "taiko", m: 45, p: "x.x.x..x", v: 1, at: 0 }, { k: "perc", i: "tom", m: 55, p: "..x...x.", v: 0.5, at: 1 },
          { k: "pad", i: "trem", o: 0, v: 0.6, at: 1 }, { k: "bass", i: "tuba", o: -2, p: "x..x..x.", v: 0.8, at: 1 },
          { k: "lead", i: "horn", o: 0, d: 0.24, v: 1, at: 2, long: true }, { k: "pad", i: "oohs", o: 0, v: 0.6, at: 2, voice: "power" },
          { k: "stab", i: "brass", o: 0, p: "x..x....", v: 0.8, at: 3 }, { k: "perc", i: "timp", tune: true, o: -2, p: "r.......", v: 0.9, at: 3 },
          { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
      { n: "Trifarian Dirge", lvl: 2.5, bpm: 60, steps: 8, sc: "minor", root: 45, prog: [0, 5, 6, 4], bars: 2, verb: 0.55, form: [0, 1, 2, 3, 2, 1], big: true,
        parts: [{ k: "pad", i: "oohs", o: 1, v: 0.75, at: 0 }, { k: "bass", i: "tuba", o: -1, p: "x-------", v: 0.8, at: 0 },
          { k: "lead", i: "cello", o: 0, d: 0.16, v: 1, at: 1, long: true, orn: "bend", op: 0.2 }, { k: "perc", i: "taiko", m: 43, p: "x.......x.......", v: 1, at: 1 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 2 }, { k: "lead", i: "trombone", o: 0, d: 0.12, v: 0.8, at: 3, long: true, orn: "bend", op: 0.25 },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 1, at: 3 }, { k: "impact", i: "brass", o: -1, v: 0.8, at: 3 }] },
    ],
    demacia: [
      { n: "Banners of Silver", lvl: 2, bpm: 84, steps: 8, sc: "major", root: 55, prog: [0, 3, 4, 0, 5, 3, 4, 4], bars: 1, verb: 0.5, form: F7, big: true,
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.8, at: 0 }, { k: "ost", i: "harp", o: 0, p: "0123.321", v: 0.6, at: 0 },
          { k: "bass", i: "contrabass", o: -2, p: "x---o---", v: 0.8, at: 1 }, { k: "lead", i: "horn", o: 0, d: 0.28, v: 1.1, at: 2, leaps: true, long: true },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.8, at: 2 }, { k: "perc", i: "tom", m: 62, p: "x.xx..x.", v: 0.3, at: 2 },
          { k: "lead", i: "trumpet", o: 1, d: 0.16, v: 0.7, at: 3, long: true }, { k: "pad", i: "choir", o: 0, v: 0.6, at: 3 },
          { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
      { n: "The Great City", lvl: 6, bpm: 100, steps: 8, sc: "mixo", root: 60, prog: [0, 6, 3, 0], bars: 2, verb: 0.45, form: F8, big: true, ex: { kind: "fanfare", prob: 0.012 },
        parts: [{ k: "ost", i: "pizz", o: 0, p: "0.0.1.2.", v: 0.8, at: 0 }, { k: "pad", i: "strings2", o: 0, v: 0.6, at: 0 },
          { k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.9, at: 0 }, { k: "perc", i: "tom", m: 60, p: "x.xxx.x.", v: 0.25, at: 1 },
          { k: "stab", i: "brass", o: 0, p: "x.....x.", v: 0.8, at: 2 }, { k: "lead", i: "trumpet", o: 0, d: 0.3, v: 0.9, at: 2, leaps: true },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x..x....", v: 0.8, at: 3 }, { k: "lead", i: "horn", o: 0, d: 0.14, v: 0.8, at: 3, long: true },
          { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
      { n: "Petricite Vigil", lvl: 6.5, bpm: 64, steps: 8, sc: "lydian", root: 53, prog: [0, 1, 4, 0], bars: 2, verb: 0.6, form: [0, 1, 2, 3, 2, 1],
        parts: [{ k: "pad", i: "organ", o: 0, v: 0.6, at: 0 }, { k: "pad", i: "choir", o: 0, v: 0.6, at: 1 },
          { k: "ost", i: "harp", o: 1, p: "0.1.2.1.", v: 0.6, at: 1 }, { k: "lead", i: "horn", o: 0, d: 0.18, v: 1, at: 2, long: true },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 2 }, { k: "perc", i: "timp", tune: true, o: -2, p: "r...............", v: 0.8, at: 3 },
          { k: "lead", i: "trumpet", o: 1, d: 0.1, v: 0.6, at: 3, long: true }, { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
    ],
    freljord: [
      { n: "Frostguard Hymn", lvl: 4, bpm: 60, steps: 8, sc: "dorian", root: 50, prog: [0, 3, 6, 4], bars: 2, verb: 0.65, form: F7, big: true, tex: WIND(0.5), ex: { kind: "ice", prob: 0.03 },
        parts: [{ k: "drone", i: "contrabass", o: -2, v: 0.7, at: 0 }, { k: "pad", i: "oohs", o: 0, v: 0.8, at: 0 },
          { k: "lead", i: "cello", o: 0, d: 0.18, v: 1.1, at: 1, long: true, orn: "bend", op: 0.25 }, { k: "ost", i: "harp", o: 0, p: "0.2.3.2.", v: 0.5, at: 1 },
          { k: "perc", i: "taiko", m: 43, p: "x.......x..x....", v: 1, at: 2 }, { k: "lead", i: "panflute", o: 1, d: 0.16, v: 0.7, at: 2, long: true, orn: "bend", op: 0.2 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 3, voice: "power" }, { k: "lead", i: "horn", o: 0, d: 0.12, v: 0.85, at: 3, long: true },
          { k: "impact", i: "taiko", m: 40, v: 1, at: 3 }] },
      { n: "Avarosan March", lvl: 1.5, bpm: 92, steps: 8, sc: "minor", root: 52, prog: [0, 6, 5, 6], bars: 2, verb: 0.5, form: F8, big: true, tex: WIND(0.4),
        parts: [{ k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 1, at: 0 }, { k: "drone", i: "cello", o: -1, v: 0.6, at: 0 },
          { k: "ost", i: "viola", o: -1, p: "0.00.0.0", v: 0.8, at: 1, len: 0.8 }, { k: "bass", i: "contrabass", o: -2, p: "x.x.x.x.", v: 0.7, at: 1 },
          { k: "lead", i: "fiddle", o: 1, d: 0.34, v: 0.9, at: 2, orn: "grace", op: 0.35 }, { k: "pad", i: "choir", o: 0, v: 0.7, at: 2, voice: "power" },
          { k: "lead", i: "horn", o: 0, d: 0.14, v: 0.9, at: 3, long: true }, { k: "perc", i: "tom", m: 50, p: "....x.x.....x.xx", v: 0.7, at: 3 },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Under the Ice", lvl: 9, bpm: 50, steps: 8, sc: "minor", root: 45, prog: [0, 5, 3, 4], bars: 2, verb: 0.75, form: [0, 1, 2, 1, 2, 0], tex: WIND(0.6), ex: { kind: "ice", prob: 0.05 },
        parts: [{ k: "pad", i: "strings2", o: 0, v: 0.75, at: 0 }, { k: "ost", i: "celesta", o: 2, p: "0...2...", v: 0.5, at: 0 },
          { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.7, at: 1 }, { k: "lead", i: "panflute", o: 1, d: 0.14, v: 0.8, at: 1, long: true, orn: "bend", op: 0.3 },
          { k: "pad", i: "oohs", o: 1, v: 0.5, at: 2 }, { k: "ost", i: "glock", o: 2, p: "....3...", v: 0.3, at: 2 }] },
    ],
    ionia: [
      { n: "First Lands Dawn", lvl: 5.5, bpm: 70, steps: 8, sc: "insen", root: 52, prog: [0, 0, 3, 2], bars: 2, verb: 0.55, form: F7, ex: { kind: "chime", prob: 0.03 },
        parts: [{ k: "pad", i: "strings2", o: 0, v: 0.6, at: 0 }, { k: "lead", i: "koto", o: 1, d: 0.4, v: 1, at: 0, orn: "grace", op: 0.3 },
          { k: "perc", i: "woodblock", m: 72, p: "x...............", v: 0.3, at: 1 }, { k: "bass", i: "koto", o: -1, p: "x.......", v: 0.7, at: 1 },
          { k: "lead", i: "shaku", o: 1, d: 0.12, v: 0.95, at: 2, long: true, orn: "bend", op: 0.5 }, { k: "perc", i: "taiko", m: 48, p: "x.......x.x.....", v: 0.75, at: 2 },
          { k: "ost", i: "harp", o: 0, p: "0.1.2.3.", v: 0.5, at: 3 }, { k: "pad", i: "oohs", o: 0, v: 0.5, at: 3 }] },
      { n: "Blade Dance", lvl: 0.5, bpm: 106, steps: 8, sc: "insen", root: 57, prog: [0, 3, 0, 4], bars: 2, verb: 0.45, form: F8, big: true,
        parts: [{ k: "ost", i: "shamisen", o: 0, p: "0.0102.0", v: 0.9, at: 0 }, { k: "perc", i: "taiko", m: 45, p: "x..x..x.", v: 1, at: 0 },
          { k: "perc", i: "woodblock", m: 72, p: "..x...x.", v: 0.5, at: 1 }, { k: "pad", i: "strings", o: 0, v: 0.6, at: 1 },
          { k: "lead", i: "shaku", o: 1, d: 0.22, v: 1, at: 2, long: true, orn: "bend", op: 0.4 }, { k: "bass", i: "contrabass", o: -2, p: "x...x...", v: 0.7, at: 2 },
          { k: "perc", i: "taiko", m: 52, p: "....x.xx", v: 0.8, at: 3 }, { k: "lead", i: "koto", o: 1, d: 0.4, v: 0.8, at: 3, orn: "grace", op: 0.3 },
          { k: "impact", i: "taiko", m: 40, v: 1, at: 3 }] },
      { n: "Monastery of Hirana", lvl: 8.5, bpm: 56, steps: 8, sc: "yo", root: 55, prog: [0, 3, 1, 4], bars: 2, verb: 0.65, form: [0, 1, 2, 1, 2, 0], ex: { kind: "chime", prob: 0.04 },
        parts: [{ k: "pad", i: "oohs", o: 0, v: 0.65, at: 0 }, { k: "ost", i: "koto", o: 0, p: "0.2.1.3.", v: 0.75, at: 0 },
          { k: "perc", i: "woodblock", m: 70, p: "x...............x...............", v: 0.25, at: 1 }, { k: "lead", i: "flute", o: 1, d: 0.16, v: 0.8, at: 1, long: true, orn: "bend", op: 0.3 },
          { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.6, at: 1 }, { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............................", v: 0.4, at: 2 }] },
    ],
    shurima: [
      { n: "Sun Disc Rising", lvl: 3.5, bpm: 86, steps: 8, sc: "hijaz", root: 50, prog: [0, 0, 1, 0], bars: 2, verb: 0.45, form: F7, big: true, tex: WIND(0.25),
        parts: [{ k: "drone", i: "cello", o: -1, v: 0.6, at: 0 }, { k: "lead", i: "sitar", o: 1, d: 0.4, v: 1, at: 0, orn: "grace", op: 0.35 },
          { k: "perc", i: "tom", m: 50, p: "x..x..x.", v: 0.8, at: 1 }, { k: "perc", i: "woodblock", m: 74, p: "..x..xx.", v: 0.45, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 1 }, { k: "pad", i: "strings", o: 0, v: 0.55, at: 1, voice: "power" },
          { k: "perc", i: "taiko", m: 45, p: "x.......x..x....", v: 0.9, at: 2 }, { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.9, at: 3, long: true },
          { k: "pad", i: "choir", o: 0, v: 0.7, at: 3, voice: "power" }, { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Dunes of the Ascended", lvl: 4, bpm: 98, steps: 8, sc: "hijaz", root: 52, prog: [0, 1, 0, 6], bars: 2, verb: 0.4, form: F8, big: true, tex: WIND(0.25),
        parts: [{ k: "ost", i: "nylon", o: 0, p: "0.010.20", v: 0.8, at: 0 }, { k: "perc", i: "tom", m: 50, p: "x..x.x..", v: 0.8, at: 0 },
          { k: "perc", i: "woodblock", m: 74, p: ".xx..xxx", v: 0.35, at: 1 }, { k: "pad", i: "strings", o: 0, v: 0.6, at: 1 },
          { k: "lead", i: "shanai", o: 1, d: 0.3, v: 0.85, at: 2, orn: "turn", op: 0.4 }, { k: "bass", i: "upright", o: -2, p: "x..x..x.", v: 0.9, at: 2 },
          { k: "perc", i: "taiko", m: 45, p: "x...x.x.", v: 0.9, at: 3 }, { k: "lead", i: "horn", o: 0, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Tomb of the Emperors", lvl: 6.5, bpm: 60, steps: 8, sc: "phrygian", root: 45, prog: [0, 1, 0, 5], bars: 2, verb: 0.6, form: [0, 1, 2, 3, 2, 1], big: true, tex: WIND(0.35),
        parts: [{ k: "drone", i: "contrabass", o: -1, v: 0.7, at: 0 }, { k: "pad", i: "oohs", o: 1, v: 0.75, at: 0 },
          { k: "lead", i: "sitar", o: 1, d: 0.22, v: 0.9, at: 1, orn: "grace", op: 0.3 }, { k: "perc", i: "taiko", m: 41, p: "x.......x.......", v: 1, at: 1 },
          { k: "pad", i: "trem", o: 0, v: 0.5, at: 2 }, { k: "lead", i: "trombone", o: 0, d: 0.12, v: 0.8, at: 3, long: true, orn: "bend", op: 0.3 },
          { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............", v: 0.4, at: 3 }, { k: "impact", i: "brass", o: -1, v: 0.8, at: 3 }] },
    ],
    targon: [
      { n: "The Mountain's Ascent", lvl: 4, bpm: 60, steps: 8, sc: "lydian", root: 57, prog: [0, 1, 0, 4], bars: 2, verb: 0.7, form: F7, big: true, ex: { kind: "shooting", prob: 0.02 },
        parts: [{ k: "pad", i: "choir", o: 0, v: 0.75, at: 0 }, { k: "ost", i: "harp", o: 0, p: "01231321", v: 0.6, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.7, at: 1 }, { k: "lead", i: "horn", o: 0, d: 0.18, v: 1, at: 2, long: true, leaps: true },
          { k: "pad", i: "strings", o: 0, v: 0.6, at: 2 }, { k: "ost", i: "glock", o: 2, p: "0...2...", v: 0.4, at: 2 },
          { k: "perc", i: "timp", tune: true, o: -2, p: "x.......r.......", v: 0.9, at: 3 }, { k: "lead", i: "trumpet", o: 1, d: 0.12, v: 0.6, at: 3, long: true },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Aspect of Twilight", lvl: 9.5, bpm: 50, steps: 8, sc: "lydian", root: 55, prog: [0, 1, 5, 4], bars: 2, verb: 0.8, form: [0, 1, 2, 2, 1, 0], ex: { kind: "shooting", prob: 0.03 },
        parts: [{ k: "pad", i: "oohs", o: 1, v: 0.6, at: 0 }, { k: "pad", i: "strings2", o: 0, v: 0.55, at: 0 },
          { k: "lead", i: "celesta", o: 1, d: 0.24, v: 0.85, at: 0 }, { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.6, at: 1 },
          { k: "ost", i: "harp", o: 1, p: "0.2.3...", v: 0.5, at: 2 }, { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............", v: 0.4, at: 2 }] },
      { n: "Solari Dawn", lvl: 4, bpm: 82, steps: 8, sc: "major", root: 60, prog: [0, 4, 5, 3], bars: 2, verb: 0.55, form: F8, big: true,
        parts: [{ k: "pad", i: "strings", o: 0, v: 0.7, at: 0 }, { k: "ost", i: "pizz", o: 0, p: "0.1.2.1.", v: 0.7, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x...o...", v: 0.8, at: 1 }, { k: "lead", i: "trumpet", o: 0, d: 0.24, v: 0.9, at: 2, long: true },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 2 }, { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.8, at: 2 },
          { k: "lead", i: "horn", o: 0, d: 0.14, v: 0.8, at: 3, long: true }, { k: "impact", i: "brass", o: 0, v: 0.9, at: 3 }] },
    ],
    shadowisles: [
      { n: "Black Mist", lvl: 5.5, bpm: 54, steps: 8, sc: "phrygian", root: 48, prog: [0, 1, 0, 4], bars: 2, verb: 0.7, form: F7, big: true, ex: { kind: "toll", every: 4 },
        parts: [{ k: "pad", i: "oohs", o: 0, v: 1.05, at: 0, det: 18 }, { k: "ost", i: "piano", o: 1, p: "0...2...", v: 0.55, at: 0, rev: true },
          { k: "pad", i: "trem", o: 0, v: 0.5, at: 1 }, { k: "bass", i: "contrabass", o: -2, p: "x-------", v: 0.8, at: 1 },
          { k: "lead", i: "musicbox", o: 1, d: 0.2, v: 0.85, at: 2, det: 30 }, { k: "lead", i: "trombone", o: -1, d: 0.1, v: 0.8, at: 3, long: true, orn: "bend", op: 0.3 },
          { k: "perc", i: "taiko", m: 41, p: "x.......x.......", v: 0.9, at: 3 }, { k: "impact", i: "brass", o: -1, v: 0.7, at: 3 }] },
      { n: "The Harrowing", lvl: 4, bpm: 74, steps: 8, sc: "harmonic", root: 50, prog: [0, 5, 4, 0], bars: 2, verb: 0.55, form: F8, big: true,
        parts: [{ k: "ost", i: "cello", o: -1, p: "0000.0.0", v: 0.9, at: 0, len: 0.8 }, { k: "pad", i: "choir", o: 0, v: 0.7, at: 1 },
          { k: "bass", i: "contrabass", o: -2, p: "x.x.x.x.", v: 0.7, at: 1 }, { k: "ost", i: "celesta", o: 1, p: "0.....2.", v: 0.45, at: 1, rev: true },
          { k: "perc", i: "taiko", m: 43, p: "x..x..x.", v: 1, at: 2 }, { k: "lead", i: "organ", o: 0, d: 0.16, v: 0.8, at: 2, long: true },
          { k: "pad", i: "trem", o: 1, v: 0.5, at: 3 }, { k: "perc", i: "tubular", tune: true, o: 0, p: "x.......", v: 0.4, at: 3 },
          { k: "impact", i: "brass", o: 0, v: 0.8, at: 3 }] },
      { n: "Waltz of the Ruined", lvl: 11.5, bpm: 84, steps: 6, sc: "harmonic", root: 52, prog: [0, 3, 4, 0, 5, 1, 4, 4], bars: 1, verb: 0.6, form: F10,
        parts: [{ k: "bass", i: "pizz", o: -1, p: "x.....", v: 0.9, at: 0 }, { k: "stab", i: "harpsi", o: 0, p: "..x.x.", v: 0.6, at: 0 },
          { k: "lead", i: "musicbox", o: 1, d: 0.4, v: 0.85, at: 0, det: 25 }, { k: "pad", i: "oohs", o: 0, v: 0.55, at: 1, det: 15 },
          { k: "lead", i: "violin", o: 1, d: 0.3, v: 0.75, at: 2, long: true, orn: "trill", op: 0.15 }, { k: "pad", i: "trem", o: 0, v: 0.4, at: 3 },
          { k: "ost", i: "piano", o: 1, p: "0.....", v: 0.45, at: 3, rev: true }] },
    ],
    bilgewater: [
      { n: "Slaughter Docks Shanty", lvl: 3, bpm: 108, steps: 6, sc: "dorian", root: 55, prog: [0, 6, 0, 4], bars: 2, verb: 0.35, form: F8, tex: SEA(0.5), ex: { kind: "bell", prob: 0.015 },
        parts: [{ k: "bass", i: "upright", o: -2, p: "x..o..", v: 1, at: 0 }, { k: "stab", i: "accordion", o: 0, p: "x..x..", v: 0.6, at: 0 },
          { k: "perc", i: "tom", m: 57, p: "x..x.x", v: 0.7, at: 1 }, { k: "perc", i: "woodblock", m: 74, p: "..x..x", v: 0.4, at: 1 },
          { k: "lead", i: "fiddle", o: 1, d: 0.42, v: 0.9, at: 2, orn: "grace", op: 0.35 }, { k: "lead", i: "accordion", o: 1, d: 0.3, v: 0.7, at: 3 },
          { k: "pad", i: "choir", o: 0, v: 0.6, at: 3, voice: "power" }] },
      { n: "Serpent Isles at Night", lvl: 8.5, bpm: 78, steps: 6, sc: "minor", root: 52, prog: [0, 5, 3, 4], bars: 2, verb: 0.5, form: F7, tex: SEA(0.6), ex: { kind: "bell", prob: 0.02 },
        parts: [{ k: "ost", i: "banjo", o: 0, p: "0.1.2.", v: 0.6, at: 0 }, { k: "pad", i: "accordion", o: 0, v: 0.4, at: 1 },
          { k: "bass", i: "upright", o: -2, p: "x.....", v: 0.9, at: 1 }, { k: "lead", i: "fiddle", o: 1, d: 0.26, v: 0.8, at: 2, long: true, orn: "bend", op: 0.2 },
          { k: "perc", i: "tom", m: 55, p: "x.....", v: 0.6, at: 2 }, { k: "pad", i: "oohs", o: 0, v: 0.5, at: 3 },
          { k: "lead", i: "whistle", o: 0, d: 0.2, v: 0.6, at: 3, orn: "grace", op: 0.3 }] },
      { n: "Bounty Hunter's Jig", lvl: 2.5, bpm: 132, steps: 6, sc: "dorian", root: 57, prog: [0, 0, 6, 6, 3, 3, 4, 4], bars: 1, verb: 0.3, form: F10, tex: SEA(0.3),
        parts: [{ k: "lead", i: "fiddle", o: 1, d: 0.55, v: 0.9, at: 0, orn: "grace", op: 0.3 }, { k: "ost", i: "banjo", o: 0, p: "0.1.2.", v: 0.6, at: 1 },
          { k: "bass", i: "upright", o: -2, p: "x..o..", v: 1, at: 1 }, { k: "perc", i: "tom", m: 57, p: "x.xx.x", v: 0.7, at: 1 },
          { k: "stab", i: "accordion", o: 0, p: "..x..x", v: 0.6, at: 2 }, { k: "perc", i: "woodblock", m: 76, p: "x..x..", v: 0.3, at: 2 },
          { k: "lead", i: "whistle", o: 0, d: 0.3, v: 0.55, at: 3, orn: "grace", op: 0.3 }] },
    ],
    bandle: [
      { n: "Yordle Mischief", lvl: 9, bpm: 116, steps: 8, sc: "major", root: 60, prog: [0, 3, 1, 4], bars: 2, verb: 0.3, form: F8, ex: { kind: "boing", prob: 0.025 },
        parts: [{ k: "ost", i: "pizz", o: 0, p: "0.1.2.1.", v: 0.9, at: 0 }, { k: "bass", i: "bassoon", o: -2, p: "x.o.x.o.", v: 0.9, at: 0 },
          { k: "lead", i: "xylo", o: 1, d: 0.45, v: 0.9, at: 1 }, { k: "perc", i: "woodblock", m: 76, p: "..x...x.", v: 0.5, at: 2 },
          { k: "lead", i: "clarinet", o: 1, d: 0.25, v: 0.7, at: 2, orn: "grace", op: 0.25 }, { k: "ost", i: "glock", o: 2, p: "0...2...", v: 0.4, at: 3 },
          { k: "pad", i: "strings", o: 0, v: 0.5, at: 3 }] },
      { n: "Portal Hop", lvl: 4, bpm: 126, steps: 8, sc: "lydian", root: 62, prog: [0, 1, 0, 4], bars: 2, verb: 0.3, form: F8, ex: { kind: "boing", prob: 0.03 },
        parts: [{ k: "ost", i: "marimba", o: 0, p: "01230123", v: 0.8, at: 0 }, { k: "bass", i: "tuba", o: -2, p: "x...o...", v: 0.9, at: 1 },
          { k: "stab", i: "pizz", o: 0, p: "..x...x.", v: 0.6, at: 1 }, { k: "lead", i: "piccolo", o: 1, d: 0.4, v: 0.6, at: 2, orn: "trill", op: 0.2 },
          { k: "perc", i: "woodblock", m: 80, p: ".x.x.x.x", v: 0.25, at: 2 }, { k: "ost", i: "celesta", o: 1, p: "0.2.3.2.", v: 0.5, at: 3 }] },
      { n: "Toadstool Lullaby", lvl: 5.5, bpm: 80, steps: 8, sc: "penta", root: 65, prog: [0, 3, 1, 2], bars: 2, verb: 0.5, form: [0, 1, 2, 2, 1, 0],
        parts: [{ k: "ost", i: "musicbox", o: 0, p: "0.2.1.3.", v: 1.2, at: 0 }, { k: "ost", i: "kalimba", o: -1, p: "0...1...", v: 1.1, at: 0 },
          { k: "lead", i: "ocarina", o: 0, d: 0.24, v: 0.8, at: 1, long: true }, { k: "pad", i: "oohs", o: -1, v: 0.5, at: 1 },
          { k: "bass", i: "pizz", o: -2, p: "x...o...", v: 0.7, at: 2 }] },
    ],
    ixtal: [
      { n: "Emerald Canopy", lvl: 4, bpm: 96, steps: 8, sc: "lydian", root: 55, prog: [0, 1, 0, 6], bars: 2, verb: 0.4, form: F8, ex: { kind: "birds", prob: 0.05 },
        parts: [{ k: "ost", i: "marimba", o: 0, p: "0.12.1.2", v: 0.8, at: 0 }, { k: "perc", i: "tom", m: 52, p: "x..x.x..", v: 0.7, at: 1 },
          { k: "perc", i: "agogo", m: 72, p: "x...x.x.", v: 0.4, at: 1 }, { k: "bass", i: "upright", o: -2, p: "x..x..x.", v: 0.8, at: 1 },
          { k: "lead", i: "panflute", o: 1, d: 0.3, v: 0.9, at: 2, orn: "bend", op: 0.2 }, { k: "pad", i: "strings", o: 0, v: 0.5, at: 2 },
          { k: "lead", i: "kalimba", o: 1, d: 0.3, v: 0.6, at: 3 }, { k: "perc", i: "taiko", m: 48, p: "x.......x.x.....", v: 0.8, at: 3 }] },
      { n: "Elemental Rite", lvl: 3.5, bpm: 104, steps: 8, sc: "dorian", root: 50, prog: [0, 6, 0, 3], bars: 2, verb: 0.4, form: F8, big: true, ex: { kind: "birds", prob: 0.02 },
        parts: [{ k: "perc", i: "tom", m: 45, p: "x.x.xx.x", v: 0.8, at: 0 }, { k: "pad", i: "trem", o: 0, v: 0.5, at: 0 },
          { k: "perc", i: "taiko", m: 43, p: "x.......", v: 1, at: 1 }, { k: "perc", i: "woodblock", m: 62, p: "..x..x.x", v: 0.45, at: 1 },
          { k: "lead", i: "ocarina", o: 1, d: 0.3, v: 0.9, at: 2, orn: "grace", op: 0.3 }, { k: "bass", i: "contrabass", o: -2, p: "x..x..x.", v: 0.8, at: 2 },
          { k: "lead", i: "brass", o: 0, d: 0.14, v: 0.8, at: 3, long: true }, { k: "impact", i: "taiko", m: 40, v: 1, at: 3 }] },
      { n: "Hidden Temple", lvl: 10.5, bpm: 66, steps: 8, sc: "dorian", root: 57, prog: [0, 3, 4, 3], bars: 2, verb: 0.55, form: [0, 1, 2, 2, 1, 0], ex: { kind: "birds", prob: 0.04 },
        parts: [{ k: "ost", i: "kalimba", o: 0, p: "0.2.1.3.", v: 0.9, at: 0 }, { k: "pad", i: "strings2", o: -1, v: 0.5, at: 0 },
          { k: "perc", i: "woodblock", m: 62, p: "x.......x..x....", v: 0.3, at: 1 }, { k: "lead", i: "flute", o: 1, d: 0.2, v: 0.8, at: 1, long: true, orn: "bend", op: 0.3 },
          { k: "ost", i: "harp", o: 0, p: "0123", v: 0.5, at: 2 }, { k: "bass", i: "cello", o: -2, p: "x-------", v: 0.6, at: 2 }] },
    ],
    void: [
      { n: "Hunger Below", lvl: 9.5, bpm: 46, steps: 8, sc: "whole", root: 49, prog: [0, 1, 0, 2], bars: 2, verb: 0.75, form: F7, big: true, ex: { kind: "glitch", prob: 0.04 },
        parts: [{ k: "pad", i: "trombone", o: -1, v: 0.6, at: 0, voice: "full" }, { k: "pad", i: "trem", o: 0, v: 0.5, at: 1, det: 20 },
          { k: "ost", i: "celesta", o: 1, p: "0...3...", v: 0.5, at: 1, rev: true }, { k: "lead", i: "cello", o: -1, d: 0.14, v: 0.95, at: 2, long: true, orn: "bend", op: 0.5, det: 15 },
          { k: "pad", i: "choir", o: 0, v: 0.5, at: 2, det: 25 }, { k: "perc", i: "taiko", m: 40, p: "x...............", v: 1, at: 3 },
          { k: "perc", i: "timp", tune: true, o: -2, p: "r...............", v: 0.8, at: 3 }, { k: "impact", i: "brass", o: -1, v: 0.7, at: 3 }] },
      { n: "Abyssal Tide", lvl: 5.5, bpm: 72, steps: 8, sc: "octatonic", root: 45, prog: [0, 1, 0, 6], bars: 2, verb: 0.6, form: F8, big: true,
        parts: [{ k: "ost", i: "contrabass", o: -1, p: "0.0.0.00", v: 0.85, at: 0, len: 0.8 }, { k: "pad", i: "oohs", o: 0, v: 0.55, at: 1, det: 20 },
          { k: "ost", i: "harp", o: 0, p: "0.2.1.3.", v: 0.5, at: 1, rev: true }, { k: "lead", i: "trombone", o: -1, d: 0.2, v: 0.85, at: 2, long: true, orn: "bend", op: 0.4 },
          { k: "perc", i: "taiko", m: 41, p: "x..x....", v: 0.9, at: 2 }, { k: "lead", i: "brass", o: -1, d: 0.12, v: 0.8, at: 3, long: true },
          { k: "perc", i: "taiko", m: 45, p: "x.......x..x....", v: 0.8, at: 3 }, { k: "impact", i: "brass", o: -1, v: 0.7, at: 3 }] },
      { n: "The Watchers", lvl: 10, bpm: 40, steps: 8, sc: "whole", root: 44, prog: [0, 2, 1, 0], bars: 2, verb: 0.8, form: [0, 1, 2, 3, 1], big: true, ex: { kind: "glitch", prob: 0.03 },
        parts: [{ k: "pad", i: "oohs", o: 0, v: 0.65, at: 0, det: 30 }, { k: "drone", i: "contrabass", o: -1, v: 0.6, at: 0 },
          { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............", v: 0.4, at: 1 }, { k: "ost", i: "piano", o: 0, p: "0.......3.......", v: 0.5, at: 1, rev: true },
          { k: "lead", i: "cello", o: -1, d: 0.12, v: 0.9, at: 2, long: true, orn: "bend", op: 0.4, det: 15 },
          { k: "pad", i: "tuba", o: -1, v: 0.6, at: 3, voice: "power" }, { k: "perc", i: "taiko", m: 38, p: "x...............", v: 1, at: 3 }] },
    ],
  };
  // A film cue for each region, first in its list, built on the region's own written theme. It opens like the
  // first sight of the place: a held chord, the basses, the place's own sound, a far-off drum. Then one voice sings
  // the theme (a cello, a shakuhachi, a fiddle...), the strings take it up in octaves over driving drums, the band
  // stops dead for a breath, and the horns, choir and everyone hit together on the theme. It falls back to the
  // single voice, rises again and ends where it began.
  const EPIC = (o) => ({ n: o.n, lvl: o.lvl ?? 1.5, bpm: o.bpm, steps: 8, sc: o.sc, root: o.root, prog: o.prog, bars: 2, verb: o.verb ?? 0.45,
    form: [0, 1, 2, 3, 3, 1, 2, 3, 3, 0], big: true, breath: o.breath ?? 2, tex: o.tex, ex: o.ex,
    sec: [1.6, 1.22, 1.06, 1.26], labels: ["First sight", "The theme, sung by one voice", "Rising: the strings take it up", "The reveal: everyone on the theme"],   // (a film's balance: hushed at first sight, far bigger at the reveal)
    parts: [
      { k: "pad", i: o.pad || "strings", o: -1, v: 0.7, at: 0, voice: "full" },
      { k: "drone", i: "contrabass", o: -2, v: 0.75, at: 0 },
      { k: "perc", i: "taiko", m: 41, p: o.beat || "x...............", v: 0.6, at: 0, up: 1 },
      { k: "theme", i: o.solo, o: o.so ?? 0, mel: o.mel, v: 1, at: 1, up: 1, orn: o.orn, op: 0.35 },
      { k: "ost", i: o.ostI || "harp", o: o.oo ?? 0, p: o.ost || "0123.21.", v: 0.5, at: 1, up: 2 },
      { k: "theme", i: "strings", o: o.to ?? 1, dbl: true, mel: o.mel, v: 0.85, at: 2, up: 2 },
      { k: "ost", i: "trem", o: 0, p: o.drive || "01210121", v: 0.5, at: 2, len: 0.8 },
      { k: "bass", i: "cello", o: -2, p: o.bass || "x.x.x.xx", v: 0.85, at: 2 },
      { k: "perc", i: "taiko", m: 45, p: o.drums || "x..x..x.x.x.x...", v: 0.95, at: 2 },
      { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.75, at: 2 },
      { k: "perc", i: "timp", tune: true, o: -2, p: "...............r", v: 0.7, at: 2 },
      { k: "pad", i: "oohs", o: 0, v: 0.5, at: 2, up: 2 },
      { k: "theme", i: o.hero || "horn", o: o.ho ?? 0, dbl: true, mel: o.mel, v: 1.15, at: 3 },
      { k: "theme", i: "strings2", o: (o.to ?? 1) + 1, mel: o.mel, v: 0.6, at: 3 },
      { k: "pad", i: "choir", o: 0, v: 0.75, at: 3, voice: "full" },
      { k: "pad", i: "brass", o: -1, v: 0.4, at: 3, voice: "power" },
      { k: "stab", i: "brass", o: 0, p: o.stab || "x.....x.", v: 0.55, at: 3 },
      { k: "perc", i: "taiko", m: 38, p: o.boom || "x.......x.....x.", v: 1.1, at: 3 },
      { k: "perc", i: "tom", m: 50, p: "..............xx", v: 0.55, at: 3 },
      { k: "impact", i: "brass", o: 0, v: 0.95, at: 2 },
      { k: "impact", i: "taiko", m: 36, v: 1.3, at: 2 },
      ...(o.more || []),
    ] });
  const CINEMATIC = {
    hextech: EPIC({ n: "Arcane Ascendant", bpm: 88, sc: "minor", root: 50, prog: [0, 5, 2, 6], solo: "cello", orn: "bend", ostI: "celesta", oo: 1, ex: { kind: "spark", prob: 0.05 },
      mel: "0:2 4:2 7:4 | 6:1 7:1 6:2 4:4 | 5:3 7:1 9:4 | 8:2 7:2 5:4 | 4:2 6:2 9:4 | 8:2 9:2 6:4 | 8:2 10:2 8:4 | 6:6 r:2" }),
    piltover: EPIC({ n: "The Hexgates Open", bpm: 96, sc: "major", root: 55, prog: [0, 4, 5, 3], solo: "trumpet", hero: "horn", ostI: "pizz", ost: "0.1.2.1.", ex: { kind: "fanfare", prob: 0.03 },
      mel: "0:2 2:2 4:4 | 7:4 6:2 4:2 | 6:2 4:2 8:4 | 7:2 6:2 4:4 | 5:2 7:2 9:4 | 9:3 8:1 7:4 | 7:2 8:2 10:4 | 9:2 8:2 7:4",
      more: [{ k: "stab", i: "harpsi", o: 0, p: "..x...x.", v: 0.4, at: 1, up: 2 }] }),
    zaun: EPIC({ n: "The Undercity Rises", bpm: 92, sc: "phrygian", root: 52, prog: [0, 1, 0, 6], solo: "cello", orn: "bend", hero: "trombone", ostI: "ebass", oo: -1, ost: "0.00.0.0", ex: { kind: "drip", prob: 0.06 },
      mel: "0:4 1:2 0:2 | r:2 4:2 3:2 1:2 | 1:4 3:2 5:2 | 4:2 3:2 1:4 | 0:2 4:2 7:4 | 8:2 7:2 4:4 | 6:2 8:2 10:4 | 8:4 7:4",
      more: [{ k: "stab", i: "distgtr", o: -1, p: "x..x..x.", v: 0.5, at: 2, voice: "power" }, { k: "perc", i: "agogo", m: 55, p: "......x.", v: 0.45, at: 1 },
        { k: "ost", i: "mtrumpet", o: 0, p: "0.0.2.1.", v: 0.4, at: 3 }] }),
    noxus: EPIC({ n: "Blood of the Empire", lvl: 0, bpm: 80, sc: "harmonic", root: 48, prog: [0, 5, 4, 0], solo: "trombone", hero: "brass", breath: 4,
      drums: "X..x..x.X.x.x.x.", stab: "x..x..x.", boom: "X...x...X...x.x.", beat: "x.......x.x.....",
      mel: "0:3 0:1 4:4 | 5:2 4:2 2:4 | 5:3 5:1 9:4 | 8:2 7:2 5:4 | 4:3 6:1 8:4 | 7:2 6:4 4:2 | 7:6 4:2 | 0:8",
      more: [{ k: "perc", i: "taiko", m: 38, p: "x...x...x...x.x.", v: 1, at: 1 }, { k: "pad", i: "tuba", o: -1, v: 0.55, at: 2, voice: "power" }] }),
    demacia: EPIC({ n: "For Demacia", bpm: 92, sc: "major", root: 53, prog: [0, 3, 0, 4], solo: "horn", hero: "trumpet", ex: { kind: "fanfare", prob: 0.03 },
      mel: "0:2 4:2 7:3 6:1 | 4:4 2:4 | 5:2 7:2 10:4 | 9:2 7:2 5:4 | 7:2 9:2 11:4 | 9:2 7:2 4:4 | 8:3 6:1 4:4 | 6:6 r:2",
      more: [{ k: "pad", i: "organ", o: -1, v: 0.35, at: 3 }] }),
    freljord: EPIC({ n: "The Iceborn March", bpm: 76, sc: "minor", root: 50, prog: [0, 6, 5, 4], solo: "cello", orn: "bend", tex: WIND(0.3), ex: { kind: "ice", prob: 0.05 }, ostI: "harp",
      mel: "0:2 2:2 4:4 | 7:4 4:4 | 6:2 8:2 10:4 | 8:4 6:4 | 9:4 7:2 5:2 | 7:6 r:2 | 6:2 4:2 6:2 8:2 | 8:4 4:4",
      more: [{ k: "pad", i: "oohs", o: 0, v: 0.45, at: 1, up: 1 }, { k: "ost", i: "fiddle", o: 1, p: "0.....2.", v: 0.35, at: 3 }] }),
    ionia: EPIC({ n: "Blades of the First Lands", bpm: 84, sc: "insen", root: 52, prog: [0, 3, 2, 0], solo: "shaku", so: 1, orn: "bend", ostI: "koto", ost: "0.2.1.3.", ex: { kind: "chime", prob: 0.04 },
      mel: "0:4 1:2 2:2 | 3:6 2:2 | 3:2 5:2 7:4 | 6:2 5:2 3:4 | 4:4 6:4 | 5:2 4:2 2:4 | 1:2 0:2 2:2 3:2 | 0:8",
      more: [{ k: "ost", i: "shamisen", o: 0, p: "0.0.1...", v: 0.4, at: 3 }] }),
    shurima: EPIC({ n: "Return of the Sun Emperor", bpm: 88, sc: "hijaz", root: 50, prog: [0, 1, 0, 6], solo: "shanai", so: 1, orn: "turn", hero: "brass", ostI: "sitar", ost: "0.0.1.2.", tex: WIND(0.25),
      mel: "0:2 1:1 2:1 4:4 | 3:2 2:1 1:1 0:4 | 1:2 3:2 5:4 | 4:2 3:1 2:1 1:4 | 4:2 5:1 6:1 7:4 | 6:2 5:1 4:1 2:4 | 6:3 5:1 4:2 2:2 | 1:4 0:4",
      more: [{ k: "perc", i: "tom", m: 45, p: "x.xx.x.x", v: 0.5, at: 1 }] }),
    targon: EPIC({ n: "Climb to the Stars", bpm: 72, sc: "lydian", root: 50, prog: [0, 1, 5, 4], solo: "flute", so: 1, ostI: "harp", ost: "01231321", ex: { kind: "shooting", prob: 0.04 },
      mel: "0:4 4:4 | 7:6 6:2 | 5:4 3:2 1:2 | 3:8 | 5:2 7:2 9:4 | 12:4 9:4 | 8:4 6:2 4:2 | 4:8",
      more: [{ k: "ost", i: "tubular", o: 0, p: "0...............", v: 0.45, at: 0 }] }),
    shadowisles: EPIC({ n: "The Black Mist Falls", bpm: 74, sc: "harmonic", root: 49, prog: [0, 5, 3, 4], solo: "violin", so: 1, orn: "bend", hero: "trombone", ostI: "musicbox", oo: 1, ex: { kind: "toll", every: 8 },
      mel: "4:4 3:2 2:2 | 0:6 r:2 | 7:4 5:2 4:2 | 5:8 | 3:2 5:2 7:4 | 8:2 7:2 5:4 | 6:4 8:2 6:2 | 4:6 r:2",
      more: [{ k: "pad", i: "organ", o: -1, v: 0.45, at: 2 }, { k: "lead", i: "piano", o: 1, d: 0.12, v: 0.4, at: 0, up: 0, rev: true }] }),
    bilgewater: EPIC({ n: "Battle on Butcher's Bridge", bpm: 100, sc: "dorian", root: 50, prog: [0, 6, 3, 4], solo: "fiddle", so: 1, orn: "grace", hero: "brass", ostI: "accordion", ost: "0.2.1.2.", tex: SEA(0.3), ex: { kind: "bell", prob: 0.025 },
      mel: "0:1 2:1 4:2 7:2 4:2 | 6:2 4:2 2:2 4:2 | 6:1 8:1 10:2 8:2 6:2 | 8:2 6:2 5:4 | 3:1 5:1 7:2 10:2 9:2 | 7:2 5:2 3:4 | 4:2 6:2 8:2 9:2 | 7:6 r:2",
      more: [{ k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.7, at: 1, up: 1 }] }),
    bandle: EPIC({ n: "Small Heroes, Big Adventure", bpm: 108, sc: "major", root: 60, prog: [0, 3, 4, 5], solo: "clarinet", orn: "grace", ho: -1, to: 0, ostI: "pizz", ost: "0.1.2.1.", ex: { kind: "boing", prob: 0.04 },
      mel: "0:1 2:1 4:1 7:1 4:2 2:2 | 4:4 r:2 0:2 | 3:1 5:1 7:1 10:1 9:2 7:2 | 5:4 r:2 3:2 | 4:1 6:1 8:2 11:2 8:2 | 9:2 8:2 6:4 | 7:2 9:2 12:4 | 11:6 r:2",
      more: [{ k: "ost", i: "xylo", o: 1, p: "0.2.....", v: 0.4, at: 3 }, { k: "ost", i: "bassoon", o: -1, p: "0...2...", v: 0.5, at: 1, up: 2 }] }),
    ixtal: EPIC({ n: "Heart of the Jungle", bpm: 96, sc: "dorian", root: 52, prog: [0, 3, 6, 4], solo: "panflute", so: 1, ostI: "marimba", ost: "01.2.10.", drums: "x.xx..x.x.x..xx.", ex: { kind: "birds", prob: 0.05 },
      mel: "0:2 2:1 4:1 7:4 | 4:6 r:2 | 5:2 7:2 10:4 | 9:2 7:2 5:4 | 8:2 6:2 10:4 | 8:4 6:4 | 6:2 8:2 11:2 8:2 | 7:8",
      more: [{ k: "ost", i: "kalimba", o: 1, p: "0..2..1.", v: 0.35, at: 0, up: 1 }] }),
    void: EPIC({ n: "The Hunger Wakes", bpm: 66, sc: "octatonic", root: 48, prog: [0, 1, 4, 0], solo: "cello", orn: "bend", hero: "brass", ostI: "celesta", oo: 1, ost: "0...2...", breath: 4, ex: { kind: "glitch", prob: 0.04 },
      mel: "0:4 1:4 | 0:2 3:2 2:4 | 1:4 5:4 | 4:2 3:2 1:4 | 4:4 6:2 7:2 | 8:6 7:2 | 4:2 2:2 1:2 0:2 | 0:8",
      more: [{ k: "lead", i: "celesta", o: 1, d: 0.12, v: 0.5, at: 2, rev: true }, { k: "pad", i: "tuba", o: -1, v: 0.5, at: 3, voice: "power" }] }),
  };
  for (const [id, song] of Object.entries(CINEMATIC)) SONGS[id]?.unshift(song);
  // Riot's own music for each region, on YouTube (a search: the region's official themes)
  const OFFICIAL = (name) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`League of Legends ${name} theme official music`)}`;
  // Riot's own music for each region, from Riot's own uploads on YouTube (the League of Legends channels, its music
  // label's "League Of Legends - Topic"; each one checked to play when embedded): the region's theme where Riot made one, else the themes of its
  // champions. [video id, title]
  const RIOT = {
    hextech: [["WkhNPnByda8", "Viktor, the Herald of the Arcane"]],
    piltover: [["itK7gvvxxDs", "Caitlyn, the Sheriff of Piltover"], ["9x2Bt-BQSNI", "Mel, the Soul's Reflection"]],
    zaun: [["jDXCgs5SRfw", "Zeri, the Spark of Zaun"], ["3v7ZGvXmSUA", "Renata Glasc, the Chem-Baroness"]],
    noxus: [["5wi3_ILQIPE", "Welcome to Noxus"], ["HyRJSmTV1zc", "Whispers & Memories"]],
    demacia: [["8aluBPpzCHc", "Demacia Rising"], ["IAtPS0qc770", "Shyvana, the Half-Dragon"]],
    freljord: [["dngwUyqXXt8", "Ornn, the Fire below the Mountain"]],
    ionia: [["6FlWvjg95sc", "Yone, the Unforgotten"], ["xveLPYLJsU4", "Hwei, the Visionary"]],
    shurima: [["gSiHuLMJZyI", "Shurima (login theme)"], ["B_zRgxJ5TW8", "Shurima: Rise of the Ascended"], ["IXiLPnfPoHI", "Shurima: Descent into the Tomb"]],
    targon: [["NQIeAbFT4Kc", "Aphelios, the Weapon of the Faithful"]],
    shadowisles: [["TCQ9MEZL1Y4", "Viego, the Ruined King"]],
    bilgewater: [["xiCXFXIFqGA", "Nilah, the Joy Unbound"]],
    bandle: [["T1jXFSj4pTM", "Yuumi, the Magical Cat"]],
    ixtal: [["2CpCMaU-rpM", "Qiyana, Empress of the Elements"], ["UyLp9OBU54A", "Milio, the Gentle Flame"]],
    void: [["Ie2ia4kyRx4", "Bel'Veth, the Empress of the Void"]],
  };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
  const DYN = [0.78, 0.88, 1, 1.12];   // (each part a little louder as the song fills out)
  const SECTION = [2, 1.45, 1.12, 1];   // (and the conductor lifts the thin parts, so a quiet opening isn't lost)
  // Each song's opening, lifted by this many dB (measured: a sparse opening was up to 15 dB under the rest of its song,
  // so at a low volume the music seemed not to start at all): the first notes are heard at once, at most ~1.5 dB under.
  const OPEN_LIFT = {"Hextech Engines": 8, "Hexgate Lullaby": 2, "City of Progress": 1.5, "Chemtech Undercity": 13, "Might of the Empire": 10, "Petricite Vigil": 3.5, "Frostguard Hymn": 2.5, "Under the Ice": 2, "Sun Disc Rising": 6, "Dunes of the Ascended": 4, "Tomb of the Emperors": 0.5, "The Mountain's Ascent": 7.5, "Black Mist": 9.5, "The Harrowing": 6.5, "Serpent Isles at Night": 5.5, "Yordle Mischief": 1, "Toadstool Lullaby": 6, "Emerald Canopy": 3, "Elemental Rite": 4, "Hidden Temple": 2, "Hunger Below": 3.5, "The Watchers": 1};
  const secGain = (s, level) => (s.sec || SECTION)[level] * (level === 0 ? Math.pow(10, (OPEN_LIFT[s.n] || 0) / 20) : 1);
  // a written theme: "deg:len" notes (scale degrees, len in eighths) and "r:len" rests, bars split by | for reading
  const MEL = new Map();
  function parseMel(str) {
    let m = MEL.get(str);
    if (m) return m;
    m = { len: 0, at: new Map(), degs: [] };
    for (const tok of str.split(/[\s|]+/).filter(Boolean)) {
      const [d, l] = tok.split(":"), len = +l || 1;
      if (d !== "r") { m.at.set(m.len, [+d, len]); m.degs.push(+d); }
      m.len += len;
    }
    MEL.set(str, m);
    return m;
  }
  const noteOf = (song, deg, oct = 0) => {   // a scale degree (any octave) as MIDI
    const sc = SCALES[song.sc], n = sc.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n;
    return song.root + 12 * (o + oct) + sc[i];
  };
  // ---------------------------------------------------------------------------------- the symphonies
  // (2026-12-14) A symphony for each region, first in its list: one piece in ten movements built on two themes,
  // the region's own (its film cue's) and a second, lyrical one. Prelude: the place, and a far-off hint of the
  // theme. The theme, sung by one voice with a cello (or the region's own low voice) answering it underneath; then
  // the strings in octaves over the drums. The second theme in a new key, a descant floating over it. The
  // development, in another key: the theme broken into its first bars, called by the winds and answered by the
  // brass, then driven through every chord by the low brass while the strings throw the second theme's opening
  // back, and the storm gathers (a timpani roll, the band holds its breath). The reprise: everyone on the theme
  // at home, the horns in thirds and the violins' descant over it; then all of it lifted a key higher. The second
  // theme remembered by one voice, and a coda that slows to its last chord.
  // Each region's instruments: solo and solo2 (the two themes' voices), call and resp (the development's winds
  // and brass), hero (the reprise), low and high (the countermelody and the descant), ost (its own pattern).
  const arrange = (segs) => {   // [[theme, from bar, bars, to bar, degrees up]] -> one 8-bar theme, rests between
    const at = new Map();
    for (const [mel, from, n, to, up = 0] of segs) {
      const m = parseMel(mel);
      for (const [pos, [deg, len]] of m.at) {
        if (pos < from * 8 || pos >= (from + n) * 8) continue;
        const p0 = pos - from * 8 + to * 8;
        at.set(p0, [deg + up, Math.min(len, (to + n) * 8 - p0)]);
      }
    }
    const out = [];
    let pos = 0;
    for (const p0 of [...at.keys()].sort((a, b) => a - b)) {
      if (p0 > pos) out.push(`r:${p0 - pos}`);
      const [d, len] = at.get(p0);
      out.push(`${d}:${len}`);
      pos = p0 + len;
    }
    if (pos < 64) out.push(`r:${64 - pos}`);
    return out.join(" ");
  };
  // each symphony as loud as the region's other songs (measured: weighted level over four movements against its film cue's)
  const SYM_LVL = { hextech: 3.5, piltover: 3.1, zaun: 3.7, noxus: 2.2, demacia: 4, freljord: 2.9, ionia: 3.7, shurima: 3.3, targon: 3.6,
    shadowisles: 2.9, bilgewater: 3.2, bandle: 3.4, ixtal: 2.6, void: 3.5 };
  const SYM = (id, o) => {
    const A = CINEMATIC[id].parts.find((p) => p.k === "theme").mel, B = o.B, pr = o.prog, up = o.up ?? 2, sh = (k) => pr[k] - pr[0];
    const ctr = o.low || "cello", desc = o.high || "violin";
    return { n: o.n, lvl: SYM_LVL[id] ?? 3, bpm: o.bpm, steps: 8, sc: o.sc, root: o.root, prog: pr, bars: 2, verb: o.verb ?? 0.5,
      form: [0, 1, 2, 1, 2, 2, 3, 3, 1, 0], keys: [0, 0, 0, 5, -2, 1, 0, up, up, up], once: true, rit: true, big: true, breath: 2,
      tex: o.tex, ex: o.ex, sec: [1.6, 1.22, 1.06, 1.26], sym: true,
      mv: ["I. Prelude: first sight", "II. The theme, one voice", "III. The theme: the strings rise", "IV. The second theme",
        "V. Development: call and answer", "VI. Development: the storm gathers", "VII. Reprise: everyone", "VIII. Reprise, a key higher",
        "IX. The second theme, remembered", "X. Coda"],
      parts: [
        { k: "pad", i: o.pad || "strings", o: -1, v: 0.62, at: 0, voice: "full" },
        { k: "drone", i: "contrabass", o: -2, v: 0.7, in: [0, 1, 3, 8, 9] },
        { k: "ost", i: o.ostI || "harp", o: o.oo ?? 0, p: o.ost || "0123.21.", v: 0.45, in: [0, 1, 3, 8, 9] },
        { k: "perc", i: "taiko", m: 41, p: "x...............", v: 0.55, in: [0, 9] },
        { k: "theme", i: o.solo2, o: o.s2o ?? 1, mel: arrange([[A, 0, 2, 2, sh(1)], [A, 0, 2, 6, sh(3)]]), v: 0.7, in: [0] },
        // the theme, one voice, the low strings answering; then the strings in octaves
        { k: "theme", i: o.solo, o: o.so ?? 0, mel: A, v: 1, in: [1], orn: o.orn, op: 0.35 },
        { k: "counter", i: ctr, v: 0.55, in: [1, 2, 8] },
        { k: "theme", i: "strings", o: o.to ?? 1, dbl: true, mel: A, v: 0.85, in: [2] },
        { k: "ost", i: "trem", o: 0, p: o.drive || "01210121", v: 0.48, in: [2, 5, 6, 7], len: 0.8 },
        { k: "bass", i: "cello", o: -2, p: o.bass || "x.x.x.xx", v: 0.8, in: [2, 4, 5, 6, 7] },
        { k: "perc", i: "taiko", m: 45, p: o.drums || "x..x..x.x.x.x...", v: 0.9, in: [2, 5, 6, 7] },
        { k: "perc", i: "timp", tune: true, o: -2, p: "x...x...", v: 0.7, in: [2, 6, 7] },
        // the second theme, a descant over it
        { k: "theme", i: o.solo2, o: o.s2o ?? 1, mel: B, v: 0.95, in: [3, 8], orn: o.orn2, op: 0.3 },
        { k: "counter", i: desc, v: 0.42, above: true, in: [3] },
        { k: "pad", i: "oohs", o: 0, v: 0.45, in: [3, 5, 8] },
        // development: the winds call with the theme's opening, the brass answer
        { k: "theme", i: o.call || "clarinet", o: o.co ?? 1, mel: arrange([[A, 0, 2, 0], [A, 0, 2, 4, sh(2)]]), v: 0.9, in: [4], orn: "grace", op: 0.2 },
        { k: "theme", i: o.resp || "horn", o: 0, mel: arrange([[A, 2, 2, 2], [A, 2, 2, 6, pr[3] - pr[1]]]), v: 0.95, in: [4] },
        { k: "stab", i: "pizz", o: 0, p: "x...x.x.", v: 0.6, in: [4] },
        { k: "perc", i: "timp", tune: true, o: -2, p: "x.......x...x...", v: 0.65, in: [4, 5] },
        // ...the theme's head driven through every chord, the strings throwing the second theme back
        { k: "theme", i: o.hero || "horn", o: -1, mel: arrange([[A, 0, 2, 0], [A, 0, 2, 2, sh(1)], [A, 0, 2, 4, sh(2)], [A, 0, 2, 6, sh(3)]]), v: 1, in: [5] },
        { k: "theme", i: "strings2", o: 1, mel: arrange([[B, 0, 1, 1], [B, 0, 1, 3, sh(1)], [B, 0, 1, 5, sh(2)], [B, 0, 1, 7, sh(3)]]), v: 0.8, in: [5] },
        { k: "perc", i: "timp", tune: true, o: -2, p: "...............r", v: 0.75, in: [5] },
        { k: "perc", i: "tom", m: 50, p: "..............xx", v: 0.5, in: [5, 6, 7] },
        // the reprise: everyone on the theme, the horns in thirds, the violins' descant over it
        { k: "theme", i: o.hero || "horn", o: o.ho ?? 0, dbl: true, harm: -2, mel: A, v: 1.15, in: [6, 7] },
        { k: "theme", i: "strings2", o: (o.to ?? 1) + 1, mel: A, v: 0.6, in: [6, 7] },
        { k: "counter", i: desc, v: 0.5, above: true, in: [6, 7] },
        { k: "pad", i: "choir", o: 0, v: 0.72, in: [6, 7], voice: "full" },
        { k: "pad", i: "brass", o: -1, v: 0.4, in: [6, 7], voice: "power" },
        { k: "stab", i: "brass", o: 0, p: o.stab || "x.....x.", v: 0.5, in: [6, 7] },
        { k: "perc", i: "taiko", m: 38, p: o.boom || "x.......x.....x.", v: 1.05, in: [6, 7] },
        { k: "impact", i: "brass", o: 0, v: 0.95, at: 2 },
        { k: "impact", i: "taiko", m: 36, v: 1.25, at: 2 },
        // the coda: the theme's first and last bars, slowing to the end
        { k: "theme", i: o.solo, o: o.so ?? 0, mel: arrange([[A, 0, 2, 0], [A, 6, 2, 6]]), v: 0.85, in: [9], orn: o.orn, op: 0.3 },
        { k: "perc", i: "tubular", tune: true, o: 0, p: "x...............................", v: 0.35, in: [9] },
        ...(o.more || []),
      ] };
  };
  const SYMPHONY = {
    hextech: SYM("hextech", { n: "Symphony of the Arcane", bpm: 84, sc: "minor", root: 50, prog: [0, 5, 2, 6], up: 1, solo: "cello", orn: "bend", solo2: "flute", orn2: "trill",
      call: "clarinet", resp: "horn", low: "viola", high: "violin", ostI: "celesta", oo: 1, ex: { kind: "spark", prob: 0.04 },
      B: "4:6 3:2 | 2:4 4:4 | 5:6 4:2 | 2:8 | 4:4 6:2 5:2 | 4:6 r:2 | 3:4 1:2 3:2 | 1:8" }),
    piltover: SYM("piltover", { n: "Symphony of Brass and Crystal", bpm: 92, sc: "major", root: 55, prog: [0, 4, 5, 3], solo: "trumpet", solo2: "oboe", orn2: "turn",
      call: "clarinet", resp: "trumpet", hero: "brass", low: "bassoon", high: "flute", ostI: "pizz", ost: "0.1.2.1.", ex: { kind: "ratchet", prob: 0.012 },
      B: "2:4 4:4 | 7:6 4:2 | 6:4 8:4 | 8:6 6:2 | 7:4 5:2 4:2 | 2:6 r:2 | 3:4 5:2 7:2 | 7:8",
      more: [{ k: "stab", i: "harpsi", o: 0, p: "..x...x.", v: 0.4, in: [1, 4] }] }),
    zaun: SYM("zaun", { n: "Symphony of the Undercity", lvl: 0.5, bpm: 88, sc: "phrygian", root: 52, prog: [0, 1, 0, 6], up: 1, solo: "cello", orn: "bend", solo2: "tenorsax", orn2: "bend",
      call: "mtrumpet", resp: "trombone", hero: "trombone", low: "cello", high: "violin", ostI: "ebass", oo: -1, ost: "0.00.0.0", ex: { kind: "drip", prob: 0.05 },
      B: "0:6 2:2 | 4:4 2:4 | 3:6 1:2 | 5:8 | 4:4 2:2 0:2 | 2:6 r:2 | 1:4 3:2 1:2 | 6:8",
      more: [{ k: "stab", i: "distgtr", o: -1, p: "x..x..x.", v: 0.45, in: [5, 6, 7], voice: "power" }, { k: "perc", i: "agogo", m: 55, p: "......x.", v: 0.4, in: [2, 4, 5, 6, 7] }] }),
    noxus: SYM("noxus", { n: "Symphony of Conquest", lvl: 0.5, bpm: 78, sc: "harmonic", root: 48, prog: [0, 5, 4, 0], up: 1, solo: "trombone", solo2: "cello", s2o: 0, orn2: "bend",
      call: "horn", co: 0, resp: "trombone", hero: "brass", low: "trombone", high: "violin", ostI: "trem", ost: "0.0.00.0",
      drums: "X..x..x.X.x.x.x.", stab: "x..x..x.", boom: "X...x...X...x.x.",
      B: "4:4 2:4 | 0:6 r:2 | 2:4 0:2 2:2 | 5:8 | 6:4 4:4 | 1:6 r:2 | 2:4 4:2 2:2 | 0:8",
      more: [{ k: "perc", i: "taiko", m: 38, p: "x...x...x...x.x.", v: 0.95, in: [1, 4] }, { k: "pad", i: "tuba", o: -1, v: 0.5, in: [5, 6, 7], voice: "power" }] }),
    demacia: SYM("demacia", { n: "Symphony of Valor", bpm: 88, sc: "major", root: 53, prog: [0, 3, 0, 4], solo: "horn", solo2: "oboe", orn2: "turn",
      call: "flute", resp: "trumpet", hero: "trumpet", low: "horn", high: "violin", ex: { kind: "fanfare", prob: 0.025 },
      B: "4:4 2:2 3:2 | 2:8 | 3:4 5:4 | 7:6 5:2 | 4:4 2:2 4:2 | 7:8 | 6:4 4:2 6:2 | 8:8",
      more: [{ k: "pad", i: "organ", o: -1, v: 0.32, in: [6, 7, 9] }] }),
    freljord: SYM("freljord", { n: "Symphony of the Frozen North", bpm: 72, sc: "minor", root: 50, prog: [0, 6, 5, 4], up: 1, solo: "cello", orn: "bend", solo2: "fiddle", orn2: "grace",
      call: "englishhorn", resp: "horn", low: "cello", high: "violin", tex: WIND(0.28), ex: { kind: "ice", prob: 0.05 },
      B: "2:6 4:2 | 4:4 2:4 | 3:6 1:2 | 1:8 | 0:4 2:2 0:2 | 2:6 r:2 | 1:4 -1:2 1:2 | 1:8" }),
    ionia: SYM("ionia", { n: "Symphony of the First Lands", bpm: 80, sc: "insen", root: 52, prog: [0, 3, 2, 0], solo: "shaku", so: 1, orn: "bend", solo2: "flute", orn2: "bend",
      call: "shaku", resp: "koto", low: "viola", high: "flute", ostI: "koto", ost: "0.2.1.3.", ex: { kind: "chime", prob: 0.04 },
      B: "2:6 1:2 | 0:8 | 3:4 2:4 | 0:6 r:2 | 4:4 2:2 1:2 | 2:8 | 0:4 2:2 4:2 | 5:8",
      more: [{ k: "ost", i: "shamisen", o: 0, p: "0.0.1...", v: 0.38, in: [4, 6, 7] }] }),
    shurima: SYM("shurima", { n: "Symphony of the Sun", bpm: 84, sc: "hijaz", root: 50, prog: [0, 1, 0, 6], up: 1, solo: "shanai", so: 1, orn: "turn", solo2: "cello", s2o: 0, orn2: "bend",
      call: "oboe", resp: "brass", hero: "brass", low: "cello", high: "oboe", ostI: "sitar", ost: "0.0.1.2.", tex: WIND(0.22),
      B: "4:4 2:2 3:2 | 2:6 1:2 | 1:4 3:4 | 5:6 4:2 | 4:4 2:2 1:2 | 0:8 | 1:4 3:2 1:2 | 6:8",
      more: [{ k: "perc", i: "tom", m: 45, p: "x.xx.x.x", v: 0.45, in: [1, 2, 4] }] }),
    targon: SYM("targon", { n: "Symphony of the Stars", bpm: 70, sc: "lydian", root: 50, prog: [0, 1, 5, 4], solo: "flute", so: 1, solo2: "oohs", s2o: 0,
      call: "oboe", resp: "horn", low: "viola", high: "violin", ostI: "harp", ost: "01231321", ex: { kind: "shooting", prob: 0.035 },
      B: "7:6 6:2 | 4:8 | 5:4 3:4 | 1:8 | 2:4 5:2 4:2 | 7:6 r:2 | 6:4 4:2 3:2 | 1:8",
      more: [{ k: "ost", i: "tubular", o: 0, p: "0...............", v: 0.4, in: [0, 3, 8] }] }),
    shadowisles: SYM("shadowisles", { n: "Symphony of the Ruined Isles", bpm: 70, sc: "harmonic", root: 49, prog: [0, 5, 3, 4], up: 1, solo: "violin", so: 1, orn: "bend", solo2: "cello", s2o: 0, orn2: "bend",
      call: "englishhorn", resp: "trombone", hero: "trombone", low: "cello", high: "violin", ostI: "musicbox", oo: 1, ex: { kind: "toll", every: 8 },
      B: "2:4 2:2 1:2 | 4:8 | 5:4 2:2 1:2 | 0:8 | 3:4 5:2 3:2 | 0:6 r:2 | 1:4 -1:2 1:2 | 4:8",
      more: [{ k: "pad", i: "organ", o: -1, v: 0.4, in: [5, 6, 7] }, { k: "ost", i: "piano", o: 1, p: "0.......3.......", v: 0.4, in: [0, 9], rev: true }] }),
    bilgewater: SYM("bilgewater", { n: "Symphony of the Serpent Sea", bpm: 96, sc: "dorian", root: 50, prog: [0, 6, 3, 4], solo: "fiddle", so: 1, orn: "grace", solo2: "accordion", s2o: 0,
      call: "whistle", co: 0, resp: "brass", hero: "brass", low: "cello", high: "fiddle", ostI: "accordion", ost: "0.2.1.2.", tex: SEA(0.28), ex: { kind: "bell", prob: 0.02 },
      B: "4:3 2:1 0:4 | 2:8 | 3:3 1:1 -1:4 | 1:8 | 3:3 5:1 7:4 | 5:8 | 6:3 4:1 1:4 | 4:8",
      more: [{ k: "bass", i: "upright", o: -2, p: "x...o...", v: 0.65, in: [1, 3, 8] }] }),
    bandle: SYM("bandle", { n: "Symphony of Small Wonders", bpm: 104, sc: "major", root: 60, prog: [0, 3, 4, 5], solo: "clarinet", orn: "grace", solo2: "bassoon", s2o: -1, orn2: "grace",
      call: "oboe", resp: "mtrumpet", ho: -1, to: 0, low: "bassoon", high: "piccolo", ostI: "pizz", ost: "0.1.2.1.", ex: { kind: "boing", prob: 0.035 },
      B: "2:2 4:2 7:4 | 4:6 r:2 | 5:2 3:2 0:4 | 3:6 r:2 | 4:2 6:2 8:4 | 6:6 r:2 | 7:2 5:2 2:4 | 0:6 r:2",
      more: [{ k: "ost", i: "xylo", o: 1, p: "0.2.....", v: 0.38, in: [4, 6, 7] }] }),
    ixtal: SYM("ixtal", { n: "Symphony of the Jungle", bpm: 92, sc: "dorian", root: 52, prog: [0, 3, 6, 4], solo: "panflute", so: 1, solo2: "ocarina",
      call: "flute", resp: "horn", low: "viola", high: "ocarina", ostI: "marimba", ost: "01.2.10.", drums: "x.xx..x.x.x..xx.", ex: { kind: "birds", prob: 0.05 },
      B: "4:6 2:2 | 0:8 | 5:4 3:2 5:2 | 7:8 | 6:4 8:2 6:2 | 3:6 r:2 | 4:4 6:2 4:2 | 1:8",
      more: [{ k: "ost", i: "kalimba", o: 1, p: "0..2..1.", v: 0.33, in: [0, 3, 9] }] }),
    void: SYM("void", { n: "Symphony of the Abyss", lvl: 2, bpm: 64, sc: "octatonic", root: 48, prog: [0, 1, 4, 0], up: 1, solo: "cello", orn: "bend", solo2: "oohs", s2o: 0,
      call: "celesta", resp: "trombone", hero: "brass", low: "cello", high: "violin", ostI: "celesta", oo: 1, ost: "0...2...", ex: { kind: "glitch", prob: 0.035 },
      B: "2:8 | 4:6 2:2 | 3:4 1:4 | 5:8 | 4:6 6:2 | 0:8 | 2:4 4:2 2:2 | 0:8",
      more: [{ k: "pad", i: "tuba", o: -1, v: 0.45, in: [5, 6, 7], voice: "power" }] }),
  };
  // more life in every song: a countermelody under the tune (and over it at the climax) in each region's own voice
  const CTR = { hextech: ["viola", "violin"], piltover: ["bassoon", "flute"], zaun: ["cello", "violin"], noxus: ["trombone", "violin"],
    demacia: ["horn", "violin"], freljord: ["cello", "violin"], ionia: ["viola", "flute"], shurima: ["cello", "oboe"], targon: ["viola", "violin"],
    shadowisles: ["cello", "violin"], bilgewater: ["cello", "fiddle"], bandle: ["bassoon", "flute"], ixtal: ["viola", "ocarina"], void: ["cello", "violin"] };
  for (const [id, list] of Object.entries(SONGS)) {
    const [low, high] = CTR[id] || CTR.hextech;
    for (const song of list) {
      if (song.parts.some((p) => p.k === "counter")) continue;
      if (song.parts.some((p) => p.k === "theme")) {   // the film cues: answered under the solo voice, a descant at the reveal, the horns in thirds
        song.parts.push({ k: "counter", i: low, v: 0.5, at: 1, up: 2 }, { k: "counter", i: high, v: 0.42, above: true, at: 3 });
        for (const p of song.parts) if (p.k === "theme" && p.at === 3 && p.dbl) p.harm = -2;
      } else if (song.parts.some((p) => p.k === "lead")) {
        song.parts.push({ k: "counter", i: low, v: 0.42, at: 2 });
      }
    }
  }
  for (const [id, song] of Object.entries(SYMPHONY)) SONGS[id]?.unshift(song);

  // ------------------------------------------------------------------------------------- the samples
  // Decoded once and shared by every audio context (an AudioBuffer isn't tied to one).
  const NOTE_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const noteName = (m) => `${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}`;
  const BANK = new Map();   // soundfont instrument -> Map(midi -> AudioBuffer | Promise | null: failed, asked again later)
  const TRIES = new Map();
  let decoder = null;
  const getDecoder = () => decoder || (decoder = new OfflineAudioContext(1, 1, 44100));
  let failures = 0, misses = 0;
  const queue = [];
  let active = 0;
  function pump() {
    while (active < 8 && queue.length) {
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
        } catch (e) {   // (asked for again a little later, up to 4 times; silent meanwhile)
          failures++;
          const k = `${file}/${m}`, n = (TRIES.get(k) || 0) + 1;
          TRIES.set(k, n);
          notes.set(m, null);
          if (n < 4) setTimeout(() => { if (notes.get(m) === null) notes.delete(m); }, 3000 * n);
          res(null);
        }
      });
      pump();
    });
    notes.set(m, p);
    return p;
  }
  const loadedKeys = (file) => [...(BANK.get(file) || [])].filter(([, b]) => b instanceof AudioBuffer).map(([k]) => k);
  // every note a song can ask of its instruments: each part's notes in the song's scale over the part's range,
  // its instrument's own recordings of exactly those notes
  function songNotes(song) {
    if (song.keys && !song._key) {   // (a song that changes key: every key it plays in)
      const all = new Map();
      for (const k of new Set(song.keys)) {
        for (const [f, m] of songNotes({ ...song, root: song.root + k, _key: true })) {
          if (!all.has(f)) all.set(f, new Set());
          all.get(f).add(m);
        }
      }
      return [...all].flatMap(([f, set]) => [...set].map((m) => [f, m]));
    }
    const out = new Map();
    const add = (alias, m) => {
      const inst = INST[alias];
      if (!inst) return;
      m = Math.max(21, Math.min(108, fold(alias, Math.round(m))));
      if (!out.has(inst[0])) out.set(inst[0], new Set());
      out.get(inst[0]).add(m);
    };
    const degs = (alias, lo, hi, oct) => { for (let d = lo; d <= hi; d++) add(alias, noteOf(song, d, oct)); };
    for (const p of song.parts) {
      const o = p.o || 0;
      switch (p.k) {
        case "lead": degs(p.i, -4, 18, o); break;
        case "theme": for (const d of parseMel(p.mel).degs) { add(p.i, noteOf(song, d, o)); if (p.dbl) add(p.i, noteOf(song, d, o - 1)); if (p.harm) add(p.i, noteOf(song, d + p.harm, o)); } break;
        case "counter": degs(p.i, -8, 26, 0); break;
        case "pad": degs(p.i, 0, 14, o); break;
        case "drone": add(p.i, noteOf(song, 0, o)); add(p.i, noteOf(song, 4, o)); break;
        case "bass": degs(p.i, 0, 10, o); if (p.p.includes("8")) degs(p.i, 0, 10, o + 1); break;
        case "ost": degs(p.i, 0, 15, o); break;
        case "stab": degs(p.i, 0, 13, o); break;
        case "perc": if (p.tune) degs(p.i, 0, 6, o); else { add(p.i, p.m - 1); add(p.i, p.m); add(p.i, p.m + 1); } break;
        case "impact": if (p.m) add(p.i, p.m); else degs(p.i, 0, 13, o); break;
        default: break;
      }
    }
    if (song.big || song.parts.some((p) => p.k === "impact")) add("revcym", 60);
    if (song.tex) for (const m of song.tex.m) add(song.tex.i, m);
    switch (song.ex?.kind) {
      case "spark": degs("celesta", 0, 13, 2); break;
      case "ice": case "chime": degs("glock", 0, 13, 2); break;
      case "shooting": degs("harp", 7, 22, 0); break;
      case "boing": degs("xylo", 0, 10, 1); break;
      case "drip": degs("kalimba", 7, 12, 1); break;
      case "toll": add("tubular", noteOf(song, 0, 0)); break;
      case "glitch": degs("celesta", 0, 8, 1); break;
      case "fanfare": degs("trumpet", 0, 10, 1); break;
      case "ratchet": add("woodblock", 79); add("woodblock", 80); add("woodblock", 81); break;
      case "bell": add("tubular", 72); add("tubular", 67); break;
      case "birds": for (const m of [72, 76, 80, 84]) add("birds", m); break;
      default: break;
    }
    return [...out].flatMap(([f, set]) => [...set].map((m) => [f, m]));
  }
  function loadSong(song) {
    return Promise.all(songNotes(song).map(([f, m]) => loadNote(f, m)));
  }
  const PEAK = new WeakMap();   // where a recording is loudest (seconds in)
  function peakOf(buf) {
    let p = PEAK.get(buf);
    if (p !== undefined) return p;
    const d = buf.getChannelData(0), w = Math.max(1, Math.floor(buf.sampleRate * 0.03));
    let best = -1;
    p = 0;
    for (let i = 0; i + w <= d.length; i += w) { let e = 0; for (let k = i; k < i + w; k += 4) e += d[k] * d[k]; if (e > best) { best = e; p = i / buf.sampleRate; } }
    PEAK.set(buf, p);
    return p;
  }
  const REV = new WeakMap();   // a recording played backwards (a reversed piano or cymbal swelling into the beat)
  function reversed(buf) {
    let r = REV.get(buf);
    if (r) return r;
    r = new AudioBuffer({ length: buf.length, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
    for (let c = 0; c < buf.numberOfChannels; c++) r.getChannelData(c).set(buf.getChannelData(c).slice().reverse());
    REV.set(buf, r);
    return r;
  }
  // the hall: a stereo impulse response made here (no download): the first reflections off the walls, then a
  // dense tail dying away over about 2.6 seconds, darker as it goes (the air takes the highs first)
  function hall(ctx, sec = 3.4, rt60 = 2.6) {
    const sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr), pre = Math.floor(sr * 0.022);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let k = 0; k < 14; k++) {
        const at = pre + Math.floor(sr * rnd(0.004, 0.09));
        d[at] += (Math.random() < 0.5 ? -1 : 1) * rnd(0.25, 0.7) * (1 - k / 20);
      }
      let lp = 0;
      for (let i = pre; i < n; i++) {
        const tt = (i - pre) / sr;
        lp += (Math.random() * 2 - 1 - lp) * (0.85 - 0.7 * Math.min(1, tt / 2.4));
        d[i] += lp * Math.exp(-6.9 * tt / rt60) * Math.min(1, tt / 0.06) * 0.5;
      }
    }
    return b;
  }
  const GAIN = 0.6;

  // ------------------------------------------------------------------------------------- the player
  // One Player per audio context: it schedules a song's notes a little ahead of time (realtime: a timer asks
  // every 100 ms for the next second, 2.5 s in a background tab; a test render asks once for the whole length).
  class Player {
    constructor(ctx, out) {
      this.ctx = ctx;
      this.out = out;
      this.live = !("startRendering" in ctx);   // (not a test render)
      this.verb = ctx.createConvolver();
      this.verb.buffer = hall(ctx);
      this.verb.connect(out);
      this.rr = new Map();   // (a note played again soon: another recording of it, so it isn't the same each time)
      this.cur = null;
      this.onEnd = null;
    }
    // -- a song: its own bus (crossfaded), the conductor's balance, and where it is in its music
    start(song, at, from = 0) {
      const ctx = this.ctx;
      at = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      if (this.cur) this.stopSong(this.cur, at);
      const fade = ctx.createGain(), bus = ctx.createGain(), send = ctx.createGain();
      fade.gain.setValueAtTime(0, at);
      fade.gain.linearRampToValueAtTime(Math.pow(10, (song.lvl || 0) / 20), at + 0.6);   // (every song as loud as the others; heard at once)
      const phraseLen = song.prog.length * song.bars * song.steps;
      bus.gain.value = secGain(song, song.form[Math.floor(from / phraseLen) % song.form.length]);
      send.gain.value = song.verb;
      bus.connect(fade);
      fade.connect(this.out);
      fade.connect(send);
      send.connect(this.verb);
      const r = { song, bus, fade, send, t: at + 0.05, step: from, state: [], mel: null };
      r.stepDur = r.baseDur = 60 / song.bpm / 2;   // (a step is an eighth note)
      r.phraseLen = song.prog.length * song.bars * song.steps;
      r.shift = song.keys ? song.keys[Math.floor(from / phraseLen) % song.form.length] || 0 : 0;   // (the key it's in now, in semitones)
      const once = r.phraseLen * song.form.length;
      r.endStep = once * (song.once || once * r.stepDur >= 150 ? 1 : 2);   // (then the next song: about 2-5 minutes each; a symphony once)
      for (let i = 0; i < song.parts.length; i++) r.state.push({ motif: null, plays: 0, last: 2 + Math.floor(Math.random() * 3), end: 0 });
      this.cur = r;
      return r;
    }
    stopSong(r, at, fade = 2.2) {
      const g = r.fade.gain;
      g.cancelScheduledValues(at);
      g.setValueAtTime(Math.max(g.value, 0.0001), at);
      g.exponentialRampToValueAtTime(0.0001, at + fade);
      if (this.live) setTimeout(() => { r.fade.disconnect(); r.send.disconnect(); }, (at - this.ctx.currentTime + 4) * 1000);
      if (this.cur === r) this.cur = null;
    }
    schedule(until) {
      const r = this.cur;
      if (!r) return;
      const now = this.ctx.currentTime;
      if (r.t < now) r.t = now + 0.05;   // (back from a pause: carry on from here, not with the notes it missed)
      while (r.t < until && this.cur === r) {
        if (r.step >= r.endStep && this.onEnd) { this.onEnd(r.t); return; }
        if (r.song.rit) {   // (the end slows down over its last two bars, as a conductor holds it back)
          const left = r.endStep - r.step, span = r.song.steps * 2;
          r.stepDur = r.baseDur * (left <= span ? 1 + 0.9 * Math.pow(1 - left / span, 2) : 1);
        }
        this.step(r, r.step, r.t);
        r.t += r.stepDur;
        r.step++;
      }
    }
    pos(r) {   // for the panel: [seconds heard so far, the song's length]
      const heard = r.step - Math.max(0, (r.t - this.ctx.currentTime) / r.stepDur);
      return [Math.max(0, heard) * r.stepDur, r.endStep * r.stepDur];
    }
    where(r) {   // for the panel: which part of the song (0 quiet .. 3 everything)
      const ph = Math.floor(r.step / r.phraseLen);
      return r.song.form[ph % r.song.form.length];
    }
    movement(r) {   // a symphony's movement now (for the panel)
      return Math.floor(r.step / r.phraseLen) % r.song.form.length;
    }
    // which parts play in this phrase: a symphony's parts name their movements (in), the others the song's level
    plays(p, ph, level) {
      return p.in ? p.in.includes(ph) : level >= (p.at || 0) && level <= (p.up ?? 9);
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
    // how its player ornaments a note (sometimes): a slide up into it, a grace note, a trill or a turn
    orn(r, part, deg, dur) {
      if (!part.orn || dur < 0.25 || Math.random() > (part.op ?? 0.3)) return null;
      const s = r.song, here = noteOf(s, deg), up = noteOf(s, deg + 1) - here, down = here - noteOf(s, deg - 1);
      return { kind: part.orn, up, down, by: Math.min(2, Math.max(1, down)) };
    }
    lead(r, part, st, step, t, local, vol) {
      const s = r.song, len = s.steps * 2, pos = step % len, inPh = step % r.phraseLen;
      const arc = 0.9 + 0.2 * Math.sin(Math.PI * inPh / r.phraseLen);   // (a phrase rises and falls)
      if (inPh >= r.phraseLen - s.steps) {   // the phrase's last bar: one long note on the chord (a cadence)
        if (inPh === r.phraseLen - s.steps) {
          const deg = local + (Math.abs(st.last - local - 4) < Math.abs(st.last - local) ? 4 : 0) + (st.last > local + 6 ? 7 : 0);
          const dur = s.steps * r.stepDur * 0.95;
          st.last = deg;
          this.voice(r, part, deg, t, dur, vol * 1.02, { legato: part.long && t - st.end < 0.08, orn: this.orn(r, part, deg, dur) });
          st.end = t + dur;
          return { deg, t, dur };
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
      const chord = this.chordTones(local), n = SCALES[s.sc].length;
      const strong = pos % (s.steps === 6 ? 3 : 4) === 0;
      if (strong && !chord.some((c) => ((c - deg) % n + n) % n === 0)) deg += pick([-1, 1]);   // (a chord tone on the beat)
      st.last = deg;
      let next = pos + 1;
      while (next < len && st.motif[next] === null && next - pos < (part.long ? 6 : 3)) next++;
      const dur = (next - pos) * r.stepDur * (part.long ? 1.04 : 0.9);   // (held ones join the next: legato)
      this.voice(r, part, deg, t, dur, vol * arc * (strong ? 1.06 : 1) * rnd(0.88, 1.06),
        { legato: part.long && t - st.end < 0.08, orn: this.orn(r, part, deg, dur) });
      st.end = t + dur;
      return { deg, t, dur };
    }
    // the region's own written theme: a solo voice first, then the strings in octaves, then the horns and everyone
    theme(r, part, st, step, t, vol) {
      const mel = parseMel(part.mel), n = mel.at.get(step % mel.len);
      if (!n) return;
      const [deg, len] = n, dur = len * r.stepDur * 1.03, inPh = step % r.phraseLen;
      const arc = 0.92 + 0.16 * Math.sin(Math.PI * inPh / r.phraseLen);
      const o = { legato: t - st.end < 0.08, orn: this.orn(r, part, deg, dur) };
      this.voice(r, part, deg, t, dur, vol * arc * (len >= 4 ? 1.06 : 1), o);
      if (part.dbl) this.sound(r, part, noteOf(r.song, deg, (part.o || 0) - 1), t + 0.01, dur, vol * 0.75, { legato: o.legato });
      if (part.harm) this.sound(r, part, noteOf(r.song, deg + part.harm, part.o || 0), t + 0.012, dur, vol * 0.62, { legato: o.legato, spread: 0.18 });   // (a second player a third under)
      st.end = t + dur;
      return { deg, t, dur };
    }
    // A countermelody: a second line against the tune. While the tune holds a long note it moves (a third to a sixth
    // under it, or over it for a descant), the other way from where the tune last went, on a chord note at each beat
    // and never a step from the tune; when the tune rests, it answers with the tune's last notes a third away; while
    // the tune runs, it holds a chord note under it.
    counter(r, part, st, step, t, local) {
      const m = r.mel, s = r.song, n = SCALES[s.sc].length, dur1 = r.stepDur;
      if (!m || t < (st.busy || 0) - 0.02) return;
      const since = (t - m.t) / dur1, left = (m.t + m.dur - t) / dur1, pos = step % s.steps;
      const strong = pos % (s.steps === 6 ? 3 : 4) === 0, chord = this.chordTones(local);
      const isChord = (d) => chord.some((c) => (((c - d) % n) + n) % n === 0);
      const clash = (d) => { const x = (((d - m.abs) % n) + n) % n; return x === 1 || x === n - 1 || x === 0; };
      const sign = part.above ? 1 : -1;
      const play = (deg, len, v) => {
        const d = len * dur1;
        this.sound(r, part, noteOf(s, deg, 0), t + rnd(0, 0.012), d * 1.02, v * (part.v ?? 0.5) * DYN[2], { legato: t - (st.busy || 0) < 0.08 });
        st.last = deg;
        st.busy = t + d;
      };
      if (since >= 0.9 && left >= 1.5) {   // the tune holds: move
        const dir = m.dir ? -Math.sign(m.dir) : (st.dir || sign);
        st.dir = dir;
        let deg = st.last ?? m.abs + sign * 3;
        if (Math.abs(deg - (m.abs + sign * 3)) > 3) deg = m.abs + sign * 3;   // (stay near: a third to a sixth away)
        deg += dir;
        if (strong && !isChord(deg)) deg += isChord(deg + dir) ? dir : -dir;
        if (clash(deg)) deg += sign;
        play(deg, Math.min(left - 0.5, strong ? 2 : 1), strong ? 1 : 0.85);
        return;
      }
      if (t > m.t + m.dur + dur1 * 0.5) {   // the tune rests: answer it
        if (!st.echo && m.hist.length && st.echoed !== m.t) { st.echo = m.hist.slice(-3).map((d) => d + sign * 2); st.echoed = m.t; }
        const d = st.echo?.shift();
        if (d !== undefined) play(d, st.echo.length ? 1 : 2, 0.9);
        if (st.echo && !st.echo.length) st.echo = null;
        return;
      }
      if (pos === 0 && step % (s.steps * s.bars) === 0) {   // the tune runs: a held chord note under (or over) it
        let deg = m.abs + sign * 3;
        for (let k = 0; k < 4 && (!isChord(deg) || clash(deg)); k++) deg += sign;
        play(deg, Math.min(s.steps * s.bars * 0.9, 6), 0.7);
      }
    }
    voice(r, part, deg, t, dur, vol, o) {
      this.sound(r, part, noteOf(r.song, deg, part.o || 0), t, dur, vol, o);
    }
    step(r, step, t) {
      const s = r.song, pos = step % s.steps, bar = Math.floor(step / s.steps);
      const ph = Math.floor(step / r.phraseLen), inPh = step % r.phraseLen;
      const level = s.form[ph % s.form.length], next = s.form[(ph + 1) % s.form.length], prev = ph ? s.form[(ph - 1) % s.form.length] : -1;
      const local = this.chordAt(r, step), newChord = pos === 0 && bar % s.bars === 0;
      const hum = () => t + rnd(0, 0.014);   // (a little human timing)
      const dyn = DYN[level];
      const L = s.form.length, phI = ph % L;
      const keyUp = !!s.keys && inPh === 0 && ph > 0 && (s.keys[phI] || 0) > (s.keys[(ph - 1) % L] || 0);
      if (s.keys && inPh === 0) r.shift = s.keys[phI] || 0;   // (a new key for this movement)
      if (inPh === 0 && step) {   // a new section: the conductor's balance follows it over a bar
        const g = r.bus.gain;
        if (s.big && level === 3 && prev < 3) g.setValueAtTime(secGain(s, level), t);   // (the climax lands all at once)
        else {
          g.setValueAtTime(secGain(s, prev), t);
          g.linearRampToValueAtTime(secGain(s, level), t + s.steps * r.stepDur);
        }
      }
      // a held breath before the climax: the band stops dead for a beat (the hall rings on, the cymbal swells), then hits
      const held = s.breath ?? 2;
      if (s.big && held && next === 3 && level < 3 && inPh >= r.phraseLen - held) {
        if (inPh === r.phraseLen - held) {
          const g = r.bus.gain;
          g.setValueAtTime(secGain(s, level), t);
          g.linearRampToValueAtTime(secGain(s, level) * 0.06, t + Math.min(0.12, r.stepDur * 0.5));
        }
        return;
      }
      const melIdx = s.parts.findIndex((p) => (p.k === "theme" || p.k === "lead") && this.plays(p, phI, level));
      s.parts.forEach((p, idx) => {
        if (!this.plays(p, phI, level)) return;
        const v = (p.v ?? 1) * dyn;
        switch (p.k) {
          case "pad": {   // held chords, each voice in its own place, swelling
            if (!newChord) return;
            const len = s.bars * s.steps * r.stepDur;
            const tones = p.voice === "power" ? [local, local + 4, local + 7] : p.voice === "full" ? this.chordTones(local).slice(0, 4) : this.chordTones(local).slice(0, 3);
            tones.forEach((d, i) => this.voice(r, p, d, t + i * rnd(0, 0.02), len + 0.4, v * 0.55 * rnd(0.92, 1.05), { spread: (i - (tones.length - 1) / 2) * 0.22 }));
            return;
          }
          case "drone": {   // the key's root and fifth, held the whole phrase
            if (inPh !== 0 && step !== 0) return;
            const len = (r.phraseLen - inPh) * r.stepDur + 0.6;
            this.voice(r, p, 0, t, len, v * 0.5, { spread: -0.12 });
            this.voice(r, p, 4, t + 0.03, len, v * 0.42, { spread: 0.12 });
            return;
          }
          case "bass": {
            const ch = p.p[pos % p.p.length];
            if (!ch || ch === "." || ch === "-") return;
            const rest = p.p.slice(pos + 1).search(/[xo38.]/);   // (held through the dashes after it)
            const n = rest < 0 ? s.steps - pos : 1 + rest;
            const deg = ch === "o" ? local + 4 : ch === "3" ? local + 2 : local;
            this.sound(r, p, noteOf(s, deg, (p.o || 0) + (ch === "8" ? 1 : 0)), hum(), n * r.stepDur, v * (pos === 0 ? 1.05 : 0.95) * rnd(0.9, 1.05));
            return;
          }
          case "ost": {
            const ch = p.p[step % p.p.length];
            if (ch === undefined || ch === "." || ch === "-") return;
            this.voice(r, p, this.chordTones(local)[+ch] ?? local, hum(), r.stepDur * (p.len || 1.6), v * 0.7 * (pos === 0 ? 1.08 : 1) * rnd(0.86, 1.04));
            return;
          }
          case "stab": {
            if (p.p[pos % p.p.length] !== "x") return;
            const tones = p.voice === "power" ? [local, local + 4, local + 7] : this.chordTones(local).slice(0, 3);
            tones.forEach((d, i) => this.voice(r, p, d, hum(), r.stepDur * 1.2, v * 0.5 * rnd(0.9, 1.05), { spread: (i - 1) * 0.15 }));
            return;
          }
          case "lead": case "theme": {
            const got = p.k === "lead" ? this.lead(r, p, r.state[idx], step, hum(), local, v) : this.theme(r, p, r.state[idx], step, hum(), v);
            if (got && idx === melIdx) {   // (the tune: what the countermelody follows)
              const abs = got.deg + SCALES[s.sc].length * (p.o || 0), prev = r.mel;
              const hist = prev && got.t - (prev.t + prev.dur) < 4 * r.stepDur ? prev.hist.concat(abs).slice(-4) : [abs];
              r.mel = { abs, t: got.t, dur: got.dur, dir: prev ? Math.sign(abs - prev.abs) : 0, hist };
            }
            return;
          }
          case "counter": return;   // (after the tune: below)
          case "perc": {
            const ch = p.p[step % p.p.length];
            if (ch !== "x" && ch !== "X" && ch !== "r") return;
            const m = p.tune ? noteOf(s, local, p.o || 0) : p.m;
            if (ch === "r") for (let i = 0; i < 8; i++) this.sound(r, p, m, t + i * r.stepDur / 4, 0.4, v * (0.35 + i * 0.09) * rnd(0.9, 1.05));   // (a roll, swelling)
            else this.sound(r, p, m, hum(), 0.6, v * (ch === "X" ? 1.3 : 1) * (pos === 0 ? 1.05 : 1) * rnd(0.85, 1.05));
            return;
          }
          case "impact": {   // the whole band at once, and a cymbal, when the song gets fuller (or rises a key)
            if (inPh !== 0 || (prev >= level && !keyUp)) return;
            if (p.m) this.sound(r, p, p.m, t, 1.5, v);
            else [local, local + 4, local + 7].forEach((d, i) => this.voice(r, p, d, t, 1.4, v * 0.6, { spread: (i - 1) * 0.2 }));
            this.crash(r, t, v);
            return;
          }
          default: return;
        }
      });
      s.parts.forEach((p, idx) => { if (p.k === "counter" && this.plays(p, phI, level)) this.counter(r, p, r.state[idx], step, t, local); });
      // a swell into the fullest part (or into a new key, higher): a reversed cymbal ending on its first beat
      const lifts = s.keys && (s.keys[(ph + 1) % L] || 0) > (s.keys[phI] || 0) && ph + 1 < r.endStep / r.phraseLen;
      if (s.big && ((next === 3 && level < 3) || lifts) && inPh === r.phraseLen - s.steps) this.swell(r, t + s.steps * r.stepDur);
      // the sound of the place (the sea, the wind), a new wave every few bars
      if (s.tex && pos === 0 && bar % (s.tex.every || 2) === 0) {
        this.sound(r, { i: s.tex.i, pan: rnd(-0.35, 0.35) }, pick(s.tex.m), t, (s.tex.every || 2) * s.steps * r.stepDur + 1.4, s.tex.vol, { dest: r.fade });
      }
      const ex = s.ex;
      if (ex && (ex.every ? pos === 0 && bar % ex.every === 0 : Math.random() < ex.prob)) this.extra(r, ex.kind, t, local);
    }
    // -- which recording: the note's own, or (played again soon) one a semitone or two away, so it varies
    choose(file, midi, t) {
      const notes = BANK.get(file);
      if (!notes) return null;
      const c = [];
      for (const [k, b] of notes) if (b instanceof AudioBuffer && Math.abs(k - midi) <= 2) c.push([k, b]);
      if (!c.length) return null;
      c.sort((a, b) => Math.abs(a[0] - midi) - Math.abs(b[0] - midi));
      const key = `${file}/${midi}`, last = this.rr.get(key);
      let i = 0;
      if (last && t - last.t < 1.6 && c.length > 1) i = (last.i + 1) % Math.min(c.length, 3);
      this.rr.set(key, { t, i });
      return c[i];
    }
    // -- a recorded note: its place on the stage, how hard it's played (louder is brighter), its shape (strings
    // and voices swell, brass grows), its ornament, and for a long note the recording's middle again and again
    sound(r, part, midi, t, dur, vol, o = {}) {
      const inst = INST[part.i];
      if (!inst) return;
      const [file, atk, rel, held, trim, seat, fam] = inst, ctx = this.ctx;
      if (r.shift && fam !== "fx" && !(fam === "perc" && !part.tune)) midi += r.shift;
      midi = fold(part.i, Math.round(midi));
      const got = this.choose(file, midi, t);
      if (!got) { misses++; return; }   // (not here yet, or it didn't load: silent, never a stand-in)
      const m0 = got[0], rev = !!(o.rev || part.rev), buf = rev ? reversed(got[1]) : got[1];
      const rate = Math.pow(2, (midi - m0) / 12 + (rnd(-4, 4) + (part.det ? rnd(-part.det, part.det) : 0)) / 1200);
      const v = Math.min(1.5, Math.max(0.05, vol)), peak = v * trim * GAIN, D = buf.duration / rate;
      let out = o.dest || r.bus;
      const pan = Math.max(-0.9, Math.min(0.9, (part.pan ?? seat) + (o.spread || 0)));
      if (pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; pn.connect(out); out = pn; }
      const g = ctx.createGain();
      g.connect(out);
      let into = g, lp = null;
      if (fam !== "fx") {
        lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.Q.value = 0.4;
        lp.frequency.value = 1600 + 9000 * Math.min(1, v / 1.1);
        lp.connect(g);
        into = lp;
      }
      const gg = g.gain;
      gg.value = 0;
      gg.setValueAtTime(0, t);
      const src = (when, from, until) => {
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.playbackRate.value = rate;
        s.start(when, from);
        s.stop(until);
        return s;
      };
      if (rev) {   // backwards: it swells and ends on the beat after
        const L = Math.min(D - 0.02, Math.max(0.3, dur));
        gg.linearRampToValueAtTime(peak, t + 0.05);
        gg.setValueAtTime(peak, t + L - 0.03);
        gg.linearRampToValueAtTime(0, t + L);
        src(t, Math.max(0, buf.duration - L * rate), t + L + 0.02).connect(into);
        return;
      }
      let end, len;
      if (held) {
        len = Math.max(dur, 0.08);
        const a = o.legato ? 0.03 : Math.min(atk, len * 0.5);
        if (fam === "str" && len > 1.2) {   // a swell: in, up to the middle, and easing
          gg.linearRampToValueAtTime(peak * 0.72, t + a);
          gg.linearRampToValueAtTime(peak, t + Math.max(a + 0.05, len * 0.55));
          gg.linearRampToValueAtTime(peak * 0.85, t + len);
        } else if (fam === "brass" && len > 0.6) {   // brass: the attack, back a little, then growing (and brighter)
          const dip = Math.min(t + a + 0.2, t + len * 0.4);
          gg.linearRampToValueAtTime(peak * 0.9, t + a);
          gg.linearRampToValueAtTime(peak * 0.68, dip);
          gg.linearRampToValueAtTime(peak * 1.05, t + len * 0.85);
          if (lp) {
            const f = lp.frequency.value;
            lp.frequency.setValueAtTime(f * 0.55, t);
            lp.frequency.linearRampToValueAtTime(f, t + a);
            lp.frequency.linearRampToValueAtTime(f * 0.6, dip);
            lp.frequency.linearRampToValueAtTime(Math.min(16000, f * 1.5), t + len * 0.85);
          }
        } else {
          gg.linearRampToValueAtTime(peak, t + a);
          gg.linearRampToValueAtTime(peak * 0.9, t + len);
        }
        gg.setTargetAtTime(0, t + len, rel / 3.5);
        end = t + len + rel * 1.4;
      } else {   // plucked and struck: its own decay, damped after a while
        len = Math.max(dur, 0.12);
        gg.linearRampToValueAtTime(peak, t + 0.004);
        gg.setValueAtTime(peak, t + len);
        gg.setTargetAtTime(0, t + len, rel / 3.5);
        end = Math.min(t + D, t + len + rel * 1.4);
      }
      if (!held || end - t < D - 0.12) {
        const s = src(t, 0, end + 0.05);
        s.connect(into);
        if (o.orn) this.ornament(s.playbackRate, rate, t, len, o.orn);
        return;
      }
      // a long note on a short recording: its middle again and again, each crossfading into the next
      const off = Math.min(0.45, buf.duration * 0.3), seg = (buf.duration - off - 0.1) / rate, fade = Math.min(0.35, seg / 3);
      const piece = (when, from, upto, fadeIn) => {
        const pg = ctx.createGain();
        pg.connect(into);
        pg.gain.setValueAtTime(fadeIn ? 0.0001 : 1, when);
        if (fadeIn) pg.gain.linearRampToValueAtTime(1, when + fade);
        pg.gain.setValueAtTime(1, Math.max(when + fade, upto - fade));
        pg.gain.linearRampToValueAtTime(0.0001, upto);
        const s = src(when, from, upto + 0.02);
        s.connect(pg);
        return s;
      };
      const first = piece(t, 0, Math.min(end, t + D - 0.1), false);
      if (o.orn) this.ornament(first.playbackRate, rate, t, len, o.orn);
      for (let at = t + D - 0.1 - fade; at < end; at += seg - fade) piece(at, off, Math.min(end, at + seg), true);
    }
    ornament(pr, rate, t, len, orn) {   // the player's fingers: the recording's pitch moved as they would
      const R = (semi) => rate * Math.pow(2, semi / 12);
      pr.setValueAtTime(rate, t);
      switch (orn.kind) {
        case "bend": pr.setValueAtTime(R(-orn.by), t); pr.linearRampToValueAtTime(rate, t + 0.16); break;
        case "grace": pr.setValueAtTime(R(orn.up), t); pr.setValueAtTime(rate, t + 0.075); break;
        case "turn": [orn.up, 0, -orn.down, 0].forEach((sm, i) => pr.setValueAtTime(R(sm), t + i * 0.065)); break;
        case "trill": {
          const stop = t + Math.min(len * 0.6, 1.2);
          let k = 0;
          for (let tt = t; tt < stop; tt += 0.07, k++) pr.setValueAtTime(k % 2 ? R(orn.up) : rate, tt);
          pr.setValueAtTime(rate, stop);
          break;
        }
        default: break;
      }
    }
    crash(r, t, v) {   // a suspended cymbal: the soundfont's reversed cymbal, played the right way round, from its strike
      const got = this.choose(INST.revcym[0], 60, t - 9);
      if (!got) return;
      const buf = reversed(got[1]), s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = buf;
      g.gain.value = 0.55 * Math.min(1.2, v);
      s.connect(g);
      g.connect(r.bus);
      s.start(t, peakOf(buf));   // (the recording swells for a second and a half first: the crash starts at its loudest)
    }
    swell(r, at) {   // a cymbal rising to `at` (only the recording's rise: after its peak it dies away)
      const got = this.choose(INST.revcym[0], 60, at - 9), ctx = this.ctx;
      if (!got) return;
      const buf = got[1], peak = peakOf(buf), s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf;
      const start = Math.max(ctx.currentTime, at - peak);
      g.gain.setValueAtTime(0.7, start);
      g.gain.linearRampToValueAtTime(1.3, at);
      g.gain.linearRampToValueAtTime(0, at + 0.04);
      s.connect(g);
      g.connect(r.fade);   // (around the band's bus: it rises through the held breath)
      s.start(start, Math.max(0, peak - (at - start)));
      s.stop(at + 0.05);
    }
    // -- now and then, something of the place, played by the orchestra (or the birds)
    extra(r, kind, t, local) {
      const s = r.song, P = (i, more) => ({ i, ...more });
      switch (kind) {
        case "shooting": for (let k = 0; k < 9; k++) this.sound(r, P("harp"), noteOf(s, 7 + k + (local % 3), 0), t + k * 0.05, 0.5, 0.5 - k * 0.03); break;   // (a harp glissando)
        case "birds": { const ks = loadedKeys(INST.birds[0]); if (ks.length) this.sound(r, P("birds", { pan: rnd(-0.7, 0.7) }), pick(ks), t, 0.9, 0.55); break; }
        case "boing": for (let k = 0; k < 5; k++) this.sound(r, P("xylo"), noteOf(s, local + k, 1), t + k * 0.045, 0.2, 0.5); break;
        case "drip": this.sound(r, P("kalimba", { pan: rnd(-0.6, 0.6) }), noteOf(s, 7 + Math.floor(rnd(0, 5)), 1), t, 0.5, 0.45); break;
        case "toll": this.sound(r, P("tubular"), noteOf(s, 0, 0), t, 3, 0.55); break;
        case "glitch": for (let k = 0; k < 3; k++) this.sound(r, P("celesta", { rev: true, pan: rnd(-0.7, 0.7) }), noteOf(s, Math.floor(rnd(0, 8)), 1), t + k * 0.09, 0.35, 0.35); break;
        case "spark": case "ice": case "chime":
          for (let k = 0; k < (kind === "spark" ? 2 : 3); k++) this.sound(r, P(kind === "spark" ? "celesta" : "glock", { pan: rnd(-0.5, 0.5) }), noteOf(s, local + pick([0, 2, 4, 7]), 2), t + k * rnd(0.07, 0.16), 0.5, 0.35);
          break;
        case "fanfare": [0, 2, 4].forEach((d, i) => this.sound(r, P("trumpet"), noteOf(s, local + d, 1), t + i * r.stepDur, r.stepDur * (i === 2 ? 3 : 1), 0.6)); break;
        case "ratchet": for (let k = 0; k < 6; k++) this.sound(r, P("woodblock"), 80, t + k * 0.045, 0.05, 0.3); break;
        case "bell": [72, 67].forEach((m, i) => this.sound(r, P("tubular", { pan: 0.45 }), m, t + i * 0.5, 2, 0.35)); break;   // (a ship's bell)
        default: break;
      }
    }
  }
  // ----------------------------------------------------------------------------- playing it on the page
  let ctx = null, master = null, player = null, timer = 0, playing = false, region = null, loading = false;
  let on = readLS(KEY) !== "off";   // (on until you turn it off)
  let vol = parseFloat(readLS(VOL_KEY) ?? String(DEFAULT_VOL));   // (a volume you set is kept as it is)
  vol = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : DEFAULT_VOL;
  let ours = true;   // (another of the site's tabs took over the music)
  let picking = false;   // (your League client is in champ select: it plays its own music then)
  let chosen = {};   // region -> the song playing (or picked) there
  try { chosen = JSON.parse(readLS(SONG_KEY) || "{}") || {}; } catch (e) { chosen = {}; }
  let src = readLS(SRC_KEY) === "riot" ? "riot" : "orchestra";   // what plays: the site's orchestra, or Riot's own music
  const tab = Math.random().toString(36).slice(2);
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("acp-music") : null;
  const themeId = () => (window.ACPTheme?.current?.() || root.dataset.theme || "hextech");
  const songsOf = (id) => SONGS[id] || SONGS.hextech;
  const songIdx = (id) => { const n = songsOf(id).length, i = chosen[id] | 0; return ((i % n) + n) % n; };
  const riotOf = (id) => RIOT[id] || RIOT.hextech;
  const riotIdx = (id) => { const n = riotOf(id).length, i = chosen[`riot:${id}`] | 0; return ((i % n) + n) % n; };
  const regionName = (id = themeId()) => window.ACPTheme?.THEMES?.find((t) => t.id === id)?.name || "this region";
  // (it keeps playing while the window is behind another or minimized: it rests only when you turn it off, in
  // champ select and while your game runs, and in all but the one of the site's tabs you used last)
  const allowed = () => on && ours && !picking && !root.classList.contains("in-game");
  const gainFor = (v) => 2 * v * v;   // (the slider feels even from quiet to loud; 35%, the default, is gain 0.25)
  // how far ahead the notes are put in the audio thread's hands: a busy page (a redraw, a page loading) can hold up
  // the page's own timers for a moment, never the music; a page in the background is woken only once a second
  const LOOK = () => (document.hidden ? 2.5 : 1.0);
  function build() {
    if (ctx) return true;
    try { ctx = new AC({ latencyHint: "balanced" }); } catch (e) { return false; }
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();   // (a soft limiter: nothing ever jumps out)
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.3;
    master.connect(comp);
    comp.connect(ctx.destination);
    player = new Player(ctx, master);
    player.onEnd = (t) => nextSong(true, t);
    return true;
  }
  let want = "";   // (the song asked for last: a slow load that finishes late doesn't start an older one)
  async function startSong(id, at) {
    const song = songsOf(id)[songIdx(id)], key = `${id}/${song.n}`;
    want = key;
    region = id;
    loading = true;
    paintPanel();
    await Promise.race([loadSong(song), new Promise((res) => setTimeout(res, 4000))]);   // (a slow connection waits 4 s at most: notes still coming join in as they arrive)
    if (want !== key) return;
    loading = false;
    if (!playing || !player || src !== "orchestra") return paintPanel();
    player.start(song, Math.max(ctx.currentTime + 0.05, at ?? 0));
    const later = songsOf(id)[(songIdx(id) + 1) % songsOf(id).length];   // (the next one, ready in the background)
    loadSong(song).then(() => setTimeout(() => loadSong(later), 3000));
    paintPanel();
  }
  // the next song: at the end of one, the next begins on the beat it ended on (it was loaded meanwhile)
  function nextSong(auto, t) {
    const id = themeId();
    if (src === "riot") { chosen[`riot:${id}`] = riotIdx(id) + 1; writeLS(SONG_KEY, JSON.stringify(chosen)); riotPlay(); return paint(); }
    chosen[id] = songIdx(id) + 1;
    writeLS(SONG_KEY, JSON.stringify(chosen));
    if (!ctx) return paint();
    const at = auto && t ? Math.max(t, ctx.currentTime) : ctx.currentTime;
    if (player?.cur) player.stopSong(player.cur, at);
    if (playing) startSong(id, at + (auto ? 0.02 : 0.2));
    paint();
  }
  function chooseSong(i) {
    const id = themeId();
    chosen[src === "riot" ? `riot:${id}` : id] = i;
    writeLS(SONG_KEY, JSON.stringify(chosen));
    if (src === "riot") { if (!on) setOn(true); else riotPlay(); return paint(); }
    if (player?.cur) player.stopSong(player.cur, ctx.currentTime);
    if (!on) setOn(true);
    else if (playing) startSong(id, ctx.currentTime + 0.2);
    else play();
    paint();
  }
  // where it is in the song, and a jump to anywhere in it (to the start of the nearest chord, so the harmony is whole)
  function position() {   // [seconds, length] or null
    if (src === "riot") {
      if (!yt.ready || !yt.vid) return null;
      try { const d = yt.player.getDuration(); return d ? [yt.player.getCurrentTime() || 0, d] : null; } catch (e) { return null; }
    }
    return player?.cur && playing ? player.pos(player.cur) : null;
  }
  function seek(frac) {
    frac = Math.max(0, Math.min(0.999, frac));
    if (src === "riot") {
      if (!yt.ready) return;
      try { const d = yt.player.getDuration(); if (d) { yt.player.seekTo(d * frac, true); yt.held = false; yt.player.playVideo(); } } catch (e) { /* */ }
      return;
    }
    if (!player?.cur || !playing) return;
    const r = player.cur, song = r.song, chord = song.steps * song.bars, now = ctx.currentTime;
    const step = Math.min(r.endStep - chord, Math.round(frac * r.endStep / chord) * chord);
    player.stopSong(r, now, 0.15);   // (what was already on its way fades in a moment)
    player.start(song, now + 0.06, Math.max(0, step));
    paintPanel();
  }
  function tick() {
    if (!player || !playing || src !== "orchestra") return;
    if (region !== themeId()) { if (player.cur) player.stopSong(player.cur, ctx.currentTime); startSong(themeId(), ctx.currentTime + 0.1); }
    player.schedule(ctx.currentTime + LOOK());
  }
  function play() {
    if (!allowed() || playing) return paint();
    if (src === "riot") return yt.playing || yt.held ? paint() : riotPlay();   // (held: you paused it in its own player)
    if (!build()) return paint();
    // (the browser lets it start only after a click or a key press: until then resume() waits, and begins then)
    if (ctx.state !== "running") { ctx.resume().then(begin, () => {}); return paint(); }
    begin();
  }
  function begin() {
    if (playing || !ctx || ctx.state !== "running" || src !== "orchestra") return paint();
    if (!allowed()) {   // (turned off, or a game started while it was waiting)
      ctx.suspend().catch(() => {});
      return paint();
    }
    playing = true;
    if (!player.cur || region !== themeId()) startSong(themeId(), ctx.currentTime + 0.05);
    const g = master.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(gainFor(vol), now + 0.3);   // (heard at once: no slow swell from silence)
    clearInterval(timer);
    timer = setInterval(tick, 100);
    tick();
    chan?.postMessage({ t: "play", tab });
    report();
    hint();
    paint();
  }
  function hush() {   // the orchestra fades out (no click), then its audio thread rests
    const g = master.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + 0.5);
    setTimeout(() => { if (!playing && ctx.state === "running") ctx.suspend().catch(() => {}); }, 650);
  }
  function pause() {
    clearInterval(timer);
    timer = 0;
    riotPause();
    if (!ctx || !playing) { playing = false; return paint(); }
    playing = false;
    hush();
    paint();
  }
  const update = () => (allowed() ? play() : pause());
  function setOn(v) {
    on = !!v;
    writeLS(KEY, on ? "on" : "off");
    if (on) ours = true;
    update();
    report();
  }
  function applyVol() {   // the volume as it is now, on what's playing (the orchestra or Riot's player)
    if (yt.ready) { try { yt.player.setVolume(ytVol()); } catch (e) { /* */ } }
    if (ctx && playing && src === "orchestra") {
      const g = master.gain, now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(gainFor(vol), now + 0.08);
    }
  }
  function setVolume(v) {
    vol = Math.max(0, Math.min(1, v));
    writeLS(VOL_KEY, String(Math.round(vol * 100) / 100));
    syncVol();
    applyVol();
    report();
  }
  // (League helper 2.4) One music for the website wherever it's open: the published site, the copy the helper
  // serves (127.0.0.1) and a local one each keep their own settings, so turning the music off or down on one
  // left another playing. Now each tells the helper what changed here (web-shim.js sends the "acp-music-out"
  // event) and follows what it says (remote(): from another page, or the helper window's own slider), and only
  // the page that played last plays.
  let seenV = -1, applying = false;
  function report() {
    if (applying) return;
    const play = playing || (src === "riot" && yt.playing) ? tab : "";
    document.dispatchEvent(new CustomEvent("acp-music-out", { detail: { on, vol: Math.round(vol * 100) / 100, tab, play } }));
  }
  function remote(m) {
    if (!m || typeof m !== "object") {   // (the helper hasn't heard about the music yet: this page tells it)
      if (seenV !== 0) { seenV = 0; report(); }
      return;
    }
    if (typeof m.v !== "number" || m.v === seenV) return;
    seenV = m.v;
    if (m.tab === tab) return;   // (what this page said itself)
    applying = true;
    try {
      if (typeof m.vol === "number" && Math.abs(m.vol - vol) > 0.004) setVolume(m.vol);
      if (m.play) ours = m.play === tab;   // (another page plays it: this one rests)
      if (typeof m.on === "boolean" && m.on !== on) { on = m.on; writeLS(KEY, on ? "on" : "off"); }
      update();
      paint();
    } finally { applying = false; }
  }
  function setSource(s) {   // the orchestra or Riot's music: the one stops, the other starts
    if (s === src) return paint();
    const was = playing || (src === "riot" && yt.playing);
    pause();
    src = s;
    writeLS(SRC_KEY, s);
    if (s === "orchestra") riotHide();
    if (!on) setOn(true);
    else if (was || allowed()) play();
    paint();
  }

  // ------------------------------------------------------------------- Riot's own music, by YouTube's player
  // Played from Riot's own uploads (League of Legends' channels and its music label's), through YouTube's
  // embedded player: the music isn't copied or hosted here. The player stays in sight while it plays, as YouTube
  // asks of embedded players, in a small card in the corner; closing the card goes back to the site's orchestra.
  const yt = { api: null, player: null, ready: false, playing: false, el: null, vid: "", failed: 0, held: false, pausing: false };
  const ytVol = () => Math.round(100 * vol * vol);   // (Riot's mixes are far louder than the orchestra: the same curve keeps 35% gentle)
  function ytApi() {
    if (yt.api) return yt.api;
    yt.api = new Promise((res, rej) => {
      if (window.YT?.Player) return res(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch (e) { /* */ } res(window.YT); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => { yt.api = null; rej(new Error("YouTube's player didn't load")); };
      document.head.append(s);
    });
    return yt.api;
  }
  function riotCard() {
    if (yt.el) return yt.el;
    styles();
    yt.el = document.createElement("div");
    yt.el.className = "mu-yt";
    yt.el.hidden = true;
    yt.el.innerHTML = `<div class="mu-yt-bar"><svg class="i" viewBox="0 0 16 16" aria-hidden="true">${NOTE}</svg><span class="mu-yt-t"></span>
      <button type="button" class="mu-yt-next" title="Next track" aria-label="Next track"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l7 5-7 5z"/><path d="M12 3v10"/></svg></button>
      <button type="button" class="mu-yt-x" title="Close: back to the site's orchestra" aria-label="Close Riot's music">&times;</button></div>
      <div class="mu-yt-frame"><div id="mu-yt-player"></div></div>`;
    document.body.append(yt.el);
    yt.el.querySelector(".mu-yt-x").addEventListener("click", () => setSource("orchestra"));
    yt.el.querySelector(".mu-yt-next").addEventListener("click", () => nextSong(false));
    return yt.el;
  }
  function riotTitle() {
    const t = riotOf(themeId())[riotIdx(themeId())];
    const el = yt.el?.querySelector(".mu-yt-t");
    if (el) el.textContent = `${regionName()} · ${t[1]}`;
  }
  async function riotPlay() {
    if (src !== "riot" || !allowed()) return paint();
    yt.held = false;
    if (ctx && playing) { playing = false; clearInterval(timer); timer = 0; hush(); }   // (the orchestra rests)
    const card = riotCard();
    card.hidden = false;
    riotTitle();
    chan?.postMessage({ t: "play", tab });
    report();
    try { await ytApi(); } catch (e) { return riotFail(); }
    if (src !== "riot" || !allowed()) return riotPause();
    const id = themeId(), vid = riotOf(id)[riotIdx(id)][0];
    if (!yt.player) {
      yt.vid = vid;
      yt.player = new window.YT.Player("mu-yt-player", {
        host: "https://www.youtube-nocookie.com", width: 320, height: 200, videoId: vid,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => {
            yt.ready = true;
            yt.player.setVolume(ytVol());
            if (src === "riot" && allowed()) yt.player.playVideo(); else riotPause();
          },
          onStateChange: (e) => {
            const S = window.YT.PlayerState;
            yt.playing = e.data === S.PLAYING || e.data === S.BUFFERING;
            if (e.data === S.PLAYING) { yt.failed = 0; yt.held = false; }
            if (e.data === S.PAUSED) { if (!yt.pausing) yt.held = true; yt.pausing = false; }
            if (e.data === S.ENDED) nextSong(true);   // (the region's next track, round and round)
            paint();
          },
          onError: () => {   // (a track that can't play here: the next one, and after a whole round, the orchestra)
            if (++yt.failed > riotOf(themeId()).length) return riotFail();
            chosen[`riot:${themeId()}`] = riotIdx(themeId()) + 1;
            riotPlay();
          },
        },
      });
      return paint();
    }
    if (!yt.ready) return;
    yt.player.setVolume(ytVol());
    if (yt.vid !== vid) { yt.vid = vid; yt.player.loadVideoById(vid); } else yt.player.playVideo();
    hint();
    paint();
  }
  function riotPause() {
    if (yt.ready) { try { if (yt.playing || [1, 3].includes(yt.player.getPlayerState?.())) { yt.pausing = true; yt.player.pauseVideo(); } } catch (e) { /* */ } }
    yt.playing = false;
    riotHide();
  }
  function riotHide() {
    if (!yt.el) return;
    if (yt.ready && src !== "riot") { try { yt.pausing = true; yt.player.pauseVideo(); } catch (e) { /* */ } }
    yt.el.hidden = true;
  }
  function riotFail() {
    window.acpToast?.("Riot's music couldn't play here (YouTube didn't load or blocked it), so the site's orchestra plays instead.", { ms: 7000 });
    setSource("orchestra");
  }
  document.addEventListener("acp-theme", () => { if (src === "riot" && yt.el && !yt.el.hidden) riotPlay(); });
  function syncVol(except) {   // the header's sliders and the panel's, all showing the same volume
    const pct = String(Math.round(vol * 100));
    document.querySelectorAll(".mu-hrange, .mu-pop .mu-vol").forEach((el) => {
      if (el === except || el.value === pct) return;
      el.value = pct;
      window.fxFill?.(el);
    });
    document.querySelectorAll(".mu-hvol").forEach((w) => { w.title = `Music volume: ${pct}%`; });
    const v = popEl?.querySelector(".mu-volv");
    if (v) v.textContent = `${pct}%`;
  }
  function hint() {   // the first time it plays: what it is, and where its panel is
    if (readLS(HINT)) return;
    writeLS(HINT, "1");
    setTimeout(() => window.acpToast?.("Music: each region has its own songs, played by real instruments. The slider next to the music button sets the volume; the button opens the song list and Next.", { ms: 9000 }), 600);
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
    if (src === "riot") return yt.playing ? "Riot's own music, from League of Legends' YouTube channel" : yt.el && !yt.el.hidden ? "Loading Riot's music..." : "Starts with your next click on the page";
    if (loading) return "Tuning the orchestra (loading the instruments)...";
    if (!playing) return "Starts with your next click on the page";
    const r = player?.cur;
    if (r?.song.mv) return r.song.mv[player.movement(r)];
    return r ? (r.song.labels || ["Quiet opening", "Building", "Full", "Everything: the climax"])[player.where(r)] : "Playing";
  }
  const curTitle = (id = themeId()) => (src === "riot" ? riotOf(id)[riotIdx(id)][1] : songsOf(id)[songIdx(id)].n);
  function paint() {
    document.querySelectorAll("[data-music-btn]").forEach((b) => {
      const name = regionName(), song = curTitle();
      b.classList.toggle("off", !on);
      b.classList.toggle("live", playing || yt.playing);
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-expanded", String(!!popEl && popFor === b));
      const html = `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${NOTE}${on ? "" : OFF}</svg><span class="mu-label">Music</span>`;
      if (b._muHtml !== html) { b.innerHTML = html; b._muHtml = html; }   // (paint runs on clicks and keys: the icon is rebuilt only when it changes)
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
  let popEl = null, popFor = null, posTimer = 0, seeking = false;
  const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  function paintPos() {   // the position slider follows the song (not while you're dragging it)
    if (!popEl) return;
    const sk = popEl.querySelector(".mu-seek"), p = position();
    sk.disabled = !p;
    popEl.querySelector(".mu-time").textContent = p ? `${clock(p[0])} / ${clock(p[1])}` : "0:00 / 0:00";
    if (p && !seeking && document.activeElement !== sk) {
      const v = String(Math.round(1000 * p[0] / p[1]));
      if (sk.value !== v) { sk.value = v; window.fxFill?.(sk); }
    }
    const st = popEl.querySelector(".mu-state"), t = status();
    if (st.textContent !== t) st.textContent = t;
  }
  function closePanel() {
    clearInterval(posTimer);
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
      <div class="mu-src" role="radiogroup" aria-label="What plays">
        <button type="button" role="radio" data-src="orchestra" title="Songs played for this site by a real orchestra's recorded instruments, in each region's style">Orchestra</button>
        <button type="button" role="radio" data-src="riot" title="Riot's own League of Legends music for the region, played by YouTube's player from Riot's channels">Official League music</button></div>
      <div class="mu-row"><select class="mu-song" aria-label="Song"></select>
        <button type="button" class="mu-next" title="Skip to the region's next song"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l7 5-7 5z"/><path d="M12 3v10"/></svg>Next</button></div>
      <div class="mu-row mu-seekrow"><input type="range" class="mu-seek" min="0" max="1000" step="1" value="0" aria-label="Position in the song">
        <span class="mu-time" aria-hidden="true">0:00 / 0:00</span></div>
      <div class="mu-row"><svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5"/></svg>
        <input type="range" class="mu-vol" min="0" max="100" step="1" aria-label="Volume"><span class="mu-volv"></span></div>
      <div class="mu-state" aria-live="polite"></div>
      <a class="mu-official" target="_blank" rel="noopener"></a>
      <p class="mu-credit"></p>`;
    document.body.append(popEl);
    popEl.querySelector(".mu-on input").addEventListener("change", (e) => setOn(e.target.checked));
    popEl.querySelectorAll(".mu-src button").forEach((b) => b.addEventListener("click", () => setSource(b.dataset.src)));
    popEl.querySelector(".mu-song").addEventListener("change", (e) => chooseSong(+e.target.value));
    popEl.querySelector(".mu-next").addEventListener("click", () => { if (!on) setOn(true); nextSong(false); if (!playing) play(); });
    const range = popEl.querySelector(".mu-vol");
    range.addEventListener("input", () => setVolume(range.value / 100));
    const sk = popEl.querySelector(".mu-seek");
    sk.addEventListener("pointerdown", () => { seeking = true; });
    sk.addEventListener("input", () => {   // (while dragging: the time it will jump to)
      seeking = true;
      const p = position();
      if (p) popEl.querySelector(".mu-time").textContent = `${clock(p[1] * sk.value / 1000)} / ${clock(p[1])}`;
    });
    sk.addEventListener("change", () => { seeking = false; if (!on) setOn(true); seek(sk.value / 1000); });
    sk.addEventListener("pointerup", () => { setTimeout(() => { seeking = false; }, 50); });
    clearInterval(posTimer);
    posTimer = setInterval(paintPos, 250);
    placePanel();
    document.getElementById("acp-tip")?.classList.remove("on");   // (fx.js's tooltip bubble, if it's showing)
    paint();
    if (on && !playing && allowed()) play();   // (the click on the button is the first click)
  }
  function paintPanel() {
    if (!popEl) return;
    const id = themeId(), riot = src === "riot", name = regionName(id);
    const list = riot ? riotOf(id).map((t) => t[1]) : songsOf(id).map((t) => t.n), i = riot ? riotIdx(id) : songIdx(id);
    popEl.querySelectorAll(".mu-src button").forEach((b) => { const sel = b.dataset.src === src; b.setAttribute("aria-checked", String(sel)); b.classList.toggle("on", sel); });
    popEl.querySelector(".mu-region").textContent = name;
    const chk = popEl.querySelector(".mu-on input");
    if (chk.checked !== on) chk.checked = on;
    const sel = popEl.querySelector(".mu-song");
    if (sel.dataset.region !== `${src}:${id}`) {
      sel.dataset.region = `${src}:${id}`;
      sel.innerHTML = list.map((s, k) => `<option value="${k}">${esc(s)}</option>`).join("");
    }
    if (+sel.value !== i && document.activeElement !== sel) sel.value = String(i);
    const range = popEl.querySelector(".mu-vol");
    if (document.activeElement !== range && range.value !== String(Math.round(vol * 100))) { range.value = String(Math.round(vol * 100)); window.fxFill?.(range); }
    popEl.querySelector(".mu-volv").textContent = `${Math.round(vol * 100)}%`;
    popEl.querySelector(".mu-state").textContent = status();
    paintPos();
    const a = popEl.querySelector(".mu-official");
    a.href = riot ? `https://www.youtube.com/watch?v=${riotOf(id)[i][0]}` : OFFICIAL(name);
    a.innerHTML = riot ? `Open "${esc(list[i])}" on YouTube <span aria-hidden="true">&#8599;</span>` : `More of Riot's ${esc(name)} music <span aria-hidden="true">&#8599;</span>`;
    popEl.querySelector(".mu-credit").textContent = riot ? "Riot Games' music, played from Riot's own YouTube uploads (it isn't copied to this site). The player stays in the corner while it plays." : `${CREDIT} The songs are made for this site, in each region's style.`;
  }
  function styles() {
    if (document.getElementById("mu-css")) return;
    const st = document.createElement("style");
    st.id = "mu-css";
    st.textContent = `
.mu-pop { position: fixed; z-index: 65; padding: 12px 14px 10px; background: var(--bg1, #0a1428); color: var(--text, #cdbe91);
  border: 1px solid var(--edge-hi, #785a28); box-shadow: var(--shadow, 0 8px 30px rgba(0,0,0,.45)); font-size: 13px; }
.mu-pop .i { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; flex: none; color: var(--accent, #c8aa6e); }
.mu-pop .mu-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; padding: 0; font: inherit; letter-spacing: normal; text-transform: none; justify-content: flex-start; }
.mu-pop .mu-head b { color: var(--accent-hi, #f0e6d2); font-weight: 600; letter-spacing: .02em; }
.mu-pop .mu-region { color: var(--text-dim, #8c8a82); }
.mu-pop .mu-on { margin-left: auto; display: flex; align-items: center; gap: 6px; cursor: pointer; }
.mu-pop .mu-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.mu-pop .mu-song { flex: 1; min-width: 0; }
.mu-pop .mu-next { display: inline-flex; align-items: center; gap: 5px; padding: 0 10px; height: var(--ctl-sm, 28px); }
.mu-pop .mu-next svg { width: 12px; height: 12px; fill: currentColor; stroke: currentColor; stroke-width: 1.6; }
.mu-pop .mu-vol, .mu-pop .mu-seek { flex: 1; min-width: 0; }
.mu-pop .mu-seek:disabled { opacity: .45; }
.mu-pop .mu-time { min-width: 6.6em; text-align: right; color: var(--text-dim, #8c8a82); font-variant-numeric: tabular-nums; font-size: 12px; }
.mu-pop .mu-volv { width: 3.2em; text-align: right; color: var(--text-dim, #8c8a82); font-variant-numeric: tabular-nums; }
.mu-pop .mu-state { color: var(--text-dim, #8c8a82); min-height: 1.3em; margin: 2px 0 8px; }
.mu-pop .mu-official { color: var(--energy, #0ac8b9); text-decoration: none; }
.mu-pop .mu-official:hover, .mu-pop .mu-official:focus-visible { text-decoration: underline; }
.mu-pop .mu-credit { margin: 8px 0 0; font-size: 11px; line-height: 1.35; color: var(--text-dim, #8c8a82); opacity: .8; }
.mu-pop .mu-src { display: flex; margin-bottom: 8px; border: 1px solid var(--edge, #463714); }
.mu-pop .mu-src button { flex: 1; min-width: 0; height: var(--ctl-sm, 28px); padding: 0 6px; border: 0; background: transparent; color: var(--text-dim, #8c8a82); font: inherit; font-size: 11px; letter-spacing: .03em; white-space: nowrap; cursor: pointer; clip-path: none; }
.mu-pop .mu-src button.on { background: var(--bg2, #1e2328); color: var(--accent-hi, #f0e6d2); box-shadow: inset 0 -2px 0 var(--accent, #c8aa6e); }
.mu-pop .mu-src button:focus-visible { outline: 2px solid var(--accent, #c8aa6e); outline-offset: -2px; }
.mu-yt { position: fixed; left: 16px; bottom: 16px; z-index: 64; width: 320px; max-width: calc(100vw - 32px); background: var(--bg1, #0a1428);
  border: 1px solid var(--edge-hi, #785a28); box-shadow: var(--shadow, 0 8px 30px rgba(0,0,0,.45)); color: var(--text, #cdbe91); font-size: 12px; }
.mu-yt[hidden] { display: none; }
.mu-yt-bar { display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 8px; }
.mu-yt-bar .i { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; flex: none; color: var(--accent, #c8aa6e); }
.mu-yt-t { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.mu-yt-bar button { width: 26px; height: 26px; padding: 0; display: inline-grid; place-items: center; background: transparent; border: 0; color: var(--text, #cdbe91); font-size: 18px; line-height: 1; cursor: pointer; }
.mu-yt-bar button svg { width: 11px; height: 11px; fill: currentColor; stroke: currentColor; stroke-width: 1.6; }
.mu-yt-bar button:hover, .mu-yt-bar button:focus-visible { color: var(--accent-hi, #f0e6d2); }
.mu-yt-frame { position: relative; aspect-ratio: 16 / 9; background: #000; }
.mu-yt-frame iframe, .mu-yt-frame > div { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
@media (max-width: 560px) { .mu-yt { width: 240px; left: 8px; bottom: 8px; } }`;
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
      const w = document.createElement("span");   // the volume, right in the header
      w.className = "mu-hvol";
      w.innerHTML = '<input type="range" class="mu-hrange" min="0" max="100" step="1" aria-label="Music volume">';
      const range = w.firstChild;
      range.value = String(Math.round(vol * 100));
      range.addEventListener("input", () => { setVolume(range.value / 100); if (on && !playing) play(); });
      tb.after(b, w);
      window.fxFill?.(range);
    });
    syncVol();
    paint();
  }
  document.addEventListener("pointerdown", (e) => { if (popEl && !popEl.contains(e.target) && !e.target.closest?.("[data-music-btn]")) closePanel(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && popEl) { const b = popFor; closePanel(); b?.focus(); } });
  addEventListener("resize", placePanel);
  addEventListener("scroll", placePanel, { passive: true });

  // a click or a key press is what lets a page play sound: the first one starts it (and brings it to this tab)
  const wake = (e) => {
    if (e.target?.closest?.("[data-music-btn]")) return;   // (the button does its own thing)
    if (e.target?.closest?.(".mu-hvol") && e.type !== "pointerup") return;   // (the slider: it starts on letting go, at the volume chosen)
    if (!on) return;
    if (!ours) ours = true;
    if (!playing) play();
    // (playing, but the browser or the system put the audio to sleep (a device change, an interruption): this
    // click is the one that may wake it; the notes carry on from here)
    else if (ctx && src === "orchestra" && ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {});
  };
  for (const ev of ["pointerdown", "pointerup", "keydown"]) document.addEventListener(ev, wake, { passive: true, capture: true });   // (a tap counts on its way up)
  // (going to the background: the notes put ahead at once reach the longer look-ahead, before the timers slow down)
  document.addEventListener("visibilitychange", () => { update(); if (playing) tick(); });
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
    if (e.key === VOL_KEY) { const v = parseFloat(e.newValue); if (Number.isFinite(v)) { vol = Math.max(0, Math.min(1, v)); syncVol(); applyVol(); paintPanel(); } }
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
    p.start(song, 0, opt.from || 0);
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
  // which of a song's notes are here: { need, have, missing: ["file/midi", ...] }
  async function coverage(id, i = 0) {
    const song = songsOf(id)[i], need = songNotes(song);
    await loadSong(song);
    const missing = need.filter(([f, m]) => !(BANK.get(f)?.get(m) instanceof AudioBuffer)).map(([f, m]) => `${f}/${m}`);
    return { id, song: song.n, need: need.length, have: need.length - missing.length, missing };
  }
  window.ACPMusic = { on: () => on, playing: () => playing, set: setOn, volume: () => vol, setVolume, remote, tab: () => tab, next: () => nextSong(false),
    song: () => songsOf(themeId())[songIdx(themeId())].n, render, coverage, SONGS, INST, RANGE, loadSong, songNotes, failures: () => failures, misses: () => misses,
    open: () => openPanel(document.querySelector("[data-music-btn]")) };
})();
