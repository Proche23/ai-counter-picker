"use strict";
/* Region themes: Hextech (the default) and the regions of Runeterra. Each one recolors the whole site
   (frames, glows, backgrounds; the Blue and Red team colors never change) and puts that region's champion
   art behind everything, dimmed. Loaded in <head> on every page, so the saved theme is on before the page
   is drawn. The choice is shared by the board and the draft tracker window (/api/prefs). */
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

  // ------------------------------------------------------------- each region's own shapes and touch
  // Beyond its colours, every region has shapes of its own, drawn here as small line drawings in its colours:
  // its crest before each card title, an ornament in the cards' top corners (Hextech brackets, Piltover's deco
  // steps, Zaun's pipes, Noxian spikes, Demacian wings, icicles, a brush curl, a sun, stars, chains, rope,
  // bubbles, vines, tendrils), a faint pattern over the page (a honeycomb, deco fans, chevrons, snowflakes,
  // waves, a star field...), its crest on a suggestion under the mouse, and its own click: a ring in its shape
  // (a hexagon, a cog, a snowflake, a sun, a ripple, a rift...) and bits thrown off the way that region moves:
  // shards, rising embers or bubbles, swirling petals or leaves, falling drops or confetti, motes pulled in.
  const f1 = (n) => Math.round(n * 10) / 10;
  const P = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const poly = (pts) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;
  const ngon = (cx, cy, r, n, rot = -Math.PI / 2) => Array.from({ length: n }, (_, k) => P(cx, cy, r, rot + (k * 2 * Math.PI) / n));
  const pth = (d) => `<path d='${d}'/>`;
  const circ = (cx, cy, r) => `<circle cx='${f1(cx)}' cy='${f1(cy)}' r='${f1(r)}'/>`;
  const svgUrl = (vb, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}'>${body}</svg>`)}")`;
  function cog(cx, cy, ro, ri, n) {   // a gear's outline with n teeth
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI, w = Math.PI / n;
      pts.push(P(cx, cy, ri, a - w * 0.62), P(cx, cy, ro, a - w * 0.36), P(cx, cy, ro, a + w * 0.36), P(cx, cy, ri, a + w * 0.62));
    }
    return pth(poly(pts));
  }
  function flake(cx, cy, r) {   // six arms, each with a pair of branches
    let d = "";
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 2, [x, y] = P(cx, cy, r, a), [bx, by] = P(cx, cy, r * 0.56, a);
      d += `M${cx} ${cy}L${f1(x)} ${f1(y)}`;
      for (const s of [-1, 1]) { const [ex, ey] = P(bx, by, r * 0.34, a + s * 0.8); d += `M${f1(bx)} ${f1(by)}L${f1(ex)} ${f1(ey)}`; }
    }
    return pth(d);
  }
  const rays = (cx, cy, r0, r1, n, rot = 0) => pth(Array.from({ length: n }, (_, k) => {
    const a = rot + (k * 2 * Math.PI) / n, [x0, y0] = P(cx, cy, r0, a), [x1, y1] = P(cx, cy, r1, a);
    return `M${f1(x0)} ${f1(y0)}L${f1(x1)} ${f1(y1)}`;
  }).join(""));
  const wavy = (cx, cy, r, amp, lobes) => pth(poly(Array.from({ length: 72 }, (_, k) => {
    const a = (k / 72) * 2 * Math.PI;
    return P(cx, cy, r + amp * Math.sin(lobes * a), a);
  })));
  const star4 = (cx, cy, r, w) => pth(poly([[cx, cy - r], [cx + w, cy - w], [cx + r, cy], [cx + w, cy + w], [cx, cy + r], [cx - w, cy + w], [cx - r, cy], [cx - w, cy - w]]));
  // the click ring (48 x 48, its centre at 24, 24)
  const RING = {
    hextech: pth(poly(ngon(24, 24, 18, 6))) + pth("M24 15.5L30.5 24L24 32.5L17.5 24Z"),
    piltover: cog(24, 24, 19, 15, 10) + circ(24, 24, 6),
    zaun: pth(poly(ngon(24, 24, 13, 6, 0))) + ngon(24, 24, 13, 6, 0).map(([x, y]) => circ(x, y, 3.2)).join("") + circ(24, 24, 5.5),
    noxus: pth("M9 35L27 7M16 41L36 11M24 44L41 19"),
    demacia: rays(24, 24, 6, 22, 4, -Math.PI / 2) + rays(24, 24, 7, 14, 4, -Math.PI / 4) + pth("M24 19L29 24L24 29L19 24Z"),
    freljord: flake(24, 24, 20),
    ionia: Array.from({ length: 5 }, (_, k) => `<ellipse cx='24' cy='13.5' rx='5' ry='9.5' transform='rotate(${k * 72} 24 24)'/>`).join("") + circ(24, 24, 2.4),
    shurima: circ(24, 24, 8) + rays(24, 24, 12, 20, 12) + circ(24, 24, 3),
    targon: star4(24, 24, 21, 3.4) + circ(24, 24, 7.5),
    shadowisles: wavy(24, 24, 15, 2.6, 5) + wavy(24, 24, 8.5, 1.6, 4),
    bilgewater: "<ellipse cx='24' cy='24' rx='21' ry='8.5'/><ellipse cx='24' cy='24' rx='11.5' ry='4.6'/>",
    bandle: pth(poly(Array.from({ length: 16 }, (_, k) => P(24, 24, k % 2 ? 11 : 21, -Math.PI / 2 + (k * Math.PI) / 8)))),
    ixtal: pth(poly(ngon(24, 25, 19, 3))) + pth(poly(ngon(24, 23, 9, 3, Math.PI / 2))),
    void: pth("M3 24Q24 4 45 24Q24 44 3 24Z") + pth("M24 14Q28.5 24 24 34Q19.5 24 24 14Z"),
  };
  // the bits a click throws off (12 x 12, filled)
  const BIT = {
    diamond: pth("M6 0L12 6L6 12L0 6Z"),
    shard: pth("M6 0L8.2 6L6 12L3.8 6Z"),
    twinkle: pth("M6 0L7.1 4.9L12 6L7.1 7.1L6 12L4.9 7.1L0 6L4.9 4.9Z"),
    ring: "<circle cx='6' cy='6' r='4.4' fill='none' stroke='#fff' stroke-width='1.5'/>" + circ(4.5, 4.4, 1.1),
    ember: pth("M6 0C8.7 3.7 10.6 6.4 10.6 8.2A4.6 4.6 0 0 1 1.4 8.2C1.4 6.4 3.3 3.7 6 0Z"),
    ray: pth("M0 5H12V7H0Z"),
    petal: "<ellipse cx='6' cy='6' rx='5.7' ry='3.1'/>",
    rect: pth("M1 3.6H11V8.4H1Z"),
    leaf: pth("M6 0C10.2 3 10.2 9 6 12C1.8 9 1.8 3 6 0Z"),
  };
  // how each region's click moves. ring: out (opens and turns), in (closes on the point), slash, bloom, twinkle,
  // ripple, pop. move: polar (straight out), swirl (out on a curve), rise, fall (up, then down), drift (blown
  // sideways), in (pulled into the point). bit "soft": a round glow instead of a shape.
  // size: a bit's width and height in px (vary: how much bigger or smaller each one may be); ringCol: the ring's
  // colour when it isn't the accent; rings: 2 for a second ring just after the first.
  const SIG = {
    hextech: { ring: "out", spin: 30, bit: "diamond", n: 6, move: "polar", r: [26, 38], size: [5, 5], vary: 0.2, cols: ["energy-hi", "accent-hi"], glow: "energy" },
    piltover: { ring: "out", spin: 72, bit: "twinkle", n: 6, move: "polar", r: [24, 36], size: [8, 8], vary: 0.3, cols: ["accent-hi", "energy"], glow: "accent" },
    zaun: { ring: "out", spin: -24, bit: "ring", n: 7, move: "rise", spread: 26, up: [34, 60], size: [7, 7], vary: 0.35, cols: ["accent", "energy", "accent-hi"], glow: "accent" },
    noxus: { ring: "slash", bit: "ember", n: 8, move: "rise", spread: 30, up: [30, 58], size: [4, 6], vary: 0.35, cols: ["energy", "accent", "energy-hi"], glow: "accent" },
    demacia: { ring: "out", spin: 22.5, bit: "ray", n: 8, move: "polar", orient: true, r: [30, 42], size: [13, 3], vary: 0.2, cols: ["accent-hi", "white"], glow: "accent-hi" },
    freljord: { ring: "out", spin: 60, bit: "shard", n: 6, move: "polar", orient: true, r: [26, 40], size: [6, 11], vary: 0.25, cols: ["white", "energy-hi"], glow: "energy-hi" },
    ionia: { ring: "bloom", spin: 72, bit: "petal", n: 6, move: "swirl", sweep: 120, r: [30, 42], size: [10, 6], vary: 0.2, cols: ["accent", "accent-hi", "energy"], glow: "accent" },
    shurima: { ring: "out", spin: 30, bit: "soft", n: 10, move: "drift", r: [20, 34], drift: 26, size: [5, 5], vary: 0.35, cols: ["accent-hi", "accent"], glow: "accent" },
    targon: { ring: "twinkle", spin: 45, bit: "twinkle", n: 5, move: "polar", r: [24, 42], size: [10, 10], vary: 0.4, cols: ["white", "accent-hi", "energy"], glow: "accent-hi" },
    shadowisles: { ring: "in", spin: -50, bit: "soft", n: 5, move: "rise", spread: 20, up: [26, 46], size: [16, 16], vary: 0.3, cols: ["accent", "energy"], glow: "accent" },
    bilgewater: { ring: "ripple", rings: 2, ringCol: "energy", bit: "ember", n: 6, move: "fall", spread: 30, up: [16, 28], fall: [20, 34], size: [5, 7], vary: 0.25, cols: ["energy", "energy-hi"], glow: "energy" },
    bandle: { ring: "pop", spin: 22.5, bit: "rect", n: 11, move: "fall", spread: 44, up: [22, 42], fall: [14, 32], size: [7, 4], vary: 0.2, cols: ["accent", "energy", "accent-hi", "energy-hi"], glow: "accent-hi", spinBits: 540 },
    ixtal: { ring: "out", spin: 120, bit: "leaf", n: 5, move: "swirl", sweep: -140, r: [28, 40], size: [9, 11], vary: 0.2, cols: ["accent", "energy", "accent-hi"], glow: "accent" },
    void: { ring: "in", spin: 90, bit: "soft", n: 9, move: "in", r: [36, 50], size: [6, 6], vary: 0.35, cols: ["accent", "energy", "accent-hi"], glow: "energy" },
  };
  // the cards' top-left corner ornament (32 x 32; the top-right one is its mirror image). A = the accent colour,
  // E = the energy colour.
  const ORN = {
    hextech: (A, E) => `<path d='M1.5 24V7L7 1.5H24' stroke='${A}' stroke-width='1.6'/><path d='M6 16V9.5L9.5 6H16' stroke='${E}' stroke-width='1.1'/>${`<path d='M4 4L7.5 4L4 7.5Z' fill='${A}'/>`}`,
    piltover: (A, E) => `<path d='M1.5 26V1.5H26' stroke='${A}' stroke-width='1.6'/><path d='M6 22V14H10V10H14V6H22' stroke='${A}' stroke-width='1.1'/><circle cx='5.5' cy='5.5' r='1.6' fill='${E}'/>`,
    zaun: (A, E) => `<path d='M1.5 28V12A10.5 10.5 0 0 1 12 1.5H28' stroke='${A}' stroke-width='1.5'/><path d='M7 28V12A5 5 0 0 1 12 7H28' stroke='${A}' stroke-width='1.1'/><path d='M18 0.5V8M0.5 18H8' stroke='${E}' stroke-width='1.6'/><circle cx='4.3' cy='30' r='1.4' fill='${E}'/>`,
    noxus: (A, E) => `<path d='M1.5 26V1.5H26' stroke='${A}' stroke-width='1.6'/><path d='M1.5 1.5L13 5L5 13Z' fill='${A}'/><path d='M12 1.5L15 5L18 1.5M1.5 12L5 15L1.5 18' stroke='${E}' stroke-width='1.1'/>`,
    demacia: (A, E) => `<path d='M2 28C2 13 13 2 28 2' stroke='${A}' stroke-width='1.6'/><path d='M7 27C8 16 16 8 27 7' stroke='${A}' stroke-width='1'/><path d='M11 25C12 18 18 12 25 11' stroke='${E}' stroke-width='.9'/><path d='M5 2L7 5L5 8L3 5Z' fill='${A}'/>`,
    freljord: (A, E) => `<path d='M1.5 1.5H30M1.5 1.5V24' stroke='${A}' stroke-width='1.5'/><path d='M5 1.5L6.6 10L8.2 1.5M11.5 1.5L12.6 6.5L13.7 1.5M17.5 1.5L19 13L20.5 1.5M24.5 1.5L25.4 6L26.3 1.5M1.5 7L8 8.6L1.5 10.2M1.5 14.5L5.5 15.5L1.5 16.5' fill='${E}' fill-opacity='.35' stroke='${E}' stroke-width='.8'/>`,
    ionia: (A, E) => `<path d='M1.5 22C1.5 9 9 1.5 22 1.5C11 4.5 5 10 3.5 22Z' fill='${A}' fill-opacity='.85'/><ellipse cx='11' cy='11' rx='2.2' ry='4.2' transform='rotate(-45 11 11)' fill='${E}' fill-opacity='.8'/>`,
    shurima: (A, E) => `<path d='M1.5 1.5H11A9.5 9.5 0 0 1 1.5 11Z' fill='${A}' fill-opacity='.85'/>${rays(1.5, 1.5, 14, 23, 16).replace("<path", `<path stroke='${A}' stroke-width='1.2'`)}<path d='M1.5 1.5H30M1.5 1.5V30' stroke='${E}' stroke-width='.8' stroke-opacity='.7'/>`,
    targon: (A, E) => `<path d='M1.5 20V1.5H20' stroke='${A}' stroke-width='1.2' stroke-opacity='.8'/><path d='M8 8L19 5L27 10' stroke='${E}' stroke-width='.8' stroke-opacity='.8'/>${star4(8, 8, 6, 1.2).replace("<path", `<path fill='${A}'`)}<circle cx='19' cy='5' r='1.3' fill='${E}'/><circle cx='27' cy='10' r='1' fill='${E}'/>`,
    shadowisles: (A, E) => `<path d='M1.5 1.5H26M1.5 1.5V26' stroke='${A}' stroke-width='1.1' stroke-opacity='.7'/><rect x='3' y='-.2' width='8' height='3.6' rx='1.8' stroke='${A}' stroke-width='1.2'/><rect x='9.5' y='.4' width='6' height='2.4' rx='1.2' stroke='${E}' stroke-width='1'/><rect x='-.2' y='3' width='3.6' height='8' rx='1.8' stroke='${A}' stroke-width='1.2'/><rect x='.4' y='9.5' width='2.4' height='6' rx='1.2' stroke='${E}' stroke-width='1'/>`,
    bilgewater: (A, E) => `<path d='M1.5 28V1.5H28' stroke='${A}' stroke-width='2.6' stroke-dasharray='2.2 1.4'/><path d='M8 6V14M5 9H11M4.5 12.5C5.5 15 7 16 8 16S10.5 15 11.5 12.5' stroke='${E}' stroke-width='1.1'/>`,
    bandle: (A, E) => `<path d='M1.5 20A18.5 18.5 0 0 1 20 1.5' stroke='${A}' stroke-width='1.8' stroke-linecap='round'/><circle cx='7.5' cy='7.5' r='2.4' fill='${E}'/><circle cx='14' cy='4.2' r='1.4' fill='${A}'/><circle cx='4.2' cy='14' r='1.4' fill='${A}'/>`,
    ixtal: (A, E) => `<path d='M1.5 30C1.5 14 14 1.5 30 1.5' stroke='${A}' stroke-width='1.4'/><path d='M7 15C3 12 3.5 7.5 7.5 6C9 10 9.5 12.5 7 15Z' fill='${E}' fill-opacity='.85'/><path d='M15 7C12 3 7.5 3.5 6 7.5C10 9 12.5 9.5 15 7Z' fill='${A}' fill-opacity='.85'/>`,
    void: (A, E) => `<path d='M1.5 26C1.5 12 4.5 5 11 2.5C7 7 6 13 9 18C10.5 11 14 6.5 22 3.5' stroke='${A}' stroke-width='1.4'/><circle cx='9' cy='18' r='1.6' fill='${E}'/><circle cx='22' cy='3.5' r='1.2' fill='${E}'/>`,
  };
  // the faint pattern over the page: [tile width, tile height, drawing] (A = the accent colour)
  const hexTile = (r) => {   // a honeycomb (pointy-top hexagons)
    const w = Math.sqrt(3) * r, h = 3 * r;
    return [w, h, [[0, 0], [w, 0], [w / 2, 1.5 * r], [0, h], [w, h]].map(([x, y]) => pth(poly(ngon(x, y, r, 6)))).join("")];
  };
  const PAT = {
    hextech: () => hexTile(16),
    piltover: () => [36, 18, pth("M0 18A18 18 0 0 1 36 18M6 18A12 12 0 0 1 30 18M12 18A6 6 0 0 1 24 18M22.9 13.1L30 6M18 11V1M13.1 13.1L6 6")],
    zaun: () => [28, 28, pth("M-7 7L7 -7M0 28L28 0M21 35L35 21") + circ(14, 14, 2.4) + circ(0, 0, 1.4) + circ(28, 28, 1.4)],
    noxus: () => [24, 14, pth("M0 2L12 10L24 2")],
    demacia: () => [26, 26, pth("M0 0L26 26M26 0L0 26") + star4(13, 13, 4, 0.9) + star4(0, 0, 3, 0.7) + star4(26, 26, 3, 0.7) + star4(26, 0, 3, 0.7) + star4(0, 26, 3, 0.7)],
    freljord: () => [64, 64, flake(16, 16, 6) + flake(48, 44, 4.5) + circ(40, 14, 0.8) + circ(12, 50, 0.8)],
    ionia: () => [32, 16, [16, 0, 32].map((x) => [15.5, 11, 6.5].map((r) => `<circle cx='${x}' cy='${x === 16 ? 16 : 8}' r='${r}'/>`).join("")).join("")],
    shurima: () => [24, 18, pth("M0 13L6 5L12 13L18 5L24 13") + circ(6, 15.5, 1) + circ(18, 15.5, 1)],
    targon: () => [90, 90, pth("M14 20L38 12L52 30") + [[14, 20, 1.6], [38, 12, 1.1], [52, 30, 1.4], [70, 62, 1.2], [24, 70, 0.9], [80, 18, 0.8], [58, 80, 1]].map(([x, y, r]) => circ(x, y, r)).join("") + star4(70, 62, 5, 0.9)],
    shadowisles: () => [56, 28, pth("M0 12C9 3 19 3 28 12S47 21 56 12M0 24C9 18 19 18 28 24S47 30 56 24")],
    bilgewater: () => [32, 16, pth("M0 10Q8 3 16 10T32 10")],
    bandle: () => [26, 26, circ(6.5, 6.5, 2.2) + circ(19.5, 19.5, 1.5)],
    ixtal: () => [30, 30, pth("M8 3C13 6 13 12 8 15C3 12 3 6 8 3ZM22 15C27 18 27 24 22 27C17 24 17 18 22 15Z")],
    void: () => [48, 48, circ(12, 14, 8) + circ(34, 30, 6) + circ(30, 8, 3.5) + circ(10, 38, 4.5) + circ(44, 46, 3)],
  };
  // (ornaments and patterns are lines: they're drawn with the theme's colours baked in)
  const strokeSvg = (vb, body, attrs) => svgUrl(vb, `<g fill='none' stroke-linecap='round' stroke-linejoin='round' ${attrs}>${body}</g>`);
  function identityVars(t) {
    const c = t.c, A = c.accent, E = c.energy;
    const [pw, ph, pat] = (PAT[t.id] || PAT.hextech)();
    const orn = (ORN[t.id] || ORN.hextech)(A, E);
    const ornL = strokeSvg("0 0 32 32", orn, "");
    const ornR = strokeSvg("0 0 32 32", `<g transform='translate(32 0) scale(-1 1)'>${orn}</g>`, "");
    const mask = (body, w) => svgUrl("0 0 24 24", `<g fill='none' stroke='#fff' stroke-width='${w}' stroke-linejoin='round' stroke-linecap='round'>${body}</g>`);
    return {
      "--glyph": mask(CREST[t.id] || CREST.hextech, 2.3),
      "--crest-wm": `${svgUrl("0 0 24 24", `<g fill='none' stroke='${A}' stroke-opacity='.3' stroke-width='1.3' stroke-linejoin='round' stroke-linecap='round'>${CREST[t.id] || CREST.hextech}</g>`)} right 12px center / 46px 46px no-repeat`,
      "--card-orn": `${ornL} left top / 30px 30px no-repeat, ${ornR} right top / 30px 30px no-repeat`,
      "--pattern": `${strokeSvg(`0 0 ${f1(pw)} ${f1(ph)}`, pat, `stroke='${A}' stroke-opacity='.075' stroke-width='1'`)} 0 0 / ${f1(pw)}px ${f1(ph)}px repeat`,
      "--sig-ring": svgUrl("0 0 48 48", `<g fill='none' stroke='#fff' stroke-linecap='round' stroke-linejoin='round'><g stroke-width='6.5' stroke-opacity='.22'>${RING[t.id] || RING.hextech}</g><g stroke-width='2.2'>${RING[t.id] || RING.hextech}</g></g>`),
    };
  }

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
    Object.assign(v, identityVars(t));   // (every region, Hextech too: its crest, ornaments, pattern and click)
    v["--art"] = `url("${SPLASH(t.art)}")`;
    v["--art-pos"] = t.pos;
    artWaitFor(SPLASH(t.art));
    for (const [k, val] of Object.entries(v)) { root.style.setProperty(k, val); applied.push(k); }
    root.dataset.theme = t.id;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t.c.bg0;
    current = t.id;
    resetArt();
    ambient.theme(t.id);
    sparkSoon();   // (this region's click sparks, made ready while the page is idle)
    document.querySelectorAll("[data-theme-btn]").forEach(paintButton);
    document.querySelectorAll(".th-tile").forEach((el) => el.classList.toggle("on", el.dataset.theme === t.id));
    document.dispatchEvent(new CustomEvent("acp-theme", { detail: { id: t.id } }));   // (music.js follows)
  }
  // The page's own picture shows only once it's whole. Riot's splashes are baseline JPEGs, which a browser
  // draws top to bottom as they arrive (a first visit, or a theme whose picture took longer than the 1.6 s
  // apply() waits): until it's decoded its layer stays clear (body.art-wait), then it fades in (body::before's
  // own .45 s). One already in memory shows at once, with no fade. (The class is on <html>, so it's there
  // before <body> is; it changes only at the start and with a theme, which restyles everything anyway.)
  let artWaiting = 0, artWaitN = 0;
  function artWaitFor(src) {
    const n = ++artWaitN, img = new Image();
    img.src = src;
    if (img.complete && img.naturalWidth) { artWaiting = 0; root.classList.remove("art-wait"); return; }
    artWaiting = n;
    root.classList.add("art-wait");
    const decoded = img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
    Promise.race([decoded, new Promise((res) => setTimeout(res, 8000))]).catch(() => {}).then(() => {
      if (artWaiting !== n) return;   // (another theme's picture is the one being waited for now)
      artWaiting = 0;
      root.classList.remove("art-wait");   // (one that won't load shows whatever arrived)
      if (artOn === -1 && artIdx === 0) scheduleArt();   // (the first picture gets its full turn from when it shows)
    });
  }
  function apply(id, opts = {}) {
    const t = BY_ID[id] || BY_ID.hextech;
    if (opts.save !== false) { try { localStorage.setItem(KEY, t.id); } catch (e) { /* private mode */ } }
    if (opts.share) {   // the tracker window follows
      sending++;
      pickedAt = Date.now();
      fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: t.id }) })
        .catch(() => {}).finally(() => { sending--; pickedAt = Date.now(); });
    }
    if (t.id === (pending || current) && root.dataset.theme) return;   // already on, or on its way
    if (!opts.fade || !document.body) {
      pending = null;
      root.classList.remove("theme-swap");
      setVars(t);
      if (opts.announce) announce(t);
      return;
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
        portal(t, opts.at, opts.announce);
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
      if (opts.announce) announce(t);
      requestAnimationFrame(() => root.classList.remove("theme-swap"));
    });
  }
  // A region picked from its tile (Full effects): the new region opens out from that point like a portal. The
  // browser photographs the page, switches the theme underneath, and the new look grows in a circle from the
  // tile to the far corners while the region's particles burst from its centre (style.css turns off the
  // browser's own cross-fade for this). Without view transitions it's the fade above. The circle opens fast and
  // slows at the corners, so it answers the click at once (a slow start, 10% open after a quarter of a second,
  // felt like lag), and it's short: while it plays the browser takes no clicks on the page.
  function portal(t, { x, y }, say) {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    let vt;
    try { vt = document.startViewTransition(() => setVars(t)); } catch (e) { setVars(t); if (say) announce(t); return; }
    vt.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(.25, .7, .3, 1)", pseudoElement: "::view-transition-new(root)" });
      ambient.cast(x, y, 1.6);
      if (say) announce(t);   // (inside the new look: the circle uncovers it as it opens)
    }).catch(() => {});
  }
  // ------------------------------------------------------------------- a click, in the region's own way
  // fx.js calls this where you click a button, a suggestion, a champion or a switch (never with Calm effects):
  // the region's ring opens (or closes) there and its bits fly the way that region moves. Only transform and
  // opacity animate, so it never makes the page lag. tone: "teal" for the main actions (the region's second
  // colour leads), "red" for remove and ban (red, whatever the region).
  const rand = (a, b) => a + Math.random() * (b - a);
  const COL = (k, a = 1) => (k === "white" ? `rgba(255, 255, 255, ${a})` : `rgba(var(--${k}-rgb), ${a})`);
  const SWAP = { accent: "energy", energy: "accent", "accent-hi": "energy-hi", "energy-hi": "accent-hi", white: "white" };
  const RED = { accent: "232, 64, 87", energy: "232, 64, 87", "accent-hi": "255, 214, 220", "energy-hi": "255, 214, 220", white: "255, 214, 220" };
  const BIT_URL = Object.fromEntries(Object.entries(BIT).map(([k, v]) => [k, svgUrl("0 0 12 12", `<g fill='#fff'>${v}</g>`)]));
  const EASE_OUT = "cubic-bezier(.16, .84, .3, 1)";
  function ringFrames(s) {
    const R = s.spin || 0;
    switch (s.ring) {
      case "in": return [{ transform: `scale(1.7) rotate(${-R}deg)`, opacity: 0 }, { transform: `scale(1.1) rotate(${-R / 2}deg)`, opacity: 0.95, offset: 0.35 }, { transform: "scale(.15) rotate(0deg)", opacity: 0 }];
      case "slash": return [{ transform: "translate(-9px, 9px) scale(.55)", opacity: 0 }, { transform: "translate(0, 0) scale(1.12)", opacity: 1, offset: 0.18 }, { transform: "translate(3px, -3px) scale(1.3)", opacity: 0 }];
      case "bloom": return [{ transform: "scale(.2) rotate(-40deg)", opacity: 0.3 }, { transform: `scale(1.08) rotate(${R * 0.3}deg)`, opacity: 1, offset: 0.45 }, { transform: `scale(1.3) rotate(${R * 0.5}deg)`, opacity: 0 }];
      case "twinkle": return [{ transform: "scale(.2)", opacity: 0 }, { transform: `scale(1.2) rotate(${R / 2}deg)`, opacity: 1, offset: 0.3 }, { transform: `scale(.85) rotate(${R * 0.75}deg)`, opacity: 0.75, offset: 0.55 }, { transform: `scale(1.45) rotate(${R}deg)`, opacity: 0 }];
      case "ripple": return [{ transform: "scale(.2)", opacity: 0.95 }, { transform: "scale(1.55, 1.4)", opacity: 0 }];
      case "pop": return [{ transform: "scale(.15)", opacity: 1 }, { transform: `scale(1.25) rotate(${R}deg)`, opacity: 1, offset: 0.35 }, { transform: `scale(1.1) rotate(${R}deg)`, opacity: 0 }];
      default: return [{ transform: "scale(.25) rotate(0deg)", opacity: 0.95 }, { transform: `scale(1.35) rotate(${R}deg)`, opacity: 0 }];
    }
  }
  function bitFrames(s, i) {
    const a = (i / s.n) * 2 * Math.PI - Math.PI / 2 + rand(-0.3, 0.3), R = rand(...(s.r || [24, 36]));
    const deg = (x) => (x * 180) / Math.PI;
    const r0 = s.orient ? deg(a) + (s.size[1] > s.size[0] ? 90 : 0) : rand(0, 360), spin = s.spinBits ? rand(-s.spinBits, s.spinBits) : rand(-90, 90);
    const T = (x, y, r, k) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(0)}deg) scale(${k})`;
    const cx = Math.cos(a), cy = Math.sin(a);
    switch (s.move) {
      case "swirl": {
        const sw = (s.sweep * Math.PI) / 180;
        return [[0, 0.2, 1], [0.5, 0.62, 1], [1, 1, 0.5]].map(([f, k, sc]) => {
          const aa = a + sw * f, rr = 4 + (R - 4) * (f ? k : 0);
          return { transform: T(Math.cos(aa) * rr, Math.sin(aa) * rr, r0 + deg(aa - a) + spin * f, sc), opacity: f === 1 ? 0 : 1 };
        });
      }
      case "rise": {
        const dx = rand(-s.spread, s.spread), up = rand(...s.up);
        return [{ transform: T(dx * 0.15, -4, r0, 1), opacity: 1 }, { transform: T(dx * 0.7, -up * 0.5, r0 + spin * 0.3, 0.9), opacity: 0.9, offset: 0.45 },
          { transform: T(dx, -up, r0 + spin * 0.5, 0.4), opacity: 0 }];
      }
      case "fall": {   // thrown up, then falling (each half with its own easing)
        const dx = rand(-s.spread, s.spread), up = rand(...s.up), dn = rand(...s.fall);
        return [{ transform: T(0, 0, r0, 1), opacity: 1, easing: "cubic-bezier(.2, .8, .4, 1)" },
          { transform: T(dx * 0.5, -up, r0 + spin * 0.4, 1), opacity: 1, offset: 0.38, easing: "cubic-bezier(.5, 0, .9, .6)" },
          { transform: T(dx, dn, r0 + spin, 0.7), opacity: 0 }];
      }
      case "drift": {   // blown sideways, like sand
        return [{ transform: T(0, 0, 0, 1), opacity: 1 }, { transform: T(cx * R * 0.7 + s.drift * 0.3, cy * R * 0.5, 0, 1), opacity: 0.9, offset: 0.4 },
          { transform: T(cx * R + s.drift, cy * R * 0.7 + 6, 0, 0.6), opacity: 0 }];
      }
      case "in":   // pulled into the point
        return [{ transform: T(cx * R, cy * R, 0, 1), opacity: 0 }, { transform: T(cx * R * 0.7, cy * R * 0.7, 0, 1), opacity: 1, offset: 0.25 },
          { transform: T(0, 0, 0, 0.3), opacity: 0 }];
      default:   // polar: straight out
        return [{ transform: T(cx * 4, cy * 4, r0, 1), opacity: 1 }, { transform: T(cx * R, cy * R, r0 + (s.orient ? 0 : spin), 0.35), opacity: 0 }];
    }
  }
  // (2026-12-14) A click never waits for its spark: the sparks are built once per region, ahead of time (a few
  // kept ready, hidden), and a click only moves one to the pointer and starts its animations on the next frame,
  // after the click itself has been handled. Nothing is added to or taken from the page, so a click costs the
  // page no new layout; each spark is boxed off (contain) so its moving parts never touch the rest of the page.
  const SPARK_POOL = 4;
  let sparks = [], sparksFor = "", sparkRaf = 0, sparkWant = null;
  function sparkBuild(s) {
    const box = document.createElement("span");
    box.className = "sig";
    box.hidden = true;
    box.setAttribute("aria-hidden", "true");
    const flash = document.createElement("b");
    flash.className = "sig-flash";
    box.append(flash);
    const rings = [];
    for (let k = 0; k < (s.rings || 1); k++) {
      const ring = document.createElement("b");
      ring.className = "sig-ring";
      box.append(ring);
      rings.push(ring);
    }
    const bits = [];
    for (let i = 0; i < s.n; i++) {
      const b = document.createElement("i"), k = 1 + rand(-1, 1) * (s.vary || 0);
      const w = s.size[0] * k, h = s.size[1] * k;
      b.style.cssText = `width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;margin:${(-h / 2).toFixed(1)}px 0 0 ${(-w / 2).toFixed(1)}px`;
      if (s.bit === "soft") b.className = "soft";
      else b.style.setProperty("--m", BIT_URL[s.bit]);
      box.append(b);
      bits.push(b);
    }
    document.body.appendChild(box);
    return { box, flash, rings, bits, anims: [], tone: null, until: 0 };
  }
  function sparkReady() {   // (this region's sparks, built if they aren't yet)
    if (sparksFor !== current || !sparks.every((k) => k.box.isConnected)) {
      for (const k of sparks) k.box.remove();
      const s = SIG[current] || SIG.hextech;
      sparks = Array.from({ length: SPARK_POOL }, () => sparkBuild(s));
      sparksFor = current;
    }
    return sparks;
  }
  function sparkPaint(k, s, tone) {   // its colours (only when the tone changes: a red button after a gold one)
    if (k.tone === tone) return;
    k.tone = tone;
    const col = (c, a = 1) => (tone === "red" ? `rgba(${RED[c]}, ${a})` : COL(tone === "teal" ? SWAP[c] : c, a));
    k.flash.style.background = `radial-gradient(circle, ${col(s.glow, 0.55)}, ${col(s.glow, 0)} 68%)`;
    for (const r of k.rings) r.style.background = col(s.ringCol || "accent", 0.95);
    k.bits.forEach((b, i) => {
      const c = s.cols[i % s.cols.length];
      b.style.background = s.bit === "soft" ? `radial-gradient(circle, ${col(c, 0.95)}, ${col(c, 0)} 70%)` : col(c, 1);
    });
  }
  function sparkFire({ x, y, tone }) {
    sparkRaf = 0;
    const s = SIG[current] || SIG.hextech, list = sparkReady(), now = performance.now();
    const k = list.find((q) => q.until <= now) || list.reduce((a, b) => (a.until < b.until ? a : b));   // (all busy: the oldest)
    for (const an of k.anims) an.cancel();
    sparkPaint(k, s, tone);
    k.box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    k.box.hidden = false;
    const A = [k.flash.animate([{ transform: "scale(.3)", opacity: 0.9 }, { transform: "scale(1.3)", opacity: 0 }], { duration: 340, easing: EASE_OUT, fill: "forwards" })];
    k.rings.forEach((r, j) => A.push(r.animate(ringFrames(s), { duration: s.ring === "in" ? 540 : 600, delay: j * 130, easing: EASE_OUT, fill: "both" })));
    const span = { rise: [680, 960], fall: [740, 980], drift: [680, 920], in: [460, 620] }[s.move] || [540, 800];
    k.bits.forEach((b, i) => A.push(b.animate(bitFrames(s, i), { duration: rand(...span), easing: s.move === "fall" ? "linear" : EASE_OUT, fill: "forwards" })));
    k.anims = A;
    k.until = now + 1050;
    const mine = A;
    setTimeout(() => { if (k.anims === mine) { k.box.hidden = true; for (const an of mine) an.cancel(); k.anims = []; } }, 1080);
  }
  function spark(x, y, tone = "") {
    if (!document.body) return;
    sparkWant = { x, y, tone };   // (two clicks in one frame: one spark, at the last)
    if (!sparkRaf) sparkRaf = requestAnimationFrame(() => sparkFire(sparkWant));
  }
  // (built while the page is idle after a region is chosen, so even the first click finds them ready)
  const sparkSoon = () => (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => { if (document.body && fxMode() === "full") sparkReady(); }, { timeout: 2000 });
  // A region picked in the picker: its crest, name and motto, large in the middle of the screen for a moment
  // (with Calm effects it only fades). Nothing can be clicked on it, and it never waits for anything.
  let announced = null;
  function announce(t) {
    if (!document.body || document.hidden) return;
    announced?.remove();
    const el = document.createElement("div");
    el.className = "th-announce";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `${crest(t.id, "ta-crest")}<span class="ta-name">${t.name}</span><span class="ta-tag">${t.tag.split(" · ")[0]}</span>`;
    document.body.append(el);
    announced = el;
    const kf = fxMode() === "full"
      ? [{ opacity: 0, transform: "translate(-50%, -50%) scale(.82)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1)", offset: 0.2 },
        { opacity: 1, transform: "translate(-50%, -50%) scale(1.03)", offset: 0.72 }, { opacity: 0, transform: "translate(-50%, -50%) scale(1.1)" }]
      : [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }];
    el.animate(kf, { duration: 1600, easing: "cubic-bezier(.2, .7, .3, 1)", fill: "forwards" }).finished
      .then(() => { el.remove(); if (announced === el) announced = null; }).catch(() => {});
  }
  function fromServer(p) {   // the board or the tracker picked a theme: follow it here
    const id = typeof p === "string" ? p : p?.theme;
    if (sending || Date.now() - pickedAt < 2000) return;   // (this page's own pick: see above)
    if (id && BY_ID[id] && id !== (pending || current)) apply(id, { fade: true });
  }
  // ----------------------------------------------------- the region's champions, one after another
  // Every ART_EVERY_MS or so the next champion of the region fades in, over ART_FADE_MS. The theme's own first
  // picture is the page's (body::before, the theme's --art); the others take turns on two layers just above it
  // (.art-fade), and each round ends back on the page's own. The one coming in fades in evenly while the one
  // going holds on and goes late, so together they stay as bright as one picture. A picture is downloaded,
  // decoded and put on its layer while that layer is out of sight, ART_SETTLE_MS before its fade (one that
  // won't load is skipped), so a fade never shows half an image and never waits for one.
  // Light on the machine (2026-12-15, the user: clicks lagged while the picture changed):
  // - a fade moves ART_STEPS_PER_S times a second (stepped curves, style.css), not on every frame of the
  //   screen: a smooth one redrew the whole window at the screen's full rate (144 a second or more, where the
  //   particles draw 30 to 72), two full-window pictures deep, for 2.8 s of every 7;
  // - nothing changes on <html> (the old way put every other picture in --art there, which restyled every
  //   element of the page): only a class on <body> and the layers themselves;
  // - it waits for the page to be left alone: no click, key or scroll for ART_QUIET_MS and the mouse still for
  //   ART_STILL_MS. A click, key or scroll during a fade finishes it within ART_HURRY_MS.
  // It rests while the page is hidden (another tab, a minimised window), in game, and with data saver on.
  // (A slow fade has no movement in it, so it stays on with "reduce motion" too: a fade is what that
  // setting swaps movement for.)
  const ART_EVERY_MS = 7000, ART_FADE_MS = 2800, ART_STEPS_PER_S = 20, ART_SETTLE_MS = 600;
  const ART_QUIET_MS = 4000, ART_STILL_MS = 1000, ART_HURRY_MS = 250;
  {   // the fades' length and stepped curves, for the stylesheet (set once, at the start)
    const n = Math.max(4, Math.round((ART_FADE_MS / 1000) * ART_STEPS_PER_S));
    let out = `steps(${n}, end)`;   // (a browser without linear(): even steps, a touch darker halfway)
    if (window.CSS?.supports?.("transition-timing-function", "linear(0, 0 50%, 1 50%, 1)")) {
      const p = [];   // the one going: ease-in (it holds on, then goes) in n steps, as jumps in linear()
      for (let i = 0; i < n; i++) {
        const v = +((i / n) ** 2).toFixed(4);
        p.push(`${v} ${+((100 * i) / n).toFixed(3)}%`, `${v} ${+((100 * (i + 1)) / n).toFixed(3)}%`);
      }
      out = `linear(${p.join(", ")}, 1 100%)`;
    }
    root.style.setProperty("--art-fade", `${ART_FADE_MS}ms`);
    root.style.setProperty("--art-in", `steps(${n}, end)`);   // (the one coming in: even steps)
    root.style.setProperty("--art-out", out);
  }
  let artTimer = 0, artIdx = 0, artOn = -1, artFadeEnd = 0, artLayers = null;
  let artGen = 0, artReady = null, artLoading = null;   // (a new theme retires the old one's; the next picture, on its layer; one on its way)
  let artPress = -1e9, artMove = -1e9, artHurried = 0;   // (when the page was last clicked, typed in or scrolled; when the mouse last moved; the fade already hurried)
  function artLayerEls() {   // the two layers, first in <body>: over the page's picture, under the dark wash
    if (!document.body) return null;
    if (!artLayers) {
      artLayers = [0, 1].map(() => {
        const el = document.createElement("div");
        el.className = "art-fade";
        el.setAttribute("aria-hidden", "true");
        return el;
      });
    }
    if (!artLayers[0].isConnected) document.body.prepend(...artLayers);
    return artLayers;
  }
  const artPos = (t, id) => (id === t.art ? t.pos : "center 20%");
  function artShow(k, on) {   // k: -1 the page's own picture, 0 / 1 a layer. The fade itself is the stylesheet's
    if (k < 0) {
      document.body.classList.toggle("art-off", !on);
      document.body.classList.toggle("art-back", on);
    } else artLayers[k].classList.toggle("on", on);
  }
  function artPut(k, pic) {   // a picture on a layer that's out of sight (a change on that layer alone)
    const el = artLayers[k];
    if (el.dataset.src === pic.src) return;
    el.dataset.src = pic.src;
    el.style.backgroundImage = `url("${pic.src}")`;
    el.style.backgroundPosition = pic.pos;
  }
  const artWait = () => Math.ceil(Math.max(0, artPress + ART_QUIET_MS - performance.now(), artMove + ART_STILL_MS - performance.now()));
  function scheduleArt(ms = ART_EVERY_MS) {
    clearTimeout(artTimer);
    const t = BY_ID[current];
    if (navigator.connection?.saveData || document.hidden || root.classList.contains("in-game") || !t || t.arts.length < 2) return;
    artTimer = setTimeout(nextArt, Math.max(50, ms));
  }
  function resetArt() {   // a theme was (re)applied: its own first picture (the page's), then its champions again
    artGen++;
    artIdx = 0;
    artOn = -1;
    artFadeEnd = 0;
    artReady = null;
    document.body?.classList.remove("art-off", "art-back");
    for (const el of artLayers || []) el.classList.remove("on");
    scheduleArt();
  }
  async function artLoad(t, from) {   // the next of the region's pictures after `from` that loads and decodes, or null
    for (let tries = 1, idx = from; tries < t.arts.length; tries++) {
      idx = (idx + 1) % t.arts.length;
      const id = t.arts[idx], src = SPLASH(id), img = new Image();
      img.fetchPriority = "low";   // (never ahead of the page's own requests)
      img.src = src;
      try {
        await (img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej; }));
        return { idx, src, pos: artPos(t, id), img };
      } catch (e) { /* that picture won't load just now: the next one */ }
    }
    return null;
  }
  function artPrep() {   // the next picture, downloaded, decoded and put on the free layer (out of sight)
    const t = BY_ID[current], gen = artGen, from = artIdx;
    if (artLoading?.gen === gen) return artLoading.p;
    const p = artLoad(t, from).then((pic) => {
      if (artLoading?.p === p) artLoading = null;
      if (!pic || gen !== artGen || artIdx !== from || Date.now() < artFadeEnd || !artLayerEls()) return;
      const to = pic.idx === 0 ? -1 : artOn === 0 ? 1 : 0;   // (the theme's first picture is the page's own: already there)
      if (to === artOn) return;
      if (to >= 0) artPut(to, pic);
      artReady = { gen, to, idx: pic.idx, img: pic.img };   // (img: the decoded picture stays at hand until its fade)
    });
    artLoading = { gen, p };
    return p;
  }
  async function nextArt() {
    const t = BY_ID[current];
    if (pending || !t) return scheduleArt();   // (a theme on its way in starts its own)
    if (Date.now() < artFadeEnd) return scheduleArt(artFadeEnd - Date.now());   // (one fade at a time)
    if (artWait()) return scheduleArt(artWait());   // (the page is in use: the picture holds still)
    const gen = artGen;
    if (artReady?.gen !== gen) {   // first the picture goes on its layer, out of sight; its fade comes a moment later
      await artPrep();
      if (gen !== artGen) return;   // (a new theme took over meanwhile: it has its own timer)
      return scheduleArt(artReady?.gen === gen ? ART_SETTLE_MS : ART_EVERY_MS);   // (none of the others would load just now: later)
    }
    if (!artLayers?.[0].isConnected) { artLayerEls(); return scheduleArt(ART_SETTLE_MS); }   // (put back in the page: its fade starts from a drawn frame)
    const { to, idx } = artReady;
    artReady = null;
    artShow(artOn, false);
    artShow(to, true);
    artOn = to;
    artIdx = idx;
    artFadeEnd = Date.now() + ART_FADE_MS + 100;
    scheduleArt(ART_EVERY_MS);
  }
  function artHurry() {   // a click, key or scroll during a fade: it ends within ART_HURRY_MS
    const now = Date.now();
    if (now >= artFadeEnd || artHurried === artFadeEnd) return;   // (once a fade: a smooth scroll sends many)
    artHurried = artFadeEnd = Math.min(artFadeEnd, now + ART_HURRY_MS + 100);
    const mine = (a) => a.transitionProperty === "opacity" && (a.effect?.target === document.body ? a.effect.pseudoElement === "::before" : artLayers?.includes(a.effect?.target));
    for (const a of document.getAnimations()) {
      if (!mine(a) || a.playbackRate !== 1 || a.playState !== "running") continue;
      const left = (a.effect.getComputedTiming().endTime || 0) - (a.currentTime || 0);
      if (left > ART_HURRY_MS) a.updatePlaybackRate(left / ART_HURRY_MS);
    }
  }
  const artPressed = () => { artPress = performance.now(); artHurry(); };
  for (const ev of ["pointerdown", "keydown", "wheel", "scroll"]) addEventListener(ev, artPressed, { passive: true, capture: true });
  addEventListener("pointermove", () => { artMove = performance.now(); }, { passive: true, capture: true });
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
  function setInGame(on) {   // (app.js: your game is running) particles, the art turns and the music rest until it ends
    if (root.classList.contains("in-game") === !!on) return;
    root.classList.toggle("in-game", !!on);
    ambient.restart();
    if (on) clearTimeout(artTimer); else scheduleArt();
    document.dispatchEvent(new CustomEvent("acp-ingame", { detail: { on: !!on } }));
  }

  // ------------------------------------------------------------------------------- region particles
  // The light field behind the page (fx-field.js: each region's particles, the mouse, the casts and bursts). It's
  // drawn on its own thread (a Web Worker with the canvas handed over), so work on the page (a pick being drawn,
  // the analysis arriving) never makes it stutter; a browser that can't do that draws it here, as before. This
  // part only tells it what's going on: the theme's colours, the window's size, whether it runs (particles on,
  // the page in view, no game running) and moves (Full effects) or holds still (Calm), the mouse, and the casts.
  // About 20-70 particles; it rests in another tab, while your game is running and when switched off.
  const FIELD_SRC = (() => {   // fx-field.js next to this file, with the same ?v= (the website's build stamp)
    try { const me = new URL(document.currentScript.src); const u = new URL("fx-field.js", me); u.search = me.search; return u.href; } catch (e) { return "/fx-field.js"; }
  })();
  const ambient = (() => {
    let cv = null, send = null, worker = null, last = "";
    const queue = [];   // (messages before the field is ready: the page's own fallback loads its script first)
    const ptr = { x: 0, y: 0, vx: 0, vy: 0, at: 0, on: false };
    const post = (m) => { if (send) send(m); else queue.push(m); };
    const flush = () => { for (const m of queue.splice(0)) send(m); };
    const fieldOn = () => partsOn && !document.hidden && !root.classList.contains("in-game");
    const dims = () => ({ W: window.innerWidth, H: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 1.5) });
    function colours() {   // the theme's colours as "r,g,b" (the field picks the region's own from these)
      const cs = getComputedStyle(root), out = {};
      for (const k of ["energy", "accent", "energy-hi", "accent-hi", "white", "accent-dk"]) {
        const c = cs.getPropertyValue(`--${k}`).trim(), h = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
        if (h) { const x = h[1].length === 3 ? h[1].replace(/./g, "$&$&") : h[1]; out[k] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)).join(","); }
        else { const m = c.match(/rgba?\(([^)]+)\)/); out[k] = m ? m[1].split(",").slice(0, 3).map((s) => s.trim()).join(",") : "240,230,210"; }
      }
      return out;
    }
    function onPage() {   // the fallback: the same field, drawn on this page
      const fresh = document.createElement("canvas");
      fresh.className = cv.className;
      fresh.setAttribute("aria-hidden", "true");
      cv.replaceWith(fresh);
      cv = fresh;
      worker = null;
      const begin = () => {
        if (!window.ACPField) return;
        const field = window.ACPField.make(cv);
        send = (m) => field.msg(m);
        send({ t: "init", ...dims() });
        flush();
      };
      if (window.ACPField) return begin();
      const s = document.createElement("script");
      s.src = FIELD_SRC;
      s.onload = begin;
      document.head.append(s);
    }
    function start() {
      if (cv || !document.body) return;
      cv = document.createElement("canvas");
      cv.className = "fx-canvas";
      cv.setAttribute("aria-hidden", "true");
      document.body.append(cv);
      // The worker. What's sent to it is kept for its first 4 seconds: if its script can't load, the page draws
      // the field itself from those same messages.
      let sent = [];
      try {
        if (cv.transferControlToOffscreen && typeof Worker === "function") {
          const w = new Worker(FIELD_SRC);
          const off = cv.transferControlToOffscreen();
          w.postMessage({ t: "init", canvas: off, ...dims() }, [off]);
          worker = w;
          send = (m) => { if (sent) sent.push(m); w.postMessage(m); };
          w.addEventListener("error", (e) => {
            e.preventDefault?.();
            if (worker !== w) return;
            w.terminate();
            send = null;
            const replay = !!sent;
            queue.unshift(...(sent || []));
            sent = null;
            onPage();
            // (after its first 4 s nothing was kept: a worker that failed later starts the page's field afresh,
            // so it's told the theme, whether it runs and the governor's level again, not left blank)
            if (!replay) { theme(current); gov.send(); }
          });
          setTimeout(() => { sent = null; }, 4000);
        }
      } catch (e) { worker?.terminate(); worker = null; send = null; }
      if (!worker) onPage();
      theme(current);
      let t = 0;
      window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => post({ t: "size", ...dims() }), 150); });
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
        if (fieldOn() && fxMode() === "full") post({ t: "ptr", x: ptr.x, y: ptr.y, vx: ptr.vx, vy: ptr.vy });
      }, { passive: true });
      root.addEventListener("pointerleave", () => { ptr.on = false; ptr.vx = ptr.vy = 0; post({ t: "ptrOff" }); });
      // a click on empty space (the page itself, not anything on it) casts the region's burst there
      document.addEventListener("pointerdown", (e) => {
        const t = e.target;
        if (e.button === 0 && (t === document.body || t === root || t.matches?.("main"))) cast(e.clientX, e.clientY);
      }, { passive: true });
      // a double-click there: the region's signature moment
      document.addEventListener("dblclick", (e) => {
        const t = e.target;
        if (t === document.body || t === root || t.matches?.("main")) sig(e.clientX, e.clientY);
      });
    }
    function restart() {
      if (!cv) return;
      cv.classList.toggle("off", !partsOn);
      const state = `${fieldOn()}|${fxMode() === "full"}`;
      if (state === last) return;
      last = state;
      post({ t: "state", field: fieldOn(), full: fxMode() === "full" });
    }
    function theme(id) {
      if (!cv) return;
      gov?.quiet(3000);
      post({ t: "theme", id, cols: colours() });
      last = "";
      restart();
    }
    function burst(x, y, o = {}) {   // light thrown from (x, y): o.dir -1 left / 1 right / 0 all round, o.rgb, o.n
      if (!cv || !partsOn || fxMode() !== "full" || document.hidden) return;
      post({ t: "burst", x, y, o: { dir: o.dir, rgb: o.rgb, n: o.n } });
    }
    function cast(x, y, k = 1) {   // the region's own burst at (x, y); k scales it (the portal's is bigger)
      if (!cv || !fieldOn() || fxMode() !== "full") return;
      post({ t: "cast", x, y, k });
    }
    let sigAt = 0;
    function sig(x, y) {   // the region's signature moment (a lock-in, a double-click on empty space); one every 1.5 s at most
      if (!cv || !fieldOn() || fxMode() !== "full" || performance.now() - sigAt < 1500) return;
      sigAt = performance.now();
      post({ t: "sig", x, y });
    }
    function stats() {   // (checking) how smoothly the field has drawn since last asked: {frames, slow, worst, where}
      if (worker) return new Promise((res) => { worker.addEventListener("message", (e) => res(e.data), { once: true }); worker.postMessage({ t: "stats" }); });
      return Promise.resolve(send ? send({ t: "stats" }) : null);
    }
    function quality(q) { if (cv) post({ t: "quality", ...q }); }   // (the governor's settings for the field)
    const running = () => !!cv && partsOn && fieldOn() && fxMode() === "full";
    return { theme, restart, start, burst, cast, sig, stats, quality, running };
  })();

  // ------------------------------------------------------- the effects governor (2026-12-12)
  // Full effects, as smooth as this machine allows them, on as little as it can. Every 3 seconds while the
  // particles move it asks how they drew (their thread's frame gaps and how long a frame took to draw) and counts
  // the page's own frames that took over 100 ms. Two struggling looks in a row step the effects down a level; half
  // a minute of smooth going steps them back up (a level that struggled waits 90 seconds first, 5 minutes if it struggled twice). The
  // level stays on this device, so the next visit starts where it settled. With no mouse or keys for 10 seconds
  // the particles draw 30 frames a second at most (slow drifting light looks the same), and on a laptop's battery it stays at
  // Smooth or below (Balanced under 30%). Levels: 3 Max (every frame, up to 130 a second), 2 Smooth (60), 1
  // Balanced (45, fewer particles, the decorative loops rest: style.css), 0 Light (30, few particles, no extras,
  // every loop plays once). What says something (your turn, the clock, the queue) always moves.
  const gov = (() => {
    const KEY = "acp-fxq", LEVELS = [
      { name: "Light", dens: 0.4, fps: 30, res: 0.6, extras: false },
      { name: "Balanced", dens: 0.65, fps: 45, res: 0.8, extras: true },
      { name: "Smooth", dens: 0.85, fps: 60, res: 1, extras: true },
      { name: "Max", dens: 1, fps: 130, res: 1, extras: true },
    ];
    const clamp = (x) => Math.max(0, Math.min(3, x | 0));
    const saved = readLS(KEY);
    // a first visit: a small machine (4 threads or fewer, 4 GB or less) or "save data" starts a level or two down
    const cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 8;
    let lvl = saved != null && /^[0-3]$/.test(saved) ? +saved : navigator.connection?.saveData ? 1 : cores <= 4 || mem <= 4 ? 2 : 3;
    let bad = 0, good = 0, longs = 0, quietTill = performance.now() + 5000, idle = false, lastIn = performance.now(), cap = 3, forced = null;
    const failed = {};   // level -> [when it last struggled, how often]: tried again after 90 s, after 5 minutes once it struggled twice
    const top = () => (forced != null ? forced : Math.min(cap, 3));
    function send() {
      const L = LEVELS[lvl];
      root.dataset.fxq = String(lvl);
      ambient.quality({ dens: L.dens, fps: L.fps, res: L.res, extras: L.extras, idle });
      paintFx();
    }
    function set(n, why) {
      n = clamp(n);
      if (n === lvl) return;
      lvl = n; bad = good = 0;
      writeLS(KEY, String(lvl));
      quiet(4000);
      send();
      if (why) gov.last = why;
    }
    function quiet(ms) { quietTill = Math.max(quietTill, performance.now() + ms); }   // (a theme switch, a resize: not the machine)
    try {   // the page's own long frames (Chrome: long-animation-frame; else long tasks)
      const type = PerformanceObserver.supportedEntryTypes?.includes("long-animation-frame") ? "long-animation-frame" : "longtask";
      new PerformanceObserver((list) => {
        if (document.hidden || performance.now() < quietTill) return;
        for (const e of list.getEntries()) if (e.duration >= 100) longs++;
      }).observe({ type, buffered: false });
    } catch (e) { /* (no observer: the particles' own numbers still count) */ }
    async function look() {
      const t = performance.now();
      if (!idle && t - lastIn > 10000) { idle = true; send(); }
      if (forced != null) { if (lvl !== forced) set(forced); return; }
      if (lvl > top()) set(top(), "battery");
      if (!ambient.running() || document.hidden) { longs = 0; return; }
      const st = await ambient.stats().catch(() => null);
      const n = longs; longs = 0;
      if (!st || t < quietTill) return;
      const share = st.frames ? st.slow / st.frames : 0;
      const struggling = (st.frames >= 20 && (share > 0.12 || st.cost > 6)) || n >= 2;
      gov.seen = { frames: st.frames, slow: st.slow, cost: st.cost, longs: n, level: lvl, idle };
      if (struggling) {
        good = 0;
        if (++bad >= 2 && lvl > 0) { failed[lvl] = [t, (failed[lvl]?.[1] || 0) + 1]; set(lvl - 1, share > 0.12 ? "particle frames late" : st.cost > 6 ? "slow drawing" : "page frames late"); }
      } else {
        bad = 0;
        const next = lvl + 1;
        if (++good >= 10 && next <= top() && !(failed[next] && t - failed[next][0] < (failed[next][1] >= 2 ? 300000 : 90000))) set(next, "smooth for 30 s");
      }
    }
    const wake = () => {
      lastIn = performance.now();
      if (idle) { idle = false; send(); }
    };
    for (const ev of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(ev, wake, { passive: true, capture: true });
    addEventListener("resize", () => quiet(3000));
    document.addEventListener("visibilitychange", () => quiet(3000));
    navigator.getBattery?.().then((b) => {   // (a laptop on its battery: Smooth at most, Balanced under 30%)
      const f = () => { cap = b.charging ? 3 : b.level < 0.3 ? 1 : 2; };
      f();
      b.addEventListener("chargingchange", f);
      b.addEventListener("levelchange", f);
    }).catch(() => {});
    setInterval(look, 3000);
    const gov = { level: () => lvl, name: () => LEVELS[lvl].name, info: () => ({ level: lvl, ...LEVELS[lvl], idle, cap: top() }),
                  force: (n) => { forced = n == null ? null : clamp(n); if (forced != null) set(forced, "set"); }, quiet, send, seen: null, last: "" };
    return gov;
  })();
  const startField = () => { ambient.start(); gov.send(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startField); else startField();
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
    const q = fx.querySelector(".th-fx-q");
    if (q && typeof gov !== "undefined") {
      const L = gov.info();
      q.textContent = fxMode() === "calm" ? "" : `Smoothness: ${L.name} (${L.fps >= 130 ? "every frame" : `${L.fps} frames a second`}, ${Math.round(L.dens * 100)}% of the particles), tuned to this device by itself${L.idle ? "; resting while you're away" : ""}.`;
    }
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
        <p class="th-lead">Colours, buttons, champion art and particles for the whole site, here and in the draft tracker. The Blue and Red team colours stay the same.</p>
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
          <p class="th-fx-note th-fx-q"></p>
        </div></div>`;
      document.body.appendChild(box);
      box.addEventListener("click", (e) => {
        const tile = e.target.closest(".th-tile");
        if (tile) {   // (the portal opens from where you clicked; from the keyboard, from the tile's middle)
          const b = tile.getBoundingClientRect();
          const at = e.detail ? { x: e.clientX, y: e.clientY } : { x: b.left + b.width / 2, y: b.top + b.height / 2 };
          return apply(tile.dataset.theme, { fade: true, share: true, at, announce: true });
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

  window.ACPTheme = { THEMES, apply, fromServer, openPicker, current: () => current, crest, nextArt, spark };
  // effects for the pages: is everything allowed to move, light thrown from a point, your game running
  window.ACPFx = { full: () => fxMode() === "full", mode: () => fxPref, set: setFx, particles: setParticles,
    burst: (x, y, o) => ambient.burst(x, y, o), cast: (x, y, k) => ambient.cast(x, y, k), sig: (x, y) => ambient.sig(x, y), fieldStats: () => ambient.stats(), setInGame,
    quality: () => gov.info(), governor: gov };
})();
