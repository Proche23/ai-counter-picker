"use strict";
/* AI Counter Picker - champ-select style draft board.
   State lives here; every change POSTs to /api/analyze and the server's
   "next" step decides where the next Enter goes. */

const $ = (s) => document.querySelector(s);
const ROLES = ["TOP", "JNG", "MID", "BOT", "SUP"];
const ROLE_NAME = { TOP: "Top", JNG: "Jungle", MID: "Mid", BOT: "Bot", SUP: "Support" };
const SIDE = { B: "Blue", R: "Red" };
const LEAGUE_SHORT = {
  "LoL Champions Korea": "LCK", "Tencent LoL Pro League": "LPL", "First Stand": "First Stand",
  "Mid-Season Invitational": "MSI", "Esports World Cup": "EWC", "World Championship": "Worlds",
};
const DRIVER_LABEL = {
  vs_their_picks: "vs their picks", vs_their_likely_picks: "vs what they'll likely pick",
  with_your_picks: "with your picks", champion: "champion strength", player_comfort: "player comfort",
  vs_lane: "lane matchup",
};
// the Ranked Ladder tab: the board answers from every ranked game at one rank (LoLalytics, read on this PC:
// acp/ladder.py; on the website through the League helper, kept in the browser: web-shim.js) instead of pro
// games. (It's still "solo" in the code's older names: soloMode, SOLO.)
const RANKS = ["iron", "bronze", "silver", "gold", "platinum", "emerald", "diamond", "master"];
const RANK_LABEL = { iron: "Iron", bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum",
  emerald: "Emerald", diamond: "Diamond", master: "Master+" };
const RANK_COLOR = { iron: "#8a7b74", bronze: "#b77b55", silver: "#a8bac4", gold: "#e0b252", platinum: "#4fc2ad",
  emerald: "#34c77b", diamond: "#7d99f5", master: "#bd74ee" };
const SOLO = { data: null, error: null, timer: 0 };   // (the old Solo queue tab's rank data: unused by the Ranked Ladder)
const LADDER = { timer: 0 };   // asking again while pages the draft needs are still on their way from LoLalytics
const soloMode = () => S.mode === "ladder";
const rankName = () => RANK_LABEL[S.rank] || "Ranked";
const GAMES = () => (soloMode() ? `${rankName()} games` : "pro games");   // what the numbers on the board come from
const short = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

// a touch screen (a phone or tablet): the search box isn't focused by itself, it would pop the keyboard up
const TOUCH = matchMedia("(pointer: coarse)");

let META = null, VER = "", CHAMPS = [], BY_NAME = {}, KEY = {}, ALIAS = {};
let POOL = null;   // your saved account's champions per role (from the Players page look-ups)
let SWAP = null;      // {side, idx}: the pick being swapped; the next champion typed replaces it
let CLEARED = null;   // the draft before "Clear draft", so Undo can bring it back
let S = loadState() || freshState({ mode: location.hash === "#stats" ? "stats" : location.hash === "#ladder" ? "ladder" : location.hash === "#series" ? "series" : "pro" });
let SHARED = null;   // a draft opened from a link (#d=...), applied once the champion list is in
let RES = null;
let LAST_P = 0.5;
let roleFilter = "ALL";
let lastPersonalRole = "";
let sugg = [], suggIdx = 0;
let busy = false, pending = false;
const queue = [];  // locks typed while the server is still answering are applied in order
const BORN = new Map();   // "B2Graves" -> when that champion appeared on the board (for the lock-in flash)
let BOARD_SEEN = false;   // champions already there when the page opens don't flash
function born(key, present) {   // a champion locked in under 0.7 s ago keeps its flash going across re-renders
  present.add(key);
  const now = performance.now();
  if (!BORN.has(key)) {
    BORN.set(key, BOARD_SEEN ? now : -1e9);
    if (BOARD_SEEN) requestAnimationFrame(() => {   // a lock-in: the region's signature moment, from that champion
      const el = [...document.querySelectorAll(".fresh")].pop(), r = el?.getBoundingClientRect();
      if (r?.width) window.ACPFx?.sig?.(r.left + r.width / 2, r.top + r.height / 2);
    });
  }
  const age = now - BORN.get(key);
  return age < 700 ? { cls: " fresh", css: `--born:-${Math.round(age)}ms;` } : { cls: "", css: "" };
}

/* Updating a part of the board in place. The board is redrawn whenever the League client says anything
   (every couple of seconds in champ select, every 2 s in game), and replacing whole sections each time made
   the browser restyle, lay out and repaint the whole page: a stutter each time. morph(el, html) gives the
   same result as el.innerHTML = html but touches only what changed: a section that looks the same costs
   nothing, a champion that stays keeps its element (its picture, its running glow, the tilt under the mouse).
   Two things other scripts keep on these elements survive a redraw: a tooltip fx.js has moved from title to
   data-tip, and the hover tilt (--mx/--my); --born (a lock-in flash in progress) isn't restarted. */
const MORPH_TPL = document.createElement("template");
const MORPH_VOLATILE = /--(?:born|mx|my)\s*:[^;]*;?/g;
const morphStyle = (s) => (s || "").replace(MORPH_VOLATILE, "").replace(/\s+/g, "").replace(/;+$/, "");
function morph(el, html) {
  if (!el) return;
  MORPH_TPL.innerHTML = html;
  morphKids(el, MORPH_TPL.content);
  MORPH_TPL.innerHTML = "";
}
function morphKids(a, b) {
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    if (!cur) { a.appendChild(n); continue; }
    const next = cur.nextSibling;
    if (morphSame(cur, n)) morphNode(cur, n);
    else a.replaceChild(n, cur);
    cur = next;
  }
  while (cur) { const next = cur.nextSibling; cur.remove(); cur = next; }
}
function morphSame(a, b) {   // the same element, updated? (another champion or another id: a new one)
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
  if (a.nodeType !== 1) return true;
  // (another class is a new element, as before: click handlers some sections give only to some classes stay right)
  return a.id === b.id && a.getAttribute("data-name") === b.getAttribute("data-name") && a.getAttribute("class") === b.getAttribute("class");
}
function morphNode(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name, value } of b.attributes) {
    if (name === "title" && !a.hasAttribute("title") && a.hasAttribute("data-tip")) {   // (fx.js shows it)
      if (a.dataset.tip !== value) a.dataset.tip = value;
      continue;
    }
    if (name === "style") {
      if (morphStyle(a.getAttribute("style")) === morphStyle(value)) continue;
      const mx = a.style.getPropertyValue("--mx"), my = a.style.getPropertyValue("--my");
      a.setAttribute("style", value);
      if (mx) { a.style.setProperty("--mx", mx); a.style.setProperty("--my", my); }
      continue;
    }
    if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
  for (const { name } of [...a.attributes]) {
    if (b.hasAttribute(name) || name === "aria-describedby" || (name === "data-tip" && b.hasAttribute("title"))) continue;
    if (name === "style" && !morphStyle(a.getAttribute("style"))) continue;   // (only the hover tilt)
    a.removeAttribute(name);
  }
  morphKids(a, b);
  if ((a.nodeName === "INPUT" || a.nodeName === "SELECT") && a !== document.activeElement) {
    if (a.value !== b.value) a.value = b.value;
    if (a.checked !== b.checked) a.checked = b.checked;
  }
}

/* ------------------------------------------------------------ helpers */
function freshState(keep) {
  return {
    blue: [], red: [], blueBans: [], redBans: [], history: [],
    // a Fearless series (the Series tab): champions played in earlier games, and this game's number (kept by Clear draft)
    fearless: keep?.boardOf === "series" ? [...(keep.fearless || [])] : [], game: keep?.boardOf === "series" ? keep.game || 1 : 1,
    series: keep?.series || null, boards: keep?.boards || {}, boardOf: keep?.boardOf || "main",   // (series.js)
    blueTeam: keep?.blueTeam || "", redTeam: keep?.redTeam || "", us: keep?.us || "", skipBans: keep?.skipBans || false,
    fpSide: keep?.fpSide || "",
    // solo queue: your role, your place in your team's pick order, your champions; bans are optional
    // (typeBans: type all 10 first; otherwise straight to picks, and a banned suggestion is marked with one click)
    solo: keep?.solo || false, myRole: keep?.myRole || "", slot: "",   // your pick number changes every game
    poolOn: keep?.poolOn ?? true, poolOff: keep?.poolOff || [], typeBans: keep?.typeBans || false,
    banStage: !!keep?.solo && !!keep?.typeBans,
    sideChosen: false,   // each new draft starts by asking which team you're on
    loaded: keep?.loaded || false,   // loading screen / game started: skip bans, just type the 10 champions
    follow: keep?.follow ?? true,    // fill the board in from your League client by itself
    clientKey: "",                   // which champ select (or game) this board was filled from
    roleSwap: null,
    mode: ["stats", "ladder", "series"].includes(keep?.mode) ? keep.mode : "pro",   // the tab at the top (Clear draft stays on it)
    carry: !!keep?.carry,   // ("I'm the carry": the solo queue build goes all damage, acp/carry.py)
    rank: RANKS.includes(keep?.rank) ? keep.rank : "silver",
    proSolo: keep?.proSolo ?? false,   // (the "Solo queue" switch as it was on the pro tab)
  };
}
function saveState() { try { localStorage.setItem("acp-draft-v1", JSON.stringify(S)); } catch (e) { /* private mode */ } }
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem("acp-draft-v1") || "null");
    if (!s || !Array.isArray(s.blue)) return null;
    const d = freshState(s);   // a draft saved by an older version: fill in settings added since
    for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
    if (!Array.isArray(s.red)) s.red = [];
    for (const side of ["blue", "red"]) {
      if (s[side].length > 5) {
        s[side] = s[side].slice(0, 5);
        s.history = [];
      }
    }
    if (!Array.isArray(s.poolOff)) s.poolOff = [];
    if (s.mode === "solo") s.solo = !!s.proSolo;   // (saved on the old Solo queue tab: the switch as it was on the board)
    const ladder = s.mode === "ladder" || s.mode === "solo";   // (the Ranked Ladder stays on, like the old Solo queue tab's rank)
    const series = s.mode === "series";   // (and the Series tab)
    s.mode = location.hash === "#stats" ? "stats" : location.hash === "#ladder" || (ladder && !location.hash) ? "ladder"
      : location.hash === "#series" || (series && !location.hash) ? "series" : "pro";
    const board = s.mode === "series" ? "series" : s.mode === "stats" ? (s.boardOf || "main") : "main";
    if ((s.boardOf || "main") !== board) swapBoard(board, s);   // (opened on another tab's link: that tab's draft)
    return s;
  }
  catch (e) { return null; }
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const key = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const pct = (x) => (x == null ? "-" : `${Math.round(x * 100)}%`);
const pct1 = (x) => (x == null ? "-" : `${(x * 100).toFixed(1)}%`);
const signed = (x, d = 1) => `${x >= 0 ? "+" : ""}${x.toFixed(d)}`;
const champImg = (n) => (BY_NAME[n] ? `https://ddragon.leagueoflegends.com/cdn/${VER}/img/champion/${BY_NAME[n].id}.png` : "");
// Riot's "centred" splash: the champion in the middle of the frame, which crops well into a pick's banner
const centerImg = (n) => (BY_NAME[n] ? `https://ddragon.leagueoflegends.com/cdn/img/champion/centered/${BY_NAME[n].id}_0.jpg` : "");
// the few icons drawn in code (one stroke style with the header's, never text characters)
const ICON = {
  swap: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h9.5M10 3l2.5 2.5L10 8"/><path d="M13 10.5H3.5M6 8l-2.5 2.5L6 13"/></svg>',
  x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  pen: '<svg class="i-pen" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13l1-3.5 6.5-6.5 2.5 2.5-6.5 6.5Z"/></svg>',
};
const itemImg = (n) => (META.items[n] ? `https://ddragon.leagueoflegends.com/cdn/${VER}/img/item/${META.items[n]}.png` : "");
const runeImg = (n) => (META.runes[n] ? `https://ddragon.leagueoflegends.com/cdn/img/${META.runes[n]}` : "");
const spellImg = (n) => (META.spells[n] ? `https://ddragon.leagueoflegends.com/cdn/${VER}/img/spell/${META.spells[n]}` : "");
const img = (src, alt, cls = "") => (src ? `<img src="${esc(src)}" alt="${esc(alt)}" class="${cls}" loading="lazy">` : "");
// a first visit downloads the engine (Pyodide and the snapshot, the slow part): the champion grid is drawn at once with
// names, and its ~170 pictures (about 3 MB) wait until the engine is in, so they don't slow it down (later visits: no wait)
let holdImgs = (() => { try { return !localStorage.getItem("acp-engine-ok"); } catch (e) { return false; } })();
const gridImg = (n) => (holdImgs ? `<img data-src="${esc(champImg(n))}" alt="${esc(n)}">` : img(champImg(n), n));
const chip = (n, extra = "") => `<span class="chip">${img(champImg(n), n)}${esc(n)}${extra ? ` <span class="muted">${esc(extra)}</span>` : ""}</span>`;

function used() {
  const u = new Set(S.fearless);
  seriesLockedFor(RES?.next?.side).forEach((c) => u.add(c));   // (Soft Fearless: what the side to move can't replay)
  [...S.blue, ...S.red].forEach((p) => u.add(p.champ));
  [...S.blueBans, ...S.redBans].forEach((b) => u.add(b));
  return u;
}
function toast(msg, opt) {   // (fx.js draws it: a note at the bottom, with an action button when given)
  if (window.acpToast) return window.acpToast(msg, opt);
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}
function roleMap(side) {
  const m = {};
  (RES?.draft?.[side]?.picks || []).forEach((p) => { m[p.champ] = p.role; });
  return m;
}

/* --------------------------------------------------------------- init */
async function init() {
  try {
    const r = await fetch("/api/meta");
    if (!r.ok) throw new Error(`meta ${r.status}`);   // (an error page has no champions to draw)
    META = await r.json();
  } catch (e) {
    $("#dataBadge").textContent = "Can't reach the server. Start it with: py serve.py";
    return;
  }
  VER = META.version;
  CHAMPS = META.champions;
  ALIAS = META.aliases || {};
  CHAMPS.forEach((c) => { BY_NAME[c.name] = c; KEY[key(c.name)] = c.name; if (!KEY[key(c.id)]) KEY[key(c.id)] = c.name; });
  Object.entries(ALIAS).forEach(([a, n]) => { if (BY_NAME[n] && !KEY[key(a)]) KEY[key(a)] = n; });

  renderBadge();
  const m = META.model || {};
  const acc = m.oos_accuracy || {};
  const tk = m.predictor_topk || {};
  $("#modelBadge").textContent = [
    acc.draft ? `Win model: ${pct1(acc.draft)} correct on unseen games (${pct1(acc.players)} with teams set)` : "",
    tk["5"] ? `Enemy-pick predictor: real pick in its top 5 ${pct(tk["5"])} of the time` : "",
    m.fitted ? `Learned ${m.fitted}` : "",
  ].filter(Boolean).join(" · ");

  for (const id of ["#blueTeam", "#redTeam"]) {
    const el = $(id);
    META.teams.forEach((t) => el.add(new Option(t, t)));
    const want = id === "#blueTeam" ? S.blueTeam : S.redTeam;  // e.g. a replayed game with an older team
    if (want && !META.teams.includes(want)) el.add(new Option(want, want));
  }
  $("#blueTeam").value = S.blueTeam;
  $("#redTeam").value = S.redTeam;
  $("#us").value = S.us;
  $("#fpSide").value = S.fpSide || "";
  $("#skipBans").checked = !!S.skipBans;
  await loadPool();

  const tabs = $("#roleTabs");
  ["ALL", ...ROLES].forEach((r) => {
    const b = document.createElement("button");
    b.textContent = r === "ALL" ? "All" : ROLE_NAME[r];
    b.dataset.role = r;
    b.onclick = () => { roleFilter = r; renderGrid(); };
    tabs.appendChild(b);
  });

  bindEvents();
  openSharedDraft();
  renderMode();
  if (S.mode === "stats") window.ACPMyStats?.open(STATS_HELP);   // (opened from a My Stats link)
  window.addEventListener("hashchange", () => {
    if (location.hash === "#stats") setMode("stats");
    else if (location.hash === "#ladder") setMode("ladder");
    else if (location.hash === "#series") setMode("series");
    else if (!location.hash) setMode("pro", true);
  });
  // the board before the engine is ready (a first visit downloads it, a few seconds): the team card and the
  // champions are drawn at once (a pick made now is kept and analysed as soon as the engine answers), and the
  // suggestions keep their place, so nothing jumps when the analysis arrives
  if (!RES) {
    document.body.classList.add("booting");
    try { renderStart(); renderGrid(); } catch (e) { /* drawn again with the analysis */ }
    $("#recsTitle").textContent = "Getting the AI ready…";
  }
  await refresh();
  if (!TOUCH.matches) $("#champInput").focus({ preventScroll: true });   // (no jump: the draft at the top stays in view)
  clientLoop();   // follow the League client from here on
}

/* ------------------------------------------------- pro play / solo queue */
function renderBadge() {   // the data line under the header: what the board's numbers come from
  if (soloMode()) {   // the Ranked Ladder: which rank, how many games, and whether pages are still coming in
    const L = RES?.mode === "ladder" ? RES.ladder : null;
    const more = L?.pending ? ` · reading ${L.pending} more page${L.pending === 1 ? "" : "s"} from LoLalytics…` : "";
    $("#dataBadge").innerHTML = L?.games
      ? `Ranked Ladder · <b>${esc(L.label)}</b> · ${L.games.toLocaleString()} ranked games${L.patch ? ` on patch ${esc(L.patch)}` : ""}, from <a href="${esc(L.url)}" target="_blank" rel="noopener">LoLalytics</a>${more}${L.error ? ` · ${esc(L.error)}` : ""}`
      : `Ranked Ladder · <b>${esc(rankName())}</b> · reading LoLalytics…${L?.error ? ` ${esc(L.error)}` : ""}`;
    return;
  }
  const p = META.summary;
  const leagues = Object.keys(p.leagues).map((l) => LEAGUE_SHORT[l] || l).join(" · ");
  $("#dataBadge").textContent = `${p.games.toLocaleString()} pro games · ${leagues}${p.region_games ? ` · +${p.region_games.toLocaleString()} from other regions` : ""} · newest: ${p.latest_event}, patch ${p.latest_patch}`;
}

function renderMode() {   // the tab strip at the top: the draft board, or My Stats
  const solo = soloMode(), stats = S.mode === "stats";
  document.body.classList.toggle("mode-solo", solo);
  document.body.classList.toggle("mode-stats", stats);
  document.body.classList.toggle("mode-series", S.mode === "series");
  document.querySelectorAll(".mode-tab").forEach((b) => {
    const on = b.dataset.mode === S.mode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll("nav.pages a").forEach((a) => {   // (the header's page links: Draft, or My Stats)
    const which = pageLink(a);
    if (which) (which === S.mode) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  if (stats) {
    $("#modeNote").innerHTML = "Your own games next to the <b>average pro</b> in your role, stat by stat";
    return;
  }
  const rp = $("#rankPick");   // the Ranked Ladder: your rank (its games are LoLalytics', read on this PC)
  if (rp) {
    rp.hidden = !solo;
    if (solo) rp.innerHTML = RANKS.map((r) => {
      const on = r === S.rank;
      return `<button type="button" class="rank-chip${on ? " on" : ""}" data-rank="${r}" style="--rk:${RANK_COLOR[r]}" aria-pressed="${on}" title="${esc(`${RANK_LABEL[r]}: every ranked game at ${RANK_LABEL[r]}, from LoLalytics`)}"><i class="rk-gem" aria-hidden="true"></i><span>${RANK_LABEL[r]}</span></button>`;
    }).join("");
  }
  $("#modeNote").innerHTML = solo ? "" : S.mode === "series"
    ? `Best of ${seriesState().bo}, ${DRAFT_TYPES[seriesState().mode].label}: ${{ hard: "a champion played in any game is out for <b>both teams</b> for the rest of the series", soft: "a team can't replay <b>its own</b> champions", none: "every champion comes back each game" }[seriesState().mode]}. Picks are ranked for the whole series`
    : "The pro board: picks, bans and win chances from <b>pro games only</b>, never solo queue";
  shareLadder();
}
// the draft tracker follows the board onto the Ranked Ladder: the rank while this tab is on, "" on the pro
// board (a shared setting: acp/settings.py), sent only when it changes; not on the website (no Ranked Ladder there)
function shareLadder() {
  if (document.documentElement.classList.contains("web") || S.mode === "stats") return;
  const v = soloMode() ? S.rank : "";
  if (LADDER.shared === v) return;
  LADDER.shared = v;
  fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ladder: v }) }).catch(() => {});
}

async function loadSolo() {   // every rank's games and the lab's findings (again every few seconds while a download runs)
  clearTimeout(SOLO.timer);
  try {
    const r = await fetch("/api/soloq/ranks");
    SOLO.data = r.ok ? await r.json() : null;
  } catch (e) { SOLO.data = null; }
  renderMode();
  renderSoloCard();
  const dl = SOLO.data?.download;
  if (soloMode() && dl && (dl.running || ["learning", "publishing"].includes(dl.phase))) SOLO.timer = setTimeout(loadSolo, 8000);
}

const STATS_HELP = { champImg: (n) => champImg(n), league: () => openLeague() };   // (what My Stats borrows from the board)
window.ACPAfterGame?.setHelp(STATS_HELP);   // (and the after-game graph)
function pageLink(a) {   // a header link to this page's own tabs: "pro" (Draft), "stats" (My Stats) or null
  const href = a?.getAttribute("href") || "";
  return /^\.?\/#stats$/.test(href) ? "stats" : (href === "/" || href === "./") ? "pro" : null;
}
function setMode(mode, quiet = false) {   // the tabs at the top: the pro board ("pro"), the Ranked Ladder ("ladder"), a Fearless series ("series", series.js) or My Stats ("stats")
  if (mode === S.mode || !["pro", "stats", "ladder", "series"].includes(mode)) return;
  const board = S.mode !== "stats" ? S.mode : null;   // (the board's data the screen shows now)
  // the Series tab has its own draft; Pro play and the Ranked Ladder share theirs (My Stats keeps whichever is up)
  const swapped = mode !== "stats" && swapBoard(mode === "series" ? "series" : "main");
  S.mode = mode;
  clearTimeout(LADDER.timer);
  try { window.history.replaceState(null, "", mode === "stats" ? "#stats" : mode === "ladder" ? "#ladder" : mode === "series" ? "#series" : location.pathname + location.search); } catch (e) { /* (an old browser) */ }
  renderMode();
  renderBadge();
  if (mode === "stats") {
    window.ACPMyStats?.open(STATS_HELP);
    window.scrollTo({ top: 0 });
    return;
  }
  window.ACPMyStats?.close();
  if (!quiet) window.scrollTo({ top: 0 });
  if (mode === "ladder") toast(`Ranked Ladder: ${rankName()} win rates and matchups from every ranked game at that rank (LoLalytics)`);
  if (mode === "series" && !quiet) toast(`Series: best of ${seriesState().bo}, ${DRAFT_TYPES[seriesState().mode].label}. Mark who won each game; Draft in the series bar picks Fearless, Soft or Normal`);
  if (!RES || swapped || (board && board !== mode)) refresh();   // (pro and ladder answer from different data: ask again)
}
function setRank(rank) {
  if (!RANKS.includes(rank) || rank === S.rank) return;
  S.rank = rank;
  S.rankPicked = true;   // (your choice: the client's rank no longer moves it)
  SOLO.error = null;
  clearTimeout(LADDER.timer);
  renderMode();
  renderBadge();
  toast(`${RANK_LABEL[rank]}: win rates, matchups and likely picks from every ${RANK_LABEL[rank]} ranked game (LoLalytics)`);
  refresh();
}

function renderSoloEmpty() {   // solo queue mode, and no games for this rank yet: how to get them
  const el = $("#soloEmpty");
  if (!el) return;   // (the Solo queue tab became My Stats)
  const show = soloMode() && !!SOLO.error;
  el.hidden = !show;
  document.body.classList.toggle("solo-nodata", show);
  if (!show) return;
  const ranks = SOLO.data?.ranks || {};
  const other = RANKS.filter((r) => r !== S.rank && (ranks[r]?.games || 0) > 0);
  const dl = SOLO.data?.download;
  el.innerHTML = `<div class="se-icon" style="--rk:${RANK_COLOR[S.rank]}"><i></i></div>
    <h2>No ${esc(rankName())} games yet</h2>
    <p>${dl?.web ? esc(SOLO.error || "")
      : `Solo queue mode answers from this season's ranked games at your rank, downloaded from Riot with your own Riot key (free at developer.riotgames.com). ${dl?.running ? `<b>A download is running</b>: ${(dl.added || 0).toLocaleString()} games so far.` : ""}`}</p>
    <div class="se-actions">${SOLO.data?.download?.web ? "" : `<button type="button" class="gold" data-go="soloq.html#download">Download solo queue games</button>`}
      <button type="button" class="mode-back" data-mode-go="pro">Back to Pro play</button>${other.length ? `<span class="muted">or switch to a rank that has games:</span>${other.map((r) => `<button type="button" class="rank-chip tight" data-rank="${r}" style="--rk:${RANK_COLOR[r]}"><i class="rk-gem"></i>${RANK_LABEL[r]}</button>`).join("")}` : ""}</div>`;
}

function renderSoloCard() {   // solo queue mode: what's different at this rank (the solo queue lab's findings)
  const el = $("#soloCard");
  if (!el) return;
  el.hidden = !soloMode() || !!SOLO.error;
  if (el.hidden) return;
  const rep = SOLO.data?.lab?.ranks?.[S.rank], d = SOLO.data?.ranks?.[S.rank] || {};
  const finds = rep?.findings || [];
  const lw = rep?.lead_worth?.["15"], plw = SOLO.data?.lab?.pro?.lead_worth?.["15"];
  const bar = (p, cls) => `<span class="sc-bar ${cls}"><i style="width:${Math.round((p || 0) * 100)}%"></i></span>`;
  const leadRow = lw ? `<div class="sc-lead"><span>A 3k gold lead at 15 min wins</span>
      <div><b>${pct(lw["3"])}</b> ${bar(lw["3"], "solo")} <span class="muted">${esc(rankName())}</span></div>
      ${plw ? `<div><b>${pct(plw["3"])}</b> ${bar(plw["3"], "pro")} <span class="muted">pro games</span></div>` : ""}</div>` : "";
  el.innerHTML = `<h2>Solo queue · ${esc(rankName())} <span class="muted">${d.games ? `${d.games.toLocaleString()} games this season${d.patch ? `, newest patch ${esc(d.patch)}` : ""}` : ""}</span></h2>
    ${finds.length ? `<div class="sc-grid">${leadRow}<ul class="sc-finds">${finds.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`
      : `<p class="muted">${rep?.note ? esc(rep.note) : "The solo queue lab hasn't measured this rank yet"}: it runs after every download. Until then the board uses default weights for ${esc(rankName())}.</p>`}
    <p class="muted sc-links">Everything here comes from ${esc(rankName())} games (the ranks next to it add a little evidence where ${esc(rankName())} has few games); pro numbers are untouched.
      <a href="soloq.html">Every champion and matchup</a> · <a href="/lab.html#solo">How it was tested</a></p>`;
}

/* -------------------------------------------------------- draft links */
// A draft link (http://127.0.0.1:8765/#d=<code>, made by the old "Link" button) holds the picks with
// roles, bans and settings of a draft, and still opens it on any copy of the site. Opening one keeps your
// own draft one Undo away.
function openSharedDraft() {
  const m = location.hash.match(/^#d=([\w-]+)$/);
  if (!m) return;
  history.replaceState(null, "", location.pathname);   // (a reload shouldn't open it again)
  try {
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    const ok = (c) => typeof c === "string" && BY_NAME[c];
    const picks = (a) => (Array.isArray(a) ? a : []).filter((p) => ok(p?.champ)).slice(0, 5)
      .map((p) => ({ champ: p.champ, role: ROLES.includes(p.role) ? p.role : null, ...(p.me ? { me: true } : {}) }));
    const had = S.blue.length + S.red.length + S.blueBans.length + S.redBans.length;
    CLEARED = had ? JSON.parse(JSON.stringify(S)) : null;
    S = freshState(S);
    Object.assign(S, {
      blue: picks(d.blue), red: picks(d.red),
      blueBans: (d.blueBans || []).filter(ok).slice(0, 5), redBans: (d.redBans || []).filter(ok).slice(0, 5),
      fearless: (d.fearless || []).filter(ok), game: Number(d.game) || 1,
      blueTeam: String(d.blueTeam || ""), redTeam: String(d.redTeam || ""), us: ["B", "R"].includes(d.us) ? d.us : "",
      fpSide: ["blue", "red"].includes(d.fpSide) ? d.fpSide : "", skipBans: !!d.skipBans, solo: !!d.solo,
      myRole: ROLES.includes(d.myRole) ? d.myRole : S.myRole, slot: /^[1-5]$/.test(String(d.slot)) ? String(d.slot) : "",
      loaded: !!d.loaded, sideChosen: true, clientKey: "link",
    });
    SHARED = true;
    toast(had ? "Opened the draft from the link. Undo brings yours back." : "Opened the draft from the link");
  } catch (e) {
    toast("That draft link is damaged: ask for it again");
  }
}

function bindEvents() {
  const input = $("#champInput");
  for (const [a, v] of [["role", "combobox"], ["aria-controls", "suggest"], ["aria-autocomplete", "list"], ["aria-expanded", "false"]]) input.setAttribute(a, v);
  input.addEventListener("input", () => { updateSuggest(); renderGrid(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!sugg.length) return;
      e.preventDefault();
      suggIdx = (suggIdx + (e.key === "ArrowDown" ? 1 : -1) + sugg.length) % sugg.length;
      renderSuggest();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return lockTop();
      const banIt = e.shiftKey && S.solo && !S.loaded;   // Shift+Enter in solo queue: that champion was banned
      if (MULTI) {   // several champions typed in one go ("zed yas lee"): lock them in order
        const names = MULTI;
        input.value = "";
        updateSuggest();
        return names.forEach((n) => (banIt ? markBanned(n) : lock(n)));
      }
      if (sugg.length) return banIt ? markBanned(sugg[suggIdx].name) : lock(sugg[suggIdx].name);
      const exact = KEY[key(q)];
      toast(exact && used().has(exact) ? `${exact} is already taken` : `No champion matches “${q}”`);
    } else if (e.key === "Tab" && sugg.length && input.value.trim()) {
      e.preventDefault();
      input.value = sugg[suggIdx].name;
      updateSuggest();
    } else if (e.key === "Escape") {
      input.value = "";
      updateSuggest();
      renderGrid();
    } else if (e.key === "Backspace" && !input.value) {
      e.preventDefault();
      undo();
    }
  });
  input.addEventListener("blur", () => setTimeout(() => { $("#suggest").classList.remove("open"); input.setAttribute("aria-expanded", "false"); }, 150));
  // the search box stays at the top of the board while you scroll; give it a backing only while it's pinned there
  const bar = $(".search"), head = $("header.top");
  const pinned = () => bar.classList.toggle("stuck", window.scrollY > 0 && bar.getBoundingClientRect().top <= Math.max(0, head.getBoundingClientRect().bottom) + 2);   // (a narrow window's header scrolls away: then the top of the screen)
  if (typeof ResizeObserver !== "undefined") {   // the header can wrap onto two rows in a narrow window
    new ResizeObserver(() => document.documentElement.style.setProperty("--head-h", `${Math.round(head.getBoundingClientRect().height)}px`)).observe(head);
  }
  let pinRaf = 0;   // (measured at most once a frame, not on every scroll event)
  window.addEventListener("scroll", () => { if (!pinRaf) pinRaf = requestAnimationFrame(() => { pinRaf = 0; pinned(); }); }, { passive: true });
  window.addEventListener("load", () => requestAnimationFrame(pinned));   // the page can open already scrolled down
  document.addEventListener("keydown", (e) => {
    // start typing anywhere and it goes into the champion box (on the board, not on My Stats)
    if (S.mode !== "stats" && document.activeElement !== input && e.key.length === 1 && /[a-z0-9']/i.test(e.key)
        && !e.ctrlKey && !e.metaKey && !e.altKey && !["SELECT", "INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)
        && !document.activeElement?.isContentEditable && !$("#modal").classList.contains("open")) {
      input.focus();
    }
  });
  $("#undoBtn").onclick = undo;
  document.addEventListener("click", (e) => {   // the tabs at the top and the rank chips (also in the "no games yet" card)
    const tab = e.target.closest?.(".mode-tab[data-mode]");
    if (tab) return setMode(tab.dataset.mode);
    const page = e.target.closest?.("nav.pages a");   // (Draft / My Stats: this page's own tabs)
    if (page && pageLink(page) && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      return setMode(pageLink(page));
    }
    const rk = e.target.closest?.(".rank-chip[data-rank]");
    if (rk) return setRank(rk.dataset.rank);
    const go = e.target.closest?.("button[data-go]");
    if (go) return (location.href = go.dataset.go);
    const back = e.target.closest?.("button[data-mode-go]");
    if (back) setMode(back.dataset.modeGo);
  });
  $("#modalClose").onclick = closeProfile;
  $("#modal").onclick = (e) => { if (e.target.id === "modal") closeProfile(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#modal").classList.contains("open")) closeProfile(); });
  $("#resetBtn").onclick = clearDraft;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && SWAP && !$("#modal").classList.contains("open")) cancelSwap();
  });
  $("#blueTeam").onchange = (e) => { S.blueTeam = e.target.value; refresh(); };
  $("#redTeam").onchange = (e) => { S.redTeam = e.target.value; refresh(); };
  $("#us").onchange = (e) => {
    if (S.solo && !e.target.value) { e.target.value = S.us || "B"; return toast("Solo queue needs your side: Blue or Red"); }
    S.us = e.target.value; S.sideChosen = true; refresh();
  };
  $("#skipBans").onchange = (e) => { S.skipBans = e.target.checked; refresh(); };
  $("#fpSide").onchange = (e) => { S.fpSide = e.target.value; refresh(); };
  $("#soloMode").onchange = (e) => {
    S.solo = e.target.checked;
    if (S.solo) {
      if (!S.us) S.us = "B";
      if (!S.myRole) S.myRole = POOL?.main_role || "MID";
      S.banStage = S.typeBans && !S.blue.length && !S.red.length && S.blueBans.length + S.redBans.length < 10;
      toast(`Solo queue: you're ${SIDE[S.us]} side, playing ${ROLE_NAME[S.myRole]}. Change either above.`);
    } else S.banStage = false;
    refresh();
  };
  $("#myRole").onchange = (e) => {
    S.myRole = e.target.value;
    if (following()) {
      const reported = CL.cs.me.role;
      S.roleSwap = reported === S.myRole ? null : { from: reported, to: S.myRole };
      $("#rolePicks").hidden = true;
      return followDraft(CL.cs, true);
    }
    refresh();
  };
  $("#mySlot").onchange = (e) => { S.slot = e.target.value; refresh(); };
  $("#poolOn").onchange = (e) => { S.poolOn = e.target.checked; pushPrefs(); refresh(); };
  $("#leagueBtn").onclick = openLeague;
  $("#trackerBtn").onclick = openTracker;
  wireSegs();
  $("#followOn").onchange = (e) => {
    S.follow = e.target.checked;
    saveState();
    toast(S.follow ? "Following your League client: the board fills itself in" : "Not following the client: type the draft yourself");
    if (S.follow && CL.st) applyClient(CL.st, true);
    else { clearTurn(); renderClient(); if (RES) render(); }
  };
}

