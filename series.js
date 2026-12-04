"use strict";
/* The Series tab: a best-of-3 or best-of-5, in one of three drafts (DRAFT_TYPES): Fearless (a champion
   played in a game is out for both teams for the rest of the series), Soft Fearless (out only for the team
   that played it) or a normal draft each game. Bans always last one game. The board is the pro
   board with its own draft (Pro play keeps its own), a series bar on top (best of, score, each game,
   who won, sides, the series win chance) and a card with each player's champions still open.
   The engine ranks the picks for the whole series (acp/series.py): a pick also spends the champion for
   the later games, and the question is whose loss that is.
   Loaded before app.js; everything here runs only once app.js is in (its S, RES, refresh, ...). */

const BOARD_KEYS = ["blue", "red", "blueBans", "redBans", "fearless", "history", "game", "blueTeam", "redTeam", "us",
  "fpSide", "skipBans", "sideChosen", "replay", "asOf", "solo", "loaded", "clientKey", "roleSwap"];
const seriesMode = () => S.mode === "series";
const DRAFT_TYPES = {
  hard: { label: "Fearless", short: "Fearless", tip: "Fearless: a champion played in any game is out for both teams for the rest of the series (LCK, LPL and internationals since 2025)" },
  soft: { label: "Soft Fearless", short: "Soft", tip: "Soft Fearless: a team can't replay the champions it played itself; the other team still can" },
  none: { label: "Normal draft", short: "Normal", tip: "A normal draft each game: every champion comes back; the series keeps the score, sides and history" },
};
const otherSide = (s) => (s === "B" ? "R" : "B");

function seriesState() {
  if (!S.series || ![3, 5].includes(S.series.bo)) S.series = { bo: 3, games: [], aSide: "B", mode: "hard" };
  if (!DRAFT_TYPES[S.series.mode]) S.series.mode = "hard";
  return S.series;
}
// each tab keeps its own draft: Pro play and the Ranked Ladder share one ("main"), the Series tab has its own
function swapBoard(to, st) {   // (st: the state while app.js is still loading it)
  const T = st || S;
  const from = T.boardOf || "main";
  if (from === to) return false;
  T.boards = T.boards || {};
  T.boards[from] = JSON.parse(JSON.stringify(Object.fromEntries(BOARD_KEYS.map((k) => [k, T[k]]))));
  const next = T.boards[to] || (to === "series" ? {
    blue: [], red: [], blueBans: [], redBans: [], fearless: [], history: [], game: 1, blueTeam: T.blueTeam, redTeam: T.redTeam,
    us: T.us, fpSide: "", skipBans: false, sideChosen: false, replay: null, asOf: null, solo: false, loaded: false, clientKey: "", roleSwap: null,
  } : null);
  if (next) Object.assign(T, JSON.parse(JSON.stringify(next)));
  if (to === "series") Object.assign(T, { solo: false, loaded: false, replay: null, asOf: null });   // (pro games, one live series)
  T.boardOf = to;
  if (!st) { SWAP = null; CLEARED = null; }
  return true;
}

