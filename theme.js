"use strict";
/* Region themes: Hextech (the default) and the regions of Runeterra. Each one recolors the whole site
   (frames, glows, backgrounds; the Blue and Red team colors never change) and puts that region's champion
   art behind everything, dimmed. Loaded in <head> on every page, so the saved theme is on before the page
   is drawn. The choice is shared by the board, the draft tracker window and your phone (/api/prefs). */
(() => {
  const SPLASH = (id) => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`;
  const THEMES = [
    { id: "hextech", name: "Hextech", tag: "Crystal power and gold · the default", art: "Jayce", pos: "center 18%",
      c: { accent: "#c8aa6e", accentHi: "#f0e6d2", accentDk: "#785a28", energy: "#0ac8b9", energyHi: "#cdfafa", energyDk: "#005a82",
           bg0: "#010a13", tone: "#1b2a3f", text: "#cdbe91", white: "#f0e6d2", glow1: "#12305a", glow2: "#04223a" } },
    { id: "piltover", name: "Piltover", tag: "City of Progress · brass and blue sky", art: "Caitlyn", pos: "center 25%",
      c: { accent: "#e2b25a", accentHi: "#fff0d4", accentDk: "#8a5a1e", energy: "#47c2ff", energyHi: "#d6f3ff", energyDk: "#13578a",
           bg0: "#0d0a07", tone: "#3a2a16", text: "#e2cfa3", white: "#fff3dc", glow1: "#4a3014", glow2: "#0e2a40" } },
    { id: "zaun", name: "Zaun", tag: "The undercity · chemtech glow", art: "Ekko", pos: "center 30%",
      c: { accent: "#8fd14f", accentHi: "#e8ffd2", accentDk: "#3f6a1f", energy: "#ff4fbf", energyHi: "#ffd8f1", energyDk: "#7d1a5c",
           bg0: "#050a06", tone: "#1c3220", text: "#bcd6a2", white: "#eaffdc", glow1: "#1d4313", glow2: "#3a0d2d" } },
    { id: "noxus", name: "Noxus", tag: "Strength above all · crimson steel", art: "Swain", pos: "center 20%",
      c: { accent: "#c9493c", accentHi: "#ffdcd2", accentDk: "#6a1913", energy: "#f0a040", energyHi: "#ffe8c6", energyDk: "#7a3a0c",
           bg0: "#0b0506", tone: "#2e1214", text: "#dcbcb0", white: "#ffe9e2", glow1: "#521016", glow2: "#1e0a0a" } },
    { id: "demacia", name: "Demacia", tag: "The shining kingdom · silver and gold", art: "Galio", pos: "center 20%",
      c: { accent: "#e8c97a", accentHi: "#ffffff", accentDk: "#8c6b2c", energy: "#5b8cff", energyHi: "#dfe8ff", energyDk: "#1f3b8f",
           bg0: "#070b15", tone: "#1d2c4f", text: "#d9d4c3", white: "#ffffff", glow1: "#1e3c7a", glow2: "#0b1838" } },
    { id: "freljord", name: "Freljord", tag: "The frozen north · ice and frost", art: "Ashe", pos: "center 25%",
      c: { accent: "#a9dcff", accentHi: "#f4fbff", accentDk: "#3d7297", energy: "#7ff3ff", energyHi: "#e6fdff", energyDk: "#1d7a8c",
           bg0: "#040b12", tone: "#16324a", text: "#c7dcea", white: "#f4fbff", glow1: "#1d4e70", glow2: "#0a2638" } },
    { id: "ionia", name: "Ionia", tag: "The First Lands · spirit blossoms", art: "Irelia", pos: "center 25%",
      c: { accent: "#f19ac6", accentHi: "#ffe9f4", accentDk: "#8c3b68", energy: "#5fe3b4", energyHi: "#dbfff1", energyDk: "#1c7a5b",
           bg0: "#0d0710", tone: "#331a35", text: "#e2c6d6", white: "#fff0f8", glow1: "#4b1f50", glow2: "#10302a" } },
    { id: "shurima", name: "Shurima", tag: "The sun empire · gold sands", art: "Azir", pos: "center 20%",
      c: { accent: "#f2bc3e", accentHi: "#fff3d2", accentDk: "#8c5d10", energy: "#2fd5c8", energyHi: "#d6fffb", energyDk: "#0d6c72",
           bg0: "#0e0904", tone: "#3a2810", text: "#e8d09c", white: "#fff6e2", glow1: "#6a4410", glow2: "#0c3a3a" } },
    { id: "targon", name: "Targon", tag: "The Mountain · starlit sky", art: "Leona", pos: "center 20%",
      c: { accent: "#c7a6ff", accentHi: "#f4ecff", accentDk: "#5a3f9e", energy: "#ffd76a", energyHi: "#fff6d6", energyDk: "#8a6a10",
           bg0: "#060514", tone: "#221a4a", text: "#d0c7ee", white: "#f7f2ff", glow1: "#2c1f6e", glow2: "#0f1a4a" } },
    { id: "shadowisles", name: "Shadow Isles", tag: "The Black Mist · haunted shores", art: "Viego", pos: "center 20%",
      c: { accent: "#6fe3c8", accentHi: "#e2fff7", accentDk: "#1f6b5c", energy: "#a6ffe4", energyHi: "#f0fffa", energyDk: "#2a8a72",
           bg0: "#020807", tone: "#10302a", text: "#aed3c8", white: "#eafff9", glow1: "#0f3a32", glow2: "#021412" } },
    { id: "bilgewater", name: "Bilgewater", tag: "Port of plunder · sea and rust", art: "Gangplank", pos: "center 25%",
      c: { accent: "#e0924e", accentHi: "#ffe6cf", accentDk: "#7a4519", energy: "#40c2b2", energyHi: "#d8fff9", energyDk: "#145a54",
           bg0: "#060a0b", tone: "#1e2c2e", text: "#dcc5a8", white: "#fff2e4", glow1: "#3d2610", glow2: "#0b3033" } },
    { id: "bandle", name: "Bandle City", tag: "Home of the yordles · bright and strange", art: "Lulu", pos: "center 25%",
      c: { accent: "#b8e36b", accentHi: "#f7ffe2", accentDk: "#5a7a22", energy: "#8bd7ff", energyHi: "#e6f7ff", energyDk: "#2a6a9a",
           bg0: "#070b0a", tone: "#1f3324", text: "#d6e4ba", white: "#fbffef", glow1: "#2a4a1a", glow2: "#1a2a4a" } },
    { id: "ixtal", name: "Ixtal", tag: "The hidden jungle · elemental green", art: "Qiyana", pos: "center 25%",
      c: { accent: "#52d88c", accentHi: "#e2fff0", accentDk: "#1d6a3f", energy: "#f2c94c", energyHi: "#fff5d4", energyDk: "#8a6614",
           bg0: "#030b07", tone: "#133524", text: "#bfdcc7", white: "#eefff4", glow1: "#0f4024", glow2: "#2a3a0a" } },
    { id: "void", name: "The Void", tag: "Beyond the world · violet hunger", art: "Belveth", pos: "center 25%",
      c: { accent: "#b870ff", accentHi: "#f2e4ff", accentDk: "#5a2b8f", energy: "#ff52da", energyHi: "#ffe2f8", energyDk: "#8a1a73",
           bg0: "#07030c", tone: "#26103d", text: "#d2c1e8", white: "#f8f0ff", glow1: "#3a1260", glow2: "#2a0a3a" } },
  ];
  // each region's champions, shown one after another behind the page (Data Dragon ids; the first is the
  // theme's own picture, the one its tile in the picker shows)
  const ARTS = {
    hextech: "Jayce Viktor Camille Heimerdinger Ezreal Orianna",
    piltover: "Caitlyn Vi Ezreal Camille Seraphine Heimerdinger",
    zaun: "Ekko Jinx Warwick Zeri Singed Twitch Renata",
    noxus: "Swain Darius Katarina Draven Leblanc Samira Talon Ambessa",
    demacia: "Galio Garen Lux JarvanIV Fiora XinZhao Shyvana Vayne",
    freljord: "Ashe Sejuani Lissandra Braum Anivia Volibear Tryndamere Ornn",
    ionia: "Irelia Ahri Yasuo Yone Karma Shen Zed Akali Xayah",
    shurima: "Azir Nasus Renekton Xerath Sivir Taliyah KSante",
    targon: "Leona Diana Pantheon Taric AurelionSol Zoe Aphelios",
    shadowisles: "Viego Thresh Hecarim Kalista Karthus Yorick Gwen Vex",
    bilgewater: "Gangplank MissFortune Graves TwistedFate Pyke Nautilus Illaoi",
    bandle: "Lulu Teemo Tristana Veigar Rumble Ziggs Yuumi",
    ixtal: "Qiyana Neeko Nidalee Zyra Rengar Milio Malphite",
    void: "Belveth Kaisa Khazix Chogath Velkoz Malzahar Kassadin",
  };
  for (const t of THEMES) t.arts = [t.art, ...(ARTS[t.id] || "").split(" ").filter((a) => a && a !== t.art)];
  // each region's crest, drawn as line art (24 x 24)
  const CREST = {
    hextech: '<path d="M12 2.6l8.1 4.7v9.4L12 21.4l-8.1-4.7V7.3z"/><path d="M12 7.4l3.3 4.6-3.3 4.6-3.3-4.6z"/>',
    piltover: '<path d="M10.3 5.0L10.6 2.5L13.4 2.5L13.7 5.0L15.7 5.8L17.8 4.3L19.7 6.2L18.2 8.3L19.0 10.3L21.5 10.6L21.5 13.4L19.0 13.7L18.2 15.7L19.7 17.8L17.8 19.7L15.7 18.2L13.7 19.0L13.4 21.5L10.6 21.5L10.3 19.0L8.3 18.2L6.2 19.7L4.3 17.8L5.8 15.7L5.0 13.7L2.5 13.4L2.5 10.6L5.0 10.3L5.8 8.3L4.3 6.2L6.2 4.3L8.3 5.8Z"/><circle cx="12" cy="12" r="3"/>',
    zaun: '<path d="M9 3h6M10.2 3v6.2L5 18.3A1.9 1.9 0 0 0 6.7 21h10.6a1.9 1.9 0 0 0 1.7-2.7L13.8 9.2V3"/><path d="M7.4 15.2h9.2"/><circle cx="10.6" cy="17.8" r=".7"/><circle cx="13.8" cy="18.4" r=".5"/>',
    noxus: '<path d="M12 2.2l2.1 7.3L12 21.5 9.9 9.5z"/><path d="M3.6 6.8l5.6 4.1-1.3 7.6M20.4 6.8l-5.6 4.1 1.3 7.6"/>',
    demacia: '<path d="M12 3v13.5M9.3 15.6h5.4M12 16.5V21"/><path d="M11 7.4C8.3 6.4 5.4 7 3.2 9.2c2.6.1 4.9.9 7.6 2.9M13 7.4c2.7-1 5.6-.4 7.8 1.8-2.6.1-4.9.9-7.6 2.9"/>',
    freljord: '<path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5"/><path d="M9.8 3.8 12 6l2.2-2.2M9.8 20.2 12 18l2.2 2.2M4.4 10.2l3-.8-.8-3M19.6 13.8l-3 .8.8 3M4.4 13.8l3 .8-.8 3M19.6 10.2l-3-.8.8-3"/>',
    ionia: '<ellipse cx="12" cy="7" rx="2.5" ry="4.3"/><ellipse cx="12" cy="7" rx="2.5" ry="4.3" transform="rotate(72 12 12)"/><ellipse cx="12" cy="7" rx="2.5" ry="4.3" transform="rotate(144 12 12)"/><ellipse cx="12" cy="7" rx="2.5" ry="4.3" transform="rotate(216 12 12)"/><ellipse cx="12" cy="7" rx="2.5" ry="4.3" transform="rotate(288 12 12)"/><circle cx="12" cy="12" r="1.2"/>',
    shurima: '<circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.4"/><path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4M4.8 4.8l2.4 2.4M16.8 16.8l2.4 2.4M4.8 19.2l2.4-2.4M16.8 7.2l2.4-2.4"/>',
    targon: '<path d="M2.8 20.5 9.4 10l3 4.6 2.6-3.6 6.2 9.5z"/><path d="M15.6 2.8l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z"/>',
    shadowisles: '<path d="M12 21.2c-3.9 0-6.4-2.8-6.4-6.2 0-3.7 3.1-5.3 3.8-9.8 1.9 1.6 2.8 3.4 3 5.2 1-1.4 1.3-2.8 1.2-4.2 2.6 2 4.8 5.1 4.8 8.8 0 3.4-2.5 6.2-6.4 6.2z"/><circle cx="10" cy="15.2" r=".9"/><circle cx="14" cy="15.2" r=".9"/>',
    bilgewater: '<circle cx="12" cy="4.6" r="2"/><path d="M12 6.6v14.6M8.2 10h7.6M4.6 13.6c.5 4.4 3.9 7.6 7.4 7.6s6.9-3.2 7.4-7.6"/><path d="M3 15.2l1.6-1.6 1.6 1.6M17.8 15.2l1.6-1.6 1.6 1.6"/>',
    bandle: '<path d="M3.8 12.4a8.2 7.4 0 0 1 16.4 0z"/><path d="M9.8 12.4v6.2a2.2 2.2 0 0 0 4.4 0v-6.2"/><circle cx="9" cy="8.8" r="1.1"/><circle cx="14.8" cy="7.6" r="1.3"/><circle cx="16.6" cy="10.6" r=".7"/>',
    ixtal: '<path d="M4.8 19.2C4.8 10.4 10 4.8 19.2 4.8c0 9.2-5.6 14.4-14.4 14.4z"/><path d="M4.8 19.2l9.4-9.4M9.6 14.4h3.6M12.4 11.6V8"/>',
    void: '<path d="M2.4 12S6 5.4 12 5.4 21.6 12 21.6 12 18 18.6 12 18.6 2.4 12 2.4 12z"/><path d="M12 8.2c1.3 1.3 1.3 6.3 0 7.6-1.3-1.3-1.3-6.3 0-7.6z"/>',
  };
  const BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));
  const KEY = "acp-theme";

  // ------------------------------------------------------------------ colours
  const parse = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
  const mix = (a, b, t) => { const x = parse(a), y = parse(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const rgb = (h) => parse(h).join(", ");
  const CHEV = (c) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1.5 1.5 6 6l4.5-4.5' fill='none' stroke='%23${c.slice(1)}' stroke-width='1.8' stroke-linecap='square'/%3E%3C/svg%3E")`;
  const LENS = (c) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23${c.slice(1)}' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5 21 21'/%3E%3C/svg%3E")`;

  function varsFor(t) {   // a theme's few colours -> every variable the stylesheet uses
    const c = t.c, at = (k) => mix(c.bg0, c.tone, k);
    const bg1 = at(0.42), deep = at(0.14), ink = mix(c.accentDk, "#000000", 0.55);
    return {
      "--bg0": c.bg0, "--bg0-rgb": rgb(c.bg0), "--bg1": bg1, "--bg1-rgb": rgb(bg1), "--bg2": at(0.6),
      "--bg-deep": deep, "--bg-deep-rgb": rgb(deep), "--veil-rgb": rgb(mix(c.bg0, "#000000", 0.3)),
      "--glow1": c.glow1, "--glow2": c.glow2, "--panel": `rgba(${rgb(at(0.4))}, 0.86)`,
      "--face": mix("#1e2328", c.tone, 0.35), "--face2": mix("#141a20", c.tone, 0.3),
      "--surface": at(0.58), "--surface2": at(0.38), "--surface-hi": at(0.9), "--surface-hi2": at(0.48),
      "--chip-bg": at(0.36), "--field": at(0.66), "--field2": at(0.25), "--rail": at(0.2), "--rail2": at(0.26), "--kbd": at(0.4),
      "--accent": c.accent, "--accent-rgb": rgb(c.accent), "--accent-hi": c.accentHi, "--accent-hi-rgb": rgb(c.accentHi),
      "--accent-dk": c.accentDk, "--accent-dk-rgb": rgb(c.accentDk),
      "--accent-mid": mix(c.accent, c.accentDk, 0.42), "--accent-soft": mix(c.accent, c.accentHi, 0.45),
      "--accent-shade": mix(c.accent, c.accentDk, 0.62), "--accent-deep": mix(c.accentDk, c.bg0, 0.5),
      "--accent-ink": ink, "--accent-ink-rgb": rgb(ink),
      "--accent-glint-rgb": rgb(mix(c.accentHi, "#ffffff", 0.5)), "--accent-lit-rgb": rgb(mix(c.accentHi, "#ffffff", 0.7)),
      "--energy": c.energy, "--energy-rgb": rgb(c.energy), "--energy-hi": c.energyHi, "--energy-hi-rgb": rgb(c.energyHi),
      "--energy-dk": c.energyDk, "--energy-dk-rgb": rgb(c.energyDk),
      "--energy-pale": mix(c.energyHi, "#ffffff", 0.6), "--energy-glint": mix(c.energyHi, "#ffffff", 0.4),
      "--energy-lit": mix(c.energyHi, "#ffffff", 0.7),
      "--energy-face": mix(c.energyDk, c.bg0, 0.62), "--energy-face2": at(0.45),
      "--energy-face-hi": mix(c.energyDk, c.bg0, 0.45), "--energy-face-hi2": at(0.6),
      "--energy-r": mix(c.energy, "#ffffff", 0.15), "--energy-r2": mix(c.energy, c.energyDk, 0.55),
      "--text": c.text, "--text-dim": mix(c.text, c.bg0, 0.36), "--white": c.white,
      "--chev": CHEV(c.accent), "--chev-hi": CHEV(c.accentHi), "--search-icon": LENS(c.accent),
    };
  }

  // -------------------------------------------------------------------- apply
  const root = document.documentElement;
  let current = "hextech", applied = [];
  let pending = null;   // a theme on its way in (its picture still loading)
  // A pick here goes to the server, which tells every screen (this one too) through its long poll.
  // While this page's own pick is on its way, and for a moment after, what the server says is older than
  // what's on screen: following it would switch the theme back and forth.
  let sending = 0, pickedAt = 0;
  function setVars(t) {
    for (const k of applied) root.style.removeProperty(k);
    applied = [];
    const v = t.id === "hextech" ? {} : varsFor(t);   // (Hextech is the stylesheet's own colours)
    v["--art"] = `url("${SPLASH(t.art)}")`;
    v["--art-pos"] = t.pos;
    for (const [k, val] of Object.entries(v)) { root.style.setProperty(k, val); applied.push(k); }
    root.dataset.theme = t.id;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t.c.bg0;
    current = t.id;
    resetArt();
    ambient.theme(t.id);
    document.querySelectorAll("[data-theme-btn]").forEach(paintButton);
    document.querySelectorAll(".th-tile").forEach((el) => el.classList.toggle("on", el.dataset.theme === t.id));
  }
  function apply(id, opts = {}) {
    const t = BY_ID[id] || BY_ID.hextech;
    if (opts.save !== false) { try { localStorage.setItem(KEY, t.id); } catch (e) { /* private mode */ } }
    if (opts.share) {   // the tracker window and your phone follow
      sending++;
      pickedAt = Date.now();
      fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: t.id }) })
        .catch(() => {}).finally(() => { sending--; pickedAt = Date.now(); });
    }
    if (t.id === (pending || current) && root.dataset.theme) return;   // already on, or on its way
    if (!opts.fade || !document.body) {
      pending = null;
      root.classList.remove("theme-swap");
      return setVars(t);
    }
    // get the new picture ready first (downloaded and decoded, so the switch itself is one quick frame)
    pending = t.id;
    const img = new Image();
    img.src = SPLASH(t.art);
    const ready = (img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej; })).catch(() => {});
    const late = new Promise((res) => setTimeout(res, 1600));   // a slow connection doesn't hold the colours up
    if (opts.at && document.startViewTransition && fxMode() === "full" && !document.hidden) {
      Promise.race([ready, late]).then(() => {
        if (pending !== t.id) return;   // another theme was picked meanwhile
        pending = null;
        portal(t, opts.at);
      });
      return;
    }
    // otherwise: fade the old picture out, then recolour everything and fade the new one in
    root.classList.add("theme-swap");
    const faded = new Promise((res) => setTimeout(res, 200));   // (the fade-out's length)
    Promise.race([Promise.all([ready, faded]), late]).then(() => {
      if (pending !== t.id) return;   // another theme was picked meanwhile
      pending = null;
      setVars(t);
      requestAnimationFrame(() => root.classList.remove("theme-swap"));
    });
  }
  // A region picked from its tile (Full effects): the new region opens out from that point like a portal. The
  // browser photographs the page, switches the theme underneath, and the new look grows in a circle from the
  // tile to the far corners while the region's particles burst from its centre (style.css turns off the
  // browser's own cross-fade for this). Without view transitions it's the fade above. The circle opens fast and
  // slows at the corners, so it answers the click at once (a slow start, 10% open after a quarter of a second,
  // felt like lag), and it's short: while it plays the browser takes no clicks on the page.
  function portal(t, { x, y }) {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    let vt;
    try { vt = document.startViewTransition(() => setVars(t)); } catch (e) { return setVars(t); }
    vt.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(.25, .7, .3, 1)", pseudoElement: "::view-transition-new(root)" });
      ambient.cast(x, y, 1.6);
    }).catch(() => {});
  }
  function fromServer(p) {   // the board, the tracker or your phone picked a theme: follow it here
    const id = typeof p === "string" ? p : p?.theme;
    if (sending || Date.now() - pickedAt < 2000) return;   // (this page's own pick: see above)
    if (id && BY_ID[id] && id !== (pending || current)) apply(id, { fade: true });
  }
  // ----------------------------------------------------- the region's champions, one after another
  // Every ART_EVERY_MS the next champion of the region fades in, over ART_FADE_MS. Its picture is downloaded
  // and decoded first (one that won't load is skipped), so a fade never shows half an image. Two pictures
  // take turns: the page's own (body::before, the theme's --art) and a layer just above it (.art-fade). The
  // one coming in fades in while the other fades out, and a picture only ever changes while it's out of
  // sight. It rests while the page is hidden (another tab, a minimised window) and with data saver on.
  // (A slow fade has no movement in it, so it stays on with "reduce motion" too: a fade is what that
  // setting swaps movement for.)
  const ART_EVERY_MS = 7000, ART_FADE_MS = 2800;   // (a new champion every 7 s, 2.8 s of it the fade)
  root.style.setProperty("--art-fade", `${ART_FADE_MS}ms`);   // (the stylesheet's fades take this long too)
  let artTimer = 0, artIdx = 0, artLayer = null, artOnLayer = false, artFadeEnd = 0;
  let artRun = 0;   // (a new theme, or a newer turn, retires a turn that's still getting its picture ready)
  function artLayerEl() {
    if (!document.body) return null;
    if (!artLayer) {
      artLayer = document.createElement("div");
      artLayer.className = "art-fade";
      artLayer.setAttribute("aria-hidden", "true");
    }
    if (!artLayer.isConnected) {
      document.body.prepend(artLayer);   // (first in <body>: over the page's picture, under the dark wash)
      void getComputedStyle(artLayer).opacity;   // (so its first fade starts from nothing)
    }
    return artLayer;
  }
  const artPos = (t, id) => (id === t.art ? t.pos : "center 20%");
  function scheduleArt(ms = ART_EVERY_MS) {
    clearTimeout(artTimer);
    const t = BY_ID[current];
    if (navigator.connection?.saveData || document.hidden || root.classList.contains("in-game") || !t || t.arts.length < 2) return;
    artTimer = setTimeout(nextArt, ms);
  }
  function resetArt() {   // a theme was (re)applied: its own first picture (the page's), then its champions again
    artRun++;
    artIdx = 0;
    artOnLayer = false;
    artFadeEnd = 0;
    root.classList.remove("art-out", "art-back");
    artLayer?.classList.remove("on");
    scheduleArt();
  }
  async function nextArt() {
    const t = BY_ID[current], run = ++artRun;
    if (pending || !t) return scheduleArt();   // (a theme on its way in starts its own)
    if (Date.now() < artFadeEnd) return scheduleArt(artFadeEnd - Date.now());   // (one fade at a time)
    let idx = artIdx;
    for (let tries = 1; tries < t.arts.length; tries++) {
      idx = (idx + 1) % t.arts.length;
      const id = t.arts[idx], src = SPLASH(id);
      const img = new Image();
      img.src = src;
      try {
        await (img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej; }));
      } catch (e) {
        if (run !== artRun) return;
        continue;   // (that picture won't load: the next one)
      }
      if (run !== artRun) return;   // (a new theme took over meanwhile: it has its own timer)
      const layer = artLayerEl();
      if (pending || document.hidden || !layer) return scheduleArt();
      artIdx = idx;
      if (artOnLayer) {   // back to the page's own picture: it changes while it's out of sight, then fades in
        root.style.setProperty("--art", `url("${src}")`);
        root.style.setProperty("--art-pos", artPos(t, id));
        root.classList.add("art-back");
        root.classList.remove("art-out");
        layer.classList.remove("on");
      } else {   // the layer: the same
        layer.style.backgroundImage = `url("${src}")`;
        layer.style.backgroundPosition = artPos(t, id);
        root.classList.add("art-out");
        root.classList.remove("art-back");
        layer.classList.add("on");
      }
      artOnLayer = !artOnLayer;
      artFadeEnd = Date.now() + ART_FADE_MS + 100;
      return scheduleArt(ART_EVERY_MS);
    }
    scheduleArt();   // none of the others would load just now: try again later
  }
  document.addEventListener("visibilitychange", () => (document.hidden ? clearTimeout(artTimer) : scheduleArt()));

  // ----------------------------------------------------------- effects: Full, Calm, or as Windows says
  // Windows' "Animation effects" switch reaches every page as prefers-reduced-motion. The site follows it
  // until you choose in the theme picker: Full plays every animation (the lock-in, the win meter, the
  // draft-complete reveal, the region particles), Calm keeps the page still and only fades. The choice is
  // html.fx-full / html.fx-calm (set here, in <head>, before anything is drawn) and stays on this device.
  const FX_KEY = "acp-fx", PARTS_KEY = "acp-particles", HINT_KEY = "acp-fx-hint";
  const osCalm = matchMedia("(prefers-reduced-motion: reduce)");
  const readLS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  let fxPref = readLS(FX_KEY);
  if (!["full", "calm", "auto"].includes(fxPref)) fxPref = "auto";
  let partsOn = readLS(PARTS_KEY) !== "off";
  const fxMode = () => (fxPref === "auto" ? (osCalm.matches ? "calm" : "full") : fxPref);
  function applyFx() {
    const calm = fxMode() === "calm";
    root.classList.toggle("fx-calm", calm);
    root.classList.toggle("fx-full", !calm);
    ambient.restart();
    paintFx();
  }
  function setFx(mode) { fxPref = mode; writeLS(FX_KEY, mode); writeLS(HINT_KEY, "1"); applyFx(); }
  function setParticles(on) { partsOn = !!on; writeLS(PARTS_KEY, on ? "on" : "off"); ambient.restart(); paintFx(); }
  osCalm.addEventListener?.("change", () => { if (fxPref === "auto") applyFx(); });
  function setInGame(on) {   // (app.js: your game is running) particles and the art turns rest until it ends
    if (root.classList.contains("in-game") === !!on) return;
    root.classList.toggle("in-game", !!on);
    ambient.restart();
    if (on) clearTimeout(artTimer); else scheduleArt();
  }

  // ------------------------------------------------------------------------------- region particles
  // One canvas behind the page (over the champion art and its dark wash, under everything else) with a
  // light field for the region, in the theme's own colours: Hextech sparks, Noxus embers, Freljord snow,
  // Ionia petals, Shurima sand, Targon stars, Void motes drawn to the centre... It only runs while the
  // page is in view: not in another tab, not while your game is on, not with particles switched off; with
  // Calm effects it holds still. About 20-70 particles (fewer on a small window), about 55 frames a second.
  // It answers the mouse: particles part around the pointer and are swept along when it moves (Targon's stars
  // near it join up into constellations), and a click on empty space casts the region's own burst there
  // (a puff of snow, a swirl of petals, rising embers or bubbles; the Void's motes are pulled in instead).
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
  const ambient = (() => {
    const GLOW = new Set(["glow", "ember", "star", "void"]);   // (these add light: drawn with "lighter")
    const PUSH = { star: 0.2, wisp: 0.6 };   // how hard the pointer pushes (stars barely move, mist drifts aside)
    const CAST = { snow: 50, petal: 36, leaf: 40, bubble: -70, ember: -80, wisp: -12 };   // a cast's pull: + falls, - rises
    let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, last = 0, clock = 0;
    let preset = PRESETS.hextech, rgbs = [], sprites = [], parts = [], bursts = [], casts = [], rings = [], shooting = null;
    const ptr = { x: 0, y: 0, vx: 0, vy: 0, at: 0, on: false };   // the mouse: where, how fast, when it last moved
    const rnd = (a, b) => a + Math.random() * (b - a);
    const rgbOf = (c) => {
      c = (c || "").trim();
      const h = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (h) {
        const x = h[1].length === 3 ? h[1].replace(/./g, "$&$&") : h[1];
        return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)).join(",");
      }
      const m = c.match(/rgba?\(([^)]+)\)/);
      return m ? m[1].split(",").slice(0, 3).join(",") : "240,230,210";
    };
    function sprite(rgb, hard) {   // a soft round light, drawn once per colour and scaled for each particle
      const c = document.createElement("canvas");
      c.width = c.height = 64;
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
      const cs = getComputedStyle(root);
      rgbs = preset.cols.map((k) => rgbOf(cs.getPropertyValue(`--${k}`)));
      sprites = rgbs.map((rgb) => sprite(rgb, preset.kind === "ember" || preset.kind === "star"));
    }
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
      const n = Math.round(preset.n * Math.min(1.35, Math.max(0.32, area)));
      parts = Array.from({ length: n }, () => spawn({}, true));
      shooting = null;
    }
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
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
          ctx.fillStyle = `rgb(${rgbs[p.c]})`;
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
        ctx.strokeStyle = `rgba(${rgbs[p.c]},.9)`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.283); ctx.stroke();
        ctx.fillStyle = `rgba(${rgbs[p.c]},.5)`;
        ctx.beginPath(); ctx.arc(-p.s * 0.35, -p.s * 0.35, p.s * 0.22, 0, 6.283); ctx.fill();
      } else if (kind === "petal") {
        ctx.fillStyle = `rgba(${rgbs[p.c]},.85)`;
        ctx.scale(1, 0.55 + 0.35 * Math.sin(p.ph + clock * 2));   // (it turns as it falls)
        ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.62, 0, 0, 6.283); ctx.fill();
      } else if (kind === "leaf") {
        ctx.scale(1, 0.7 + 0.3 * Math.sin(p.ph + clock * 1.6));
        ctx.fillStyle = `rgba(${rgbs[p.c]},.8)`;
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
    function step(dt) {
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
      casts = casts.filter((p) => p.life < p.max);
      for (const r of rings) r.life += dt;
      rings = rings.filter((r) => r.life < r.max);
      if (P.kind === "star") {   // now and then a shooting star crosses the top of the sky
        if (!shooting && Math.random() < dt / 7) shooting = { x: rnd(W * 0.1, W * 0.7), y: rnd(10, H * 0.3), vx: rnd(380, 560), vy: rnd(90, 160), life: 0 };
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
      if (preset.kind === "star" && ptr.on && fxMode() === "full") constellations();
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
      const near = [], R = 260, LINK = 160;
      for (const p of parts) {
        const x = p.x + p.ox, y = p.y + p.oy, d = Math.hypot(x - ptr.x, y - ptr.y);
        if (d < R) near.push([x, y, d]);
      }
      ctx.strokeStyle = `rgb(${rgbs[1] || rgbs[0]})`;
      ctx.lineWidth = 0.9;
      for (let i = 0; i < near.length; i++) {
        for (let j = i + 1; j < near.length; j++) {
          const [x1, y1, d1] = near[i], [x2, y2, d2] = near[j], d = Math.hypot(x1 - x2, y1 - y2);
          if (d > LINK) continue;
          ctx.globalAlpha = Math.min(1, (1 - d / LINK) * (1 - Math.max(d1, d2) / R) * 1.4);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
    const fieldOn = () => partsOn && !document.hidden && !root.classList.contains("in-game");
    // Drawn on every frame of the screen, up to about 130 a second: a faster screen gets every 2nd or 3rd frame,
    // on an even beat (144 Hz: 72 a second, 240 Hz: 120). (The old floor of 17 ms between drawings was just over
    // one frame of a 60 Hz screen, 16.7 ms, so it drew every 2nd frame there, 30 a second, and 40 on a 120 Hz
    // screen: a cast looked choppy, and its first drawing could come 2 frames after the click.)
    function frame(now) {
      raf = 0;
      if (now - last < 7.5) { raf = requestAnimationFrame(frame); return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      const field = fieldOn() && fxMode() === "full";
      if (field) step(dt);
      else {
        casts = []; rings = [];   // (a cast ends with the field: hidden, in game, switched off or calm)
        if (!bursts.length) { ctx.clearRect(0, 0, W, H); return; }
      }
      for (const b of bursts) { b.life += dt; b.vy += 120 * dt; b.vx *= 1 - dt * 1.4; b.x += b.vx * dt; b.y += b.vy * dt; }
      bursts = bursts.filter((b) => b.life < b.max);
      if (!field) { const keep = parts; parts = []; draw(); parts = keep; } else draw();
      if (field || bursts.length) raf = requestAnimationFrame(frame);
    }
    function go() { last = performance.now() - 16.7; raf = requestAnimationFrame(frame); }   // (from rest: its first frame draws)
    function restart() {
      if (!cv) return;
      cancelAnimationFrame(raf);
      raf = 0;
      cv.classList.toggle("off", !partsOn);
      if (!fieldOn() && !bursts.length) return;   // (hidden, in game or off: nothing runs)
      if (!fieldOn()) return go();
      if (fxMode() === "calm") { draw(); return; }   // Calm: the same field, holding still
      go();
    }
    function theme(id) {
      preset = PRESETS[id] || PRESETS.hextech;
      if (!cv) return;
      colours();
      casts = []; rings = [];
      seed();
      restart();
    }
    function start() {
      if (cv || !document.body) return;
      cv = document.createElement("canvas");
      cv.className = "fx-canvas";
      cv.setAttribute("aria-hidden", "true");
      document.body.append(cv);
      ctx = cv.getContext("2d");
      size();
      theme(current);
      let t = 0;
      window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { size(); seed(); restart(); }, 150); });
      document.addEventListener("visibilitychange", restart);
      window.addEventListener("pointermove", (e) => {   // (the mouse or a pen: a finger is scrolling the page)
        if (e.pointerType === "touch") return;
        const now = performance.now(), dt = (now - ptr.at) / 1000;
        const cap = (v) => Math.max(-3000, Math.min(3000, v));
        if (ptr.on && dt > 0.001 && dt < 0.1) {   // its speed, smoothed
          ptr.vx = ptr.vx * 0.6 + cap((e.clientX - ptr.x) / dt) * 0.4;
          ptr.vy = ptr.vy * 0.6 + cap((e.clientY - ptr.y) / dt) * 0.4;
        }
        ptr.x = e.clientX;
        ptr.y = e.clientY;
        ptr.at = now;
        ptr.on = true;
      }, { passive: true });
      root.addEventListener("pointerleave", () => { ptr.on = false; ptr.vx = ptr.vy = 0; });
      // a click on empty space (the page itself, not anything on it) casts the region's burst there
      document.addEventListener("pointerdown", (e) => {
        const t = e.target;
        if (e.button === 0 && (t === document.body || t === root || t.matches?.("main"))) cast(e.clientX, e.clientY);
      }, { passive: true });
    }
    function burst(x, y, o = {}) {   // light thrown from (x, y): o.dir -1 left / 1 right / 0 all round, o.rgb, o.n
      if (!cv || !partsOn || fxMode() !== "full" || document.hidden) return;
      const sp = sprite(o.rgb || rgbs[0] || "240,230,210", true);
      for (let i = 0; i < (o.n || 46); i++) {
        const ang = o.dir ? (o.dir > 0 ? 0 : Math.PI) + rnd(-0.9, 0.9) : rnd(0, 6.283);
        const v = rnd(140, 420);
        bursts.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - rnd(40, 160), s: rnd(0.8, 2.2), life: 0, max: rnd(0.7, 1.4), sp });
      }
      if (!raf) go();
    }
    function cast(x, y, k = 1) {   // the region's own burst at (x, y); k scales it (the portal's is bigger)
      if (!cv || !fieldOn() || fxMode() !== "full") return;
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
    return { theme, restart, start, burst, cast };
  })();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ambient.start); else ambient.start();
  root.classList.toggle("fx-calm", fxMode() === "calm");
  root.classList.toggle("fx-full", fxMode() !== "calm");

  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* */ }
  apply(saved || "hextech", { save: false });

  // ------------------------------------------------------------- the picker
  const crest = (id, cls = "") => `<svg class="crest ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${CREST[id] || CREST.hextech}</svg>`;
  function paintButton(b) {
    const t = BY_ID[current];
    b.innerHTML = `${crest(t.id)}<span class="th-btn-label">Theme</span>`;
    b.title = `Theme: ${t.name}. Choose a region: its colours and art for the whole site`;
  }
  let box = null;
  const X_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  function paintFx() {   // the picker's Effects row, when it's been drawn
    const fx = document.querySelector(".th-fx");
    if (!fx) return;
    fx.querySelectorAll("[data-fx]").forEach((b) => {
      const on = b.dataset.fx === fxPref;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", String(on));
    });
    fx.querySelector("#thParticles").checked = partsOn;
    fx.querySelector(".th-fx-note").textContent = fxPref === "auto"
      ? (osCalm.matches ? "Windows has its animation effects off, so the site stays calm: choose Full to see every animation."
        : "Following Windows: its animation effects are on, so every animation plays.")
      : fxPref === "full" ? "Every animation plays: the lock-in, the win meter, the draft-complete reveal and the region's particles, which part around your pointer. Click any empty space to cast your region's magic."
        : "Calm: nothing moves across the page; changes fade in place.";
  }
  function openPicker() {
    if (!box) {
      box = document.createElement("div");
      box.className = "th-modal";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", "Choose a theme");
      box.innerHTML = `<div class="th-box"><button class="modal-x th-x" aria-label="Close" title="Close (Esc)">${X_ICON}</button>
        <h2 class="th-title">Choose your region</h2>
        <p class="th-lead">Colours, buttons, champion art and particles for the whole site, here, in the draft tracker and on your phone. The Blue and Red team colours stay the same.</p>
        <div class="th-grid">${THEMES.map((t) => `<button class="th-tile" data-theme="${t.id}" style="--t-a:${t.c.accent};--t-e:${t.c.energy};--t-bg:${t.c.bg0}">
          <span class="th-art" style="background-image:url('${SPLASH(t.art)}');background-position:${t.pos}"></span>
          <span class="th-crest">${crest(t.id)}</span>
          <span class="th-text"><span class="th-name">${t.name}</span><span class="th-tag">${t.tag}</span></span>
          <span class="th-check" aria-hidden="true"></span></button>`).join("")}</div>
        <div class="th-fx">
          <span class="th-fx-label" id="thFxLabel">Effects</span>
          <div class="seg th-fx-seg" role="radiogroup" aria-labelledby="thFxLabel">
            <button type="button" role="radio" data-fx="full">Full</button><button type="button" role="radio" data-fx="calm">Calm</button><button type="button" role="radio" data-fx="auto">Match Windows</button>
          </div>
          <label class="chk"><input type="checkbox" id="thParticles"> Region particles</label>
          <p class="th-fx-note" aria-live="polite"></p>
        </div></div>`;
      document.body.appendChild(box);
      box.addEventListener("click", (e) => {
        const tile = e.target.closest(".th-tile");
        if (tile) {   // (the portal opens from where you clicked; from the keyboard, from the tile's middle)
          const b = tile.getBoundingClientRect();
          const at = e.detail ? { x: e.clientX, y: e.clientY } : { x: b.left + b.width / 2, y: b.top + b.height / 2 };
          return apply(tile.dataset.theme, { fade: true, share: true, at });
        }
        const fx = e.target.closest("[data-fx]");
        if (fx) return setFx(fx.dataset.fx);
        if (e.target === box || e.target.closest(".th-x")) closePicker();
      });
      box.querySelector("#thParticles").addEventListener("change", (e) => setParticles(e.target.checked));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && box.classList.contains("open")) closePicker(); });
    }
    box.querySelectorAll(".th-tile").forEach((el) => el.classList.toggle("on", el.dataset.theme === current));
    paintFx();
    box.classList.add("open");
    box.querySelector(".th-tile.on")?.focus({ preventScroll: true });
  }
  function closePicker() { box?.classList.remove("open"); }

  function wire() {
    document.querySelectorAll("[data-theme-btn]").forEach((b) => { paintButton(b); b.addEventListener("click", openPicker); });
    fetch("/api/prefs", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((p) => fromServer(p)).catch(() => {});
    // Windows' animation effects are off and nothing was chosen here yet: say so once, with the way to turn them on
    if (fxPref === "auto" && osCalm.matches && !readLS(HINT_KEY)) {
      setTimeout(() => {
        if (!window.acpToast || readLS(HINT_KEY)) return;
        writeLS(HINT_KEY, "1");
        window.acpToast("Windows has its animation effects off, so this site keeps its motion calm.",
          { action: "Turn effects on", run: () => setFx("full"), ms: 14000 });
      }, 2500);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();

  window.ACPTheme = { THEMES, apply, fromServer, openPicker, current: () => current, crest, nextArt };
  // effects for the pages: is everything allowed to move, light thrown from a point, your game running
  window.ACPFx = { full: () => fxMode() === "full", mode: () => fxPref, set: setFx, particles: setParticles,
    burst: (x, y, o) => ambient.burst(x, y, o), cast: (x, y, k) => ambient.cast(x, y, k), setInGame };
})();