/* the big one-click buttons for your side, role and pick order: each row stands for a dropdown kept out
   of sight, which still holds the value (so everything else reads it as before) */
function wireSegs() {
  document.querySelectorAll(".seg[data-for]").forEach((g) => {
    const sel = document.getElementById(g.dataset.for);
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b || !sel || b.classList.contains("on")) return;
      sel.value = b.dataset.v;
      sel.dispatchEvent(new Event("change"));
      syncSegs();
    });
  });
  syncSegs();
}
function syncSegs() {   // light the button of each row's current value
  document.querySelectorAll(".seg[data-for]").forEach((g) => {
    const v = document.getElementById(g.dataset.for)?.value ?? "";
    g.querySelectorAll("button[data-v]").forEach((b) => {
      const on = b.dataset.v === v;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  });
}

/* --------------------------------------------------------- solo queue */
async function loadPool() {
  try { POOL = await (await fetch("/api/my-pool")).json(); } catch (e) { POOL = null; }
}
function myChamps() {   // your champions for your role, minus the ones you switched off
  return (POOL?.roles?.[S.myRole] || []).map(([c]) => c).filter((c) => !S.poolOff.includes(c));
}
function renderPool() {
  const bar = $("#soloBar");
  document.body.classList.toggle("solo", !!S.solo);
  bar.hidden = !S.solo;
  if (!S.solo) return;
  if (!ROLE_NAME[S.myRole]) S.myRole = POOL?.main_role || "MID";   // (solo queue always has a role)
  $("#myRole").value = S.myRole;
  $("#mySlot").value = S.slot || "";
  $("#poolOn").checked = !!S.poolOn;
  syncSegs();
  const list = POOL?.roles?.[S.myRole] || [];
  const el = $("#poolChips");
  let html;
  if (!POOL?.riot_id || !POOL.games) {
    html = `No champion list yet: compare your account on <a href="./">Player Search</a> (with "Remember" ticked) and it fills in here.`;
  } else if (!list.length) {
    html = `${esc(POOL.riot_id)} has no ${ROLE_NAME[S.myRole] || ""} games in the last ${POOL.games}, so every champion is suggested.`;
  } else {
    // one line of your champions; when it's wider than the bar it slides slowly back and forth (hover pauses it)
    html = `<div class="pool-track">${list.map(([c, n]) => `<span class="chip ${S.poolOff.includes(c) ? "off" : ""}" data-c="${esc(c)}"
      title="${n} game${n === 1 ? "" : "s"} as ${ROLE_NAME[S.myRole]} · click to ${S.poolOff.includes(c) ? "include" : "leave out"}">${img(champImg(c), c)}${esc(c)} <span class="n">${n}</span></span>`).join("")}
      <span class="pool-src" title="Updated each time you compare your account on Player Search">from ${esc(POOL.riot_id)}'s last ${POOL.games} games</span></div>`;
  }
  if (el.dataset.html !== html) {   // only rebuild when it changed, so the sliding doesn't restart after every pick
    el.dataset.html = html;
    el.innerHTML = html;
    el.querySelectorAll(".chip[data-c]").forEach((ch) => {
      ch.onclick = () => {
        const c = ch.dataset.c;
        S.poolOff = S.poolOff.includes(c) ? S.poolOff.filter((x) => x !== c) : [...S.poolOff, c];
        pushPrefs();   // (the same in every open copy of the board)
        refresh();
      };
    });
    if (POOL_RO) {   // re-measure whenever the bar or the line changes size (window, fonts loading in)
      POOL_RO.disconnect();
      POOL_RO.observe(el);
      const tr = el.querySelector(".pool-track");
      if (tr) POOL_RO.observe(tr);
    }
  }
  fitPool();
}
const POOL_RO = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => fitPool()) : null;
function fitPool() {   // slide the champion line only when it doesn't fit; slower for a longer line
  const box = $("#poolChips"), track = box.querySelector(".pool-track");
  let over = 0;
  if (track && !$("#soloBar").hidden) {
    const cs = getComputedStyle(track);   // leave out the side padding that's only there while sliding
    over = track.offsetWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - box.clientWidth;
  }
  box.classList.toggle("moving", over > 4);
  if (over > 4) {
    const shift = `${-Math.round(over)}px`;
    if (track.style.getPropertyValue("--shift") !== shift) {
      track.style.setProperty("--shift", shift);
      track.style.setProperty("--dur", `${Math.max(5, over / 24).toFixed(1)}s`);   // ~32 px a second while moving
    }
  }
}

/* ------------------------------------------------------------- actions */
function lock(name, role = null, fromRec = false) {
  if (busy) {   // (also while the engine is still starting: the pick goes in, in order, as soon as it answers)
    queue.push([name, role, fromRec]);
    $("#champInput").value = "";
    updateSuggest();
    if (!RES) toast(`${name}: kept, it goes in as soon as the AI is ready`);
    return;
  }
  if (!RES) return;
  const nxt = RES.next;
  if (used().has(name)) return toast(`${name} is not available`);
  CLEARED = null;   // a new draft has started: Undo no longer brings the cleared one back
  if (SWAP) {   // swapping a pick: replace it in place, keep its slot (and your own pick's role)
    const arr = SWAP.side === "B" ? S.blue : S.red, old = arr[SWAP.idx];
    SWAP = null;
    if (old) {
      const keep = old.me || old.manual;
      arr[arr.indexOf(old)] = { champ: name, role: keep ? old.role : null, ...(old.me ? { me: true } : {}), ...(old.manual ? { manual: true } : {}) };
      toast(`Swapped ${old.champ} for ${name}`);
      $("#champInput").placeholder = "Search a champion: a few letters, then Enter";
      $("#champInput").value = "";
      updateSuggest();
      renderTeams(true);
      return refresh();
    }
  }
  if (S.loaded) {   // loading screen / game started: no bans, your team's 5 then the enemy's 5
    const side = loadSide();
    if (!side) return toast("All 10 champions are in. Swap or remove one, or ✕ Clear draft for a new game.");
    (side === "B" ? S.blue : S.red).push({ champ: name, role: null });
    S.history.push({ t: "pick", side });
    $("#champInput").value = "";
    updateSuggest();
    renderTeams(true);
    return refresh(true);
  }
  if (!nxt) return toast("Draft complete. Undo a step, or press Next game.");
  let side = nxt.side;
  if (nxt.action === "ban") {
    if (S.solo) {   // solo queue: the 10 bans in any order, shown 5 a side
      side = S.blueBans.length <= S.redBans.length ? "B" : "R";
      if (S.blueBans.length + S.redBans.length >= 9) S.banStage = false;
    }
    (side === "B" ? S.blueBans : S.redBans).push(name);
  } else {
    if ((side === "B" ? S.blue : S.red).length >= 5) return toast("That team already has five champions.");
    const pick = { champ: name, role };
    // solo queue: on your turn the pick is yours (typed picks count only when you've set your pick number)
    if (S.solo && RES.solo_turn === "me" && (S.slot || fromRec)) Object.assign(pick, { role: S.myRole, me: true });
    (side === "B" ? S.blue : S.red).push(pick);
  }
  S.history.push({ t: nxt.action, side });
  $("#champInput").value = "";
  updateSuggest();
  renderTeams(true);   // show the champion on the board right away; the advice follows a moment later
  refresh(true);
}
function loadSide() {   // loading-screen mode: which team's champions are being typed now (yours first)
  const first = S.us === "R" ? "R" : "B", second = first === "B" ? "R" : "B";
  const n = (s) => (s === "B" ? S.blue : S.red).length;
  return n(first) < 5 ? first : n(second) < 5 ? second : null;
}
function lockTop() {
  if (busy) { queue.push(["__top__", null]); return; }
  if (S.loaded) return toast("Type a champion's name");
  if (!RES || !RES.next) return toast("Draft complete.");
  if (S.solo && RES.next.action === "ban") { S.banStage = false; return refresh(); }   // Enter on empty = bans done
  if (RES.next.action === "ban" && RES.bans?.length) return lock(RES.bans[0].champ, null, true);
  if (RES.recs?.length) return lock(RES.recs[0].champ, RES.recs[0].role, true);
  toast("Type a champion name first");
}
function markBanned(name) {   // solo queue: a champion banned in your game, added any time (one click on a suggestion)
  if (!name || used().has(name)) return;
  if (S.blueBans.length + S.redBans.length >= 10) return toast("All 10 bans are in already");
  const side = S.blueBans.length <= S.redBans.length ? "B" : "R";
  (side === "B" ? S.blueBans : S.redBans).push(name);
  S.history.push({ t: "ban", side });
  CLEARED = null;
  toast(`${name} marked as banned`);
  $("#champInput").value = "";
  updateSuggest();
  renderTeams(true);
  refresh();
}
function clearDraft() {   // empty the board (bans, picks) but keep your settings; Undo brings it back
  const had = S.blue.length + S.red.length + S.blueBans.length + S.redBans.length;
  if (had) CLEARED = JSON.parse(JSON.stringify(S));
  SWAP = null;
  S = freshState(S);
  refresh();
  if (had) toast("Draft cleared: ready for the next game.", { action: "Undo", run: undo });
}
function removeAt(kind, side, idx) {   // take out one pick or ban anywhere in the draft
  const before = JSON.parse(JSON.stringify(S));   // (the toast's Undo puts it back)
  const arr = kind === "ban" ? (side === "B" ? S.blueBans : S.redBans) : (side === "B" ? S.blue : S.red);
  const [gone] = arr.splice(idx, 1);
  if (!gone) return;
  // drop that side's newest matching step too, so Undo keeps taking back what's left
  for (let i = S.history.length - 1; i >= 0; i--) {
    if (S.history[i].t === kind && S.history[i].side === side) { S.history.splice(i, 1); break; }
  }
  SWAP = null;
  CLEARED = null;
  toast(`${kind === "ban" ? `Ban on ${gone}` : gone.champ} removed: type a champion to fill the gap`, {
    action: "Undo", run: () => { S = before; SWAP = null; refresh(); } });
  refresh();
}
function startSwap(side, idx) {
  if (SWAP && SWAP.side === side && SWAP.idx === idx) return cancelSwap();
  SWAP = { side, idx };
  const p = (side === "B" ? S.blue : S.red)[idx];
  renderTeams();
  renderPhase();
  const input = $("#champInput");
  input.placeholder = `Type the champion to put in place of ${p.champ} (Esc cancels)`;
  input.value = "";
  updateSuggest();
  input.focus();
}
function cancelSwap() {
  SWAP = null;
  $("#champInput").placeholder = "Search a champion: a few letters, then Enter";
  renderTeams();
  renderPhase();
}
function undo() {
  if (SWAP) return cancelSwap();
  if (!S.history.length && CLEARED) {   // Undo right after Clear draft: bring the draft back
    S = CLEARED; CLEARED = null;
    refresh();
    return toast("Draft brought back", { kind: "good" });
  }
  const h = S.history.pop();
  if (!h) return toast("Nothing to undo");
  if (h.t === "ban" && S.solo && S.typeBans && !S.blue.length && !S.red.length) S.banStage = true;
  if (h.t === "ban") (h.side === "B" ? S.blueBans : S.redBans).pop();
  else (h.side === "B" ? S.blue : S.red).pop();
  refresh();
}
function cycleRole(side, idx) {
  const arr = side === "B" ? S.blue : S.red;
  const p = arr[idx];
  const cur = p.role || roleMap(side)[p.champ] || "TOP";
  p.role = ROLES[(ROLES.indexOf(cur) + 1) % ROLES.length];
  p.manual = true;
  refresh();
}

async function refresh(afterLock = false) {
  if (busy) { pending = true; return; }
  busy = true;
  $("#analysis").classList.add("loading");
  try {
    const body = {
      blue: S.blue, red: S.red, blueBans: S.blueBans, redBans: S.redBans, fearless: S.fearless,
      blueTeam: S.blueTeam || null, redTeam: S.redTeam || null, us: S.us || null, skipBans: S.skipBans,
      fpSide: S.fpSide || null, asOf: S.asOf || null,
    };
    if (S.mode === "series") Object.assign(body, seriesPayload(), { asOf: null });   // a best-of series (series.js)
    if (S.loaded) Object.assign(body, { skipBans: true, blueBans: [], redBans: [] },   // (your game: the solo queue meter, as in champ select)
      S.solo ? { solo: true, us: S.us || "B", role: S.myRole || "MID" } : {});
    else if (S.solo) Object.assign(body, {
      solo: true, us: S.us || "B", role: S.myRole || "MID", slot: S.slot ? Number(S.slot) : null,
      pool: S.poolOn && myChamps().length ? myChamps() : null, banStage: !!S.banStage, skipBans: true,
      now: clientNow(),   // from the League client: is your own pick in progress right now?
      keep: following() ? (CL.hover[S.us] || []).filter(Boolean) : [],   // teammates' planned picks: don't suggest banning them
      hover: following() && CL.cs.turn?.mine ? CL.myHover : null,         // what you're hovering: how it ranks
      matesBan: following() ? CL.matesBan || [] : [],                       // (2.7) the bans your teammates are hovering: theirs
    });
    if (soloMode()) Object.assign(body, { mode: "ladder", rank: S.rank, asOf: null });   // the Ranked Ladder: LoLalytics at your rank
    const r = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));   // (an error page that isn't JSON still takes back the pick below)
    if (body.solo && body.role !== (S.myRole || "MID")) { pending = true; return; }
    if (!r.ok && soloMode() && /solo queue games (yet|on this website)/.test(data.error || "")) {   // no games for this rank: say how to get them
      SOLO.error = data.error;
      renderSoloEmpty();
      renderSoloCard();
      renderBadge();
    } else if (!r.ok) {
      toast(data.error || "Server error");
      if (afterLock) { const h = S.history.pop(); if (h) (h.t === "ban" ? (h.side === "B" ? S.blueBans : S.redBans) : (h.side === "B" ? S.blue : S.red)).pop(); }
      if (RES) renderTeams();   // take back a champion that was drawn before the server answered
    } else {
      SOLO.error = null;
      RES = data;
      render();
      clearTimeout(LADDER.timer);   // the Ranked Ladder: pages this draft needs are still coming in: ask again shortly
      if (soloMode() && data.ladder?.pending > 0) LADDER.timer = setTimeout(() => { if (soloMode() && !document.hidden) refresh(); }, 3000);
    }
  } catch (e) {
    toast("Can't reach the server. Is serve.py running?");
  } finally {
    busy = false;
    if (RES) document.body.classList.remove("booting");
    if (holdImgs) {   // (the engine answered, or failed: the champion pictures come now)
      holdImgs = false;
      if (RES) try { localStorage.setItem("acp-engine-ok", "1"); } catch (e) { /* private mode */ }
      renderGrid();
    }
    $("#analysis").classList.remove("loading");
    saveState();
    if (pending) { pending = false; refresh(); }
    else if (queue.length) {
      const [name, role, fromRec] = queue.shift();
      if (name === "__top__") lockTop(); else lock(name, role, fromRec);
    }
  }
}

/* ------------------------------------------------------------ suggest */
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function matches(q) {
  const k = key(q);
  if (!k) return [];
  const u = used(), out = [], seen = new Set();
  const add = (n) => { if (n && BY_NAME[n] && !seen.has(n) && !u.has(n)) { seen.add(n); out.push(BY_NAME[n]); } };
  add(KEY[k]);
  // most likely first, so a few letters + Enter is usually right: the suggestions on screen, what pros pick
  // in this spot, your champions (on your turn), champions for a role still open, then pro presence
  const rank = new Map();
  if (!S.loaded) {   // (loading screen: no turn-by-turn advice to rank by)
    [...(RES?.recs || []), ...(RES?.bans || [])].forEach((x, i) => { if (!rank.has(x.champ)) rank.set(x.champ, i); });
    (RES?.likely_now || []).forEach((x, i) => { if (!rank.has(x[0])) rank.set(x[0], 20 + i); });
  }
  const mine = new Set(S.solo && RES?.solo_turn === "me" && !S.loaded ? myChamps() : []);
  const nxt = RES?.next, fillSide = S.loaded ? loadSide() : nxt?.side;
  const filled = new Set((RES?.draft?.[fillSide]?.picks || []).map((p) => p.role));
  const fits = (c) => !fillSide || (!S.loaded && nxt?.action !== "pick") || c.roles.some((r) => !filled.has(r));
  const score = (c) => [rank.has(c.name) ? rank.get(c.name) : 99, mine.has(c.name) ? 0 : 1, fits(c) ? 0 : 1, -c.presence];
  const sc = new Map(CHAMPS.map((c) => [c, score(c)]));   // (once per champion, not per comparison)
  const pool = [...CHAMPS].sort((a, b) => { const x = sc.get(a), y = sc.get(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
  pool.filter((c) => key(c.name).startsWith(k)).forEach((c) => add(c.name));
  Object.entries(ALIAS).filter(([a]) => key(a).startsWith(k)).forEach(([, n]) => add(n));
  pool.filter((c) => key(c.name).includes(k)).forEach((c) => add(c.name));
  if (out.length < 3 && k.length >= 3) {
    pool.map((c) => [lev(k, key(c.name).slice(0, k.length + 1)), c]).filter(([d]) => d <= 2)
      .sort((a, b) => a[0] - b[0]).forEach(([, c]) => add(c.name));
  }
  return out.slice(0, 8);
}
function splitNames(q) {   // "zed yas lee sin" -> Zed, Yasuo, Lee Sin: several champions typed in one go
  if (!/[\s,;]/.test(q.trim())) return null;
  const k = key(q);
  // one champion with a space in its name ("lee sin", "miss f") stays one champion
  if (CHAMPS.some((c) => key(c.name).startsWith(k)) || Object.keys(ALIAS).some((a) => key(a).startsWith(k))) return null;
  const words = q.split(/[\s,;]+/).filter((w) => key(w));
  const out = [], u = used();
  for (let i = 0; i < words.length;) {
    const two = i + 1 < words.length ? KEY[key(words[i] + words[i + 1])] : null;
    if (two && !u.has(two) && !out.includes(two)) { out.push(two); i += 2; continue; }
    const hit = matches(words[i]).find((c) => !out.includes(c.name));
    if (!hit) return null;   // a word that isn't a champion: leave it to the normal box
    out.push(hit.name); i++;
  }
  return out.length > 1 ? out : null;
}
let MULTI = null;   // the champions in the box when several are typed at once
function updateSuggest() {
  const q = $("#champInput").value;
  MULTI = splitNames(q);
  sugg = MULTI ? [] : matches(q);
  suggIdx = 0;
  renderSuggest();
}
function renderSuggest() {
  const ul = $("#suggest");
  if (MULTI) {
    const ban = S.solo && !S.loaded && RES?.next?.action !== "ban" && S.blueBans.length + S.redBans.length + MULTI.length <= 10
      ? " · Shift+Enter = all banned" : "";
    ul.innerHTML = `<li class="active multi">${MULTI.map((n) => img(champImg(n), n)).join("")}
      <span>${MULTI.map(esc).join(", ")}</span><span class="enter">↵ Enter locks all ${MULTI.length}${ban}</span></li>`;
    ul.classList.add("open");
    $("#champInput").setAttribute("aria-expanded", "true");
    $("#champInput").removeAttribute("aria-activedescendant");
    ul.querySelector("li").onmousedown = (e) => {
      e.preventDefault();
      const names = MULTI;
      $("#champInput").value = "";
      updateSuggest();
      names.forEach((n) => lock(n));
    };
    return;
  }
  const inp = $("#champInput");
  if (!sugg.length) { ul.classList.remove("open"); ul.innerHTML = ""; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); return; }
  ul.innerHTML = sugg.map((c, i) => `<li id="acp-sugg-${i}" role="option" aria-selected="${i === suggIdx}" class="${i === suggIdx ? "active" : ""}" data-name="${esc(c.name)}">
      ${img(champImg(c.name), c.name)}<span>${esc(c.name)}</span>
      <span class="meta">${c.roles.map((r) => ROLE_NAME[r]).join(" / ") || "no pro games"} · ${pct(c.presence)}</span>${i === suggIdx ? '<span class="enter">↵ Enter</span>' : ""}</li>`).join("");
  ul.classList.add("open");
  inp.setAttribute("aria-expanded", "true");
  inp.setAttribute("aria-activedescendant", `acp-sugg-${suggIdx}`);
  ul.querySelectorAll("li").forEach((li) => { li.onmousedown = (e) => { e.preventDefault(); lock(li.dataset.name); }; });
}

/* ------------------------------------------------------------- render */
function renderReplay() {
  const bar = $("#replayBar");
  if (!S.replay) { bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = `<span>🎬 Replaying <b>${esc(S.replay.title)}</b></span>
    <span>Winner: <b>${esc(S.replay.winner)}</b></span>
    ${S.replay.pre ? `<span class="muted">AI before the game: ${esc(S.replay.pre)}</span>` : ""}
    <span class="muted">AI sees only games before this one · Undo to rewind</span><button id="leaveReplay">Leave replay</button>`;
  $("#leaveReplay").onclick = () => { S = freshState(); refresh(); };
}

function syncSettings() {
  for (const [id, val] of [["#blueTeam", S.blueTeam], ["#redTeam", S.redTeam]]) {
    const el = $(id);
    if (val && ![...el.options].some((o) => o.value === val)) el.add(new Option(val, val));
    el.value = val || "";
  }
  $("#us").value = S.us || "";
  $("#fpSide").value = S.fpSide || "";
  $("#skipBans").checked = !!S.skipBans;
  $("#soloMode").checked = !!S.solo;
  syncSegs();
}

function renderStart() {   // a new draft: which team are you on? (then you only type champions)
  const card = $("#startCard");
  const empty = !S.blue.length && !S.red.length && !S.blueBans.length && !S.redBans.length;
  const show = empty && !S.sideChosen && !S.replay;
  card.hidden = !show;
  $("#phase").hidden = show;
  $("#clock").hidden = show || !following() || !CL.deadline;
  const waiting = show && S.follow && CL.st?.status === "on" && !CL.manual;
  if (!show) return;
  if (waiting) return waitingCard(card);   // the client fills it in
  const slots = S.solo && !S.loaded ? `<div class="row"><span>Your pick number in champ select:</span>
      ${[1, 2, 3, 4, 5].map((n) => `<button class="slot-btn ${String(S.slot) === String(n) ? "on" : ""}" data-slot="${n}">${n}</button>`).join("")}
      <button class="slot-btn ${!S.slot ? "on" : ""}" data-slot="">Not sure</button></div>` : "";
  const bans = S.solo && !S.loaded ? `<div class="row"><span>Bans:</span>
      <button class="slot-btn ${S.typeBans ? "" : "on"}" data-bans="skip" title="Go straight to the picks. If a suggestion turns out to be banned, click ⊘ on it.">Skip, straight to picks</button>
      <button class="slot-btn ${S.typeBans ? "on" : ""}" data-bans="type" title="Type the 10 bans first (several at once works: zed yas lee)">Type the 10 bans</button></div>` : "";
  const how = S.loaded
    ? "Skip the bans: type your team's 5 champions, then the enemy's 5 (a few letters, then Enter). You get the win chance and each team's ways to win and lose."
    : S.solo
      ? `Solo queue · you play ${esc(ROLE_NAME[S.myRole] || "?")}. After that, just type each champion as it's ${S.typeBans ? "banned or " : ""}picked: a few letters, then Enter.${S.typeBans ? "" : " A suggestion that's banned in your game: click ⊘ on it."}`
      : "After that, just type each champion as it's picked: a few letters, then Enter.";
  card.innerHTML = `<div class="row modes">
      <button class="mode-btn ${S.loaded ? "" : "on"}" data-mode="draft">Champ select<small>bans and picks, the best pick each turn</small></button>
      <button class="mode-btn ${S.loaded ? "on" : ""}" data-mode="loaded">Loading screen / in game<small>skip bans: just the 10 champions</small></button>
    </div>
    <h2>Which team are you on?</h2>
    <p>${how}</p>
    ${slots}
    ${bans}
    <div class="row">
      <button class="team-btn blue" data-us="B">BLUE<small>left side · picks first</small></button>
      <button class="team-btn red" data-us="R">RED<small>right side · picks second</small></button>
      ${S.solo ? "" : `<button class="team-btn" data-us="">BOTH<small>just analysing</small></button>`}
    </div>`;
  card.querySelectorAll("[data-slot]").forEach((b) => {
    b.onclick = () => { S.slot = b.dataset.slot; saveState(); renderPool(); renderStart(); };
  });
  card.querySelectorAll("[data-mode]").forEach((b) => {
    b.onclick = () => { S.loaded = b.dataset.mode === "loaded"; saveState(); renderStart(); };
  });
  card.querySelectorAll("[data-bans]").forEach((b) => {   // remembered for the next drafts
    b.onclick = () => { S.typeBans = b.dataset.bans === "type"; saveState(); renderStart(); };
  });
  card.querySelectorAll("[data-us]").forEach((b) => {
    b.onclick = () => {
      S.us = b.dataset.us; S.sideChosen = true;
      S.banStage = S.solo && !S.loaded && S.typeBans;
      refresh();
      $("#champInput").focus({ preventScroll: true });   // (the draft stays in view: the box is right under it)
    };
  });
}

function render() {
  syncSettings();
  renderPool();
  renderStart();
  renderReplay();
  renderPhase();
  renderTeams();
  renderWinbar();
  renderRecs();
  renderGrid();
  renderMyBuild();
  renderAnalysis();
  renderBadge();
  renderSoloEmpty();
  renderSoloCard();
  $("#gameNo").textContent = `Game ${S.game || 1}`;
  $("#fearlessList").innerHTML = S.fearless.length ? S.fearless.map((c) => chip(c)).join("") : "none";
  renderSeries();
}

function renderPhase() {
  syncFlags();
  const el = $("#phase");
  const nxt = RES.next;
  el.className = "phase";
  const sw = SWAP && (SWAP.side === "B" ? S.blue : S.red)[SWAP.idx];
  if (sw) {
    el.classList.add(`side-${SWAP.side}`);
    el.innerHTML = `<span>SWAP ${esc(sw.champ.toUpperCase())}</span><span class="sub">type the replacement · Esc cancels</span>`;
    return;
  }
  if (following()) return clientPhase(el);
  const q = S.follow && CL.st?.status === "on" ? CL.st.phase : "";
  if (q === "Matchmaking" || q === "ReadyCheck") {   // queued again with last game's board still up
    el.innerHTML = q === "Matchmaking"
      ? `<span>IN QUEUE</span><span class="sub"><span class="qclock">0:00</span> · the next champ select replaces this board</span>`
      : `<span>MATCH FOUND</span><span class="sub">accept it in the client</span>`;
    tickQueue();
    return;
  }
  if (S.loaded) {
    const side = loadSide();
    if (!side) { el.innerHTML = `<span>ALL 10 IN</span><span class="sub">win chance and ways to win below</span>`; return; }
    const arr = side === "B" ? S.blue : S.red;
    el.classList.add(`side-${side}`);
    el.innerHTML = `<span>${SIDE[side].toUpperCase()} ${arr.length}/5</span>
      <span class="sub">loading screen · type ${S.us === side ? "your team's" : S.us ? "the enemy's" : `${SIDE[side]}'s`} champions</span>`;
    return;
  }
  if (!nxt) { el.innerHTML = `<span>DRAFT COMPLETE</span><span class="sub">verdict below${S.mode === "series" && !seriesOver() ? " · who won? mark it in the series bar" : ""}</span>`; return; }
  el.classList.add(`side-${nxt.side}`);
  if (S.solo && nxt.action === "ban") {
    const n = S.blueBans.length + S.redBans.length;
    el.innerHTML = `<span>BANS ${n}/10</span><span class="sub">several at once: zed yas lee · Enter on an empty box = picks
      <button class="done-bans" id="doneBans" title="Start the picks now (any bans you skip can be marked later with ⊘ on a suggestion)">Start picks ▸</button></span>`;
    $("#doneBans").onclick = () => { S.banStage = false; refresh(); };
    return;
  }
  const phase = S.solo ? "Solo queue" : nxt.seq && nxt.seq <= 12 ? "Phase 1" : "Phase 2";
  const code = nxt.action === "pick" ? ` · ${nxt.side}${nxt.n}` : "";
  const who = { me: " · your pick", teammate: " · a teammate's pick", enemy: " · enemy pick" }[RES.solo_turn] || "";
  el.innerHTML = `<span>${SIDE[nxt.side].toUpperCase()} ${nxt.action.toUpperCase()} ${nxt.n}</span>
    <span class="sub">${phase}${code}${who}${nxt.double ? " · double pick" : ""}</span>`;
}

function renderTeams(instant = false) {   // instant: draw a just-typed champion before the server answers
  document.body.classList.toggle("swapping", !!SWAP);
  const nxt = instant ? null : RES.next;
  const likely = RES.plan?.their_likely || {};
  const likelySide = RES.plan_side ? (RES.plan_side === "B" ? "R" : "B") : null;
  const taken = used(), present = new Set();
  for (const side of ["B", "R"]) {
    const lower = side === "B" ? "blue" : "red";
    $(`#${lower}Side`).classList.toggle("yours", S.us === side);   // (your team glows: you can tell at a glance)
    const bans = side === "B" ? S.blueBans : S.redBans;
    const picks = side === "B" ? S.blue : S.red;
    $(`#${lower}TeamName`).textContent = (side === "B" ? S.blueTeam : S.redTeam) || "";
    let bh = "";
    for (let i = 0; i < 5; i++) {
      const c = bans[i];
      const cur = nxt && nxt.side === side && nxt.action === "ban" && i === bans.length;
      const fx = c ? born(`ban${side}${i}${c}`, present) : { cls: "", css: "" };
      bh += `<div class="ban ${c ? "filled" : ""}${fx.cls} ${cur ? "current" : ""}" ${c ? `data-side="${side}" data-idx="${i}"` : ""}
        title="${esc(c ? `${c}: click to remove this ban` : "ban " + (i + 1))}"
        style="${fx.css}${c ? `background-image:url('${champImg(c)}')` : ""}"></div>`;
    }
    morph($(`#${lower}Bans`), bh);
    const roles = roleMap(side);
    const ghosts = side === likelySide && !S.loaded ? Object.entries(likely).filter(([, [c]]) => !taken.has(c)) : [];
    // each pick sits in its own row: picks from the League client carry their slot (a teammate can lock
    // before the player above them), typed picks fill the rows from the top
    const rows = new Array(5).fill(null);
    picks.forEach((p, idx) => {
      let r = p.slot >= 1 && p.slot <= 5 && !rows[p.slot - 1] ? p.slot - 1 : -1;
      if (r < 0) r = rows.findIndex((x) => !x);
      if (r >= 0) rows[r] = { p, idx };
    });
    const live = following();   // the client says who is picking and what teammates are hovering
    let ph = "", g = 0;
    for (let i = 0; i < 5; i++) {
      const p = rows[i]?.p, idx = rows[i]?.idx;
      const cur = live ? !!CL.picking[side]?.[i]
        : S.loaded ? !instant && loadSide() === side && i === picks.length
          : nxt && nxt.side === side && nxt.action === "pick" && i === picks.length;
      const hov = live && !p ? CL.hover[side]?.[i] : null;
      if (p) {
        const role = p.role || roles[p.champ];
        const swapping = SWAP && SWAP.side === side && SWAP.idx === idx;
        const fx = born(`${side}${i}${p.champ}`, present);
        // a banner: the champion's art under a fade from the team's side (a new one wipes in, see style.css)
        ph += `<div class="pick filled${fx.cls} ${swapping ? "swapping" : ""}" style="${fx.css}--splash:url('${centerImg(p.champ)}')">
          <div class="pick-art" aria-hidden="true"></div>
          <div class="pick-tools">
            <button class="mini" data-act="swap" data-side="${side}" data-idx="${idx}" aria-label="Swap ${esc(p.champ)}" title="Swap ${esc(p.champ)}: type another champion for this slot to see the new odds">${ICON.swap}</button>
            <button class="mini del" data-act="del" data-side="${side}" data-idx="${idx}" aria-label="Remove ${esc(p.champ)}" title="Remove ${esc(p.champ)} from the draft">${ICON.x}</button>
          </div>
          <div class="pick-info"><div class="slot">${side}${i + 1}${p.me ? " · you" : ""}</div><div class="cname">${esc(p.champ)}</div>
          <span class="role" data-side="${side}" data-idx="${idx}" title="${p.manual ? "Role set by you: click to change it" : "Click to change role"}">${ROLE_NAME[role] || (instant ? "…" : "?")}${p.manual ? ICON.pen : ""}</span>${gradeHTML(side, p.champ)}</div></div>`;
      } else if (hov && BY_NAME[hov]) {   // a teammate hovering (or planning) a champion, or you
        const mine = S.slot && String(i + 1) === String(S.slot) && side === S.us;
        ph += `<div class="pick hovering ${cur ? "current" : ""}" style="--splash:url('${centerImg(hov)}')" title="${mine ? "You're" : "Your teammate is"} hovering ${esc(hov)} in the client">
          <div class="pick-art" aria-hidden="true"></div>
          <div class="pick-info"><div class="slot">${side}${i + 1}${mine ? " · you" : ""} · ${cur ? "hovering" : "planning"}</div><div class="cname">${esc(hov)}</div></div></div>`;
      } else if (!cur && g < ghosts.length) {
        const [r, [c, pr]] = ghosts[g++];
        ph += `<div class="pick likely" style="--splash:url('${centerImg(c)}')" title="Predicted from pro draft patterns">
          <div class="pick-art" aria-hidden="true"></div>
          <div class="pick-info"><div class="slot">${side}${i + 1} · likely</div><div class="cname">${esc(c)}</div>
          <span class="muted">${ROLE_NAME[r]} · ${pct(pr)}</span></div></div>`;
      } else {
        ph += `<div class="pick ${cur ? "current" : ""}">
          <div class="pick-info"><div class="slot">${side}${i + 1}</div><div class="cname muted">${cur ? "Picking…" : ""}</div></div></div>`;
      }
    }
    morph($(`#${lower}Picks`), ph);
  }
  document.querySelectorAll(".pick .role[data-side]").forEach((el) => {
    el.onclick = () => cycleRole(el.dataset.side, +el.dataset.idx);
  });
  document.querySelectorAll(".pick-tools button").forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      if (b.dataset.act === "del") removeAt("pick", b.dataset.side, +b.dataset.idx);
      else startSwap(b.dataset.side, +b.dataset.idx);
    };
  });
  document.querySelectorAll(".ban.filled[data-side]").forEach((el) => {
    el.onclick = () => removeAt("ban", el.dataset.side, +el.dataset.idx);
  });
  for (const k of BORN.keys()) if (!present.has(k)) BORN.delete(k);   // removed champions flash again if re-added
  BOARD_SEEN = true;
}