/* ------------------------------------------------------------ the score */
const seriesNeed = (sr = seriesState()) => Math.floor(sr.bo / 2) + 1;
function seriesScore(sr = seriesState()) {   // [team A's wins, team B's wins]
  const a = sr.games.filter((g) => g.winner === "A").length;
  return [a, sr.games.length - a];
}
const seriesOver = (sr = seriesState()) => Math.max(...seriesScore(sr)) >= seriesNeed(sr);
const teamSide = (t, sr = seriesState()) => (t === "A" ? sr.aSide : otherSide(sr.aSide));   // the side that team plays now
function teamName(t, sr = seriesState()) {
  const side = teamSide(t, sr);
  const name = side === "B" ? S.blueTeam : S.redTeam;
  if (name) return name;
  if (S.us) return side === S.us ? "You" : "Them";
  return t === "A" ? "Team 1" : "Team 2";
}
function seriesBody() {   // what the engine needs: the wins of the teams on each side now
  const sr = seriesState();
  const [a, b] = seriesScore(sr);
  return { bo: sr.bo, wins: sr.aSide === "B" ? { B: a, R: b } : { B: b, R: a } };
}
// P(team A wins the series) at this score: this game at pNow, the later ones at pLater
function seriesOdds(bo, a, b, pNow, pLater) {
  const need = Math.floor(bo / 2) + 1, memo = {};
  const f = (x, y, first) => {
    if (x >= need) return 1;
    if (y >= need) return 0;
    const k = `${x},${y},${first}`;
    if (!(k in memo)) { const p = first ? pNow : pLater; memo[k] = p * f(x + 1, y, false) + (1 - p) * f(x, y + 1, false); }
    return memo[k];
  };
  return f(a, b, true);
}
function boardBusy() { return S.blue.length + S.red.length + S.blueBans.length + S.redBans.length > 0; }
function lockedFromGames(sr = seriesState()) {
  return [...new Set(sr.games.flatMap((g) => [...g.blue, ...g.red].map((p) => p.champ)))];
}
function teamPlayed(t, sr = seriesState()) {   // the champions team "A" or "B" played in the games so far
  return [...new Set(sr.games.flatMap((g) => {
    const side = t === "A" ? g.aSide : otherSide(g.aSide);
    return (side === "B" ? g.blue : g.red).map((p) => p.champ);
  }))];
}
function seriesLockedFor(side, sr = seriesState()) {   // Soft Fearless: what the team on that side can't replay
  if (!seriesMode() || sr.mode !== "soft" || !side) return [];
  return teamPlayed(side === sr.aSide ? "A" : "B", sr);
}
function syncLocks(sr = seriesState()) {   // S.fearless: out for both teams (Fearless only)
  S.fearless = sr.mode === "hard" ? lockedFromGames(sr) : [];
}
function seriesPayload() {   // what /api/analyze gets on the Series tab
  const sr = seriesState();
  syncLocks(sr);
  const out = { series: { ...seriesBody(), mode: sr.mode }, fearless: S.fearless };
  if (sr.mode === "soft") out.locked = { B: seriesLockedFor("B", sr), R: seriesLockedFor("R", sr) };
  return out;
}