/* The win meter: both chances big at the ends, the bar between them with a gold seam where they meet, and
   light flowing toward the favoured team (faster the bigger its edge). The numbers count to each new value,
   and a pick that moves the bar throws sparks from the seam toward the side it helped. Out of a game (no
   champion picked yet) it rests at an even 50/50: blue's small real edge from the side alone shows once the
   picks start. When the last pick locks in, the draft-complete reveal plays once: the banner lights in the
   favoured team's colour, their side glows, the numbers count up from even and light is thrown toward them. */
const METER = { shown: 0.5, raf: 0, label: "", drawn: false, picks: 0 };
// A suggestion's win chance for the side that would pick it, now and once it's picked. The server works both out
// with the meter's own formula (advisor _meter, Engine.p_blue), so the card's gain, the preview and the meter after
// the pick agree; a server started before that only has the engine's own estimate from the picking side.
const winBefore = (r) => r.meter?.before ?? r.evidence.win_before;
const winAfter = (r) => r.meter?.after ?? r.evidence.win_after;
const winGain = (r) => (r.meter ? (r.meter.after - r.meter.before) * 100 : r.components.win);
// the Ranked Ladder's exact numbers on a suggestion: against the lane opponent once there is one, else at the rank
const ladderNote = (ev) => (!ev?.rank ? "" : ev.lane ? ` · <b>${pct1(ev.lane.wr)}</b> vs ${esc(ev.lane.opp)}`
  : ev.wr != null ? ` · ${pct1(ev.wr)} in ${esc(ev.rank)}` : "");
const REVEAL = { done: true, key: "" };   // (a draft that's already complete when the page opens isn't revealed)
function meterTo(p, from = null) {
  cancelAnimationFrame(METER.raf);
  const set = (x) => {
    METER.shown = x;
    $("#mBlue").innerHTML = `${(x * 100).toFixed(1)}<small>%</small>`;
    $("#mRed").innerHTML = `${((1 - x) * 100).toFixed(1)}<small>%</small>`;
  };
  const a = from ?? METER.shown;
  if (!window.ACPFx?.full() || document.hidden || Math.abs(p - a) < 0.0005) return set(p);
  const t0 = performance.now(), dur = from == null ? 650 : 1150;
  const tick = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    set(a + (p - a) * (1 - Math.pow(1 - k, 4)));   // (quick, then settling)
    if (k < 1) METER.raf = requestAnimationFrame(tick);
  };
  METER.raf = requestAnimationFrame(tick);
}
function setBar(p) {   // the bar, its seam and the flow at Blue's chance p
  $("#winbar").style.setProperty("--pb", p.toFixed(4));   // (style.css moves both sides and the seam from it, by transform)
  const meter = $("#meter");
  meter.classList.toggle("lean-B", p > 0.505);
  meter.classList.toggle("lean-R", p < 0.495);
  meter.style.setProperty("--flow", `${Math.max(0.9, 2.8 - Math.abs(p - 0.5) * 14).toFixed(2)}s`);
}
function seamSparks(p, from) {   // a pick moved the bar: sparks from the seam toward the side it helped, more for a bigger swing
  const bar = $("#winbar").getBoundingClientRect(), d = Math.abs(p - from);
  if (!bar.width || d < 0.004) return;
  const blue = p > from;
  window.ACPFx?.burst(bar.left + bar.width * p, bar.top + bar.height / 2,
    { dir: blue ? -1 : 1, rgb: blue ? "10,200,185" : "232,64,87", n: Math.round(Math.min(30, 8 + d * 500)) });
}
function playReveal(pBlue) {
  const side = pBlue >= 0.5 ? "B" : "R", rgb = side === "B" ? "10, 200, 185" : "232, 64, 87";
  const fx = $("#revealFx"), team = $(side === "B" ? "#blueSide" : "#redSide");
  fx.style.setProperty("--rc", rgb);
  for (const el of [fx, team]) { el.classList.remove(el === fx ? "play" : "won"); void el.offsetWidth; }
  fx.classList.add("play");
  team.classList.add("won");
  clearTimeout(REVEAL.t);
  REVEAL.t = setTimeout(() => { fx.classList.remove("play"); team.classList.remove("won"); }, 2600);
  meterTo(pBlue, 0.5);
  const bar = $("#winbar").getBoundingClientRect();
  if (bar.width) window.ACPFx?.burst(bar.left + bar.width * pBlue, bar.top + bar.height / 2, { dir: side === "B" ? -1 : 1, rgb: rgb.replace(/ /g, ""), n: 64 });
}
/* Pick grades (2026-12-09): each pick locked while the page watches gets a small stamp on its banner, where it
   stood among the suggestions a moment before ("Top pick", "#3 pick") and how far it moved the odds for its team
   ("+2.4%"); a chip with that swing floats up from the meter's seam once. When the draft is complete the pick that
   moved its team's odds the most wears a crown. Nothing runs between picks: plain text and one short animation. */
const GRADE = new Map();   // "B|Ahri" -> { rank, swing }
const GRADED = { n: -1, side: "", recs: [] };   // the draft just before: picks so far and who was suggested
function noteGrade(pBlue, before) {
  const n = S.blue.length + S.red.length;
  if (!n) GRADE.clear();
  let added = false;
  if (METER.drawn && !S.loaded && S.mode !== "stats" && n === GRADED.n + 1) {
    const side = GRADED.blue !== S.blue.length ? "B" : "R";
    const champ = (side === "B" ? S.blue : S.red).at(-1)?.champ;
    if (champ && !GRADE.has(`${side}|${champ}`)) {
      const swing = side === "B" ? pBlue - before : before - pBlue;
      GRADE.set(`${side}|${champ}`, { rank: GRADED.side === side ? GRADED.recs.indexOf(champ) : -1, swing });
      swingChip(pBlue, swing, side);
      added = true;
    }
  }
  const live = RES?.next?.action === "pick" && !RES.complete;
  Object.assign(GRADED, { n, blue: S.blue.length, side: live ? RES.acting : "", recs: live ? (RES.recs || []).map((r) => r.champ) : [] });
  return added;
}
function gradeHTML(side, champ) {
  const g = GRADE.get(`${side}|${champ}`);
  if (!g) return "";
  let mvp = false;
  if (RES?.complete) {   // the biggest swing of the finished draft
    let best = null;
    for (const [k, v] of GRADE) if (v.swing > 0.003 && (!best || v.swing > best[1].swing)) best = [k, v];
    mvp = best?.[0] === `${side}|${champ}`;
  }
  const rank = g.rank === 0 ? "Top pick" : g.rank > 0 && g.rank < 5 ? `#${g.rank + 1} pick` : "";
  const sw = Math.abs(g.swing) >= 0.0005 ? `<b class="${g.swing >= 0 ? "up" : "down"}">${g.swing >= 0 ? "+" : "−"}${(Math.abs(g.swing) * 100).toFixed(1)}%</b>` : "";
  if (!rank && !sw && !mvp) return "";
  const tip = `${rank ? `${rank} of the suggestions a moment before. ` : ""}${sw ? `It moved ${SIDE[side]}'s win chance by ${(g.swing * 100).toFixed(1)} points.` : ""}${mvp ? " The biggest swing of this draft." : ""}`;
  return `<span class="grade${rank === "Top pick" ? " top" : ""}${mvp ? " mvp" : ""}" title="${tip.trim()}">${mvp ? `<i aria-hidden="true">★</i>` : ""}${rank ? `<em>${rank}</em>` : ""}${sw}</span>`;
}
function swingChip(pBlue, swing, side) {   // "+2.4%" rising from the seam, once
  const bar = $("#winbar")?.getBoundingClientRect();
  if (!bar?.width || Math.abs(swing) < 0.003 || document.documentElement.classList.contains("fx-calm")) return;
  const el = document.createElement("div");
  el.className = `swing-chip to-${side}${swing < 0 ? " down" : ""}`;
  el.textContent = `${swing >= 0 ? "+" : "−"}${(Math.abs(swing) * 100).toFixed(1)}%`;
  el.style.left = `${bar.left + bar.width * pBlue}px`;
  el.style.top = `${bar.top}px`;
  el.setAttribute("aria-hidden", "true");
  document.body.append(el);
  el.addEventListener("animationend", () => el.remove(), { once: true });
  setTimeout(() => el.remove(), 2500);   // (in case the animation never ends: a hidden tab)
}
function renderWinbar() {
  previewOff();
  let pBlue = LAST_P, label = "";
  if (RES.complete) {
    pBlue = RES.verdict.p_blue;
    label = "Final draft";
  } else if (RES.recs?.length) {
    const r0 = RES.recs[0], side = RES.acting;
    pBlue = RES.p_blue_now ?? (side === "B" ? winBefore(r0) : 1 - winBefore(r0));
    label = S.loaded ? "So far: the rest of the champions still to come"
      : `With <b>${esc(r0.champ)}</b>: <span class="to-${side}">${SIDE[side]} ${pct1(winAfter(r0))}</span>`;
  } else if (RES.p_blue_now != null) pBlue = RES.p_blue_now;
  if (!S.blue.length && !S.red.length) pBlue = 0.5;   // out of a game: an even 50/50 (see above)
  const before = LAST_P;
  LAST_P = pBlue;
  if (noteGrade(pBlue, before) || (RES.complete && !REVEAL.done && GRADE.size)) renderTeams();   // (the new stamp, or the crown)
  setBar(pBlue);
  METER.label = label;
  $("#wbLabel").innerHTML = label;
  const key = [...S.blue, ...S.red].map((p) => p.champ).join(",");
  if (RES.complete && !REVEAL.done && key !== REVEAL.key && S.mode !== "stats") {
    REVEAL.key = key;
    playReveal(pBlue);
  } else {
    meterTo(pBlue);
    const picks = S.blue.length + S.red.length;   // (sparks only for a pick landing: not when the page opens, a pick is removed or the board is cleared)
    if (METER.drawn && picks > METER.picks && S.mode !== "stats") seamSparks(pBlue, before);
  }
  METER.drawn = true;
  METER.picks = S.blue.length + S.red.length;
  REVEAL.done = !!RES.complete;
  $("#bluePct").textContent = pct(pBlue);
  $("#redPct").textContent = pct(1 - pBlue);
  const elo = RES.elo || {};
  $("#wbNote").textContent = soloMode() ? `Every ${rankName()} ranked game (LoLalytics): each champion's win rate there, plus the exact win rate of every matchup`
    : RES.model_key === "team"
    ? `Includes team strength: ${S.blueTeam} ${Math.round(elo.B)} vs ${S.redTeam} ${Math.round(elo.R)} rating`
    : RES.model_key === "players" ? "Includes your players' pro records on each champion" : "Draft only: pick both teams for the full model";
}

/* Try a suggestion before you pick it: with the mouse over a suggested pick, its art fills your team's next
   row and the meter moves to what it would make the draft (a faint mark stays where it is now); over a
   suggested ban, the champion shows in the next ban slot. Moving off puts everything back. Cards drawn under a
   mouse that hasn't moved (right after a click) wait for it to move, so the meter first shows the real new
   draft, not the next suggestion that happens to land under the pointer. */
const PREVIEW = { el: null, row: null, slot: null, splash: "", still: { x: -1, y: -1 } };
const PTR = { x: -1, y: -1 };   // (where the mouse last was)
document.addEventListener("pointermove", (e) => { PTR.x = e.clientX; PTR.y = e.clientY; }, { passive: true });
function previewOn(card) {
  if (PREVIEW.el === card || !RES?.next || S.loaded) return;
  previewOff();
  const name = card.dataset.name, side = RES.next.side, lower = side === "B" ? "blue" : "red";
  PREVIEW.el = card;
  if (RES.next.action === "ban") {
    const slot = document.querySelector(`#${lower}Bans .ban.current`);
    if (slot) { slot.classList.add("preview"); slot.style.backgroundImage = `url('${champImg(name)}')`; PREVIEW.slot = slot; }
    return;
  }
  const r = [...(RES.recs || []), ...(RES.more_picks || [])].find((x) => x.champ === name);
  if (!r) return;
  const row = document.querySelector(`#${lower}Picks .pick.current`);
  if (row) {
    PREVIEW.row = row;
    PREVIEW.splash = row.style.getPropertyValue("--splash");
    const at = row.querySelector(".slot")?.textContent.split(" · ")[0] || "";
    row.style.setProperty("--splash", `url('${centerImg(name)}')`);
    row.classList.add("previewing");
    row.insertAdjacentHTML("afterbegin", '<div class="pick-art ghost" aria-hidden="true"></div>');
    row.insertAdjacentHTML("beforeend", `<div class="pick-info ghost" aria-hidden="true"><div class="slot">${esc(at)} · preview</div><div class="cname">${esc(name)}</div></div>`);
  }
  const acting = RES.acting || side, win = winAfter(r);
  const p = acting === "B" ? win : 1 - win;
  $("#winbar").style.setProperty("--was", `${(LAST_P * 100).toFixed(2)}%`);
  $("#meter").classList.add("preview");
  setBar(p);
  meterTo(p);
  $("#wbLabel").innerHTML = `With <b>${esc(name)}</b>: <span class="to-${acting}">${SIDE[acting]} ${pct1(win)}</span>`;
}
function previewOff() {
  if (!PREVIEW.el) return;
  const { row, slot, splash } = PREVIEW;
  PREVIEW.el = PREVIEW.row = PREVIEW.slot = null;
  if (slot) { slot.classList.remove("preview"); slot.style.backgroundImage = ""; return; }
  if (row) {
    row.querySelectorAll(".ghost").forEach((g) => g.remove());
    row.classList.remove("previewing");
    if (splash) row.style.setProperty("--splash", splash); else row.style.removeProperty("--splash");
  }
  $("#meter").classList.remove("preview");
  setBar(LAST_P);
  meterTo(LAST_P);
  $("#wbLabel").innerHTML = METER.label;
}

function comparePicks(picks) {
  const panel = $("#pickCompare");
  panel.hidden = picks.length < 2;
  if (panel.hidden) return;
  const first = $("#compareFirst"), second = $("#compareSecond");
  const names = picks.map(p => p.champ);
  const signature = JSON.stringify(names);
  if (panel.dataset.choices !== signature) {
    for (const select of [first, second]) {
      const chosen = select.value;
      select.replaceChildren(...names.map(c => new Option(c, c)));
      select.value = names.includes(chosen) ? chosen : names[select === first ? 0 : 1];
    }
    if (first.value === second.value) second.value = names.find(c => c !== first.value);
    panel.dataset.choices = signature;
  }
  function draw() {
    if (!panel.open) return;
    const pair = [first, second].map(s => picks.find(p => p.champ === s.value));
    const rows = [
      ["Role record · " + GAMES(), p => p.evidence.record || "—"],
      ["Lane matchup", p => p.evidence.lane ? `${p.evidence.lane.record} vs ${p.evidence.lane.opp}` : "No matchup record"],
      ["Team fit", p => p.fit_notes?.join(" · ") || "No specific advantage"],
      ["Modeled win chance change", p => signed(winGain(p)) + " pts"],
    ];
    $("#compareEvidence").innerHTML = `<thead><tr><th scope="col">Draft evidence</th>${pair.map(p =>
      `<th scope="col">${img(champImg(p.champ), "")}${esc(p.champ)}</th>`).join("")}</tr></thead><tbody>${rows.map(([label, value]) =>
      `<tr><th scope="row">${esc(label)}</th>${pair.map(p => `<td>${esc(value(p))}</td>`).join("")}</tr>`).join("")}</tbody>`;
  }
  panel.ontoggle = draw;
  panel.onchange = e => {
    if (first.value === second.value) (e.target === first ? second : first).value = names.find(c => c !== e.target.value);
    draw();
  };
  draw();
}

function renderRecs() {
  previewOff();   // (the card under the mouse is being replaced)
  helperDraft();   // (the same picks in the League helper's window, in champ select)
  const box = $("#recs"), title = $("#recsTitle");
  const personal = RES.role_picks;
  const showRole = S.solo && !S.loaded && RES.next?.action === "pick" &&
    personal?.role === S.myRole && personal.picks.length > 0;
  $("#rolePicks").hidden = !showRole;
  if (showRole) {
    comparePicks(personal.picks);
    $("#rolePicksTitle").textContent = `Top ${personal.picks.length} picks for ${ROLE_NAME[S.myRole]}`;
    morph($("#rolePicksList"), personal.picks.map((r, i) =>
      `<button type="button" class="rec" data-name="${esc(r.champ)}" title="View champion profile">
        ${img(champImg(r.champ), "")}<span><span class="rname">${i + 1}. ${esc(r.champ)}</span>
        <span class="rscore">${r.rating.toFixed(1)} rating</span></span></button>`).join(""));
    $("#rolePicksList").onclick = (event) => {
      const button = event.target.closest("[data-name]");
      if (button) openProfile(button.dataset.name, S.myRole);
    };
  }
  $("#poolNote").innerHTML = S.loaded ? "" : soloNote();
  const mo = S.loaded ? "" : momentHTML();
  $("#moment").hidden = !mo;
  if (mo) morph($("#moment"), mo);
  renderMorePicks(showRole);
  if (!RES.next || S.loaded) { title.textContent = ""; morph(box, ""); return; }   // loading screen: no turn-by-turn advice
  const side = SIDE[RES.next.side];
  if (RES.next.action === "ban") {
    title.textContent = S.solo ? "Best bans for you" : `${side} should ban`;
    const hv = following() ? CL.myHover : null;
    morph(box, (RES.bans || []).map((b, i) => `<div class="rec ${i === 0 ? "top" : ""} ${b.champ === hv ? "hovered" : ""}" data-name="${esc(b.champ)}"
      title="${b.likely != null ? `${pct(b.likely)} likely to be picked by them; ` : ""}${signed(b.components.win)} pts win chance for them">
      ${img(champImg(b.champ), b.champ)}<div><div class="rname">${esc(b.champ)}${b.champ === hv ? ' <span class="hov" title="You\'re hovering this ban in the client">HOVER</span>' : ""}${seriesBanTag(b)}</div>
      <div class="rrole">${ROLE_NAME[b.role]} · ${pct(b.evidence.presence)} presence</div>
      <div class="rscore">${b.likely != null ? `${pct(b.likely)} likely` : `threat ${b.rating.toFixed(1)}`}${b.components.win > 0.05 ? ` <span class="rdelta pos">+${b.components.win.toFixed(1)}</span>` : ""}</div></div></div>`).join(""));
  } else {
    const mine = S.poolOn && RES.pool && !RES.pool.fallback ? " · your champions" : "";
    title.textContent = {
      me: `Your pick · ${ROLE_NAME[S.myRole]}${mine}`,
      teammate: `Teammate's pick · best for your team (not ${ROLE_NAME[S.myRole]})`,
      enemy: `${side}'s best picks (they're up)`,
    }[RES.solo_turn] || (RES.perspective === "enemy" ? `${side}'s best picks (they're up)` : `${side} should pick`);
    const proTop = new Set((RES.likely_now || []).slice(0, 3).map((x) => x[0]));
    const canBan = S.solo && S.blueBans.length + S.redBans.length < 10 && !following();
    const hv = following() && RES.solo_turn === "me" ? CL.myHover : null;
    const flat = flatWin();
    morph(box, (RES.recs || []).map((r, i) => {
      const d = winGain(r);
      const pro = !proTop.has(r.champ) ? "" : soloMode()
        ? `<span class="pro" title="One of the 3 champions most picked here at ${esc(rankName())}">POPULAR</span>`
        : `<span class="pro" title="Also one of the 3 picks pro teams most often make here">PROS</span>`;
      const hov = r.champ === hv ? `<span class="hov" title="You're hovering this champion in the client">HOVER</span>` : "";
      const ban = canBan ? `<button class="mini ban-it" data-ban="${esc(r.champ)}" title="${esc(r.champ)} is banned in your game: take it out of the suggestions">⊘</button>` : "";
      const sq = r.evidence.solo ? `<span class="sq" title="Few pro games as ${ROLE_NAME[r.role]} (${r.evidence.games || 0}), so solo queue games help rate it: ${pct(r.evidence.solo.wr)} win rate in ${r.evidence.solo.games.toLocaleString()} high-elo solo queue games. Pro records are untouched.">SOLO Q</span>` : "";
      const pbw = r.evidence.playbook?.why || [];
      const off = pbw.length ? `<span class="sq off" title="${esc(`Not a pick teams make here: ${pbw.join("; ")} (${signed(r.components.playbook)} rating)`)}">OFF-PLAN</span>` : "";
      const sit = (r.evidence.situational || []).map((n) => `<span class="sq ${n.kind === "edge" ? "sit" : "off"}" title="${esc(n.text)}">${n.kind === "edge" ? "SITUATIONAL" : "WATCH OUT"}</span>`).join("");
      const t2 = r.evidence.minor ? `<span class="sq t2" title="Few pro games as ${ROLE_NAME[r.role]} (${r.evidence.games || 0}), so tier-2 league games count a little: ${pct(r.evidence.minor.wr)} win rate in ${r.evidence.minor.games.toLocaleString()} games (${r.evidence.minor.leagues.map(([l, n]) => `${esc(l)} ${n}`).join(", ")}). They weigh much less than pro games, and pro records are untouched.">TIER 2</span>` : "";
      return `<div class="rec ${i === 0 ? "top" : ""} ${hov ? "hovered" : ""}" data-name="${esc(r.champ)}" data-role="${r.role}">${ban}
        ${img(champImg(r.champ), r.champ)}<div><div class="rname">${esc(r.champ)} ${pro}${sq}${t2}${off}${sit}${hov}${seriesTag(r)}</div>
        <div class="rrole">${ROLE_NAME[r.role]}${ladderNote(r.evidence)}${synTag(r)}</div>
        <div class="rscore"${r.series_total != null && S.mode === "series" ? ` title="${esc(`${r.rating.toFixed(1)} for this game, ${signed(r.series.later)} for the later games`)}"` : ""}>${(r.series_total != null && S.mode === "series" ? 50 + r.series_total : r.rating).toFixed(1)} ${flat ? "rating" : `<span class="rdelta ${d >= 0 ? "pos" : "neg"}">${signed(d)}% win</span>`}</div></div></div>`;
    }).join(""));
  }
  PREVIEW.still = { x: PTR.x, y: PTR.y };   // where the mouse is as these cards are drawn
  box.querySelectorAll(".rec").forEach((el) => {
    el.onclick = () => lock(el.dataset.name, el.dataset.role || null, true);
    el.onpointermove = (e) => {   // try it first (see previewOn), once the mouse has moved since the cards were drawn
      if (e.pointerType !== "mouse" || PREVIEW.el === el || (e.clientX === PREVIEW.still.x && e.clientY === PREVIEW.still.y)) return;
      previewOn(el);
    };
    el.onpointerleave = () => { if (PREVIEW.el === el) previewOff(); };
  });
  box.querySelectorAll(".ban-it").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); markBanned(b.dataset.ban); }; });
}

// (2026-12-21) the longer list under the five cards: every row is a champion to click (it locks like a card) with what it
// adds to the win chance, its record, and who it's good (▲) or bad (▼) into on the other team
const flatWin = () => !(RES?.recs || []).concat(RES?.more_picks || []).some((r) => Math.abs(winGain(r)) >= 0.05);   // (the solo meter without solo queue games: no pick moves it)
function moreRow(r) {
  const g = Math.round(winGain(r) * 10) / 10, d = g || 0, wr = r.wr ?? null;   // (never "-0.0%")
  const rec = wr != null ? `${pct1(wr)}, ${short(r.games || 0)} games` : r.record && r.games ? `${r.record} pro` : "few games";
  const vs = [...(r.good || []).map((c) => `<span class="pos">▲ ${esc(c)}</span>`), ...(r.bad || []).map((c) => `<span class="neg">▼ ${esc(c)}</span>`)].slice(0, 3).join(" ");
  const tip = `${r.champ} (${ROLE_NAME[r.role]}): rating ${r.rating.toFixed(1)}, ${flatWin() ? "" : `${signed(d)}% win, `}${rec}${r.good?.length ? `. Good against ${r.good.join(", ")}` : ""}${r.bad?.length ? `. Struggles against ${r.bad.join(", ")}` : ""}`;
  return `<button type="button" class="mp" data-name="${esc(r.champ)}" data-role="${r.role}" title="${esc(tip)}">${img(champImg(r.champ), "")}
    <span class="mp-n"><b>${esc(r.champ)}</b><small>${ROLE_NAME[r.role]} · ${esc(rec)}</small>${vs ? `<small>${vs}</small>` : ""}</span>
    ${flatWin() ? `<span class="mp-v rate">${r.rating.toFixed(1)}<small>rating</small></span>` : `<span class="mp-v ${d >= 0 ? "pos" : "neg"}">${signed(d)}%</span>`}</button>`;
}
function renderMorePicks(showRole) {
  const on = !!RES.next && !S.loaded && RES.next.action === "pick", list = on ? RES.more_picks || [] : [];
  $("#morePicks").hidden = !list.length;
  if (list.length) {
    const mine = RES.solo_turn === "me" && S.poolOn && RES.pool && !RES.pool.fallback;
    $("#morePicksTitle").textContent = `${list.length} more champions to consider${mine ? " (yours first)" : ""}`;
    const box = $("#morePicksList");
    morph(box, list.map(moreRow).join(""));
    box.querySelectorAll(".mp").forEach((el) => {
      el.onclick = () => lock(el.dataset.name, el.dataset.role || null, true);
      el.onpointermove = (e) => {   // (the same preview as the cards, once the mouse has moved)
        if (e.pointerType !== "mouse" || PREVIEW.el === el || (e.clientX === PREVIEW.still.x && e.clientY === PREVIEW.still.y)) return;
        previewOn(el);
      };
      el.onpointerleave = () => { if (PREVIEW.el === el) previewOff(); };
    });
  }
  const own = showRole ? RES.role_picks.more || [] : [];   // (someone else's turn: more for your own role, to plan with)
  $("#roleMore").hidden = !own.length;
  if (own.length) {
    $("#roleMoreTitle").textContent = `${own.length} more ${ROLE_NAME[S.myRole]} champions to consider`;
    morph($("#roleMoreList"), own.map(moreRow).join(""));
    $("#roleMoreList").onclick = (e) => { const b = e.target.closest("[data-name]"); if (b) openProfile(b.dataset.name, S.myRole); };
  }
}

function soloNote() {   // under the suggestions in solo queue: what the champion filter did
  if (!S.solo || !RES?.next || RES.next.action !== "pick") return "";
  const tip = S.blueBans.length + S.redBans.length < 10 && !following()
    ? "Banned in your game? Click <b>⊘</b> on that suggestion, or type it and press Shift+Enter." : "";
  if (RES.solo_turn !== "me") return tip;
  const parts = [];
  const pl = RES.pool;
  if (pl) {
    const role = ROLE_NAME[S.myRole];
    if (pl.fallback) parts.push(`None of your ${role} champions is open, so these are the best ${role} picks overall.`);
    const shown = new Set((RES.recs || []).map((r) => r.champ));
    const better = (pl.best_any || []).filter((x) => !shown.has(x.champ)).map((x) => x.champ);
    if (!pl.fallback && better.length) parts.push(`Best ${role} picks overall: <b>${better.map(esc).join(", ")}</b>.`);
    if (pl.taken?.length) parts.push(`Banned or taken: ${pl.taken.map(esc).join(", ")}.`);
    if (pl.no_pro_data?.length) parts.push(`Too few ${RES.minor_db && !soloMode() ? "pro or tier-2 games" : GAMES()} as ${role} to judge: ${pl.no_pro_data.map(esc).join(", ")}${RES.solo_db || RES.minor_db || soloMode() ? "" : ' (a <a href="soloq.html">solo queue database</a> would rate them)'}.`);
  }
  if (!S.slot) parts.push("Your pick number isn't set, so champions you type count as teammates' picks: click a suggestion (or press Enter on an empty box) to lock yours.");
  if (tip) parts.push(tip);
  return parts.join(" ");
}

function renderGrid() {
  if (!META) return;
  const q = key($("#champInput").value);
  const u = used();
  const hot = new Set([...(RES?.recs || []), ...(RES?.bans || [])].map((x) => x.champ));
  const personalRole = S.solo && ROLES.includes(S.myRole) ? S.myRole : "";
  if (personalRole !== lastPersonalRole) {
    roleFilter = personalRole || "ALL";
    lastPersonalRole = personalRole;
  }
  const tabs = $("#roleTabs");
  const order = personalRole ? [personalRole, "ALL", ...ROLES.filter(r => r !== personalRole)] : ["ALL", ...ROLES];
  order.forEach((role, index) => {
    const button = tabs.querySelector('[data-role="' + role + '"]');
    if (!button) return;
    if (tabs.children[index] !== button) tabs.insertBefore(button, tabs.children[index] || null);
    button.textContent = role === personalRole ? "Your role · " + ROLE_NAME[role] : ROLE_NAME[role] || "All";
    button.setAttribute("aria-pressed", String(roleFilter === role));
  });
  const byAlias = q ? new Set(Object.entries(ALIAS).filter(([a]) => key(a).startsWith(q)).map(([, n]) => n)) : null;
  const list = CHAMPS.filter((c) => (roleFilter === "ALL" || c.roles.includes(roleFilter))
    && (!q || key(c.name).includes(q) || byAlias.has(c.name)));
  if (personalRole && roleFilter === personalRole && RES?.solo_turn === "me" && RES.next?.action === "pick") {
    const ranks = new Map((RES.recs || []).map((rec, i) => [rec.champ, i]));
    list.sort((a, b) => (ranks.get(a.name) ?? Infinity) - (ranks.get(b.name) ?? Infinity));
  }
  morph($("#grid"), list.map((c) => `<div class="cell ${u.has(c.name) ? "used" : ""} ${hot.has(c.name) ? "hot" : ""}"
      data-name="${esc(c.name)}" title="${esc(c.name)} · ${c.roles.map((r) => ROLE_NAME[r]).join("/") || "no pro games"} · ${pct(c.presence)} presence">
      ${c.presence >= 0.25 ? `<span class="pres">${pct(c.presence)}</span>` : ""}${c.games ? '<span class="info" title="Pro profile (or right-click)">i</span>' : ""}
      ${gridImg(c.name)}<span>${esc(c.name)}</span></div>`).join(""));
  $("#gridCount").textContent = `${list.length} champions`;
  document.querySelectorAll("#roleTabs button").forEach((b) => b.classList.toggle("on", b.dataset.role === roleFilter));
  $("#grid").querySelectorAll(".cell:not(.used)").forEach((el) => { el.onclick = () => lock(el.dataset.name); });
  $("#grid").querySelectorAll(".cell").forEach((el) => {
    el.oncontextmenu = (e) => { e.preventDefault(); openProfile(el.dataset.name); };
    const i = el.querySelector(".info");
    if (i) i.onclick = (e) => { e.stopPropagation(); openProfile(el.dataset.name); };
  });
}

/* ------------------------------------------------------ champion profile */
let profileSeq = 0;   // (the newest profile asked for: an older, slower answer is dropped)
async function openProfile(name, role = null) {
  const modal = $("#modal"), body = $("#modalBody"), seq = ++profileSeq;
  const stale = () => seq !== profileSeq || !modal.classList.contains("open") || modal.classList.contains("league-modal") || modal.classList.contains("ag-modal");
  body.innerHTML = `<p class="muted">Loading ${esc(name)}…</p>`;
  modal.classList.add("open");
  try {
    const q = new URLSearchParams({ name });   // (pro games: the Ranked Ladder has no champion pages of its own)
    if (role) q.set("role", role);
    const r = await fetch(`/api/champion?${q}`);
    const p = await r.json();
    if (stale()) return;
    if (!r.ok || p.error) { body.innerHTML = `<p>${esc(p.error || `No pro games for this champion.`)}</p>`; return; }
    const lanes = (lst) => lst.map(([, o, rec]) => chip(o, rec)).join("") || '<span class="muted">not enough games</span>';
    const len = p.length || {};
    body.innerHTML = `<div class="profile-head">${img(champImg(p.champ), p.champ)}<div><h2 id="modalTitle">${esc(p.champ)}</h2>
        <div class="muted">${(p.roles || []).filter(([, s]) => s >= 0.03).map(([r, s]) => `${ROLE_NAME[r]} ${pct(s)}`).join(" · ")}</div></div></div>
      <div class="kv"><b>Meta</b><div>${pct(p.presence)} presence (${pct(p.pick)} pick, ${pct(p.ban)} ban) · ${esc(p.record)} overall as ${ROLE_NAME[p.role]}${p.recent_n ? ` · ${esc(p.recent_record)} recently` : ""}</div>
        <b>Blind pick</b><div>${pct(p.blind_share)} of pro picks came before the enemy laner was known</div>
        <b>Best vs</b><div>${lanes(p.best_lanes || [])}</div><b>Worst vs</b><div>${lanes(p.worst_lanes || [])}</div>
        <b>Partners</b><div>${lanes(p.best_synergy || [])}</div>
        <b>By length</b><div>under 28 min ${esc(len.short?.[0] || "-")} · 28-35 ${esc(len.mid?.[0] || "-")} · over 35 ${esc(len.long?.[0] || "-")}</div></div>
      <div style="margin-top:14px">${buildHTML(p.build)}</div>`;
  } catch (e) { if (!stale()) body.innerHTML = "<p>Couldn't load the profile.</p>"; }
}
function closeProfile() {
  profileSeq++;   // (a profile still loading doesn't draw into the next window)
  window.ACPAfterGame?.close();   // (the after-game graph: stop waiting for League to save the game)
  $("#modal").classList.remove("open", "league-modal", "ag-modal");
  LG.open = false;
  clearInterval(LG.timer);
  if (!TOUCH.matches) $("#champInput").focus({ preventScroll: true });   // (no jump: the draft at the top stays in view)
}

/* ----------------------------------------------------------- analysis */
// (2.7) the best combo with a champion already on your team: "11-5 with Ornn" (pro games together, the pick's own
// synergy as the engine rates it), on the board's cards and in the helper's pick rows
function synBest(r) {
  return (r?.synergy || []).filter((s) => s[0] >= 0.015 && s[3] >= 3 && recordWin(s[2]))[0] || null;
}
function synTag(r) {
  const s = synBest(r);
  return s ? ` · <span class="syn" title="${esc(`${r.champ} and ${s[1]}: ${s[2]} together in ${s[3]} pro games (+${(s[0] * 100).toFixed(1)} pts as a pair)`)}">+ ${esc(s[1])} ${esc(s[2])}</span>` : "";
}
function recordWin(rec) {
  const [w, l] = String(rec).split("-").map(Number);
  return w > l;
}
function reasonsHTML(rec) {
  const ev = rec.evidence, k = rec.components, out = [];
  const drv = Object.entries(ev.drivers || {}).filter(([, v]) => Math.abs(v) >= 0.1).sort((a, b) => b[1] - a[1]).slice(0, 3);
  out.push(["Win model", `${pct1(winBefore(rec))} → <b>${pct1(winAfter(rec))}</b> <span class="delta ${winGain(rec) >= 0 ? "pos" : "neg"}">(${signed(winGain(rec))} pts)</span>
    ${drv.length ? `<div class="muted">${drv.map(([n, v]) => `${DRIVER_LABEL[n]} ${signed(v)}`).join(" · ")}</div>` : ""}`]);
  if (ev.rank) {   // the Ranked Ladder: the exact rates at that rank (LoLalytics), against every champion they've picked
    out.push([esc(ev.rank), `<b>${pct1(ev.wr)}</b> win rate in ${(ev.games || 0).toLocaleString()} games · ${pct1(ev.pick)} pick · ${pct1(ev.ban)} ban`]);
    if (ev.vs?.length) out.push(["vs their picks", ev.vs.map((v) => `${esc(v.champ)} <b>${pct1(v.wr)}</b> <span class="muted">(${v.n.toLocaleString()} games)</span>`).join(" · ")]);
    if (ev.team_duos?.length) out.push(["With your picks", `${ev.team_duos.slice(0, 3).map((d) => `${esc(d.champ)} <b>${pct1(d.wr)}</b> together <span class="muted">(${d.n.toLocaleString()} games, ${signed(d.pts)})</span>`).join(" · ")} <span class="muted">· OP.GG</span>`]);
    if (ev.likely_lane?.length) out.push(["Likely laner", ev.likely_lane.map((v) => `${esc(v.champ)} <b>${pct1(v.wr)}</b> <span class="muted">(${pct(v.p)} likely)</span>`).join(" · ")]);
  } else {
    const recent = ev.recent_n ? `${ev.recent_record} recently` : "no recent games";
    out.push(["Meta", `${pct(ev.presence)} presence (${pct(ev.pick)} pick, ${pct(ev.ban)} ban) · ${recent} · ${ev.record} overall`]);
  }
  if (ev.solo) out.push(["Solo queue", `only ${ev.games || 0} pro game${ev.games === 1 ? "" : "s"} in this role, so solo queue counts too: <b>${pct(ev.solo.wr)}</b> win rate in ${ev.solo.games.toLocaleString()} games (<a href="soloq.html#${encodeURIComponent(rec.champ)}/${rec.role}">matchups</a>)`]);
  if (ev.minor) {   // lower-tier leagues (LDL, LCK CL, ...): solo queue mode, champions with few pro games only
    const m = ev.minor, lg = (m.leagues || []).map(([l, n]) => `${esc(l)} ${n}`).join(", ");
    const vs = m.vs?.length ? ` · ${m.vs.map((v) => `${v.record} vs ${esc(v.champ)}`).join(", ")}` : "";
    out.push(["Tier 2 leagues", `only ${ev.games || 0} pro game${ev.games === 1 ? "" : "s"} in this role, so lower-tier league games count a little (much less than pro games): <b>${pct(m.wr)}</b> win rate in ${m.games.toLocaleString()} games${lg ? ` <span class="muted">(${lg})</span>` : ""}${vs}`]);
  }
  if (ev.lane && !ev.rank) out.push(["Lane", `${ev.lane.record} vs ${esc(ev.lane.opp)}`]);
  if (ev.duo && ev.duo.n >= 3 && !ev.rank) out.push(["2v2", `${ev.duo.record} vs ${esc(ev.duo.opp)}`]);
  if (ev.team_duo && ev.team_duo.n >= 2 && Math.abs(ev.team_duo.pts) >= 0.2) out.push(["Duo", `${esc(ev.team_duo.kind)} with ${esc(ev.team_duo.with)}: ${ev.team_duo.record} together in pro games (${signed(ev.team_duo.pts)})`]);
  const syn = rec.synergy.filter((s) => s[0] >= 0.015 && s[3] >= 3 && recordWin(s[2])).slice(0, 2);
  if (syn.length) out.push(["Synergy", syn.map((s) => `${s[2]} with ${esc(s[1])}`).join(", ")]);
  const cnt = ev.rank ? [] : rec.counters.filter((c) => c[0] >= 0.02 && c[3] >= 3 && recordWin(c[2])).slice(0, 2);
  if (cnt.length) out.push(["Counters", cnt.map((c) => `${c[2]} vs ${esc(c[1])}`).join(", ")]);
  if (rec.fit_notes.length) out.push(["Comp", esc(rec.fit_notes.join("; "))]);
  if (Math.abs(k.plan || 0) >= 0.3) out.push(["Plan vs plan", `${k.plan > 0 ? "moves your plan toward what has beaten theirs" : "moves your plan toward what has lost to theirs"} in pro games (${signed(k.plan)})`]);
  if ((k.counter || 0) >= 0.3 && ev.lane) out.push(["Counter-pick", `beats ${esc(ev.lane.opp)} in lane, which counts extra this late in the draft`]);
  for (const n of ev.situational || []) out.push([n.kind === "edge" ? "Situational" : "Watch out", esc(n.text)]);
  if (ev.playbook?.why?.length) out.push(["Off-plan", `${esc(ev.playbook.why.join("; "))} (${signed(k.playbook)})`]);
  if (ev.blind_share != null) {
    if (ev.blind_share >= 0.6) out.push(["Draft", `safe blind pick (${pct(ev.blind_share)} of pro picks came before the enemy laner)`]);
    else if (ev.blind_share <= 0.35) out.push(["Draft", `usually a counter-pick (${pct(ev.blind_share)} blind)`]);
  }
  if (k.flex > 0) out.push(["Flex", rec.flex_roles.map((r) => ROLE_NAME[r]).join(" / ")]);
  if (k.denial >= 0.5) out.push(["Denial", "also one of the enemy's best picks"]);
  if (ev.comfort) out.push(["Comfort", ev.comfort.games >= 0.05 ? `${esc(ev.comfort.player)}: ${ev.comfort.record} on it` : `not in ${esc(ev.comfort.player)}'s pro pool`]);
  return `<div class="kv">${out.map(([a, b]) => `<b>${a}</b><div>${b}</div>`).join("")}</div>`;
}

function momentHTML() {   // the draft moment (Engine.moment): what this point of the draft is about
  const mo = RES?.moment;
  if (!mo || RES.complete || RES.next?.action !== "pick") return "";
  const enemyTurn = RES.perspective === "enemy" || RES.solo_turn === "enemy";
  const whose = enemyTurn ? `${SIDE[RES.acting]}'s` : "Your", theirs = enemyTurn ? "Your" : "Their";
  const p = mo.plan, e = mo.enemy_plan, b = mo.bot, lo = mo.lane_opp, bits = [];
  if (p) bits.push(`<span><b>${whose} plan:</b> ${esc(p.label)}${p.clear ? "" : " (leaning)"}${b ? ` · bot lane ${b.champs.map(esc).join(" + ")}: ${esc(b.label.toLowerCase())}` : ""}</span>`);
  if (mo.needs?.length) bits.push(`<span><b>Still needs:</b> ${mo.needs.map(esc).join(", ")}</span>`);
  if (e) {
    const ans = mo.answer, weak = mo.weak;
    const vs = ans ? (p && ans.id === p.id ? " · that's the plan that has done best against it" : ` · ${esc(ans.label.toLowerCase())} has done best against it`) : "";
    const bad = weak && p && weak.id === p.id ? " · careful: that's the plan that has done worst against it" : "";
    bits.push(`<span title="From 13,492 pro games: how each plan did against each other one, beyond what the win model expected"><b>${theirs} plan:</b> ${esc(e.label)}${vs}${bad}</span>`);
  }
  if (lo) bits.push(`<span><b>Counter:</b> ${esc(lo.champ)} is already locked in this lane</span>`);
  return `<div class="mo-head"><span class="mo-kind">${esc(mo.title)}</span><span>${esc(mo.idea)}</span></div>
    ${bits.length ? `<div class="mo-bits">${bits.join("")}</div>` : ""}
    ${p ? `<div class="mo-look"><b>Look for</b> ${esc(p.look_for)}. <b>Avoid</b> ${esc(p.avoid)}.</div>` : ""}`;
}