/* ------------------------------------------------------------ actions */
function seriesWin(side) {   // the team on `side` won this game: lock its 10 champions, on to the next game
  const sr = seriesState();
  if (seriesOver(sr)) return;
  if (S.blue.length < 5 || S.red.length < 5) return toast("Finish this game's draft first: all 10 picks");
  const winner = side === sr.aSide ? "A" : "B";
  const blue = S.blue.map((p) => ({ ...p })), red = S.red.map((p) => ({ ...p }));
  sr.games.push({ blue, red, blueBans: [...S.blueBans], redBans: [...S.redBans], aSide: sr.aSide, winner,
    names: { B: S.blueTeam || "", R: S.redTeam || "" }, us: S.us || "", fpSide: S.fpSide || "",
    p: RES?.verdict?.p_blue ?? null });
  const wName = teamName(winner, sr);
  syncLocks(sr);
  Object.assign(S, { blue: [], red: [], blueBans: [], redBans: [], history: [], game: sr.games.length + 1, replay: null, asOf: null });
  SWAP = null;
  CLEARED = null;
  const [a, b] = seriesScore(sr);
  if (seriesOver(sr)) {
    toast(`${wName} win${/^(You|Them)$/.test(wName) ? "" : "s"} the series ${Math.max(a, b)}-${Math.min(a, b)}`);
  } else {
    const loser = teamName(winner === "A" ? "B" : "A", sr);
    const out = sr.mode === "hard" ? ` ${S.fearless.length} champions are out for the series.`
      : sr.mode === "soft" ? " Each team's champions from that game are out for that team." : "";
    toast(`Game ${S.game}: ${loser === "You" ? "you choose" : loser === "Them" ? "they choose" : `${loser} chooses`} the side (Swap sides if it changes).${out}`);
  }
  refresh();
}
function seriesUndoGame() {   // take back the last result: its draft goes back on the board
  const sr = seriesState();
  const g = sr.games[sr.games.length - 1];
  if (!g) return;
  if (boardBusy() && !confirm(`Put Game ${sr.games.length}'s draft back on the board? The draft on the board now is replaced.`)) return;
  sr.games.pop();
  sr.aSide = g.aSide;
  Object.assign(S, {
    blue: g.blue.map((p) => ({ ...p })), red: g.red.map((p) => ({ ...p })), blueBans: [...g.blueBans], redBans: [...g.redBans],
    blueTeam: g.names.B, redTeam: g.names.R, us: g.us, fpSide: g.fpSide, game: sr.games.length + 1, sideChosen: true,
    history: [...g.blueBans.map(() => ({ t: "ban", side: "B" })), ...g.redBans.map(() => ({ t: "ban", side: "R" })),
      ...g.blue.map(() => ({ t: "pick", side: "B" })), ...g.red.map(() => ({ t: "pick", side: "R" }))],
  });
  syncLocks(sr);
  toast(`Game ${S.game}'s result taken back: its draft is on the board again`);
  refresh();
}
function seriesSwap() {   // the teams change sides (the loser of the last game chooses)
  const sr = seriesState();
  if (boardBusy()) return toast("Swap sides before this game's draft starts (Clear draft first)");
  sr.aSide = otherSide(sr.aSide);
  [S.blueTeam, S.redTeam] = [S.redTeam, S.blueTeam];
  if (S.us) S.us = otherSide(S.us);
  toast(`${teamName("A", sr)} on ${SIDE[sr.aSide]}, ${teamName("B", sr)} on ${SIDE[otherSide(sr.aSide)]}`);
  refresh();
}
function seriesNew() {
  const sr = seriesState();
  if ((sr.games.length || boardBusy()) && !seriesOver(sr) && !confirm("Start a new series? This one's games and the board are cleared.")) return;
  S.series = { bo: sr.bo, games: [], aSide: "B", mode: sr.mode };
  if (sr.aSide === "R") { [S.blueTeam, S.redTeam] = [S.redTeam, S.blueTeam]; if (S.us) S.us = otherSide(S.us); }   // (team 1 back on Blue)
  Object.assign(S, { blue: [], red: [], blueBans: [], redBans: [], history: [], fearless: [], game: 1, replay: null, asOf: null });
  SWAP = null;
  CLEARED = null;
  toast(`New best of ${S.series.bo}: every champion is open again`);
  refresh();
}
function seriesType(mode) {   // Fearless, Soft Fearless or a normal draft
  const sr = seriesState();
  if (!DRAFT_TYPES[mode] || mode === sr.mode) return;
  const was = sr.mode;
  sr.mode = mode;
  const clash = ["B", "R"].flatMap((side) => {   // this game's picks that the new rule would lock out
    const out = new Set(mode === "hard" ? lockedFromGames(sr) : seriesLockedFor(side, sr));
    return (side === "B" ? S.blue : S.red).map((p) => p.champ).filter((c) => out.has(c));
  });
  if (clash.length) {
    sr.mode = was;
    return toast(`${clash.join(", ")} would be locked out under ${DRAFT_TYPES[mode].label}: take ${clash.length === 1 ? "it" : "them"} off the board first`);
  }
  syncLocks(sr);
  renderMode();
  toast(`${DRAFT_TYPES[mode].tip}${sr.games.length ? ". The locked champions follow the new rule" : ""}`);
  refresh();
}
function seriesBo(bo) {
  const sr = seriesState();
  if (bo === sr.bo) return;
  const need = Math.floor(bo / 2) + 1;
  let a = 0, b = 0;   // (no team may have won a best of `bo` before the last game played)
  const past = sr.games.some((g, i) => { if (a >= need || b >= need) return true; g.winner === "A" ? a++ : b++; return false; });
  if (past || sr.games.length > bo) return toast(`This series has already gone past a best of ${bo}`);
  sr.bo = bo;
  refresh();
}