function whyHTML() {
  if (RES.complete) return verdictHTML();
  if (RES.next.action === "ban") {
    const bans = RES.bans || [];
    const own = (RES.own_targets || []).filter((o) => !bans.some((b) => b.champ === o.champ)).slice(0, 4);
    return `<h2>Ban priorities</h2><p class="muted">What ${SIDE[RES.acting === "B" ? "R" : "B"]} would most like to pick right now.</p>
      <ol class="banpri">${bans.map((b) => `<li>${chip(b.champ, ROLE_NAME[b.role])}<span class="bp-stats">${[   // (2026-12-12: each fact whole, never split across lines)
        b.likely != null ? `<b>${pct(b.likely)}</b> likely to be picked` : "", b.components.win > 0.05 ? `+${b.components.win.toFixed(1)} pts for them` : "",
        `${pct(b.evidence.presence)} presence`, b.evidence.lane ? `${b.evidence.lane.record} vs your ${esc(b.evidence.lane.opp)}` : ""].filter(Boolean).map((x) => `<span>${x}</span>`).join(" · ")}</span></li>`).join("")}</ol>
      <p class="muted">Ranked by expected damage: how likely they are to pick it × how much it helps them. This matched real pro bans far better than strength alone.</p>
      ${own.length ? `<h3>Keep for yourself</h3>${own.map((o) => chip(o.champ, ROLE_NAME[o.role])).join("")}` : ""}`;
  }
  const best = RES.recs?.[0];
  if (!best) return `<h2>No pick</h2><p>${esc(RES.error || (soloMode() ? `No champion with enough ${GAMES()} fits the open roles.` : "No pro-proven champion fits the open roles."))}</p>`;
  const then = Object.entries(RES.then || {}).filter(([, xs]) => xs.length);
  const needs = RES.plan?.needs || [];
  const likelyNow = RES.likely_now || [];
  return `<h2>${RES.perspective === "enemy" ? `${SIDE[RES.acting]}'s best pick` : "Why"} ${esc(best.champ)} <span class="muted">(${ROLE_NAME[best.role]})</span></h2>
    <div class="big">${pct1(winAfter(best))}</div><div class="muted">${SIDE[RES.acting]} win chance after this pick</div>
    ${reasonsHTML(best)}
    ${likelyNow.length ? `<h3>${soloMode() ? `${esc(rankName())} players here usually pick` : "Pros in this spot usually pick"}</h3>${likelyNow.map(([c, r, p]) => chip(c, `${ROLE_NAME[r]} ${pct(p)}`)).join("")}` : ""}
    ${then.length ? `<h3>To finish the comp${needs.length ? ` (needs ${esc(needs.join(", "))})` : ""}</h3>${then.map(([r, xs]) => `<div>${ROLE_NAME[r]}: ${xs.map((x) => chip(x.champ)).join("")}</div>`).join("")}` : ""}
    ${(RES.threats || []).length ? `<h3>Enemy's likely next pick</h3>${RES.threats.map(([c, r, p]) => chip(c, `${ROLE_NAME[r]} ${pct(p)}`)).join("")}` : ""}`;
}

function verdictHTML() {
  const v = RES.verdict, pb = v.p_blue;
  const acc = typeof v.info?.oos_accuracy === "number" ? v.info.oos_accuracy : (v.info?.oos_accuracy || {})[v.model];
  if (v.solo) {   // solo queue mode: the rank's own model, and the lane matchups it weighs on their own
    const lanes = Object.entries(v.lanes || {}).filter(([, e]) => Math.abs(e) >= 0.01)
      .map(([r, e]) => `<span class="chip lane-chip ${e > 0 ? "b" : "r"}">${ROLE_NAME[r]} <b>${e > 0 ? "Blue" : "Red"} +${Math.abs(e * 100).toFixed(1)}%</b></span>`).join("");
    const drivers = (side) => (v.drivers?.[side] || []).filter((d) => d[2] > 0).slice(0, 3)
      .map(([r, c, d]) => chip(c, signed(d))).join("") || '<span class="muted">no clear edges</span>';
    return `<h2>Verdict <span class="muted">· ${esc(rankName())} solo queue</span></h2>
      <div class="two"><div><div class="big" style="color:var(--blue)">${pct1(pb)}</div><div class="muted">Blue win chance</div></div>
      <div><div class="big" style="color:var(--red)">${pct1(1 - pb)}</div><div class="muted">Red win chance</div></div></div>
      ${v.ci ? `<div class="muted">90% range: Blue ${pct(v.ci[0])}-${pct(v.ci[1])}</div>` : ""}
      <h3>Lane matchups <span class="muted">(beyond the champions' strength)</span></h3>${lanes || '<span class="muted">every lane about even</span>'}
      <h3>Blue's edges</h3>${drivers("B")}<h3>Red's edges</h3>${drivers("R")}
      ${acc ? `<p class="muted">The ${esc(rankName())} model called ${pct1(acc)} of ${(v.info?.games_tested || 0).toLocaleString()} ${esc(rankName())} games it hadn't seen. In solo queue the draft decides less than in pro play: who plays it, and who throws, decides more. <a href="/lab.html#solo">How it was tested</a>.</p>`
        : `<p class="muted">${esc(v.info?.note || "Default weights until the solo queue lab has tested this rank.")}</p>`}
      ${v.calibration ? `<p class="muted">At this confidence (${esc(v.calibration.bucket)}) the favored side won ${v.calibration.won ? pct(v.calibration.won) : "-"} of ${v.calibration.games} ${esc(rankName())} games in testing.</p>` : ""}`;
  }
  const drivers = (side) => (v.drivers?.[side] || []).filter((d) => d[2] > 0).slice(0, 3)
    .map(([r, c, d]) => chip(c, signed(d))).join("") || '<span class="muted">no clear edges</span>';
  const ci = v.ci ? `<div class="muted">90% range: Blue ${pct(v.ci[0])}-${pct(v.ci[1])}</div>` : "";
  const team = v.team_only != null
    ? `<p>Teams${v.map_side ? " + map side" : ""} alone: <b>Blue ${pct(v.team_only)}</b> (ratings ${Math.round(v.elo.B)} vs ${Math.round(v.elo.R)}). With this draft: <b>${pct(pb)}</b>.</p>` : "";
  const ladder = v.model === "ladder";   // (the Ranked Ladder: LoLalytics' rates at a rank, added up)
  return `<h2>Verdict${ladder ? ` <span class="muted">· ${esc(v.rank || rankName())} ranked games</span>` : ""}</h2>
    <div class="two"><div><div class="big" style="color:var(--blue)">${pct1(pb)}</div><div class="muted">Blue win chance</div></div>
    <div><div class="big" style="color:var(--red)">${pct1(1 - pb)}</div><div class="muted">Red win chance</div></div></div>
    ${ci}${team}
    <h3>Blue's edges</h3>${drivers("B")}<h3>Red's edges</h3>${drivers("R")}
    ${ladder ? `<p class="muted">From every ${esc(v.rank || rankName())} ranked game on LoLalytics: each champion's win rate in its lane, plus the exact win rate of every matchup between the two teams, added up, with red side's small edge. Not fitted on games, so it's a guide, held to 42-58%: tested on 5,623 ranked games of 2026, no draft moved the odds more than a few points. Who plays it decides more in solo queue.</p>` : ""}
    ${v.model === "solo" ? `<p class="muted">Solo queue: red side's small edge${v.solo_meter?.games ? ` plus each champion's win rate in ${v.solo_meter.games.toLocaleString()} ranked games, held to 45-55%` : " (no ranked games here, so the champions don't move it)"}. Tested on 3,522 ranked games of 2026 it hadn't seen, no draft model (counters, lanes, synergy, team make-up, or the pro model) called them better than red side's edge alone, so the draft moves a ranked game's odds a few points at most. Who plays it decides the rest.</p>` : ""}
    ${acc ? `<p class="muted">The win model predicted ${(v.info?.games || 0).toLocaleString()} pro games before their results and called ${pct1(acc)} correctly. Draft is one part of a pro game; execution decides the rest. <a href="lab.html">See the lab report</a>.</p>` : ""}
    ${v.calibration ? `<p class="muted">At this confidence (${esc(v.calibration.bucket)}) the favored side won ${v.calibration.won}/${v.calibration.games} backtested games.</p>` : ""}`;
}

function waysHTML() {   // the finished draft: how each team wins and how it loses
  const plans = RES.plans || {}, pb = RES.verdict?.p_blue ?? 0.5;
  const list = (arr) => arr.map((x) => `<li>${esc(x)}</li>`).join("");
  const col = (s) => {
    const p = plans[s];
    if (!p) return "";
    const you = S.us === s ? `<span class="you">${S.solo ? "your team" : "you"}</span>` : "";
    return `<div class="team-ways ${s}">
      <h3><span>${SIDE[s].toUpperCase()}${you}</span><span class="p">${pct(s === "B" ? pb : 1 - pb)}</span></h3>
      <div class="plan-name">“${esc(p.name)}” · ${esc(p.label.toLowerCase())}</div>
      <h4 class="win">✅ Ways to win</h4><ul>${list(p.win)}</ul>
      <h4 class="lose">❌ Ways to lose</h4><ul>${p.lose.length ? list(p.lose) : '<li class="muted">Nothing stands out.</li>'}</ul>
    </div>`;
  };
  return `<h2>Ways to win and lose</h2>
    <p class="muted">For each team, from how pro games with these champions went. The % is the draft's win chance; how the game is played decides the rest.</p>
    <div class="ways">${col("B")}${col("R")}</div>`;
}

function planHTML(plan, title) {
  if (!plan) return "";
  const likely = Object.entries(plan.their_likely || {});
  return `<h2>${esc(title)}</h2><div class="wincon-name">“${esc(plan.name)}”</div>
    <div class="labels"><span class="label">${esc(plan.label)}</span><span class="label">also ${esc(plan.secondary.toLowerCase())}</span>
      <span class="label tempo-${esc(plan.tempo)}">tempo: ${esc(plan.tempo)}</span>${plan.partial ? '<span class="label">draft in progress</span>' : ""}</div>
    <p class="story">${esc(plan.story)} ${plan.tempo_line ? `<span class="muted">${esc(plan.tempo_line)}</span>` : ""}</p>
    <div class="timeline">
      <div class="phase-row"><b>Early<br>0-14</b><div>${esc(plan.early)}</div></div>
      <div class="phase-row"><b>Mid<br>14-25</b><div>${esc(plan.mid)}</div></div>
      <div class="phase-row"><b>Late<br>25+</b><div>${esc(plan.late)}</div></div>
    </div>
    <div class="two"><div><h3>✅ Win conditions</h3><ol class="cond win">${plan.win.map((w) => `<li>${esc(w)}</li>`).join("")}</ol></div>
      <div><h3>❌ Lose conditions</h3><ol class="cond lose">${plan.lose.length ? plan.lose.map((l) => `<li>${esc(l)}</li>`).join("") : '<li class="muted">Enemy comp not known yet</li>'}</ol></div></div>
    ${plan.tested?.length ? `<h3>📊 Tested in pro games</h3><ul class="tested">${plan.tested.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${likely.length ? `<p class="muted">Their side includes the predicted picks: ${likely.map(([r, [c, p]]) => `${esc(c)} (${ROLE_NAME[r]}, ${pct(p)})`).join(", ")}.</p>` : ""}`;
}

/* ------------------------------------------------ live in-game win chance */
const LIVE_NUM = [["kills", "Kills"], ["towers", "Towers"], ["dragons", "Dragons"], ["grubs", "Void Grubs"],
                  ["herald", "Heralds"], ["barons", "Barons taken"], ["inhibs", "Inhibitors"]];
const LIVE_BUFF = [["soul", "Dragon Soul"], ["baron", "Baron buff now"], ["elder", "Elder buff now"]];

function ingameP(st, minute, goldOnly = false) {
  const ig = RES.ingame, feats = ig.features, nState = feats.length - 3;
  const models = goldOnly && ig.gold_models ? ig.gold_models : ig.models;
  const mins = Object.keys(models).map(Number).sort((a, b) => a - b);
  const t = Math.max(mins[0], Math.min(mins[mins.length - 1], minute));
  const lo = Math.max(...mins.filter((m) => m <= t)), hi = Math.min(...mins.filter((m) => m >= t));
  const g = st.gold || 0;
  const x = models === ig.gold_models ? [g, ig.prior, ig.tempo, g * ig.tempo]
    : feats.slice(0, nState).map((f) => st[f] || 0).concat([ig.prior, ig.tempo, g * ig.tempo]);
  const z = (m) => { const mm = models[String(m)]; return mm.b + mm.w.reduce((acc, w, i) => acc + w * x[i], 0); };
  const zz = lo === hi ? z(lo) : (1 - (t - lo) / (hi - lo)) * z(lo) + ((t - lo) / (hi - lo)) * z(hi);
  return 1 / (1 + Math.exp(-zz / (LIVE.auto ? soloTemp(minute) : 1)));
}
// Your own games are solo queue, where leads are thrown more than in pro play (postmortem.py, 2026-12-12: of 4,771
// solo games the pro model had at 80%+, 674 turned around where its numbers allowed 431). Following your game, its
// lean is divided by T for the minute (1.06 at 5 min to 1.58 at 25), fitted on the older half of 5,590 solo queue
// games of 2026 and checked on the newer half (better at every minute).
function soloTemp(minute) {
  const T = META?.winpaths?.solo_temp || {}, ms = Object.keys(T).map(Number).sort((a, b) => a - b);
  if (!ms.length) return 1;
  const m = Math.max(ms[0], Math.min(ms[ms.length - 1], minute)), lo = Math.max(...ms.filter((x) => x <= m)), hi = Math.min(...ms.filter((x) => x >= m));
  return lo === hi ? T[lo] : T[lo] + (T[hi] - T[lo]) * (m - lo) / (hi - lo);
}

function liveHTML() {
  const ig = RES.ingame;
  if (!RES.complete || !ig?.models || !Object.keys(ig.models).length) return "";
  const wi = ig.whatif || {};
  const G = ["-3", "-1.5", "0", "1.5", "3"];
  const rows = Object.entries(wi).map(([m, row]) => `<tr><td>${esc(m)} min</td>${G.map((g) => `<td>${pct(row[g])}</td>`).join("")}</tr>`).join("");
  return `<h2>Live game</h2>
    <p class="muted">Follow the game: enter the score as it stands (Blue minus Red). The win chance comes from the lab's minute-by-minute models, ${!soloMode() ? "trained on LCK and international games" : RES.ingame?.source === "pro" ? `trained on pro games for now (${esc(rankName())} gets its own once it has enough games with minute-by-minute data)` : `trained on ${esc(rankName())} solo queue games (where leads are thrown more often than in pro play)`}, and starts from this draft's prediction.</p>
    <div class="live-grid">
      <div class="live-inputs" id="live">
        <div class="wide seg" role="group" aria-label="Score detail">
          <button id="lvModeGold" class="on" aria-pressed="true">Gold only</button><button id="lvModeFull" aria-pressed="false">Full score</button></div>
        <label class="wide">Game time <span><b id="lvMinV">15 min</b></span><input type="range" id="lvMin" min="5" max="35" step="1" value="15"></label>
        <label class="wide">Gold difference <span><b id="lvGoldV">even</b></span><input type="range" id="lvGold" min="-10" max="10" step="0.5" value="0"></label>
        <div class="wide live-full" id="lvFull" hidden>
          ${LIVE_NUM.map(([k, l]) => `<label>${l} <input type="number" id="lv_${k}" value="0" step="1" min="-15" max="15" inputmode="numeric"></label>`).join("")}
          ${LIVE_BUFF.map(([k, l]) => `<label>${l} <select id="lv_${k}"><option value="0">nobody</option><option value="1">Blue</option><option value="-1">Red</option></select></label>`).join("")}
        </div>
        <div class="wide"><button id="lvReset">Reset score</button></div>
      </div>
      <div class="live-out">
        <span class="lv-odds" title="How often pro teams in this spot went on to win (LCK and international games).">Pro odds</span>
        <div class="big" id="lvP"></div><div class="muted" id="lvNote"></div>
        <div class="winbar mini" id="lvBar"><div class="wb-blue" id="lvBlue"></div><div class="wb-red" id="lvRed"></div></div></div>
      <div><h3>If the game goes like this <span class="lv-odds">Pro odds</span></h3>
        <table class="mini"><thead><tr><th>Gold at</th><th>Blue 3k down</th><th>1.5k down</th><th>Even</th><th>1.5k up</th><th>3k up</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="muted">Blue's win chance from the gold difference alone (the lab's gold-only model, which already counts the towers and dragons that usually come with a lead).</p></div>
    </div>`;
}

function bindLive() {
  const root = $("#live");
  if (!root) return;
  let goldOnly = true;
  const setMode = (g) => {
    goldOnly = g;
    $("#lvModeGold").classList.toggle("on", g); $("#lvModeGold").setAttribute("aria-pressed", String(g));
    $("#lvModeFull").classList.toggle("on", !g); $("#lvModeFull").setAttribute("aria-pressed", String(!g));
    $("#lvFull").hidden = g;
    upd();
  };
  const upd = () => {
    const st = { gold: Number($("#lvGold").value) };
    for (const [k] of LIVE_NUM) st[k] = Number($(`#lv_${k}`).value) || 0;
    for (const [k] of LIVE_BUFF) st[k] = Number($(`#lv_${k}`).value) || 0;
    const m = Number($("#lvMin").value);
    $("#lvMinV").textContent = `${m} min`;
    const g = st.gold;
    $("#lvGoldV").textContent = g === 0 ? "even" : `${g > 0 ? "Blue" : "Red"} +${Math.abs(g).toFixed(1)}k`;
    const p = ingameP(st, m, goldOnly), pre = RES.verdict.p_blue;
    LIVE.p = p;   // (Blue's chance as shown here: the League helper's window shows the same, see helperLive)
    $("#lvP").innerHTML = `<div><span class="lv-side">Blue</span> <span style="color:var(--blue)">${pct1(p)}</span></div>
      <div><span class="lv-side">Red</span> <span style="color:var(--red)">${pct1(1 - p)}</span></div>`;
    const d = p - pre;
    $("#lvNote").textContent = `Win chance at ${m} min${goldOnly ? " from the gold difference" : " from the full score"}. Before the game: Blue ${pct1(pre)}` +
      (Math.abs(d) >= 0.005 ? `; ${d > 0 ? "Blue" : "Red"} has gained ${pct1(Math.abs(d))} since.` : ".");
    $("#lvBar").style.setProperty("--pb", p.toFixed(4));
  };
  root.querySelectorAll("input,select").forEach((el) => el.addEventListener("input", upd));
  $("#lvModeGold").onclick = () => setMode(true);
  $("#lvModeFull").onclick = () => setMode(false);
  if (!RES.ingame.gold_models) { $("#lvModeGold").parentElement.hidden = true; goldOnly = false; $("#lvFull").hidden = false; }
  $("#lvReset").onclick = () => {
    $("#lvGold").value = 0;
    for (const [k] of LIVE_NUM) $(`#lv_${k}`).value = 0;
    for (const [k] of LIVE_BUFF) $(`#lv_${k}`).value = 0;
    upd();
  };
  LIVE.upd = upd;
  LIVE.setMode = setMode;
  upd();
  applyLiveCard();   // a game running in your client: its score goes straight in
}
const LIVE = { upd: null, setMode: null, auto: false, p: null };
function liveWinCondition(game) {
  if (!game || !["B", "R"].includes(game.my_side)) return "";
  const us = game.my_side;
  const sign = us === "B" ? 1 : -1;
  const state = game.state || {};
  const rift = Number(game.map) === 11;
  if (rift && state.elder * sign < 0) return "They have Elder. Give ground and clear waves from safety until the buff expires.";
  const enemies = (game.players || []).filter(p => p.side === (us === "B" ? "R" : "B") && p.champ);
  const lead = p => p.k - p.d;
  const threat = enemies.filter(p => p.k >= 4 && lead(p) >= 3)
    .sort((a, b) => lead(b) - lead(a) || b.k - a.k)[0];
  if (threat) return threat.champ + " is " + threat.k + "/" + threat.d + ". Avoid isolated skirmishes with them. Group for a numbers advantage or wait until they show elsewhere before committing.";
  if (rift && state.baron * sign < 0) return "They have Baron. Clear the empowered waves together before leaving base to contest vision.";
  if (rift && state.baron * sign > 0) return "Your team has Baron. Push with your empowered wave and pressure a tower before chasing kills.";
  if (state.gold * sign <= -3) return "Their team has the item lead. Collect safe waves and make them walk into your vision before taking a fight.";
  if (state.gold * sign >= 3) return "Your team has the item lead. Spend before the next fight, group around your strongest teammate and turn pressure into a tower.";
  return "";
}

function updateLivePlan() {
  const card = $("#planCard");
  const advice = liveWinCondition(S.follow && !CL.cs && CL.game);
  let box = card.querySelector(".live-condition");
  if (!advice) { box?.remove(); return; }
  if (!box) {
    box = document.createElement("section");
    box.className = "live-condition";
    box.innerHTML = "<h2>Live win condition</h2><p></p>";
    card.prepend(box);
  }
  const message = box.lastElementChild;
  if (message.textContent !== advice) message.textContent = advice;
}

function applyLiveCard() {
  updateLivePlan();   // the running game's score (from the client) into the live card's controls
  const g = following() ? null : CL.game;
  const head = $("#liveCard h2");
  if (!$("#live") || !g || !S.follow) { LIVE.auto = false; $("#liveCard").classList.remove("auto"); helperLive(null); return; }
  $("#liveCard").classList.add("auto");
  const set = (id, v) => { const el = $(id); if (el && String(el.value) !== String(v)) { el.value = v; if (el.type === "range") window.fxFill?.(el); } };
  const st = g.state, mins = g.time / 60;
  set("#lvMin", Math.max(5, Math.min(35, Math.round(mins))));
  set("#lvGold", Math.max(-10, Math.min(10, Math.round(st.gold * 2) / 2)));
  for (const [k] of LIVE_NUM) set(`#lv_${k}`, Math.max(-15, Math.min(15, Math.round(st[k] || 0))));
  for (const [k] of LIVE_BUFF) set(`#lv_${k}`, st[k] > 0 ? 1 : st[k] < 0 ? -1 : 0);
  if (!LIVE.auto) { LIVE.auto = true; LIVE.setMode?.(false); }   // the full score: the client gives all of it
  else LIVE.upd?.();
  helperLive(g);   // (the same chance in the League helper's window)
  if (head) head.innerHTML = `Live game <span class="live-badge" title="Read from the game running on this PC every 2 seconds. Gold is the value of the items each team has bought (the game doesn't show the enemy's gold).">from your game · ${fmtClock(g.time)}${mins < 5 ? " (the model starts at 5 min)" : ""}</span>`;
}

function buildHTML(bd) {
  if (!bd) return `<h2>Runes &amp; items</h2><p class='muted'>No pro games for this champion in this role.</p>`;
  return `<h2>Runes · ${esc(bd.champion)} <span class="muted">(${ROLE_NAME[bd.role]}, ${bd.standard ? "standard build" : `${bd.n} pro games`})</span></h2>`
    + stdNote(bd) + runesHTML(bd) + spellsHTML(bd) + itemsHTML(bd) + skillsHTML(bd.skills);
}
// A champion pros haven't played in this role (Sion jungle): the standard build, and where each part of it came from
// (builds.py standard_build: its own pro build from its main role, and what pros on champions like it run here).
function stdNote(bd) {
  const s = bd?.standard;
  if (!s) return "";
  const own = s.from_role ? `${esc(bd.champion)}'s ${esc(ROLE_NAME[s.from_role] || s.from_role)} build (${s.from_n} pro games)` : "";
  const like = s.like ? `${esc(s.like)} (${s.like_n} pro games)` : "";
  const parts = own && like
    ? (s.items_from_like ? `skill order from ${own}; runes, summoner spells and items from ${like}`   // (a support's build for a lane, or the reverse: its items don't fit)
       : s.runes_from_like ? `items and skill order from ${own}; runes, summoner spells and starting items from ${like}`
                         : `runes, items and skill order from ${own}; the level-1 spot from ${like}`)
    : own ? `from ${own}` : `what ${like} run (no pro has played ${esc(bd.champion)} yet, so there's no skill order)`;
  return `<p class="muted std-note">No pro games of ${esc(bd.champion)} as ${esc(ROLE_NAME[bd.role] || bd.role)} yet, so this is the standard build: ${parts}.</p>`;
}
function runesHTML(bd) {   // the rune page, other keystones, and lane-dependent choices
  const pg = bd.page;
  let h = "";
  if (pg) {
    h += `<div class="runes">
      <div class="tree"><div class="tname">${img(runeImg(pg.primary), pg.primary)}${esc(pg.primary)}</div>
        <div class="rune key">${img(runeImg(pg.keystone), pg.keystone)}${esc(pg.keystone)}</div>
        ${pg.primary_runes.map((r) => `<div class="rune">${img(runeImg(r), r)}${esc(r)}</div>`).join("")}</div>
      <div class="tree"><div class="tname">${img(runeImg(pg.secondary), pg.secondary)}${esc(pg.secondary)}</div>
        ${pg.secondary_runes.map((r) => `<div class="rune">${img(runeImg(r), r)}${esc(r)}</div>`).join("")}
        ${shardsHTML(pg.shards)}</div></div>`;
  }
  const ks = (bd.keystones || []).filter(([, v]) => v >= 0.03);
  if (ks.length) h += `<p class="muted">Keystones: ${ks.map(([k, v]) => `${esc(k)} ${pct(v)}`).join(" · ")}</p>`;
  const kr = bd.keystone_by_range || {};
  if (kr.M && kr.R && kr.M[0] !== kr.R[0]) h += `<p class="muted">Lane-dependent: <b>${esc(kr.M[0])}</b> vs melee, <b>${esc(kr.R[0])}</b> vs ranged</p>`;
  if (bd.vs_runes) h += `<p class="muted">vs ${esc(bd.vs_runes.opp)} (${bd.vs_runes.n} games): ${bd.vs_runes.keystones.map(([k, v]) => `${esc(k)} ${pct(v)}`).join(" · ")}</p>`;
  return h;
}
// The stat shards as the game's rune page lays them out (2026-12-07, like helper 2.5): three rows of three, the pros'
// picks lit with a gold ring, the others faded; their names beside. Data Dragon's pictures (careful: Riot's
// "HealthScaling" picture is the flat Health shard and "HealthPlus" is Health Scaling). An older page's shard that
// isn't in its row any more (Armor, Magic Resist) takes the row's last place.
const SHARD_ICON = { "Adaptive Force": "AdaptiveForce", "Attack Speed": "AttackSpeed", "Ability Haste": "CDRScaling", "Move Speed": "MovementSpeed",
                     "Health Scaling": "HealthPlus", "Health": "HealthScaling", "Tenacity and Slow Resist": "Tenacity", "Armor": "Armor", "Magic Resist": "MagicRes" };
const SHARD_ROWS = [["Adaptive Force", "Attack Speed", "Ability Haste"], ["Adaptive Force", "Move Speed", "Health Scaling"], ["Health", "Tenacity and Slow Resist", "Health Scaling"]];
function shardsHTML(picks) {
  if (!picks?.length) return "";
  if (picks.length !== 3 || !picks.every((n) => SHARD_ICON[n])) return `<div class="muted" style="margin-top:8px">Shards: ${esc(picks.join(" · "))}</div>`;
  const rows = SHARD_ROWS.map((row, i) => {
    const r = row.includes(picks[i]) ? row : [row[0], row[1], picks[i]];
    return r.map((n) => {
      const on = n === picks[i];
      return `<span class="shard${on ? " on" : ""}" title="${esc(n)}${on ? " (the pros' pick)" : ""}"><img src="https://ddragon.leagueoflegends.com/cdn/img/perk-images/StatMods/StatMods${SHARD_ICON[n]}Icon.png" alt="" loading="lazy"></span>`;
    }).join("");
  }).join("");
  return `<div class="shards"><div class="shard-grid" role="img" aria-label="Stat shards: ${esc(picks.join(", "))}">${rows}</div>
    <ol class="shard-names">${picks.map((n) => `<li>${esc(n)}</li>`).join("")}</ol></div>`;
}
function spellsHTML(bd) {
  const spells = (bd.spells || []).filter(([, v], i) => i === 0 || v >= 0.05);
  if (!spells.length) return "";
  return `<h3>Summoner spells</h3>${spells.map(([s, v]) => `<div class="spells">${s.split(" + ").map((n) => img(spellImg(n), n)).join("")}<span>${esc(s)} <span class="muted">${pct(v)}</span></span></div>`).join("")}`;
}
function itemsHTML(bd) {   // start, buying order, the other keystone's build, support item, situational
  const tl = bd.order_source === "timeline" ? bd.timeline : null;
  let h = tl ? timelineItemsHTML(bd, tl) : inferredItemsHTML(bd);
  if (bd.items_for) h += `<p class="muted">Items and skills are from games with ${esc(bd.items_for)}, the page shown above.</p>`;
  const ab = bd.alt_build;
  if (ab) {
    h += `<div class="buyrow altbuild"><span class="buylabel">With ${esc(ab.keystone)}<b>${pct(ab.share)} of games</b></span>${img(runeImg(ab.keystone), ab.keystone)}<div class="items small">${ab.items.map((n) => itemTile(n)).join('<span class="arrow">›</span>')}</div></div>`;
  }
  if (bd.support_item) h += `<p class="muted">Support item: ${esc(bd.support_item.item)} (${pct(bd.support_item.share)})</p>`;
  const sit = (bd.situational || []).filter((s) => s.share >= 0.08);
  if (sit.length) {
    h += `<h3>Situational</h3><div class="items">${sit.map((s) => `<div class="item" title="${esc(s.item)}">${img(itemImg(s.item), s.item)}<span>${esc(s.item)}</span><b>${pct(s.share)}${s.note ? " · " + esc(s.note) : ""}</b></div>`).join("")}</div>`;
  }
  return h;
}

const mmss = (t) => (t == null ? "?" : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`);
const mins = (t) => (t == null ? "" : `~${Math.max(1, Math.round(t / 60))} min`);
const comboText = (combo) => combo.map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(" + ");
const itemTile = (n, label = "", extra = "") =>
  `<div class="item" title="${esc(n)}">${img(itemImg(n), n)}<span>${esc(n)}</span>${extra}${label ? `<b>${label}</b>` : ""}</div>`;

// real purchase order from Riot timelines: start, first back, finished items with their minute
function timelineItemsHTML(bd, tl) {
  let h = `<h3>Items <span class="h3note">real purchase order · ${tl.games} LCK/international games</span></h3>`;
  const st = tl.start || [];
  if (st.length) {
    const tiles = st[0].items.map(([n, c]) => itemTile(n, c > 1 ? `×${c}` : "")).join("");
    const alt = st[1] ? `<span class="muted buyalt">or ${esc(comboText(st[1].items))} (${pct(st[1].share)})</span>` : "";
    h += `<div class="buyrow"><span class="buylabel">Start<b>${pct(st[0].share)}</b></span><div class="items small">${tiles}</div>${alt}</div>`;
  }
  const now = tl.start_now;
  if (now && st.length && comboText(now.items) !== comboText(st[0].items)) {
    h += `<p class="muted">vs ${esc(now.opp)} (${now.range === "R" ? "ranged" : "melee"} lane): start <b>${esc(comboText(now.items))}</b> (${pct(now.share)} of ${now.games} games)</p>`;
  }
  const fb = tl.first_back;
  if (fb && (fb.combo || fb.items.length)) {
    const tiles = fb.combo ? fb.combo.map(([n, c]) => itemTile(n, c > 1 ? `×${c}` : "")).join("")
      : fb.items.map(([n, x]) => itemTile(n, pct(x))).join("");
    const share = fb.combo ? `<span class="muted buyalt">${pct(fb.combo_share)} of games</span>` : "";
    h += `<div class="buyrow"><span class="buylabel">First back<b>~${mmss(fb.t)}</b></span><div class="items small">${tiles}</div>${share}</div>`;
  }
  const steps = (tl.order || []).map((s) => {
    const alt = s.alt?.length ? s.alt[0][0] : "";
    const up = s.kind === "boots" ? bd.boots?.upgrade : "";
    const title = `${s.item}${alt ? " / " + alt : ""}${up ? " → later " + up : ""}`;
    return `<div class="item" title="${esc(title)}">${img(itemImg(s.item), s.item)}<span>${esc(s.item)}${alt ? ` <em>or ${esc(alt)}</em>` : ""}</span><i class="when">${mins(s.t)}</i>${s.kind === "boots" ? "" : `<b>${pct(s.share)}</b>`}</div>`;
  });
  if (steps.length) h += `<div class="items order">${steps.join('<span class="arrow">›</span>')}</div>`;
  if (tl.trinket) h += `<p class="muted">Trinket: ${esc(tl.trinket.item)} at ~${mmss(tl.trinket.t)} (${pct(tl.trinket.share)} of games)</p>`;
  return h;
}

// no (or too few) timeline games: build order inferred from final inventories
function inferredItemsHTML(bd) {
  let h = `<h3>Items <span class="h3note">order inferred from final items</span></h3>`;
  // the real start of champions like it (its own games are older than Riot's timelines, so it has none of its
  // own: builds.py with_start), or the role's start a standard build took over
  const st = bd.timeline?.start || bd.start_like?.start;
  if (st?.length) {
    const tiles = st[0].items.map(([n, c]) => itemTile(n, c > 1 ? `×${c}` : "")).join("");
    const alt = st[1] ? `<span class="muted buyalt">or ${esc(comboText(st[1].items))} (${pct(st[1].share)})</span>` : "";
    const whose = bd.start_like ? `<p class="muted">Start: how pros on ${esc(bd.start_like.like)} start (${bd.start_like.n} games with a timeline); this champion's own games here are older than Riot's timelines.</p>` : "";
    h += `<div class="buyrow"><span class="buylabel">Start<b>${pct(st[0].share)}</b></span><div class="items small">${tiles}</div>${alt}</div>${whose}`;
  }
  const start = bd.start?.length ? bd.start.join(" or ") : ({ TOP: "Doran's Blade", JNG: "jungle pet", MID: "Doran's Ring", BOT: "Doran's Blade", SUP: "World Atlas" }[bd.role]);
  if (!st?.length) h += `<p><b>Start:</b> ${esc(start)}${bd.start?.length ? "" : ' <span class="muted">(standard start)</span>'}</p>`;
  const steps = [];
  let placed = false;
  const boots = bd.boots;
  const bootsItem = boots ? `<div class="item" title="${esc(boots.item)}${boots.upgrade ? " → " + esc(boots.upgrade) : ""}">${img(itemImg(boots.item), boots.item)}<span>${esc(boots.item)}</span><b>${pct(boots.type_share)} of boots</b></div>` : "";
  (bd.path || []).forEach((p) => {
    steps.push(`<div class="item" title="${esc(p.item)}${p.alt?.length ? " / " + esc(p.alt[0][0]) : ""}">${img(itemImg(p.item), p.item)}<span>${esc(p.item)}${p.alt?.length ? ` / ${esc(p.alt[0][0])}` : ""}</span><b>${pct(p.share)}</b></div>`);
    if (boots && !placed && p.slot >= boots.after_slot) { steps.push(bootsItem); placed = true; }
  });
  if (boots && !placed) steps.push(bootsItem);
  h += `<div class="items">${steps.join('<span class="arrow">›</span>')}</div>`;
  return h;
}

// skill order as the client shows it: one row per ability, one column per level
function skillsHTML(sk) {
  if (!sk || !sk.max?.length || !sk.seq) return "";
  const seq = [...sk.seq];
  let h = `<h3>Skill order <span class="h3note">${esc(sk.note || `${sk.games} games with Riot timelines`)}</span></h3>`;
  h += `<div class="skillgrid" style="grid-template-columns:minmax(26px,auto) repeat(${seq.length},minmax(var(--lv-min,13px),1fr))" role="img" aria-label="Skill order, levels 1 to ${seq.length}: ${seq.join(" ")}">`;
  h += `<div class="hdr"></div>${seq.map((_, i) => `<div class="hdr">${i + 1}</div>`).join("")}`;
  for (const k of "QWER") {
    if (k === "R" && !seq.includes("R")) continue; // e.g. Jayce puts no points in R
    const nm = sk.names?.[k] || "";
    h += `<div class="sk" title="${esc(nm)}">${k}<small>${esc(nm)}</small></div>`;
    h += seq.map((c, i) => `<div class="lv${c === k ? " on" : ""}${k === "R" ? " r" : ""}" title="Level ${i + 1}${c === k ? ": " + k + (nm ? " (" + esc(nm) + ")" : "") : ""}">${c === k ? k : ""}</div>`).join("");
  }
  h += "</div>";
  const parts = [`Start <b>${sk.start.split("").join(" ")}</b> (${pct(sk.start_share)})`, `max <b>${sk.max.join(" › ")}</b>`];
  if (sk.r_levels?.length) parts.push(`R at ${sk.r_levels.join("/")}`);
  if (sk.max_share != null) parts.push(`${sk.max[0]} maxed first in ${pct(sk.max_share)} of games`);
  h += `<p class="muted">${parts.join(" · ")}</p>`;
  return h;
}

function teamBuildsHTML() {
  const tb = RES.team_builds || {};
  let h = "<h2>Builds</h2>";
  for (const side of Object.keys(tb)) {
    h += `<h3>${SIDE[side]}</h3>`;
    for (const r of ROLES) {
      const bd = tb[side][r];
      if (!bd || !bd.page) continue;
      const items = (bd.path || []).slice(0, 3).map((p) => img(itemImg(p.item), p.item)).join("");
      const mx = bd.skills?.max?.length ? `<span class="skmax" title="Skill max order">${bd.skills.max.join("›")}</span>` : "";
      h += `<div class="spells" style="margin:6px 0">${img(champImg(bd.champion), bd.champion)}${img(runeImg(bd.page.keystone), bd.page.keystone)}
        <span class="tbname">${esc(bd.champion)} <span class="muted">${esc(bd.page.keystone)}</span></span>${items}${mx}</div>`;
    }
  }
  return h;
}

/* -------------------------------------------- League client (auto-follow) */
// The server follows your League client (acp/leagueclient.py). This page long-polls /api/client and
// fills the board in by itself: a new draft when champ select starts, each ban and pick as it locks,
// teammates' hovers, whose turn it is and the timer; then the live score while the game runs.
const CL = {
  v: -1, st: null, web: null, cs: null, game: null, manual: false,
  hover: { B: [], R: [] }, picking: { B: [], R: [] }, myHover: null, mine: null,
  deadline: null, total: null, timerSide: null, tick: null, qtick: null, warned: "",
};
const following = () => !!(S.follow && CL.cs && S.clientKey === CL.cs.key);
function clientNow() {   // your pick in progress (true), a teammate's (false), or no word from the client (null)
  return following() && CL.cs.turn?.type === "pick" ? !!CL.cs.turn.mine : null;
}
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

async function clientLoop() {
  for (;;) {
    try {
      const r = await fetch(`/api/client?v=${CL.v}`, { cache: "no-store" });
      if (r.status === 404) { CL.st = { status: "outdated" }; renderClient(); return; }   // an older copy of the server
      const st = await r.json();
      if (!r.ok) {
        CL.st = { status: "error", error: st.error }; renderClient(); return;
      }
      if (CL.web == null) CL.web = st.web;
      else if (st.web && st.web !== CL.web && !$("#champInput").value && !$("#modal").classList.contains("open")) {
        location.reload();   // the page itself was updated: pick up the new version (the draft is saved)
        return;
      }
      applyPrefs(st.prefs);
      const back = CL.st?.status === "server";   // reachable again (the same server may not have moved on)
      if (st.v !== CL.v || back) { CL.v = st.v; applyClient(st, back); }
    } catch (e) {
      if (CL.st?.status !== "server") { CL.st = { status: "server" }; renderClient(); syncFlags(); }
      CL.v = -1;   // (so the first answer once it's back comes at once, not after the next change)
      await new Promise((res) => setTimeout(res, 2000));
    }
  }
}

// After a game the board saw being played: a note at the bottom offers the game's graph (where it shifted and why,
// aftergame.js). Only a note: nothing opens by itself. `since`: the game was created a little before it started.
const AGW = { started: 0 };
function afterGameWatch(st) {
  const ph = st.status === "on" ? st.phase || "" : "";
  if (["GameStart", "InProgress", "Reconnect"].includes(ph)) { if (!AGW.started) AGW.started = Date.now(); return; }
  if (!AGW.started || !["WaitingForStats", "PreEndOfGame", "EndOfGame"].includes(ph)) { if (ph && ph !== "None") AGW.started = 0; return; }
  const since = AGW.started - 20 * 60000;
  AGW.started = 0;
  if (window.ACPAfterGame) toast("Game over. See where it shifted, and why.", { action: "Game graph", run: () => window.ACPAfterGame.open("latest", since), ms: 30000 });
}

function applyClient(st, force = false) {
  CL.st = st;
  // the Ranked Ladder starts at your own solo queue rank, once per account (a rank you choose yourself stays)
  if (st.tier && st.account && LADDER.autoFor !== st.account) {
    LADDER.autoFor = st.account;
    const r = ["master", "grandmaster", "challenger"].includes(st.tier) ? "master" : st.tier;
    if (RANKS.includes(r) && !S.rankPicked && r !== S.rank) {
      S.rank = r;
      if (soloMode()) { renderMode(); renderBadge(); refresh(); }
    }
  }
  CL.cs = st.status === "on" && st.phase === "ChampSelect" && st.champ_select ? st.champ_select : null;
  CL.game = st.status === "on" && st.game ? st.game : null;
  afterGameWatch(st);
  window.ACPFx?.setInGame(!!CL.game);   // (your game is on: the particles and the art turns rest until it ends)
  document.dispatchEvent(new CustomEvent("acp-client", { detail: { phase: st.status === "on" ? st.phase || "" : "" } }));   // (music.js rests in champ select)
  renderClient();
  syncFlags();
  helperDraft();   // (champ select over: the helper's window drops the picks)
  const mode = S.follow && st.status === "on" && casualQueue(st);
  showCasualLobby(st, mode);
  if (mode) return;
  if (RES && S.follow && CL.cs) return followDraft(CL.cs, force);
  clearTurn();
  if (RES && MB.data) updateBuildAdvice();
  if (S.follow && CL.game && followGame(CL.game)) return;
  if (!RES) return;
  renderStart(); renderPhase(); renderTeams(); renderRecs();
  applyLiveCard();
}

function clearTurn() {
  CL.hover = { B: [], R: [] }; CL.picking = { B: [], R: [] }; CL.myHover = null; CL.mine = null; CL.deadline = null;
  startClock();
}

function draftFromClient(cs) {   // the board as the client has it: bans, locked picks (with their slots), your role
  // Keep an informal swap until League reports a new assignment or this draft ends.
  if (S.roleSwap && cs.me.role && cs.me.role !== S.roleSwap.from) S.roleSwap = null;
  const myRole = S.roleSwap?.to || cs.me.role || S.myRole || "MID";
  const seen = new Set();
  const bans = (side) => cs.bans[side].filter((c) => BY_NAME[c] && !seen.has(c) && seen.add(c)).slice(0, 5);
  const blueBans = bans("B"), redBans = bans("R");
  const picks = (side) => cs.picks[side].filter((p) => p.champ && BY_NAME[p.champ] && !seen.has(p.champ) && seen.add(p.champ))
    .map((p) => (p.me ? { champ: p.champ, role: myRole, slot: p.slot, me: true }
      : { champ: p.champ, role: side === cs.side && S.roleSwap && p.role === myRole
          ? S.roleSwap.from : p.role || null, slot: p.slot }));
  return {
    us: cs.side, myRole, slot: cs.me.slot ? String(cs.me.slot) : "",
    blueBans, redBans, blue: picks("B"), red: picks("R"),
    banStage: cs.stage === "planning" || cs.stage === "bans",
  };
}

function followDraft(cs, force) {
  let fresh = false;
  if (S.clientKey !== cs.key && S.mode === "series") {   // a real champ select while on the Series tab: Pro play's board follows it
    swapBoard("main");
    S.mode = "pro";
    try { window.history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* (an old browser) */ }
    renderMode();
  }
  if (S.clientKey !== cs.key) {   // a new champ select: a new board (Undo brings the old one back)
    const had = S.blue.length + S.red.length + S.blueBans.length + S.redBans.length;
    CLEARED = had ? JSON.parse(JSON.stringify(S)) : null;
    SWAP = null;
    S = freshState(S);
    Object.assign(S, { solo: true, loaded: false, sideChosen: true, clientKey: cs.key, myChamp: null, replay: null, asOf: null });
    fresh = true;
    if (S.mode === "stats") {   // champ select started while you were on My Stats: back to the board, which follows it
      S.mode = "pro";
      try { window.history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* (an old browser) */ }
      window.ACPMyStats?.close();
      renderMode();
    }
  }
  const sig = () => JSON.stringify([S.us, S.myRole, S.slot, S.blue, S.red, S.blueBans, S.redBans, S.banStage, clientNow(),
    S.banStage ? CL.hover[S.us] : null, CL.cs?.turn?.mine ? CL.myHover : null, CL.matesBan]);   // (teammates' plans, their ban hovers and your hover change the advice)
  const before = sig();
  Object.assign(S, draftFromClient(cs), { history: [] });
  CL.hover = { B: cs.picks.B.map((p) => p.hover || null), R: cs.picks.R.map((p) => p.hover || null) };
  CL.picking = { B: cs.picks.B.map((p) => p.picking), R: cs.picks.R.map((p) => p.picking) };
  CL.myHover = cs.me.hover && !cs.me.champ ? cs.me.hover : null;
  CL.matesBan = (cs.mates_ban || []).filter((c) => BY_NAME[c]);
  CL.deadline = cs.timer?.deadline || null;
  CL.total = cs.timer?.total_ms || null;
  CL.timerSide = cs.turn?.side || cs.side;
  const after = sig();
  if (fresh) {
    toast(`Champ select: you're ${SIDE[cs.side]} side${cs.me.role ? ` · ${ROLE_NAME[cs.me.role]}` : ""}${cs.me.slot ? ` · pick ${cs.me.slot}` : ""}. The board follows your client.`);
    if (!cs.draft) setTimeout(() => toast("Not a draft game (no bans): the board shows the picks the client shares"), 2800);
  }
  const unknown = (cs.unknown || []).join(",");
  if (unknown && CL.warned !== unknown) { CL.warned = unknown; toast("A champion newer than this site's champion list was picked: run update.bat"); }
  startClock();
  if (fresh || force || before !== after) {
    saveState();
    renderStart(); renderPhase(); renderTeams(true);
    return refresh();
  }
  renderPhase(); renderTeams(); renderRecs();   // only hovers or the timer changed: no new analysis needed
}

function checkRoles(want) {   // once a game starts: the roles the game itself reports replace the ones guessed in champ select
  const key = S.clientKey || "game";
  if (S.rolesChecked === key) return false;
  const moved = [];
  let complete = true;
  for (const side of ["B", "R"]) {
    const known = want[side].filter((c) => c.role);
    if (known.length < 5 || new Set(known.map((c) => c.role)).size < 5) complete = false;   // (the game hasn't said for everyone yet)
    const taken = new Set(known.map((c) => c.role));
    const shown = roleMap(side);   // (the roles the board showed: set in champ select, or guessed from the champions)
    for (const p of side === "B" ? S.blue : S.red) {
      const live = want[side].find((c) => c.champ === p.champ)?.role;
      if (live) {
        if ((p.role || shown[p.champ]) !== live) moved.push(`${p.champ} is ${ROLE_NAME[live]}`);
        p.role = live;
      } else if (p.role && taken.has(p.role)) p.role = null;   // (its guessed role belongs to someone else: guess again)
    }
  }
  if (complete) S.rolesChecked = key;   // (checked for good once the game has named every role)
  if (!moved.length) { saveState(); return false; }
  toast(`Game started: roles checked with the game. ${moved.join(", ")}`);
  saveState();
  refresh();
  return true;
}

function followGame(g) {   // a game running in your client: make sure its 10 champions are on the board
  const want = { B: g.champs.B.filter((c) => BY_NAME[c.champ]), R: g.champs.R.filter((c) => BY_NAME[c.champ]) };
  if (want.B.length !== 5 || want.R.length !== 5) return false;
  const sameTeam = (side, picks) => picks.length === want[side].length &&
    want[side].every((c) => picks.some((p) => p.champ === c.champ));
  const mine = (c, side) => !!g.me && c.champ === g.me && (!g.my_side || side === g.my_side);
  const me = (g.my_side ? want[g.my_side] : [...want.B, ...want.R]).find((c) => c.champ === g.me);
  if (RES && sameTeam("B", S.blue) && sameTeam("R", S.red)) {
    let changed = false;
    if (g.my_side && S.us !== g.my_side) { S.us = g.my_side; changed = true; }
    if (me?.role && S.myRole !== me.role) { S.myRole = me.role; changed = true; }
    if (g.me) {
      for (const [side, picks] of [["B", S.blue], ["R", S.red]]) {
        for (const pick of picks) {
          const isMine = mine(pick, side);
          if (!!pick.me === isMine) continue;
          pick.me = isMine;
          S.myChamp = null;
          changed = true;
        }
      }
    }
    if (checkRoles(want)) return true;
    if (changed) { saveState(); refresh(); return true; }
    return false;
  }
  const had = S.blue.length + S.red.length + S.blueBans.length + S.redBans.length;
  CLEARED = had ? JSON.parse(JSON.stringify(S)) : null;
  SWAP = null;
  S = freshState(S);
  Object.assign(S, {
    solo: true, loaded: true, sideChosen: true, us: g.my_side || S.us || "B", clientKey: `game-${Date.now()}`, myChamp: null,
    myRole: me?.role || S.myRole || POOL?.main_role || "MID",
    blue: want.B.map((c) => ({ champ: c.champ, role: c.role || null, ...(mine(c, "B") ? { me: true } : {}) })),
    red: want.R.map((c) => ({ champ: c.champ, role: c.role || null, ...(mine(c, "R") ? { me: true } : {}) })),
  });
  toast("Your game is running: its 10 champions are on the board, and the live score follows the game");
  saveState();
  refresh();
  return true;
}

function renderClient() {   // the status pill in the settings bar
  const el = $("#client"), st = CL.st || {};
  if (!el) return;
  if (st.status === "disabled") { el.hidden = true; return; }
  el.hidden = false;
  let state = "off", main = "League client", sub = "not running · open League and the board follows your games";
  const q = st.queue?.name ? ` · ${esc(st.queue.name)}` : "";
  const tb = $("#trackerBtn");   // (the PC: is the draft tracker window open?)
  if (tb) {
    tb.classList.toggle("open", !!st.tracker);
    tb.title = st.tracker ? "The draft tracker is open. Click to open another one."
      : "Draft tracker: a small window that sits on top of the League client in champ select and shows every player's hover, the timer and the best picks, live";
  }
  if (st.status === "server") {
    state = "lost";
    sub = "can't reach this site's server · is website.bat still open?";
  }
  else if (st.status === "outdated") sub = "close website.bat and open it again to follow your games";
  else if (st.status === "nohelper") sub = "not connected · click <b>League</b> at the top to connect it";
  else if (st.status === "error") sub = esc(st.error || "something went wrong");
  else if (st.status === "on") {
    switch (st.phase) {
      case "Matchmaking": state = "queue"; main = "In queue"; sub = `<span class="qclock">0:00</span>${q}`; break;
      case "ReadyCheck":
        state = "found"; main = "Match found!";
        sub = st.ready === "Accepted" ? "accepted · waiting for the others" : "accept it in the client"; break;
      case "ChampSelect": state = "select"; main = "Champ select"; sub = S.follow ? `following every pick${q}` : `follow is off${q}`; break;
      case "GameStart": case "InProgress": case "Reconnect":
        state = "game"; main = "In game";
        sub = st.paused ? "quiet while you play: nothing reads League until the game ends"
          : !S.follow ? "follow is off · switch on Follow and the live score fills itself in"
          : st.game ? `live score · ${fmtClock(st.game.time)}` : "waiting for the game to load"; break;
      case "WaitingForStats": case "PreEndOfGame": case "EndOfGame":
        state = "idle"; main = "Game over"; sub = "queue again and the next draft starts by itself"; break;
      default:
        state = "idle"; main = "Connected"; sub = `${st.account ? `${esc(st.account)} · ` : ""}queue up and the board fills itself in${q}`;
    }
  }
  el.dataset.state = state;
  el.classList.toggle("paused", !S.follow);
  $("#clientTxt").innerHTML = `<b>${esc(main)}</b>${sub}`;
  $("#clientTxt").title = $("#clientTxt").textContent;
  $("#followOn").checked = !!S.follow;
  tickQueue();
  renderLeagueBtn();
}

/* The League button (top right): whether the board can see your League client, and on the website
   (which can't see programs on your PC by itself) how to connect it with the League helper. */
const LG = { open: false, timer: 0, shown: "" };
const QUIET = { value: null };   // quiet during games (shared setting "quietInGame": an opt-in, off unless switched on)
function quietInGame() {
  if (QUIET.value !== null) return QUIET.value;
  return (CL.st?.prefs || {}).quietInGame === true;
}
const isWeb = () => document.documentElement.classList.contains("web");
const olderVersion = (a, b) => {   // "1.3" before "1.4"?
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};
function helperOutdated() {   // the website: a League helper older than the newest one is connected
  const have = CL.st?.helper, newest = window.acpClient?.helperNewest;
  return !!(isWeb() && have && newest && olderVersion(have, newest));
}
function leagueStatus() {   // [state, button label, what to say]
  const st = CL.st || {};
  if (st.status === "on" && st.paused) {
    return ["paused", "Quiet in game", `Your game is on: nothing is read until it ends${st.account ? ` (<b>${esc(st.account)}</b>)` : ""}.`];
  }
  if (st.status === "on") {
    const where = { Matchmaking: "in queue", ReadyCheck: "match found", ChampSelect: "in champ select", GameStart: "in game",
      InProgress: "in game", Reconnect: "in game" }[st.phase] || "in the client";
    const label = { Matchmaking: "In queue", ReadyCheck: "Match found", ChampSelect: "Champ select", GameStart: "In game",
      InProgress: "In game", Reconnect: "In game" }[st.phase] || "Connected";
    const intro = `Connected${st.account ? ` as <b>${esc(st.account)}</b>` : ""} · ${where}.`;
    if (!S.follow) return ["off", "Follow off", `${intro} Follow is off, so the board doesn't fill itself in.`];
    return ["on", label, `${intro} The board follows it by itself.`];
  }
  if (st.status === "off") return ["off", "Open League", isWeb()
    ? "The helper is running: open League and it connects by itself."
    : "League isn't open: open it and the board connects by itself."];
  if (st.status === "nohelper") return ["none", "Connect League", "Not connected: run the small League helper on this PC."];
  if (st.status === "disabled") return ["none", "League", "Following the League client is switched off on this copy of the site (it was started with --no-client)."];
  if (st.status === "server") return ["lost", "League", "Can't reach this site's server: is website.bat still open?"];
  if (st.status === "error") return ["lost", "League", esc(st.error || "Something went wrong.")];
  return ["none", "League", "Looking for your League client…"];
}
function renderLeagueBtn() {
  const b = $("#leagueBtn");
  if (!b) return;
  const [state, label, text] = leagueStatus();
  const old = helperOutdated();
  b.dataset.state = state;
  b.classList.toggle("lg-update", old);
  b.querySelector(".lg-txt").textContent = label;
  b.title = text.replace(/<[^>]+>/g, "") + (old ? " A newer League helper is out: click for it." : "");
  if (old && !LG.toldUpdate) {   // (once per browser for each new helper, so it's never a nag)
    LG.toldUpdate = true;
    let told = "";
    try { told = localStorage.getItem("acp-helper-told") || ""; localStorage.setItem("acp-helper-told", window.acpClient.helperNewest); } catch (e) { /* */ }
    if (told !== window.acpClient.helperNewest) toast("A newer League helper is out: click League (top right) to get it");
  }
  if (LG.open && LG.shown !== state + text + S.follow + old) renderLeagueModal();
}
function openLeague() {
  LG.open = true;
  $("#modal").classList.add("open", "league-modal");
  renderLeagueModal();
  if (window.acpClient && CL.st?.status !== "on") window.acpClient.retry();
  clearInterval(LG.timer);
  LG.timer = setInterval(() => {   // (looking again every few seconds while the window is open: the helper may just have started)
    if (!LG.open) { clearInterval(LG.timer); return; }
    if (window.acpClient && CL.st?.status === "nohelper") window.acpClient.retry();
  }, 3000);
}
function renderLeagueModal() {
  const [state, label, text] = leagueStatus();
  const old = helperOutdated();
  LG.shown = state + text + S.follow + old;
  const web = isWeb(), local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const dl = (what) => `<button type="button" class="gold lg-dlbtn" data-dl>${what}</button>`;
  const update = old ? `<div class="lg-upd"><span>Helper ${esc(window.acpClient.helperNewest)} is out (yours: ${esc(CL.st.helper)}). Unzip it over the old one and restart it.</span>${dl("Download")}</div>` : "";
  const steps = web && state === "none" ? `<ol class="lg-steps">
      <li>${dl("Download the helper")}</li>
      <li><span>Unzip it, then double-click <b>Start League Helper.cmd</b></span></li>
      <li><span>Keep its window open while you play</span></li></ol>
    <details class="lg-help"><summary>Trouble connecting?</summary><ul>
      <li><b>Windows asks before it runs:</b> click <i>Run</i>. To stop the question, right-click the zip, <i>Properties</i>, tick <i>Unblock</i>, before unzipping.</li>
      <li><b>Its window closes at once:</b> unzip it first (right-click, <i>Extract All</i>).</li>
      ${local ? "" : `<li><b>Helper running, still not connected:</b> your browser blocks sites from reaching your PC. Open <a href="http://127.0.0.1:8799/" target="_blank" rel="noopener">127.0.0.1:8799</a> instead (works only while the helper's window is open).</li>`}
      <li><b>Safe:</b> it only reads, never clicks or changes anything. With the full app, <b>website.bat</b> needs no helper.</li>
    </ul></details>` : "";
  $("#modalBody").innerHTML = `<div class="lg-panel">
    <h2><span class="lg-gem big" data-state="${state}" aria-hidden="true"></span>League client<span class="lg-pill" data-state="${state}">${esc(
      state === "none" || state === "lost" ? "Not connected" : label === "Open League" ? "League closed" : label)}</span></h2>
    <p class="lg-now">${text}</p>${steps}${update}
    <div class="lg-controls">
      <label class="lg-switch" title="The board fills itself in from your League client: queue, bans, picks, hovers, the timer, then the live score">
        <span>Follow the client</span><input type="checkbox" id="lgFollow"${S.follow ? " checked" : ""}></label>
      <label class="lg-switch" title="${esc(quietInGame() ? "On: while your game runs nothing is read (no live score); it picks up again when the game ends"
        : "Off: during games the live score is read in real time. On: nothing is read while you play")}">
        <span>Quiet during games</span><input type="checkbox" id="lgQuiet"${quietInGame() ? " checked" : ""}></label>
      ${web && CL.st?.status !== "on" ? '<div class="lg-actions"><button type="button" id="lgRetry">Check again</button></div>' : ""}
    </div></div>`;
  $("#modalBody").querySelectorAll("button[data-dl]").forEach((b) => b.addEventListener("click", () => {   // (a download link, as a button)
    const a = Object.assign(document.createElement("a"), { href: window.acpClient?.helperUrl || "league-helper.zip", download: "league-helper.zip" });
    document.body.append(a);
    a.click();
    a.remove();
  }));
  $("#lgFollow").onchange = (e) => { $("#followOn").checked = e.target.checked; $("#followOn").dispatchEvent(new Event("change")); };
  $("#lgRetry")?.addEventListener("click", () => { window.acpClient?.retry(); toast("Looking for the League helper…"); });
  $("#lgQuiet").onchange = (e) => {
    const on = e.target.checked;
    QUIET.value = on;
    fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quietInGame: on }) }).catch(() => {});
    toast(on ? "Quiet during games: nothing reads League while you play" : "Following the live score during games");
    LG.shown = "";
    renderLeagueModal();
  };
}

function tickQueue() {   // the queue timer, counting up like the client's
  clearInterval(CL.qtick);
  const since = CL.st?.status === "on" && CL.st.phase === "Matchmaking" ? CL.st.queue_since : null;
  const draw = () => document.querySelectorAll(".qclock").forEach((el) => { el.textContent = fmtClock(Math.max(0, (Date.now() - since) / 1000)); });
  if (since) { draw(); CL.qtick = setInterval(draw, 500); }
}

function waitingCard(card) {   // before champ select: what the client is doing, instead of "which team are you on?"
  const st = CL.st, ph = st.phase;
  const est = st.queue_estimate ? ` · usually about ${fmtClock(st.queue_estimate)}` : "";
  let body;
  if (ph === "Matchmaking") {
    body = `<div class="waiting"><span class="sigil"><i></i></span><h2>In queue${st.queue?.name ? ` · ${esc(st.queue.name)}` : ""}</h2>
      <div class="q-time qclock">0:00</div><p>${est ? `Estimated wait${est.replace(" · usually", "")}. ` : ""}When champ select starts, this board fills itself in.</p></div>`;
  } else if (ph === "ReadyCheck") {
    body = `<div class="waiting found"><span class="sigil"><i></i></span><h2>Match found!</h2>
      <p>${st.ready === "Accepted" ? "Accepted. Waiting for the other players…" : "Accept it in the League client."}</p></div>`;
  } else if (st.paused) {   // quiet during games: nothing is read while it runs
    body = `<div class="waiting"><span class="sigil"><i></i></span><h2>Good luck: quiet while you play</h2>
      <p>Nothing reads League or the game until it ends; then the board follows your client again by itself.
      Want the win chance? Type the score into Live game below.</p></div>`;
  } else if (["GameStart", "InProgress", "Reconnect"].includes(ph)) {
    body = `<div class="waiting"><span class="sigil"><i></i></span><h2>Your game is loading</h2>
      <p>${quietInGame() ? "The board goes quiet as soon as the game is running: nothing reads League or the game until it ends."
        : "Its 10 champions and the live score appear here as soon as the game is running."}</p></div>`;
  } else {
    body = `<div class="waiting"><span class="sigil"><i></i></span><h2>Ready when you are</h2>
      <p>Queue up in League. From champ select on, this board fills itself in: bans, every pick, your turn, the timer.</p>
      <p class="muted">${st.account ? `Signed in as ${esc(st.account)}. ` : ""}Nothing to type, and nothing is ever clicked in your client.</p></div>`;
  }
  card.innerHTML = `${body}<div class="row"><button class="linkish" id="manualStart">Set up a draft by hand instead</button></div>`;
  $("#manualStart").onclick = () => { CL.manual = true; renderStart(); };
  tickQueue();
}

function clientPhase(el) {   // the phase banner while following champ select
  const cs = CL.cs, t = cs.turn;
  const secs = CL.deadline ? `<span class="secs" id="clockSec"></span>` : "";
  const bansIn = S.blueBans.length + S.redBans.length;
  let main, sub, side = t?.side || cs.side;
  if (cs.stage === "planning") {
    main = "DECLARE YOUR PICK"; sub = "planning · bans come next";
  } else if (cs.stage === "bans") {
    main = "BAN PHASE"; side = cs.side;
    sub = `${bansIn ? `${bansIn} banned so far` : "nobody has banned yet"} · the enemy's bans show when all are in`;
  } else if (cs.stage === "finalization") {
    main = "FINALIZING"; sub = "trades, runes and spells · the game starts when the timer runs out";
  } else if (cs.stage === "starting") {
    main = "GAME STARTING"; sub = "the live score follows once you're in";
  } else if (t) {
    const slots = (t.slots[t.side] || []).filter(Boolean).sort();
    main = `${SIDE[t.side].toUpperCase()} PICK${slots.length ? ` ${slots.join(" & ")}` : ""}`;
    sub = t.mine ? "your pick" : t.side === cs.side ? "a teammate's pick" : "enemy pick";
  } else if (RES.next?.action === "pick") {   // between two turns: who's up next
    side = RES.next.side;
    main = `${SIDE[side].toUpperCase()} PICK ${RES.next.n}`; sub = "up next";
  } else {
    main = "CHAMP SELECT"; sub = "all picks are in";
  }
  el.className = `phase side-${side}`;
  let note = "";
  if (CL.myHover && t?.mine) note = `<span class="hover-note">${hoverNote(t.type)}</span>`;
  else if (t?.type === "pick" && t.side === cs.side) {   // a teammate hovering: is it one of the suggestions?
    const hv = (t.slots[t.side] || []).map((sl) => CL.hover[t.side]?.[sl - 1]).filter((c) => c && BY_NAME[c]);
    if (hv.length) {
      const bits = hv.map((c) => {
        const i = (RES.recs || []).findIndex((x) => x.champ === c);
        return `${esc(c)}${i === 0 ? " (the top suggestion ✓)" : i > 0 ? ` (suggestion #${i + 1})` : ""}`;
      });
      note = `<span class="hover-note">Teammate hovering ${bits.join(" and ")}</span>`;
    }
  }
  morph(el, `<span>${main}</span><span class="sub">${sub}</span>${secs}${note}`);
  startClock();
}

function hoverNote(kind) {   // what the advice thinks of the champion (or ban) you're hovering in the client
  const c = CL.myHover, h = RES.hover?.champ === c ? RES.hover : null;
  const list = kind === "ban" ? RES.bans || [] : RES.recs || [];
  const shown = list.findIndex((x) => x.champ === c);
  if (shown === 0) return `Hovering ${esc(c)}: the top ${kind === "ban" ? "ban" : "pick"} ✓`;
  if (!h) return `Hovering ${esc(c)}${shown > 0 ? `: suggestion #${shown + 1}` : ""}`;   // (the advice is still loading)
  if (!h.rank) return `Hovering ${esc(c)}: too few ${GAMES()} ${kind === "ban" ? "to rate this ban" : `as ${ROLE_NAME[S.myRole]} to rate it`}`;
  if (kind === "ban") return `Hovering ${esc(c)}: #${h.rank} of ${h.of} bans by threat · best: ${esc(h.best)}`;
  const where = h.pool_rank ? `#${h.pool_rank} of your ${h.pool_of} ${ROLE_NAME[S.myRole]} champions` : `#${h.rank} of ${h.of} ${ROLE_NAME[S.myRole]} picks`;
  const win = h.win != null ? ` · ${signed(h.win)}% win` : "";
  return `Hovering ${esc(c)}: ${where}${win} · best: ${esc(list[0]?.champ || h.best)}`;
}

function startClock() {   // the timer bar under the phase banner, emptying in step with the client
  const el = $("#clock");
  clearInterval(CL.tick);
  CL.tick = null;
  if (!el) return;
  if (!CL.deadline || !following() || !$("#startCard").hidden) { el.hidden = true; return; }
  el.hidden = false;
  el.className = `clock side-${CL.timerSide || "B"}`;
  const total = CL.total || 30000;
  const step = () => {
    const left = Math.max(0, CL.deadline - Date.now());
    el.firstElementChild.style.transform = `scaleX(${Math.min(1, left / total).toFixed(4)})`;
    el.classList.toggle("low", left > 0 && left < 6000);
    const s = $("#clockSec");
    if (s) { s.textContent = `${Math.ceil(left / 1000)}`; s.classList.toggle("low", left < 6000); }
    if (!left) { clearInterval(CL.tick); CL.tick = null; }
  };
  step();
  CL.tick = setInterval(step, 250);
}

function syncFlags() {   // the server is out of reach: keep the layout, dim what's shown until it's back
  document.body.classList.toggle("lost", CL.st?.status === "server");
}

/* -------------------------------------------- settings shared by every open copy of the board */
// Your champion filter ("Only my champions" and the champions you switched off) is the same in every tab
// of the board: each one sends a change to the server, the others pick it up from their long poll.
const PREFS = { seen: null };
function prefsOf() { return { poolOn: !!S.poolOn, poolOff: [...S.poolOff] }; }
function pushPrefs() {
  fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(prefsOf()) })
    .then((r) => (r.ok ? r.json() : null))
    .then((p) => { if (p) PREFS.seen = JSON.stringify({ poolOn: p.poolOn, poolOff: p.poolOff }); })
    .catch(() => { /* the next change tries again */ });
}
function applyPrefs(p) {
  if (!p) return;
  window.ACPTheme?.fromServer(p);   // a theme picked in another window (another tab, the tracker)
  if (!("poolOn" in p) && !("poolOff" in p)) {   // nothing shared yet: share this screen's
    if (PREFS.seen === null) { PREFS.seen = ""; if (!S.poolOn || S.poolOff.length) pushPrefs(); }
    return;
  }
  const theirs = { poolOn: p.poolOn ?? true, poolOff: Array.isArray(p.poolOff) ? p.poolOff : [] };
  const sig = JSON.stringify(theirs);
  if (sig === PREFS.seen) return;   // nothing new (or just our own change coming back)
  PREFS.seen = sig;
  if (sig === JSON.stringify(prefsOf())) return;
  S.poolOn = theirs.poolOn;
  S.poolOff = [...theirs.poolOff];
  saveState();
  if (RES) refresh();
}

/* ------------------------------------------------------------ draft tracker */
// Tracker: champ select in a small window of its own (an Edge/Chrome app window, opened by the site,
// which can stay on top of the League client); a popup when the PC has neither.
async function openTracker() {
  try {
    const r = await fetch("/api/window", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ open: "tracker" }) });
    const d = await r.json();
    if (r.ok && d.opened) { toast("Draft tracker opened in a window of its own: it wakes up in champ select"); return; }
  } catch (e) { /* an older copy of the server: a popup instead */ }
  const w = window.open("/tracker.html", "acp-tracker", "popup,width=480,height=900");
  if (!w) location.href = "/tracker.html";
}