/* ------------------------------------------------------------ drawing */
function renderSeries() {
  const on = seriesMode();
  document.body.classList.toggle("mode-series", on);
  const bar = $("#seriesBar"), card = $("#seriesCard");
  const fl = $(".settings .fearless");   // (Pro play: only a replayed game from a Fearless series has locked champions)
  if (fl) fl.style.display = !on && S.fearless.length ? "" : "none";
  if (!on) { bar.hidden = true; bar.innerHTML = ""; card.innerHTML = ""; return; }
  bar.hidden = false;
  morph(bar, seriesBarHTML());
  morph(card, seriesCardHTML());
}
function seriesBarHTML() {
  const sr = seriesState();
  const [a, b] = seriesScore(sr), need = seriesNeed(sr), over = seriesOver(sr);
  const nA = teamName("A", sr), nB = teamName("B", sr);
  const sideA = sr.aSide, sideB = otherSide(sr.aSide);
  const done = RES && !RES.next && S.blue.length === 5 && S.red.length === 5;
  // the games: played (who won, the 10 champions), this one, and the ones that may still come
  const games = sr.games.map((g, i) => {
    const w = g.winner === "A" ? g.aSide : otherSide(g.aSide);
    const wn = (w === "B" ? g.names.B : g.names.R) || (g.winner === "A" ? "Team 1" : "Team 2");
    const icons = (arr) => arr.map((p) => img(champImg(p.champ), p.champ)).join("");
    const last = i === sr.games.length - 1;
    return `<li class="sg played won-${w}" title="${esc(`Game ${i + 1}: ${wn} won on ${SIDE[w]}. Blue: ${g.blue.map((p) => p.champ).join(", ")}. Red: ${g.red.map((p) => p.champ).join(", ")}`)}">
      <span class="sg-no">G${i + 1}</span><span class="sg-win">${esc(wn)}</span>
      <span class="sg-picks"><span class="sg-b">${icons(g.blue)}</span><span class="sg-r">${icons(g.red)}</span></span>
      ${last ? `<button type="button" class="sg-undo" data-series="undo" aria-label="Take back Game ${i + 1}'s result" title="Take back Game ${i + 1}'s result: its draft goes back on the board">${ICON.x}</button>` : ""}</li>`;
  });
  if (!over) {
    games.push(`<li class="sg now"><span class="sg-no">G${sr.games.length + 1}</span><span class="sg-win">now</span></li>`);
    for (let g = sr.games.length + 2; g <= sr.bo; g++) {   // the games still to come: certain while no team can have won before them
      const sure = Math.max(a, b) + (g - 1 - sr.games.length) < need;
      games.push(`<li class="sg later${sure ? " sure" : ""}"><span class="sg-no">G${g}</span><span class="sg-win">${sure ? "next" : "if needed"}</span></li>`);
    }
  }
  // the series win chance: this game from the board's meter, the later ones from the teams alone
  let odds = "";
  if (!over && RES) {
    const pBlue = RES.complete ? RES.verdict?.p_blue : RES.p_blue_now;
    const prior = RES.series?.p_prior_blue ?? 0.5;
    if (pBlue != null) {
      const pA = sideA === "B" ? pBlue : 1 - pBlue, priorA = sideA === "B" ? prior : 1 - prior;
      const sA = seriesOdds(sr.bo, a, b, pA, priorA);
      const pctA = Math.round(sA * 100);
      odds = `<div class="sb-odds" title="${esc(`The series win chance: this game from the win meter (${Math.round(pA * 100)}% for ${nA} as the draft stands), ${RES.series?.teams ? "the later games from the two teams' ratings" : "the later games at 50/50 (set both teams for their ratings)"}`)}">
        <span class="so-name side-${sideA}">${esc(nA)} <b>${pctA}%</b></span>
        <span class="so-bar"><i class="side-${sideA}" style="width:${pctA}%"></i><i class="side-${sideB}" style="width:${100 - pctA}%"></i></span>
        <span class="so-name side-${sideB}"><b>${100 - pctA}%</b> ${esc(nB)}</span><small>to win the series</small></div>`;
    }
  }
  let row2;
  if (over) {
    const w = a > b ? "A" : "B";
    row2 = `<div class="sb-result over"><span><b>${esc(teamName(w, sr))}</b> ${/^(You|Them)$/.test(teamName(w, sr)) ? "win" : "wins"} the series ${Math.max(a, b)}-${Math.min(a, b)}</span>
      <button type="button" class="gold" data-series="new">New series</button></div>`;
  } else if (done) {
    row2 = `<div class="sb-result"><span>Who won Game ${sr.games.length + 1}?</span>
      <button type="button" class="won side-B" data-series="win" data-side="B">${esc(S.blueTeam || (S.us ? (S.us === "B" ? "You" : "Them") : "Blue"))} won <small>Blue</small></button>
      <button type="button" class="won side-R" data-series="win" data-side="R">${esc(S.redTeam || (S.us ? (S.us === "R" ? "You" : "Them") : "Red"))} won <small>Red</small></button>
      <span class="muted">${{ hard: "its 10 champions are then out for the rest of the series", soft: "each team's 5 champions are then out for that team", none: "every champion comes back next game" }[sr.mode]}</span></div>`;
  } else if (sr.games.length && !boardBusy()) {
    const last = sr.games[sr.games.length - 1];
    const loser = teamName(last.winner === "A" ? "B" : "A", sr);
    row2 = `<div class="sb-result"><span class="muted">Game ${sr.games.length + 1}: ${esc(loser === "You" ? "you choose" : loser === "Them" ? "they choose" : `${loser} chooses`)} the side.</span>
      <span class="muted">${esc(nA)} on ${SIDE[sideA]}, ${esc(nB)} on ${SIDE[sideB]} now.</span></div>`;
  } else {
    const msg = sr.mode === "hard"
      ? (S.fearless.length ? `${S.fearless.length} champions are out for the rest of the series (both teams); bans come back each game.` : "Fearless: a champion played in any game is out for both teams for the rest of the series; bans last one game.")
      : sr.mode === "soft"
        ? (sr.games.length ? `Soft Fearless: ${esc(nA)} can't replay ${teamPlayed("A", sr).length} champions, ${esc(nB)} ${teamPlayed("B", sr).length}; the other team still can. Bans come back each game.` : "Soft Fearless: a team can't replay the champions it played itself; the other team still can. Bans last one game.")
        : "Normal draft: every champion comes back each game. The series keeps the score, the sides and each game's draft.";
    row2 = `<div class="sb-result"><span class="muted">${msg}</span></div>`;
  }
  return `<div class="sb-row">
    <div class="field"><span class="field-name">Best of</span><div class="seg mid sb-bo" role="group" aria-label="Best of">
      ${[3, 5].map((n) => `<button type="button" data-series="bo" data-bo="${n}" class="${sr.bo === n ? "on" : ""}" aria-pressed="${sr.bo === n}">${n}</button>`).join("")}</div></div>
    <div class="field"><span class="field-name">Draft</span><div class="seg mid sb-type" role="group" aria-label="Draft type">
      ${Object.entries(DRAFT_TYPES).map(([k, d]) => `<button type="button" data-series="type" data-type="${k}" class="${sr.mode === k ? "on" : ""}" aria-pressed="${sr.mode === k}" title="${esc(d.tip)}">${d.short}</button>`).join("")}</div></div>
    <div class="sb-score" title="First to ${need} wins">
      <span class="ss-team side-${sideA}">${esc(nA)}</span><b class="side-${sideA}">${a}</b><i>-</i><b class="side-${sideB}">${b}</b><span class="ss-team side-${sideB}">${esc(nB)}</span>
      <small>first to ${need}</small></div>
    <ol class="sb-games">${games.join("")}</ol>
    ${odds}
    <div class="sb-actions">
      <button type="button" data-series="swap" title="The teams change sides for this game (the loser of the last game chooses)">${ICON.swap}Swap sides</button>
      <button type="button" data-series="new" title="Start a new series: every champion open again">New series</button></div>
  </div>${row2}`;
}
function seriesCardHTML() {
  if (!RES) return "";
  const sr = seriesState(), info = RES.series;
  const usedIn = {};
  sr.games.forEach((g, i) => [...g.blue, ...g.red].forEach((p) => { usedIn[p.champ] = i + 1; }));
  const later = info ? info.max_later : sr.bo - sr.games.length - 1;
  const head = `<h2>Series · champions left</h2>`;
  let lead;
  if (seriesOver(sr)) lead = `<p class="muted">The series is over. New series opens every champion again.</p>`;
  else if (sr.mode === "none") lead = `<p class="muted"><b>Normal draft:</b> every champion comes back each game, so nothing is saved for later and the picks are this game's best. Pick <b>Fearless</b> or <b>Soft</b> in the series bar to plan across the games.</p>`;
  else if (later <= 0 || (info && info.p_more === 0)) lead = `<p class="muted"><b>A deciding game:</b> nothing is saved for later, so the picks are this game's best.</p>`;
  else if (sr.mode === "soft") lead = `<p class="muted"><b>Soft Fearless:</b> picks are ranked for the whole series: what a pick does now, minus what it costs your later games
    (${info ? `about ${info.later_games.toFixed(1)} more expected` : "the games left"}), since a team can't replay its own champions. Nothing is denied: they can still play what you take.
    <b class="sx-k spend">Spend</b> uses one of your own players' best.</p>`;
  else lead = `<p class="muted">Picks are ranked for the whole series: what a pick does now, plus what spending it means for the later games
    (${info ? `about ${info.later_games.toFixed(1)} more expected` : "the games left"}). <b class="sx-k deny">Deny</b> takes a champion their player is best on away for good;
    <b class="sx-k spend">Spend</b> uses one of your own players' best. A ban only holds a champion off for one game.</p>`;
  // this turn's picks and what they do to the later games
  let turn = "";
  const recs = (RES.recs || []).filter((r) => r.series?.note);
  if (RES.next?.action === "pick" && recs.length) {
    turn = `<h3>This pick and the later games</h3><ul class="sx-list">${recs.slice(0, 4).map((r) => `<li>${img(champImg(r.champ), r.champ)}<span><b>${esc(r.champ)}</b>
      <span class="sx-k ${r.series.kind}">${r.series.kind === "deny" ? "Deny" : "Spend"}</span> ${esc(r.series.note)}
      <span class="muted">(${signed(r.series.later)} pts later)</span></span></li>`).join("")}</ul>`;
  }
  const bans = (RES.bans || []).filter((b) => b.series?.note);
  if (RES.next?.action === "ban" && bans.length) {
    turn = `<h3>Ban or take it?</h3><ul class="sx-list">${bans.slice(0, 3).map((b) => `<li>${img(champImg(b.champ), b.champ)}<span><b>${esc(b.champ)}</b> ${esc(b.series.note)}</span></li>`).join("")}</ul>`;
  }
  const pools = info?.pools || {};
  let body;
  if (!info?.teams) {
    body = `<p class="muted">Set <b>Blue team</b> and <b>Red team</b> above to see each player's champions still open and what every pick ${sr.mode === "hard" ? "spends or denies" : "spends"} later in the series.${sr.mode === "hard"
      ? " Without the teams, both sides lose the same champions, so the picks are this game's best." : ""}</p>`;
    if (sr.mode === "soft") for (const s of ["B", "R"]) {
      const out = seriesLockedFor(s, sr);
      if (out.length) body += `<h3>${esc(SIDE[s])} can't replay (${out.length})</h3><div class="sx-out">${out.map((c) => `<span class="sx-c used" title="${esc(`${c}: played in Game ${usedIn[c] || "?"}`)}">${img(champImg(c), c)}<small>G${usedIn[c] || "?"}</small></span>`).join("")}</div>`;
    }
    if (S.fearless.length) body += `<h3>Out for the series (${S.fearless.length})</h3><div class="sx-out">${S.fearless.map((c) => `<span class="sx-c used" title="${esc(`${c}: played in Game ${usedIn[c] || "?"}`)}">${img(champImg(c), c)}<small>G${usedIn[c] || "?"}</small></span>`).join("")}</div>`;
  } else {
    const STATE = { used: sr.mode === "soft" ? "played earlier by this team: out for it" : "played earlier in the series: out", picked: "picked in this game", banned: "banned this game (back next game)", open: "still open" };
    body = `<div class="sx-teams">${["B", "R"].filter((s) => pools[s]).map((s) => `<div class="sx-team side-${s}">
      <h3>${esc(pools[s].team)} <span class="muted">${SIDE[s]}${S.us === s ? " · you" : ""}</span></h3>
      ${pools[s].players.map((p) => `<div class="sx-row"><span class="sx-role">${ROLE_NAME[p.role]}</span><span class="sx-name" title="${esc(`${p.player}: ${p.open} of their 5 most-played champions still open`)}">${esc(p.player)} <small>${p.open}/5</small></span>
        <span class="sx-champs">${p.champs.map((c) => `<span class="sx-c ${c.state}" title="${esc(`${c.c}: ${c.games} pro games, ${c.record} · ${c.state === "used" ? `played in Game ${usedIn[c.c] || "?"}: ${sr.mode === "soft" ? "out for this team" : "out for the series"}` : STATE[c.state]}`)}">${img(champImg(c.c), c.c)}${c.state === "used" ? `<small>G${usedIn[c.c] || "?"}</small>` : ""}</span>`).join("")}</span></div>`).join("")}
    </div>`).join("")}</div>
    <p class="muted sx-legend">Each player's most-played champions (recent games count more): <span class="sx-c open"><i></i></span> open, <span class="sx-c picked"><i></i></span> in this game, <span class="sx-c banned"><i></i></span> banned this game${sr.mode === "none" ? "" : `, <span class="sx-c used"><i></i></span> out for ${sr.mode === "soft" ? "that team" : "the series"}`}.</p>`;
  }
  return head + lead + turn + body;
}
// a pick's tag on its suggestion card (the full words are in the series card)
function seriesTag(r) {
  const x = r.series;
  if (!seriesMode() || !x?.note) return "";
  return `<span class="sx ${x.kind}" title="${esc(`Series: ${x.note} (${signed(x.later)} pts of win chance across the later games)`)}">${x.kind === "deny" ? "DENY" : "SPEND"}</span>`;
}
function seriesBanTag(b) {
  if (!seriesMode() || !b.series?.note) return "";
  return `<span class="sx deny" title="${esc(`Series: ${b.series.note}`)}">TAKE?</span>`;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-series]");
  if (!b || !seriesMode()) return;
  const what = b.dataset.series;
  if (what === "win") seriesWin(b.dataset.side);
  else if (what === "undo") seriesUndoGame();
  else if (what === "swap") seriesSwap();
  else if (what === "new") seriesNew();
  else if (what === "bo") seriesBo(Number(b.dataset.bo));
  else if (what === "type") seriesType(b.dataset.type);
});