/* ------------------------------------------------------- your build */
// under the board: click the champion you're playing and get its pro build for this game
// (runes, spells, items in buying order, skill order; against your lane opponent once they're picked)
const MB = { key: "", req: 0, data: null, side: null, advice: "", scrolled: "", live: "" };
function myBuildPicks() {   // the champions you could be playing: your team's (both teams when you're analysing)
  const sides = S.us ? [S.us] : ["B", "R"];
  return sides.flatMap((side) => (side === "B" ? S.blue : S.red).map((p) => ({ ...p, side })));
}
const carryShown = () => S.solo || soloMode();   // (solo queue and the Ranked Ladder: in a pro draft the team decides who carries)
const carryOn = () => !!S.carry && carryShown();
function carryButton() {
  return !carryShown() ? "" : `<button type="button" class="carry-btn${S.carry ? " on" : ""}" id="carryBtn" aria-pressed="${!!S.carry}"
    title="${S.carry ? "Go back to the usual build for this game" : "Build all damage to win the game yourself: the items bought most by players who carried their team's damage"}">I'm the carry</button>`;
}
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("#carryBtn")) return;
  S.carry = !S.carry;
  saveState();
  renderMyBuild();
});
function renderMyBuild() {
  const sec = $("#myBuild"), picks = myBuildPicks();
  sec.hidden = !RES || !picks.length;
  if (sec.hidden) { MB.key = ""; MB.data = null; MB.req++; MB.scrolled = ""; return; }   // (a new draft scrolls again)
  // the champion you clicked; in solo queue your own pick is chosen for you
  const cur = picks.find((p) => p.champ === S.myChamp) || picks.find((p) => p.me) || null;
  const roleOf = (p) => p.role || roleMap(p.side)[p.champ] || "";
  $("#mbChamps").innerHTML = picks.map((p) => `<button class="mb-champ side-${p.side}${cur && p.champ === cur.champ ? " on" : ""}" data-c="${esc(p.champ)}"
      title="Show the build for ${esc(p.champ)}">${img(champImg(p.champ), p.champ)}<span>${esc(p.champ)}<small>${S.us ? "" : `${SIDE[p.side]} · `}${ROLE_NAME[roleOf(p)] || ""}${p.me ? " · you" : ""}</small></span></button>`).join("");
  $("#mbChamps").querySelectorAll("[data-c]").forEach((b) => {
    b.onclick = () => { S.myChamp = b.dataset.c; saveState(); renderMyBuild(); };
  });
  $("#mbHint").textContent = cur ? "Click another champion to switch" : "Click the champion you're playing";
  if (!cur) { MB.key = ""; MB.data = null; MB.req++; $("#mbBody").innerHTML = ""; return; }
  const other = cur.side === "B" ? "R" : "B", role = roleOf(cur);
  const theirRoles = roleMap(other);
  const vs = Object.keys(theirRoles).find((c) => theirRoles[c] === role) || "";
  const enemies = (other === "B" ? S.blue : S.red).map((p) => p.champ);
  const key = [S.mode, S.rank, cur.side, cur.champ, role, vs, enemies.join(","), MB.live, carryShown() ? (S.carry ? "carry" : "solo") : ""].join("|");
  if (key === MB.key) return updateBuildAdvice();
  MB.key = key;
  MB.data = null;
  MB.side = cur.side;
  $("#mbBody").textContent = "";
  const req = ++MB.req;
  $("#mbBody").classList.add("loading");
  const q = new URLSearchParams({ name: cur.champ, role, vs, enemies: enemies.join(","), ...(MB.live ? { live: MB.live } : {}), ...(carryOn() ? { carry: "1" } : {}) })   // (pro builds, on the Ranked Ladder too);
  fetch(`/api/my-build?${q}`).then((r) => r.json()).then((d) => {
    if (req !== MB.req) return;   // a newer click or pick came in meanwhile
    MB.data = d;
    MB.advice = "";
    helperDraft();   // (your champion's runes in the League helper's window, once it's locked in)
    $("#mbBody").innerHTML = '<div id="mbAdvice"></div>' + myBuildHTML(d);
    updateBuildAdvice();
    autoScrollBuild(cur);
  }).catch(() => {
    if (req === MB.req) { MB.key = ""; $("#mbBody").innerHTML = `<p class="muted">Couldn't load the build. Is serve.py running?</p>`; }
  }).finally(() => { if (req === MB.req) $("#mbBody").classList.remove("loading"); });
}
// Your own champion locked in: the page goes down to its runes and items by itself, once per draft and champion.
// Following your League client that's as soon as you lock in (the board fills in the rest by itself); filling
// the board in by hand, it waits until the draft is complete, so it never pulls the board away while you type
// the next picks. Not while the build is already on screen, the page is hidden or the Ranked Ladder/My Stats is open.
function autoScrollBuild(cur) {
  if (!cur?.me || document.hidden || S.mode === "stats") return;
  if (!following() && !RES?.complete) return;
  const key = `${S.clientKey || ""}|${cur.side}|${cur.champ}`;
  if (MB.scrolled === key) return;
  MB.scrolled = key;
  const sec = $("#myBuild"), r = sec.getBoundingClientRect();
  if (sec.hidden || (r.top >= 0 && r.top < innerHeight * 0.5)) return;   // (already there)
  requestAnimationFrame(() => sec.scrollIntoView({ behavior: window.ACPFx?.full() ? "smooth" : "auto", block: "start" }));
}
function liveBuy(d, player, players) {
  const owned = new Set(player.items || []);
  const has = n => haveItem(n, d, owned);
  const threats = players.filter(p => p.side !== player.side).map(p => {
    const lane = players.find(a => a.side === player.side && a.role && a.role === p.role);
    const levels = lane ? (p.level || 0) - (lane.level || 0) : 0;
    return { p, levels, lead: p.k - p.d + Math.max(0, levels) };
  }).filter(t => (t.p.k >= 3 && t.p.k - t.p.d >= 2) || t.levels >= 2)
    .sort((a, b) => b.lead - a.lead || b.p.k - a.p.k);
  const alt = d.build?.alt_build;
  const route = withBoots(alt && alt.keystone === player.runes?.[0] ? alt.items : d.buy_path || [], d);
  const next = route.find(n => META.items[n] && !has(n) && !blockedBy(n, d, owned));
  const bootsIds = d.boots_ids || [], legend = (player.items || []).map(String).filter((x) => (d.more?.finished_ids || []).includes(x) && !bootsIds.includes(x)).length;
  for (const {p, levels} of d.carry ? [] : threats) {   // ("I'm the carry": damage, not a defensive buy for every fed enemy)
    const type = d.damage_types?.[p.champ];
    const options = d.defenses?.[type] || [];
    const component = type === "AP" ? "Null-Magic Mantle" : "Cloth Armor";
    if (options.some(n => n !== component && has(n))) continue;
    let item = options.find(n => !has(n) && !blockedBy(n, d, owned));
    if (item === component && (!next || freeSlots(d, player) <= 2)) {   // (late in the game: a finished item instead)
      item = lateBuys(d, player, players, 6).find((x) => x.vs === type)?.item;
    }
    if (item && item !== component && !legend && !has(component)) item = component;   // (2.7: before your first item, the part: not a 3,000-gold Guardian Angel at 6 minutes)
    if (item) {
      const stat = type === "AP" ? "magic resistance" : "armor";
      return {item, why: `${p.champ} is ${p.k}/${p.d}/${p.a}${levels >= 2 ? ` and ${levels} levels ahead of their lane opponent` : ""}. This adds ${stat} against their usual ${type === "AP" ? "magic" : "physical"} damage.`};
    }
  }
  // (2.7) what pros on this kind of champion buy because of this enemy team: a part (Executioner's Calling) once
  // your first item is done, a whole item once two are, boots in place of the build's when they're next
  for (const x of reactNow(d, player, players)) {
    if (x.rate < 0.2 || (d.carry && !["healers", "tanks"].includes(x.kind)) || (d.carry && (d.recipes?.[x.item]?.gold || 9999) >= 1500)) continue;   // (the carry path has its own late items)
    if (bootsIds.includes(String(META.items[x.item]))) {
      if (next === d.boots_item && x.item !== d.boots_item && !(player.items || []).some((i) => bootsIds.includes(String(i)))) return { item: x.item, why: `${x.why} Buy it in place of ${d.boots_item}.` };
      continue;
    }
    const cheap = (d.recipes?.[x.item]?.gold || 9999) < 1500;
    if ((cheap && legend >= 1) || legend >= 2) return { item: x.item, why: x.why };
  }
  if (next && d.carry) {
    const c = d.carry.picks?.find((x) => x.item === next);
    return {item: next, why: `Carry build: ${c ? c.why : "your core item, damage first"}.`};
  }
  if (next) return {item: next, why: "Next unowned item in the sampled build order for this champion and role."};
  const late = lateBuys(d, player, players, 1)[0];   // (the path is bought: what fills your last slots)
  return late ? {item: late.item, why: late.why} : null;
}
// Late in a game (2026-12-07): once the build path is bought and some of your six slots are still free (or hold
// components), the items that fill them, best first for this game: the champion's other pro items (my_build's
// "more": its situational items, the path's alternatives, then what pros on champions like it build), the ones
// that answer what the enemy team is doing first. Never an item you can't hold with one you own or one already
// picked (two Lifeline, Spellblade or Last Whisper items: Data Dragon's unique passives). [{item, why}], k at most.
const haveItem = (n, d, owned) => owned.has(String(META.items[n])) || hasBoots(n, d, owned) || (d?.more?.same?.[n] || []).some((x) => owned.has(x));
const blockedBy = (n, d, ids) => (d?.more?.excl?.[n] || []).some((x) => ids.has(x));
// Boots once bought stay bought, and only boots you really bought (2026-12-12). The game's live data lists only slots
// 0-6 (the six and the trinket): once a bot laner's role quest is done its boots move to the role-quest slot, boots
// bought after that go straight there, and the game stops listing them. So your boots count as owned when:
// - they were seen in your slots this game (kept per game in localStorage, so also after the page reloads);
// - your gold fell by a pair's price while what your listed items are worth (inv) didn't rise to match: the gold
//   went into the slot the game doesn't list (a sale raises your gold, so it never counts);
// - you said so: the boots check (bottom right of the helper's window, or the button here) flips what it shows.
// Move speed alone no longer counts (2.7 did: it read "bought" with no boots); it's only a hint on the check.
const BS = { key: "", t: 0, id: null, t1: false, how: "", at: null, start: 0, prev: null, set: "", cmd: -1, hint: null, pend: null, maybe: null };
function bootsSave() {
  try { localStorage.setItem("acpBoots", JSON.stringify({ key: BS.key, start: BS.start, id: BS.id, t1: BS.t1, how: BS.how, at: BS.at, set: BS.set })); } catch { /* (no storage) */ }
}
function bootsFlip(to) {   // the boots check: "yes" or "no" for the rest of this game (the next game starts on its own again)
  BS.set = to === "yes" || to === "no" ? to : "";
  bootsSave();
}
function withSeenBoots(d, player, time) {
  const key = `${player.champ}|${player.side}`, t = time || 0, start = Math.round(Date.now() / 1000 - t);
  if (key !== BS.key || t < BS.t - 30) {   // (another champion, or a new game: what this game's page saw before a reload)
    Object.assign(BS, { key, id: null, t1: false, how: "", at: null, start, prev: null, set: "", hint: null, pend: null, maybe: null });
    try {
      const k = JSON.parse(localStorage.getItem("acpBoots") || "null");
      if (k && k.key === key && Math.abs(k.start - start) < 180) {
        if (/^\d{1,6}$/.test(k.id || "")) Object.assign(BS, { id: k.id, how: k.how === "bought" ? "bought" : "seen", at: typeof k.at === "number" ? k.at : null });
        BS.t1 = !!k.t1;
        if (k.set === "yes" || k.set === "no") BS.set = k.set;
      }
    } catch { /* (no storage) */ }
  }
  BS.t = t;
  const cmd = CL.st?.bootsCmd;   // (helper 2.8: a click on its boots check)
  if (cmd && typeof cmd.n === "number" && cmd.n !== BS.cmd) {
    if (BS.cmd !== -1 || cmd.to) bootsFlip(cmd.to);
    BS.cmd = cmd.n;
  }
  const before = JSON.stringify([BS.id, BS.t1, BS.how]);
  const items = (player.items || []).map(String), boots = new Set(d?.boots_ids || []);
  const listed = items.find((x) => boots.has(x)) || (boots.has(String(player.role_item)) ? String(player.role_item) : null);
  if (listed) Object.assign(BS, { id: listed, how: "slot", at: BS.id === listed && BS.at != null ? BS.at : Math.round(t) });
  else if (BS.how === "slot") BS.how = "seen";   // (seen in your slots, gone from the list since: the role-quest slot)
  if (items.includes("1001")) BS.t1 = false;   // (the basic Boots in your slots: none in the hidden slot)
  // Gold that went nowhere listed, at a boots price, is only a lead (2026-12-13: a Veigar's Hextech Alternator, 1,100
  // like Sorcerer's Shoes, read as boots). It counts only when your move speed jumps by a pair's worth at that
  // buy (+45, or +20 from the basic Boots; you're in the shop, nothing slows you) and the item doesn't turn up in
  // your listed slots a moment later (the game can list a buy a read late). Unproven, the check says so and asks.
  const ms = typeof player.ms_extra === "number" ? player.ms_extra : null;
  if (BS.pend && !BS.id) {
    const q = BS.pend;
    if (player.inv - q.inv0 >= q.spent - 40) BS.pend = null;   // (it was listed after all: not boots)
    else {
      if (ms != null && q.ms0 != null) q.lift = Math.max(q.lift, ms - q.ms0);
      if (t - q.t >= 4 || t < q.t) {
        if (q.lift >= q.need) {
          if (q.basic) BS.t1 = true; else Object.assign(BS, { id: q.id, how: "bought", at: Math.round(q.t), t1: false, maybe: null });
        } else if (!q.basic) BS.maybe = { id: q.id, at: Math.round(q.t) };
        BS.pend = null;
      }
    }
  }
  if (typeof player.gold === "number" && typeof player.inv === "number") {
    const p = BS.prev, dt = p ? t - p.t : 0;
    if (p && dt > 0 && dt <= 8 && p.gold - player.gold > 0 && !BS.pend) {
      const spent = (p.gold - player.gold) - (player.inv - p.inv), slack = 15 + 4 * dt;   // (gold that went nowhere listed)
      const price = d?.boots_gold || {}, near = (v) => v > 0 && spent >= v - slack && spent <= v + 10;
      if (!BS.id && spent > 150) {
        const cut = BS.t1 ? (price["1001"] || 300) : 0, mine = String(META?.items?.[d.boots_item] || "");
        const fits = [...boots].filter((x) => price[x] && near(price[x] - cut))
          .sort((x, y) => (y === mine) - (x === mine) || Math.abs(price[x] - cut - spent) - Math.abs(price[y] - cut - spent));
        const ms0 = p.ms ?? null, lift = ms != null && ms0 != null ? ms - ms0 : -99;
        if (fits.length) BS.pend = { id: fits[0], t, spent, inv0: p.inv, ms0, lift, need: BS.t1 ? 12 : 30, basic: false };
        else if (!BS.t1 && near(price["1001"] || 300)) BS.pend = { id: "1001", t, spent, inv0: p.inv, ms0, lift, need: 15, basic: true };
      }
    }
    BS.prev = { t, gold: player.gold, inv: player.inv, ms };
  }
  BS.hint = !BS.id && typeof player.ms_extra === "number" && player.ms_extra >= 38 ? Math.round(player.ms_extra) : null;
  if (JSON.stringify([BS.id, BS.t1, BS.how]) !== before) bootsSave();
  const mine = String(META?.items?.[d?.boots_item] || ""), set = BS.set;
  const has = set === "yes" || (set !== "no" && !!BS.id);
  const id = BS.id || (boots.has(mine) ? mine : [...boots][0] || null);
  let all = items;
  if (set === "no") all = items.filter((x) => !boots.has(x));
  else if (has && id && !items.includes(id)) all = [...items, id];
  const apart = d?.role === "BOT" || (has && id && (!items.includes(id) || String(player.role_item) === id));
  const check = { has, id: has ? id : null, how: set ? "set" : has ? BS.how : BS.t1 ? "basic" : BS.maybe ? "maybe" : "none", at: has ? BS.at : BS.maybe?.at ?? null, hint: BS.hint };
  return { ...player, items: all, bootsApart: !!apart, boots: check };
}
// What the boots check says (the helper's window and the build panel): owned or not, and how it knows
function bootsWords(c) {
  if (!c) return "";
  const at = c.at != null ? ` at ${fmtClock(c.at)}` : "";
  if (c.how === "set") return c.has ? "Boots: yes (set by you)" : "No boots (set by you)";
  if (c.has) return c.how === "slot" ? "Boots: in your item slots" : c.how === "bought" ? `Boots: role-quest slot (bought${at})` : `Boots: role-quest slot (seen${at})`;
  if (c.how === "basic") return "Basic Boots only (role-quest slot)";
  if (c.how === "maybe") return `No boots seen (a boots-priced buy${at} didn't change your speed: click if they're boots)`;
  return c.hint ? `No boots seen (speed +${c.hint}: click if you have them)` : "No boots seen";
}
function freeSlots(d, player) {   // of your six item slots, the ones without a finished item (legendary, or boots there)
  const fin = new Set(d?.more?.finished_ids || []), boots = new Set(d?.boots_ids || []);
  const items = (player.items || []).map(String);
  const legend = items.filter((x) => fin.has(x) && !boots.has(x)).length;
  const bag = !player.bootsApart && items.some((x) => boots.has(x)) ? 1 : 0;
  return Math.max(0, 6 - legend - bag);
}
function lateNeeds(d, player, players) {   // what the enemy team is doing now, by the reasons my_build gives its items
  const foes = players.filter((p) => p.side !== player.side);
  let ap = 0, ad = 0;
  for (const p of foes) {   // (each enemy's damage, counting who's fed)
    const w = 1 + Math.max(0, (p.k || 0) - (p.d || 0)) / 2, t = d.damage_types?.[p.champ];
    if (t === "AP") ap += w; else if (t === "AD") ad += w; else { ap += w / 2; ad += w / 2; }
  }
  const share = ap + ad ? ap / (ap + ad) : 0.5;
  const fed = (c) => foes.some((p) => p.champ === c && (p.k || 0) - (p.d || 0) >= 3);
  const heal = d.enemy?.healers || [], tanks = d.enemy?.tanks || [];
  const fedOf = (t) => foes.filter((p) => d.damage_types?.[p.champ] === t && (p.k || 0) - (p.d || 0) >= 4).sort((a, b) => (b.k - b.d) - (a.k - a.d))[0];
  const apf = fedOf("AP"), adf = fedOf("AD");
  return {
    "vs AP threats": share >= 0.55 ? `their damage is mostly magic (${Math.round(share * 100)}%)` : apf ? `${apf.champ} (${apf.k}/${apf.d}/${apf.a || 0}, magic damage)` : "",
    "vs AD threats": share <= 0.35 ? `their damage is mostly physical (${Math.round((1 - share) * 100)}%)` : adf ? `${adf.champ} (${adf.k}/${adf.d}/${adf.a || 0}, physical damage)` : "",
    "vs healing": heal.length >= 2 || heal.some(fed) ? `their healing (${heal.join(", ")})` : "",
    "vs tanks": tanks.length >= 2 ? `their tanks (${tanks.join(", ")})` : "",
  };
}
function lateBuys(d, player, players, k = 6) {
  const m = d?.more;
  if (!m?.items?.length || freeSlots(d, player) <= 0) return [];
  const owned = new Set((player.items || []).map(String)), taken = new Set(owned);
  const needs = lateNeeds(d, player, players || []);
  const list = m.items.map((x, i) => ({ ...x, i, need: needs[x.note] || (x.vs ? needs[`vs ${x.vs} threats`] : "") || "" })).filter((x) => META.items[x.item] && !haveItem(x.item, d, owned))
    .sort((a, b) => !!b.need - !!a.need || a.i - b.i);
  const out = [];
  for (const x of list) {
    if (out.length >= Math.min(k, freeSlots(d, player))) break;
    if (blockedBy(x.item, d, taken)) continue;
    taken.add(String(META.items[x.item]));
    const who = x.src === "like" && m.like ? `pros on ${m.like}` : `pros on ${d.champ}`;
    const how = x.share ? `${who} add it in ${Math.round(x.share * 100)}% of games` : x.src === "alt" ? `${who} also build it`
      : x.src === "def" ? `it's the usual ${x.vs === "AP" ? "magic resistance" : "armor"} for your kind of champion` : `${who} build it`;
    out.push({ item: x.item, vs: x.vs || "", why: `Your build path is done: ${how}${x.need ? `, and it answers ${x.need}` : ""}.` });
  }
  return out;
}

// The League helper's small window during your game (the website: the helper's /show): your build (1.8) and your
// team's live win chance (1.9). The same news is sent again only every 20 s (the window drops what it hasn't
// heard about for 2 minutes); none after the game.
const HI = { sent: "", at: 0, build: null, live: null, draft: null };
function helperSend() {
  if (!window.acpClient?.show) return;
  const live = CL.game ? HI.live : null;   // (the win chance only while a game is on: never the last one again after it)
  const draft = CL.cs ? HI.draft : null;   // (and the draft advice only in champ select)
  const payload = HI.build || live || draft ? { ...(HI.build || {}), live, draft } : null;
  const text = JSON.stringify(payload);
  if (text === HI.sent && (!payload || Date.now() - HI.at < 20000)) return;
  HI.sent = text;
  HI.at = Date.now();
  window.acpClient.show(payload);
}
// the other rune page's items (alt_build: 3 finished items) with the build's boots put in, where the main order has them
// the build's boots are bought once you own any finished boots (the tier-3 upgrade replaces the pair you bought)
const hasBoots = (n, d, owned) => n === d?.boots_item && (d.boots_ids || []).some((x) => owned.has(x));
function withBoots(route, d) {
  const b = d?.boots_item;
  if (!b || route.includes(b)) return route;
  const at = Math.min(Math.max((d.buy_path || []).indexOf(b), 0), route.length);
  return [...route.slice(0, at), b, ...route.slice(at)];
}
/* ------------------------------------------------ the next play and reaction items (helper 2.7, 2026-12-11) */
// Objective timers this season (patch 26.1; checked on 5,623 solo-queue games of 2026 with Riot timelines: no dragon
// before 5:00 or within 5 min of the last one, grubs at 8:00, the Herald once from 15:00, Baron from 20:00 and 6 min
// after each, Elder 6 min after the soul and after each other, no Atakhan). The tips rank what to do next by how much
// it would move your team's win chance in the lab's minute-by-minute pro models (the live card's), and say why.
const OBJ_T = { dragon: 300, dragonBack: 300, grubs: 480, grubsGone: 885, herald: 900, heraldGone: 1185, baron: 1200, baronBack: 360,
                elderBack: 360, baronBuff: 180, elderBuff: 150 };
function objectives(g) {   // [{k, name, at, in, until}]: when each objective is up (in <= 0: it's up now)
  const o = g.obj || {}, t = g.time || 0, out = [];
  if (o.soul) out.push({ k: "elder", name: "Elder Dragon", at: (o.elder != null ? o.elder : o.dragon ?? t) + OBJ_T.elderBack });
  else out.push({ k: "dragon", name: "Dragon", at: o.dragon == null ? OBJ_T.dragon : o.dragon + OBJ_T.dragonBack });
  if ((o.grubs || 0) < 3 && t < OBJ_T.grubsGone) out.push({ k: "grubs", name: "Void Grubs", at: OBJ_T.grubs, until: OBJ_T.grubsGone });
  if (o.herald == null && t < OBJ_T.heraldGone) out.push({ k: "herald", name: "Rift Herald", at: OBJ_T.herald, until: OBJ_T.heraldGone });
  out.push({ k: "baron", name: "Baron", at: o.baron == null ? OBJ_T.baron : o.baron + OBJ_T.baronBack });
  return out.map((x) => ({ ...x, in: Math.round(x.at - t) }));
}
// How much a play moves your team's chance: the lab's full-score model now, and with the play done. delta: the
// score change for your team ({dragons: 1}); soul, baron and elder are who holds them. null without the models.
function playValue(g, side, delta) {
  if (!RES?.ingame?.models || !g?.state) return null;
  const us = side === "R" ? -1 : 1, m = (g.time || 0) / 60, st = { ...g.state }, st2 = { ...g.state };
  for (const [k, v] of Object.entries(delta)) st2[k] = ["soul", "baron", "elder"].includes(k) ? us * v : (st2[k] || 0) + us * v;
  const p0 = ingameP(st, m), p1 = ingameP(st2, m);
  return us > 0 ? p1 - p0 : p0 - p1;
}
const OBJ_DELTA = { dragon: (g, side) => ({ dragons: 1, ...((g.obj?.dragons?.[side] || 0) === 3 ? { soul: 1 } : {}) }),
                    elder: () => ({ elder: 1 }), baron: () => ({ barons: 1, baron: 1 }), herald: () => ({ herald: 1 }),
                    grubs: (g) => ({ grubs: 3 - (g.obj?.grubs || 0) }) };
// What it takes to finish an item with what you own: its cost less the parts you have (d.recipes: Data Dragon's).
function itemLeft(d, n, owned) {
  const R = d.recipes || {}, id = String(META.items[n] || "");
  if (id && owned.has(id)) { owned.delete(id); return 0; }
  const r = R[n];
  if (!r) return null;
  let left = r.gold - (r.from || []).reduce((a, c) => a + (R[c]?.gold || 0), 0);
  for (const c of r.from || []) { const x = itemLeft(d, c, owned); left += x == null ? (R[c]?.gold || 0) : x; }
  return left;
}
// What your gold buys toward an item: {done: true} when it finishes it, else the dearest part you can afford.
function goldPlan(d, me, item) {
  if (!item || typeof me.gold !== "number" || !d.recipes?.[item]) return null;
  const owned = () => new Set((me.items || []).map(String)), left = itemLeft(d, item, owned());
  if (left == null) return null;
  if (left <= me.gold) return { item, buy: item, cost: left, done: true };
  let best = null;
  const walk = (n) => {
    for (const c of d.recipes[n]?.from || []) {
      const l = itemLeft(d, c, owned());
      if (l != null && l > 0 && l <= me.gold && (!best || l > best.cost)) best = { item, buy: c, cost: l, done: false };
      walk(c);
    }
  };
  walk(item);
  return best;
}
// Items pros buy because of the enemy team (acp/reactions.py: final inventories since 2025), for this game now:
// the draft's healers and tanks, plus enemies whose items make them one (life steal; two tank items), and the
// enemy's damage as the game goes (lateNeeds counts who's fed). [{item, kind, rate, why}], the most bought first.
const REACT_WHO = { marksman: "marksmen", tank: "tanks", AD: "AD fighters and assassins", AP: "mages" };
const REACT_WORD = { healers: ["healer", "healers"], tanks: ["tank", "tanks"], magic: ["mostly magic damage"], physical: ["mostly physical damage"] };
// (2026-12-15) the enemy team's tanks and healers counting what they've bought in this game (the same reading as
// reactNow: 2+ armor/magic-resist-and-health items make a tank, a life steal or omnivamp item a healer), as
// "tanks,healers" for my_build's live; "" while nobody has (the draft's own count stands).
function liveTeam(d, player, players) {
  const fl = d?.item_flags || {};
  let tanks = 0, heals = 0;
  for (const p of players.filter((x) => x.side !== player.side)) {
    const its = (p.items || []).map(String);
    if (its.filter((i) => fl[i] === "tank").length >= 2) tanks++;
    if (its.some((i) => fl[i] === "ls")) heals++;
  }
  return tanks || heals ? `${tanks},${heals}` : "";
}
function reactNow(d, player, players) {
  const rx = d?.react;
  if (!rx?.items?.length || !META) return [];
  const foes = players.filter((p) => p.side !== player.side), fl = d.item_flags || {};
  const heal = new Set(rx.healers || []), tank = new Set(rx.tanks || []);
  for (const p of foes) {
    const its = (p.items || []).map(String);
    if (its.some((i) => fl[i] === "ls")) heal.add(p.champ);
    if (its.filter((i) => fl[i] === "tank").length >= 2) tank.add(p.champ);
  }
  const needs = lateNeeds(d, player, players);
  const lv = { ...rx.levels, healers: Math.min(2, heal.size), tanks: Math.min(3, tank.size),
               magic: rx.levels.magic || (needs["vs AP threats"] ? 1 : 0), physical: rx.levels.physical || (needs["vs AD threats"] ? 1 : 0) };
  const owned = new Set((player.items || []).map(String)), out = [];
  for (const x of rx.items) {
    const L = lv[x.kind] || 0;
    if (L < x.at || !META.items[x.item] || haveItem(x.item, d, owned) || blockedBy(x.item, d, owned)) continue;
    const [k, n] = x.rates[L] || x.rates[x.at] || [0, 1];
    const who = x.kind === "healers" ? [...heal] : x.kind === "tanks" ? [...tank] : [];
    const word = REACT_WORD[x.kind], what = word.length > 1 ? `${L} ${L === 1 ? word[0] : word[1]}` : word[0];
    out.push({ item: x.item, kind: x.kind, rate: k / n,
               why: `Their team has ${what}${who.length ? ` (${who.slice(0, 3).join(", ")})` : ""}: pros on ${REACT_WHO[rx.group] || rx.group} buy ${x.item} in ${Math.round(100 * k / n)}% of games like this (${Math.round(100 * x.base)}% without).` });
  }
  return out.sort((a, b) => b.rate - a.rate);
}
// What won games from where your team is now (postmortem.py's win paths, 2026-12-12): at 10, 15, 20 or 25 minutes,
// by your gold lead, how often solo queue teams won, and the next objectives that moved it most (your team got it
// first vs theirs did). {m, bucket, lead, n, wr, plays: [[play, wr if you get it, wr if they do, games]]} or null.
const WP_BUCKET = (k) => (k < -4 ? "behind 4k+" : k < -1.5 ? "behind 1.5-4k" : k < 1.5 ? "even" : k < 4 ? "ahead 1.5-4k" : "ahead 4k+");
function winPath(g, side) {
  const W = META?.winpaths?.solo?.paths;
  if (!W || !g?.state || (g.time || 0) < 540) return null;
  const m = [25, 20, 15, 10].find((x) => g.time >= x * 60 - 60);
  const lead = (g.state.gold || 0) * (side === "R" ? -1 : 1), b = WP_BUCKET(lead), cell = W[String(m)]?.[b];
  return cell ? { m, bucket: b, lead, ...cell } : null;
}
const WP_NAME = { baron: "Baron", elder: "Elder Dragon", dragon: "Dragon", herald: "Rift Herald", grubs: "Void Grubs", fight: "the next teamfight" };
// The next play (helper 2.7): what to do now, from the live game: the objectives and their timers, who's dead and
// for how long, buffs, inhibitors, your gold, level spikes in lane and whether your team is ahead. Each tip is
// {t (what to do, short), w (why), s (how pressing)}, the most pressing first; the value of an objective is the win
// chance it adds in the pro models.
const ROLE_GO = { dragon: { BOT: "push your wave, then go to the river", SUP: "ward the river, then go with your bot laner",
                            JNG: "be bot side, with mid and bot ready", MID: "push your wave so you move first", TOP: "push your wave: the fight is bot side" },
                  grubs: { TOP: "push your wave and help your jungler", JNG: "be top side for the grubs", MID: "push your wave and move top side" },
                  herald: { TOP: "push your wave and help your jungler", JNG: "be top side for the Herald", MID: "push your wave and move top side" },
                  baron: { "": "push the side waves, then ward around Baron" },
                  elder: { "": "group as five and ward first: Elder usually ends the game" } };
const PLAY_WHEN = { 1: "Now", 2: "Soon", 3: "When free" };
function nextPlays(d, me, g, buy) {
  if (!g || !me) return [];
  const side = me.side, role = d?.role || me.role || "", t = g.time || 0, tips = [];
  const foes = (g.players || []).filter((p) => p.side !== side), mates = (g.players || []).filter((p) => p.side === side);
  const fd = foes.filter((p) => p.dead && p.respawn >= 8), md = mates.filter((p) => p.dead && p.respawn >= 8);
  const up = fd.length - md.length;
  const clock = (s) => fmtClock(Math.max(0, Math.round(s)));
  const val = (k) => { const f = OBJ_DELTA[k]; const v = f ? playValue(g, side, f(g, side)) : null; return v == null || v < 0.005 || t < 300 ? "" : ` Worth +${(v * 100).toFixed(1)}% to win now.`; };
  const pUs = LIVE.p == null ? null : side === "R" ? 1 - LIVE.p : LIVE.p;
  // (2026-12-21) each tip also comes short, to read in a second: h (the order), b (one line why), v (% it adds to your
  // win chance, or null) and p (1 now, 2 soon, 3 when free)
  const pv = (x) => (x == null || x < 0.005 || t < 300 ? null : Math.round(x * 1000) / 10);
  if (me.dead) {
    const gp = buy ? goldPlan(d, me, buy.item) : null;
    tips.push({ t: `You're back in ${clock(me.respawn)}${gp ? `: buy ${gp.buy}` : ""}`, w: gp ? `${me.gold} gold ${gp.done ? "finishes" : "buys"} ${gp.buy}${gp.done ? "" : ` toward ${gp.item}`}.` : "Plan your next move while you wait.", s: 100,
                h: gp ? `Buy ${gp.buy}` : "You're dead: plan", b: `Back in ${clock(me.respawn)}${gp ? `, ${me.gold} gold` : ""}`, p: 1, i: gp?.buy });
  }
  const objs = objectives(g), wp = winPath(g, side), pc = (x) => `${Math.round(x * 100)}%`;
  const stat = (k) => {   // (2026-12-12) what taking it meant in solo queue games from this spot
    const row = wp?.plays.find(([x]) => x === k);
    return row ? `Teams in your spot that took it won ${pc(row[1])} (${pc(row[2])} if not).` : "";
  };
  for (const o of objs) {
    const v = OBJ_DELTA[o.k] ? playValue(g, side, OBJ_DELTA[o.k](g, side)) : null;
    if (o.in <= 0) {   // up now
      if (up >= 1 && fd.length && (o.k !== "baron" || up >= 2 || (pUs ?? 0.5) >= 0.6)) {
        const back = Math.min(...fd.map((p) => p.respawn));
        tips.push({ t: `Take ${o.name} now: ${fd.length} of theirs ${fd.length === 1 ? "is" : "are"} dead`, w: `${fd.map((p) => p.champ).slice(0, 3).join(", ")} back in ${clock(back)}.${val(o.k)} ${stat(o.k)}`.trim(), s: 90 + (v || 0) * 100,
                    h: `Take ${o.name}`, b: `${fd.length} dead, back in ${clock(back)}`, v: pv(v), p: 1 });
      } else if (["dragon", "grubs", "herald"].includes(o.k) && t < (o.until || 1e9)) {
        const ahead = (pUs ?? 0.5) >= 0.55, behind = (pUs ?? 0.5) <= 0.42;
        tips.push({ t: `${o.name} is up: ${behind ? "only contest it if your jungler is there first" : ahead ? "take it with your jungler" : "set vision and take it when your lanes are pushed"}`,
                    w: `${behind ? "Your team is behind: trade for the other side of the map instead of a losing fight." : stat(o.k) || "Pro teams that take it win more."}${val(o.k)}`, s: 50 + (v || 0) * 100,
                    h: `${behind ? "Skip" : ahead ? "Take" : "Set up"} ${o.name}`, b: behind ? "Trade the other side of the map" : ahead ? "It's up: go with your jungler" : "It's up: ward, push lanes, then take it", v: behind ? null : pv(v), p: 2 });
      } else if (o.k === "baron" || o.k === "elder") {
        tips.push({ t: `${o.name} is up: ${(pUs ?? 0.5) >= 0.55 ? "push waves, then force it with vision" : "keep vision on it; don't let them start it free"}`, w: `${stat(o.k) || "A big objective."}${val(o.k)}`, s: 55 + (v || 0) * 100,
                    h: `${(pUs ?? 0.5) >= 0.55 ? "Force" : "Guard"} ${o.name}`, b: (pUs ?? 0.5) >= 0.55 ? "It's up: push waves, ward, then go" : "It's up: ward it, don't give it free", v: pv(v), p: 2 });
      }
    } else if (o.in <= 75 && (!o.until || t < o.until)) {   // spawning soon: get ready
      const go = ROLE_GO[o.k]?.[role] || ROLE_GO[o.k]?.[""];
      if (go) tips.push({ t: `${o.name} in ${clock(o.in)}: ${go}`, w: `Be there first with your lanes pushed.${val(o.k)}`, s: 80 - o.in / 10 + (v || 0) * 100,
                          h: `${o.name} in ${clock(o.in)}`, b: go[0].toUpperCase() + go.slice(1), v: pv(v), p: 2 });
    }
  }
  if (wp) {   // (2026-12-12) the best route from here, by what solo queue teams in this spot did to win
    const live = new Set(objs.filter((x) => x.in <= 90 && (!x.until || t < x.until)).map((x) => x.k));   // (up, or up within 1:30)
    const fits = wp.plays.filter(([k]) => k === "fight" || live.has(k) && (k !== "baron" || t >= 1140));
    const best = fits.filter(([k]) => k !== "fight").sort((a, b) => (b[1] - b[2]) - (a[1] - a[2]))[0] || fits[0];
    if (best && t >= 900 && !tips.some((x) => x.t.includes(WP_NAME[best[0]]))) {
      const [k, did, oth, n] = best, nm = WP_NAME[k], lk = `${Math.abs(wp.lead).toFixed(1)}k`;
      const [t1, how] = k === "fight" ? [`${wp.bucket === "even" ? "Even game" : wp.lead > 0 ? `Ahead ${lk}` : `Behind ${lk}`}: the next teamfight decides it`, "Fight with numbers or vision, never into fog."]
        : wp.lead <= -1.5 ? [`Behind ${lk}: ${nm} is your way back`, k === "baron" ? "Ward it and wait for a pick; don't flip a coin on it." : "Play for it, not for kills."]
        : wp.lead >= 1.5 ? [`Ahead ${lk}: close it out with ${nm}`, "Don't chase into their jungle for kills."]
        : [`Even game: ${nm} decides it`, "Be there first with your waves pushed."];
      tips.push({ t: t1, w: `In ${n.toLocaleString("en-US")} solo games from ${wp.m} min like this, the team that got ${k === "fight" ? "it" : nm} won ${pc(did)} (${pc(oth)} if the other did). ${how}`.slice(0, 170),
                  s: 47 + Math.min(10, (did - oth) * 10),
                  h: k === "fight" ? "Win the next fight" : wp.lead <= -1.5 ? `Play for ${nm}` : wp.lead >= 1.5 ? `Close with ${nm}` : `Get ${nm} first`,
                  b: `Teams that did won ${pc(did)}, else ${pc(oth)}`, p: 3 });
    }
  }
  const o = g.obj || {};
  if (o.baron != null && t - o.baron < OBJ_T.baronBuff && o.baron_by) {
    const left = OBJ_T.baronBuff - (t - o.baron);
    tips.push(o.baron_by === side ? { t: `Baron buff for ${clock(left)}: group and push towers`, w: "Empowered minions take towers fast; push the lanes their team can't cover.", s: 85, h: "Push towers", b: `Your Baron: ${clock(left)} left`, p: 1 }
                                  : { t: `They have Baron for ${clock(left)}: stay near your towers`, w: "Clear their waves from range and don't fight in their jungle until it ends.", s: 85, h: "Stay back", b: `They have Baron: ${clock(left)} left`, p: 1 });
  }
  if (o.elder != null && t - o.elder < OBJ_T.elderBuff && o.elder_by) {
    const left = OBJ_T.elderBuff - (t - o.elder);
    tips.push(o.elder_by === side ? { t: `Elder for ${clock(left)}: force a fight now`, w: "Elder executes low-health enemies: fight as five.", s: 88, h: "Force a fight", b: `Your Elder: ${clock(left)} left`, p: 1 }
                                  : { t: `They have Elder for ${clock(left)}: don't fight, clear waves`, w: "Wait it out near your towers.", s: 88, h: "Don't fight", b: `They have Elder: ${clock(left)} left`, p: 1 });
  }
  for (const ih of o.inhibs || []) {
    if (ih.back <= t) continue;
    tips.push(ih.side !== side ? { t: `Their ${ih.lane} inhibitor is down for ${clock(ih.back - t)}`, w: "Super minions push that lane for you: take the other lanes or Baron.", s: 60, h: "Push other lanes", b: `Their ${ih.lane} inhibitor is down ${clock(ih.back - t)}`, p: 2 }
                               : { t: `Your ${ih.lane} inhibitor is down for ${clock(ih.back - t)}`, w: "Clear the super minions in that lane first.", s: 62, h: `Clear ${ih.lane} wave`, b: `Your inhibitor is down ${clock(ih.back - t)}`, p: 2 });
  }
  if (!me.dead && buy) {   // your gold
    const gp = goldPlan(d, me, buy.item);
    if (gp?.done && (d.recipes?.[gp.item]?.gold || 0) >= 1000) tips.push({ t: `Back and buy ${gp.item}`, w: `You have ${me.gold} gold: it finishes ${gp.item}. Back once your wave is pushed.`, s: 58,
      h: `Back: ${gp.item}`, b: "You have the gold: push, then recall", p: 2, i: gp.item });
    else if (gp && gp.cost >= 875) tips.push({ t: `${me.gold} gold: buy ${gp.buy} on your next back`, w: `It goes toward ${gp.item}.`, s: 40, h: `Next back: ${gp.buy}`, b: `Toward ${gp.item}`, p: 3, i: gp.buy });
  }
  if (t < 840 && !me.dead) {   // lane level spikes
    const opp = foes.find((p) => p.role && p.role === me.role);
    if (opp && me.level >= 6 && (opp.level || 0) < 6) tips.push({ t: `You have your ultimate and ${opp.champ} doesn't: look for an all-in`, w: `You're level ${me.level}, ${opp.champ} is ${opp.level}.`, s: 70, h: "Look for an all-in", b: `You have R, ${opp.champ} doesn't`, p: 1 });
    else if (opp && (opp.level || 0) >= 6 && me.level < 6) tips.push({ t: `${opp.champ} has their ultimate and you don't: play safe`, w: `${opp.champ} is level ${opp.level}, you're ${me.level}.`, s: 68, h: "Play safe", b: `${opp.champ} has R, you don't`, p: 1 });
  }
  if (pUs != null && t >= 900 && !tips.some((x) => x.s >= 55)) {
    tips.push(pUs >= 0.62 ? { t: "You're ahead: group and take objectives with vision", w: `${Math.round(pUs * 100)}% to win: don't give them free picks on side lanes.`, s: 30, h: "Group up", b: "You're ahead: objectives with vision", p: 3 }
                          : pUs <= 0.38 ? { t: "You're behind: farm safe and wait for their mistake", w: `${Math.round(pUs * 100)}% to win: ward your jungle and fight near your towers.`, s: 30, h: "Farm safe", b: "You're behind: wait for a mistake", p: 3 }
                          : { t: "Even game: push side waves before the next objective", w: "Then group for it with vision.", s: 25, h: "Push side waves", b: "Then group for the next objective", p: 3 });
  }
  return tips.sort((a, b) => b.s - a.s).slice(0, 3);
}
function helperItems(d, player, buy) {   // the build path's first 6 items with the ones you own, and the next shop target with why
  if (!window.acpClient?.show || !META) return;
  HI.build = null;
  if (d && player?.me) {   // (only your own champion: not a teammate's build you clicked to look at)
    const owned = new Set((player.items || []).map(String)), id = (n) => String(META.items[n]);
    const have = (n) => haveItem(n, d, owned);
    const alt = d.build?.alt_build;
    const bootsIds = d.boots_ids || [], swapBoots = buy && buy.item !== d.boots_item && bootsIds.includes(String(META.items[buy.item])) ? buy.item : null;
    const route = withBoots(alt && alt.keystone === player.runes?.[0] ? alt.items : d.buy_path || [], d)
      .map((n) => (swapBoots && n === d.boots_item ? swapBoots : n)).filter((n) => META.items[n]);   // (2.7: Mercury's Treads against magic damage)
    // (2.7) a reaction item you can't hold beside one of the path's (Lord Dominik's Regards and Mortal Reminder, both
    // built from Last Whisper) takes that item's place; else it goes in after the item it's bought after
    if (buy && META.items[buy.item] && !route.includes(buy.item) && !swapBoots) {
      const k = route.findIndex((n) => (d.more?.excl?.[n] || []).includes(id(buy.item)) && !have(n));
      if (k >= 0) route[k] = buy.item;
    }
    // the six slots: the path (an item you can't hold beside one you bought shows as the one you bought), then the
    // finished items you bought off the path, then late in the game what fills the rest (lateBuys)
    const byId = META._byId ||= Object.fromEntries(Object.entries(META.items).map(([n, i]) => [String(i), n]));
    const fin = new Set(d.more?.finished_ids || []);
    const mine = [...owned].filter((x) => fin.has(x) && byId[x]);
    const cap = player.bootsApart ? 7 : 6;   // (a bot laner's boots in the role-quest slot: six items besides them)
    const path = route.slice(0, cap).map((n) => {
      if (have(n)) return { id: id(n), name: n, have: true };
      const inst = mine.find((x) => (d.more?.excl?.[n] || []).includes(x));
      return inst ? { id: inst, name: byId[inst], have: true } : { id: id(n), name: n, have: false };
    });
    const shown = new Set(path.map((e) => e.id));
    for (const x of mine) if (path.length < cap && !shown.has(x) && !(d.boots_ids || []).includes(x)) { path.push({ id: x, name: byId[x], have: true }); shown.add(x); }
    if (path.length < cap && path.every((e) => e.have)) {
      for (const x of lateBuys(d, player, CL.game?.players || [], cap - path.length)) if (!shown.has(id(x.item))) path.push({ id: id(x.item), name: x.item, have: false });
    }
    const clash = (n) => path.some((e) => (d.more?.excl?.[n] || []).includes(e.id));   // (one Last Whisper item, one pair of boots)
    const also = reactNow(d, player, CL.game?.players || []).filter((x) => !path.some((e) => e.name === x.item) && !clash(x.item)).slice(0, 3)
      .map((x) => ({ id: id(x.item), name: x.item, why: x.why }));
    const tips = nextPlays(d, player, CL.game, buy).map((x) => ({ t: x.t, w: x.w, h: x.h, b: x.b, v: x.v ?? null, p: x.p, ...(x.i && META.items[x.i] ? { i: id(x.i) } : {}) }));   // (h, b, v, p: helper 3.0; older ones read t and w)
    HI.build = { v: VER, champ: d.champ, path,
                 next: buy && META.items[buy.item] ? { id: id(buy.item), name: buy.item, why: buy.why } : null,
                 start: helperStart(d.build, id, owned), spot: helperSpot(d.build),
                 runes: helperRunes(d.build, d.champ), skills: helperSkills(d.build), also, tips, gold: typeof player.gold === "number" ? player.gold : null,
                 boots: player.boots ? { has: player.boots.has, id: player.boots.id || "", say: bootsWords(player.boots) } : null };
  }
  helperSend();
}
// The items to start with, for the helper's window at the start of your game (2.3): the pros' usual start against
// your lane opponent's kind of lane when that differs, else the usual start (as the build section shows them), or
// without timeline games the first start the final inventories point to. [{id, name, n (how many), have}]
function helperStart(bd, id, owned) {
  const tl = bd?.timeline || null;   // (a standard build has the role's start here without a purchase order)
  const usual = tl?.start?.[0]?.items || bd?.start_like?.start?.[0]?.items || [];   // (start_like: no timeline games of its own)
  const vs = tl?.start_now?.items;
  const combo = vs?.length ? vs : usual.length ? usual : bd?.start?.length ? [[bd.start[0], 1]] : [];
  return combo.filter(([n]) => META.items[n]).slice(0, 4).map(([n, c]) => ({ id: id(n), name: n, n: c || 1, have: owned.has(id(n)) }));
}
// How pros on the champion start the game (helper 2.4; builds.py start_spot): a jungler's start camp and the camp
// after it, or where a laner spends level 1, with how often. {kind, top: [[label, share]], then, n, role} or null.
function helperSpot(bd) {
  const s = bd?.start_spot;
  if (!s?.top?.length) return null;
  return { kind: s.kind, top: s.top.slice(0, 3), then: s.then || null, n: s.n, role: !!s.role };
}
// Your own champion once it's locked in (helper 2.4): the pro rune page the board shows for it (against your lane
// opponent when there's a matchup page), with Data Dragon's pictures, and how pros on it start the game.
function helperMine() {
  const me = myBuildPicks().find((p) => p.me), d = MB.data, bd = d?.build;
  if (!me || !bd?.page || d.champ !== me.champ) return null;
  return helperRunes(bd, me.champ);
}
// The rune page (keystone, its tree's three, the second tree's two, the shards) and the pictures, for the helper:
// in champ select once you've locked in (2.4) and during your game (2.7)
function helperRunes(bd, champ) {
  if (!bd?.page || !META) return null;
  const mp = !bd.situation && !bd.counter_page && bd.vs_runes?.page ? bd.vs_runes : null, pg = mp ? mp.page : bd.page;   // (this game's page when there is one)
  const r = (n) => ({ name: n, icon: META.runes[n] || "" });
  return { champ, key: BY_NAME[champ]?.id || "", n: mp ? mp.n : bd.n, games: mp ? mp.page_games : null, vs: mp ? mp.opp : "",
           share: mp ? null : (pg.share ?? null), keystone: r(pg.keystone), prim: (pg.primary_runes || []).map(r),
           sec: (pg.secondary_runes || []).map(r), shards: pg.shards || [], spot: helperSpot(bd),
           std: bd.standard ? (bd.standard.like || bd.champion || "") : "" };   // (no pro games in this role: whose standard build it is)
}
// The skill order for the helper (2.7): the first 18 levels, the max order and the levels R is taken at
function helperSkills(bd) {
  const sk = bd?.skills;
  if (!sk?.seq || !sk.max?.length) return null;
  return { seq: sk.seq.slice(0, 18), max: sk.max.slice(0, 3), r: (sk.r_levels || []).slice(0, 3), borrowed: !!sk.note };
}
// Champ select in the helper's window (2.3): your team's win chance as the draft stands, and the top 5 picks with
// your team's chance with each (the same numbers as the board's cards and its "With X" line). On your team's pick
// they're the board's suggestions; while the other team picks or bans are on, the best picks for your role, with
// no chance yet (it depends on what's still to come). turn: me, teammate, enemy, ban or done (the draft is complete).
function helperDraft() {
  let draft = null;
  if (following() && RES && !S.loaded && ["B", "R"].includes(S.us)) {
    const side = S.us, r3 = (x) => Math.round(x * 1000) / 1000, ours = (x) => (side === "R" ? 1 - x : x);
    const nxt = RES.next;
    const now = RES.complete && RES.verdict ? RES.verdict.p_blue : RES.p_blue_now;
    const turn = !nxt ? "done" : nxt.action === "ban" ? "ban" : nxt.side === side ? (RES.solo_turn === "teammate" ? "teammate" : "me") : "enemy";
    const hv = CL.myHover;
    let picks = [];
    if (nxt?.action === "pick" && nxt.side === side) {
      picks = (RES.recs || []).slice(0, 5).map((r) => {
        const p = winAfter(r);
        const sy = synBest(r);
        return { name: r.champ, key: BY_NAME[r.champ]?.id || "", role: r.role || "", p: typeof p === "number" ? r3(p) : null, d: r3(winGain(r) / 100), hover: r.champ === hv,
                 syn: sy ? `+ ${sy[1]} ${sy[2]}` : "" };
      });
    } else if (nxt?.action === "ban" && RES.bans?.length) {   // (2.7) the best bans, re-ranked after each of your teammates' (theirs left to them)
      picks = RES.bans.slice(0, 5).map((b) => ({ name: b.champ, key: BY_NAME[b.champ]?.id || "", role: b.role || "", p: null, d: null, hover: b.champ === hv, ban: true,
                                                 syn: b.likely != null ? `${Math.round(b.likely * 100)}% likely their pick` : `threat ${b.rating.toFixed(1)}` }));
    } else if (nxt && RES.role_picks?.picks?.length) {
      picks = RES.role_picks.picks.slice(0, 5).map((r) => ({ name: r.champ, key: BY_NAME[r.champ]?.id || "", role: RES.role_picks.role || "", p: null, d: null, hover: r.champ === hv }));
    }
    draft = { v: VER, side, role: S.myRole || "", turn, now: typeof now === "number" ? r3(ours(now)) : null, picks, mine: helperMine(),
              mates: turn === "ban" ? (CL.matesBan || []).slice(0, 4) : [] };
  }
  const text = JSON.stringify(draft);
  if (text === JSON.stringify(HI.draft)) return;
  HI.draft = draft;
  helperSend();
}
// What moved the live chance: the biggest thing that changed in the score from a to b (Blue minus Red, as the
// game is read), told from your side ("you took a dragon", "they took 2 towers"; Blue/Red when your side isn't known),
// in players' short words so it fits the helper's small window.
const MOVES = [["elder", "Elder"], ["barons", "Baron"], ["soul", "Dragon Soul"], ["atakhan", "Atakhan"],
               ["inhibs", "an inhib", "inhibs"], ["dragons", "a dragon", "dragons"], ["herald", "the Herald"],
               ["towers", "a tower", "towers"], ["grubs", "a grub", "grubs"]];
function liveMove(a, b, side) {
  const us = side === "R" ? -1 : 1;
  const who = (d) => (!side ? (d > 0 ? "Blue" : "Red") : d * us > 0 ? "you" : "they");
  for (const [k, one, many] of MOVES) {
    let d = Math.round((b[k] || 0) - (a[k] || 0));
    if (k === "elder" || k === "soul") d = b[k] && b[k] !== a[k] ? Math.sign(b[k]) : 0;   // (who has it now: not when it runs out)
    if (!d) continue;
    const n = Math.abs(d);
    return `${who(d)} ${k === "soul" ? "got" : "took"} ${n > 1 && many ? `${n} ${many}` : one}`;
  }
  const k = Math.round((b.kills || 0) - (a.kills || 0));
  return k ? `${who(k)} got ${Math.abs(k) > 1 ? `${Math.abs(k)} kills` : "a kill"}` : "";
}
// Your team's live win chance in the helper's window (1.9): the chance the live card shows (Blue's, with your
// side), the draft's chance before the game, and the last swing: what moved it, by how much and when. What
// happens within 20 s of the last thing (a fight, then the dragon) counts as one swing. After a gap of more than
// 15 s of game time between two reads (the page asleep, say) nothing is named: too much else changed meanwhile.
const HL = { key: "", st: null, p: 0, t: 0, swing: null };
function helperLive(g) {
  if (!g || LIVE.p == null) {
    HL.key = "";
    if (HI.live) { HI.live = null; helperSend(); }
    return;
  }
  const side = ["B", "R"].includes(g.my_side) ? g.my_side : "";
  const key = [side, ...g.champs.B, ...g.champs.R].map((c) => c.champ || c).join(",");
  if (key !== HL.key || g.time < HL.t - 30) Object.assign(HL, { key, st: null, swing: null });   // (a new game)
  const p = side === "R" ? 1 - LIVE.p : LIVE.p;
  const gap = g.time - HL.t;
  if (HL.st && gap >= 0 && gap <= 15) {
    const now = liveMove(HL.st, g.state, side);
    let sw = HL.swing && !HL.swing.done && g.time - HL.swing.last <= 20 ? HL.swing : null;   // (still the same swing)
    if (now) {
      if (!sw) sw = HL.swing = { base: HL.st, p0: HL.p, at: g.time };
      sw.last = g.time;
      sw.what = liveMove(sw.base, g.state, side) || now;
    }
    if (sw) sw.d = p - sw.p0;
  } else if (HL.swing) HL.swing.done = true;   // (a gap: the last swing stays as it was)
  HL.st = { ...g.state };
  HL.p = p;
  HL.t = g.time;
  const r3 = (x) => Math.round(x * 1000) / 1000, sw = HL.swing;
  HI.live = { pb: r3(LIVE.p), side, t: Math.round(g.time), pre: RES?.verdict ? r3(RES.verdict.p_blue) : null,
              move: sw ? { d: r3(sw.d), what: sw.what, at: Math.round(sw.at) } : null };
  helperSend();
}
function updateBuildAdvice() {
  const d = MB.data, box = $("#mbAdvice");
  if (!d || !box) return;
  const game = S.follow && CL.game;
  const player = game?.players?.find(p => p.champ === d.champ && p.side === MB.side);
  let html = "";
  if (player) {
    const me = withSeenBoots(d, player, game.time);   // (boots bought stay bought, also in the role-quest slot)
    const players = game.players.map((p) => (p === player ? me : p));
    const live = liveTeam(d, me, players);   // (enemies gone tanky or onto life steal: this game's later items again)
    if (live !== MB.live) { MB.live = live; return renderMyBuild(); }
    const buy = liveBuy(d, me, players);
    const plays = me.me ? nextPlays(d, me, game, buy) : [];   // (2.7: what to do now, as the helper shows it; yours only)
    if (plays.length) html += `<h3>Next play</h3><ul class="plays">${plays.map((x) => `<li class="p${x.p}" title="${esc(`${x.t}. ${x.w}`)}"><em>${PLAY_WHEN[x.p]}</em><span><b>${x.i && META.items[x.i] ? `<img src="${itemImg(x.i)}" alt="">` : ""}${esc(x.h)}</b><small>${esc(x.b)}</small></span>${x.v ? `<i>+${x.v.toFixed(1)}%<small>win</small></i>` : ""}</li>`).join("")}</ul>`;
    if (buy) html += `<h3>Next shop target</h3><div class="buyrow">${itemTile(buy.item)}<p>${esc(buy.why)}</p></div>`;
    if (me.me && me.boots) html += `<div class="bootcheck${me.boots.has ? " on" : ""}"><span>${esc(bootsWords(me.boots))}</span><button type="button" data-boots="${me.boots.has ? "no" : "yes"}">${me.boots.has ? "I don't have them" : "I have them"}</button></div>`;
    html += `<h3>Runes equipped</h3><p>${player.runes?.length ? player.runes.map(esc).join(" · ") : "Waiting for rune details from League."}</p>`;
    helperItems(d, me, buy);
  } else if (!game && MB.live) {   // (the game is over: the build goes back to the draft's)
    MB.live = "";
    return renderMyBuild();
  } else if (!game && d.draft_rune) {
    html = `<h3>Draft keystone</h3><div class="rune key">${img(runeImg(d.draft_rune.name), "")}${esc(d.draft_rune.name)}</div><p>${esc(d.draft_rune.why)}</p>`;
  }
  if (!player) helperItems(null);
  const reference = $("#mbRuneReference");
  if (reference) reference.hidden = !!player;
  if (MB.advice !== html) { box.innerHTML = html; MB.advice = html; }
  if (!box.dataset.boots) {   // (once: the boots check's button)
    box.dataset.boots = "1";
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-boots]");
      if (!b) return;
      bootsFlip(b.dataset.boots);
      MB.advice = "";
      updateBuildAdvice();
    });
  }
}

function myBuildHTML(d) {
  if (d.error || !d.build) return `<p class="muted">${esc(d.error || `No pro games for this champion in this role yet.`)}</p>`;
  const bd = d.build;
  const lane = d.vs ? (d.lane ? ` · <b>${esc(d.lane.record)}</b> in pro games vs ${esc(d.vs)}` : ` · no pro games vs ${esc(d.vs)} yet`) : " · your lane opponent isn't picked yet";
  let h = `<div class="mb-title">${img(champImg(d.champ), d.champ)}<div>
      <div class="mb-name">${esc(d.champ)} <span>${ROLE_NAME[d.role] || ""}${d.vs ? ` vs ${esc(d.vs)}` : ""}</span></div>
      <div class="muted">${bd.standard ? "Standard build" : `${bd.n} pro games`}${lane}</div></div></div>${stdNote(bd)}`;
  const en = d.enemy;
  if (en) {
    const bits = [`${pct(1 - en.ap)} physical / ${pct(en.ap)} magic damage`];
    if (en.healers.length) bits.push(`healing: ${en.healers.map(esc).join(", ")}`);
    if (en.tanks.length) bits.push(`tanks: ${en.tanks.map(esc).join(", ")}`);
    h += `<p class="mb-enemy"><b>Enemy team${en.n < 5 ? ` (${en.n} of 5 picked)` : ""}:</b> ${bits.join(" · ")}</p>`;
    if (d.fits?.length) h += `<p class="mb-fit">Good buys this game: ${d.fits.map((f) => `<b>${esc(f.item)}</b> (they have ${esc(f.why)})`).join(", ")}</p>`;
  }
  const sit = d.carry ? null : d.situation, path = `<div class="items small">${(d.buy_path || []).map((n) => itemTile(n)).join('<span class="arrow">›</span>')}</div>`;
  const btn = carryButton();
  if (d.carry) {   // (2026-12-21) "I'm the carry": all damage from the core on
    const core = (d.buy_path || []).filter((n) => !(d.boots_ids || []).includes(String(META?.items?.[n])) && !d.carry.picks.some((x) => x.item === n));
    h += `<div class="mb-items"><h3>Your carry build</h3>${btn}</div>${path}
      <p class="muted">${core.length ? `${core.map(esc).join(" and ")} first, as usual, then` : "From the first item,"} what ${esc(d.carry.who)} buy when they deal most of their team's damage. It's greedier than the usual build: you hit harder and die faster, and it isn't proven to win more games.</p>
      <ul class="counters carry-why">${d.carry.picks.map((x) => `<li><b>${esc(x.item)}</b>: ${esc(x.why)}</li>`).join("")}</ul>`;
  } else if (sit) {   // (2026-12-15) this game's runes and later items: the pro games most like this one
    const core = (d.buy_path || []).filter((n) => !(d.boots_ids || []).includes(String(META?.items?.[n]))).slice(0, 2);
    const why = sit.late.filter((x) => x.why).map((x) => `<b>${esc(x.item)}</b>: ${esc(x.why)}`);
    h += `<div class="mb-items"><h3>This game's build</h3>${btn}</div>${path}
      <p class="muted">After ${core.map(esc).join(" and ")} (the usual first two items), the items${bd.situation && sit.page_changed ? " and the rune page" : ""} follow the pro games most like this one: ${sit.why.map(esc).join(", ")}.${why.length ? ` ${why.join("; ")}.` : ""}${!sit.items_changed && !sit.page_changed && !(d.counters || []).some((x) => x.added) ? " Pros built the same way in games like this." : ""}</p>`;
  } else if ((d.counters || []).some((x) => x.added) || btn) {
    h += `<div class="mb-items"><h3>This game's build</h3>${btn}</div>${path}`;
  }
  if (d.counters?.length) {   // (2026-12-15) the counters to this enemy team: items, boots, start, runes (counters.py)
    h += `<div class="mb-fit"><b>Counters this game:</b><ul class="counters">${d.counters.map((x) =>
      `<li${x.added ? "" : ' class="muted"'}>${esc(x.why)}</li>`).join("")}</ul></div>`;
  }
  const matchup = bd.situation || bd.counter_page ? null : bd.vs_runes;
  const page = matchup?.page ? runesHTML({page: matchup.page}) +
    `<p class="muted">This full page appeared in ${matchup.page_games} of ${matchup.n} sampled games against ${esc(matchup.opp)}.</p>` : runesHTML(bd);
  h += `<div class="mb-grid"><div><div id="mbRuneReference"><h3>${bd.situation || bd.counter_page ? "Rune page for this game" : matchup?.page ? "Matchup rune page" : "Reference rune page"}</h3>${page}</div>${spellsHTML(bd)}</div><div>${itemsHTML(bd)}${skillsHTML(bd.skills)}</div></div>`;
  return h;
}

/* every counter matchup between the two teams (web/matchups.js); your team on the left */
const MU = { open: true };
function matchHTML() {
  const mu = RES?.matchups;
  if (!mu || !window.ACPMatchups) return "";
  const lanes = mu.lanes.filter((l) => l.p != null).length;
  return `<h2>Every matchup</h2>
    <p class="muted">${lanes ? `${lanes} lane${lanes === 1 ? "" : "s"} set so far` : "No lane has both champions yet"}: who counters whom in ${soloMode() ? `${esc(rankName())} solo queue (the ranks next to it add evidence where ${esc(rankName())} has few games)` : "pro games (LCK, LPL, internationals, plus other regions' games where they add evidence)"}.</p>
    ${ACPMatchups.html(mu, { mine: S.us === "R" ? "R" : S.us === "B" ? "B" : null, img: champImg, gridOpen: MU.open })}`;
}
document.addEventListener("toggle", (e) => {   // remember whether the all-pairs grid is open
  if (e.target.matches?.("#matchCard .mu-all")) MU.open = e.target.open;
}, true);

/* A finished draft: the champion list folds away (Show champions brings it back) and the live game moves
   into the middle of the board, between the two teams, so the game itself is in view without scrolling. */
function placeLive() {
  const live = $("#liveCard"), center = document.querySelector(".center");
  if (!live || !center) return;
  const inBoard = !!RES?.complete;
  if (inBoard && live.parentElement !== center) $("#wbNote").after(live);
  else if (!inBoard && live.parentElement === center) $("#analysis").append(live);
}
function syncDone() {
  const done = !!RES?.complete;
  document.body.classList.toggle("draft-done", done);
  if (!done) document.body.classList.remove("show-grid");
  const b = $("#gridToggle");
  if (b) b.textContent = document.body.classList.contains("show-grid") ? "Hide champions" : "Show champions";
  placeLive();
}
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("#gridToggle")) return;
  document.body.classList.toggle("show-grid");
  syncDone();
});

function renderAnalysis() {
  $("#analysis").classList.toggle("complete", !!RES.complete);
  syncDone();
  if (S.loaded && !RES.complete) {   // loading screen: nothing to advise until all 10 are in
    for (const id of ["#whyCard", "#liveCard", "#planCard", "#buildCard", "#matchCard"]) $(id).innerHTML = "";
    return;
  }
  morph($("#matchCard"), matchHTML());
  morph($("#whyCard"), whyHTML());
  $("#liveCard").innerHTML = liveHTML();
  bindLive();
  if (RES.complete) {
    morph($("#planCard"), waysHTML());
    updateLivePlan();
    morph($("#buildCard"), teamBuildsHTML());
  } else if (RES.next?.action === "ban") {
    morph($("#planCard"), "");
    morph($("#buildCard"), "");
  } else {
    const title = RES.perspective === "enemy" ? `${SIDE[RES.plan_side]} win con` : "Win con";
    morph($("#planCard"), planHTML(RES.plan, title));
    morph($("#buildCard"), buildHTML(RES.build));
  }
}

init();
