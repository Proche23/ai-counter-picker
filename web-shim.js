"use strict";
/* The in-browser version only (build_web.py puts it first on every page): the pages ask /api/...
   exactly as they ask the local site, and this answers right here in the browser instead of a server.
   The engine (the same Python as the local site, running in Pyodide) lives in a background worker
   (engine-worker.js); the champion list and the Lab report are plain files; settings stay in this
   browser. Following the League client, the tracker window and Riot look-ups need the PC. */
(() => {
  const realFetch = window.fetch.bind(window);
  const V = "0f1514e4d5";   // (build_web.py: this build's stamp, so a browser never mixes files from two builds)
  const BASE = new URL(".", document.currentScript?.src || location.href);   // where the site's files are
  const file = (p) => `${new URL(p, BASE).href}?v=${V}`;
  const STATIC = { "/api/meta": "data/meta.json", "/api/lab": "data/lab.json", "/api/lab_games": "data/lab_games.json" };
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
  document.documentElement.classList.add("web");
  window.ACP_BUILD = V;   // this copy's build, to compare with build-info.json's "stamp" (docs/installable-app.md)

  // ---- settings (theme, champion filter): this browser's own storage
  const PREFS = "acp-web-prefs";
  const prefs = () => { try { return JSON.parse(localStorage.getItem(PREFS) || "{}") || {}; } catch (e) { return {}; } };
  const savePrefs = (p) => { try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch (e) { /* private window */ } };

  // ---- the engine, in a worker (so the page never freezes while it thinks)
  let worker = null, ready = null, n = 0;
  const waiting = new Map(), state = { stage: "Starting the engine…", error: null, done: false };
  function boot() {
    if (ready) return ready;
    worker = new Worker(file("engine-worker.js"));
    ready = new Promise((resolve, reject) => {
      worker.onmessage = (e) => {
        const m = e.data || {};
        if (m.progress) { state.stage = m.progress; banner(); return; }
        if (m.ready) { state.done = true; banner(); resolve(); return; }
        if (m.fatal) { state.error = m.fatal; banner(); reject(new Error(m.fatal)); return; }
        const w = waiting.get(m.id);
        if (w) { waiting.delete(m.id); w(m.out); }
        if (m.crashed) restart("the engine crashed");   // (Pyodide itself broke: a fresh one answers from now on)
      };
      worker.onerror = (e) => {
        if (state.done) { e.preventDefault?.(); restart("the engine crashed"); return; }   // (after it started: nothing waits forever)
        state.error = e.message || "the engine didn't start"; banner(); reject(new Error(state.error));
      };
    });
    ready.catch(() => {});
    return ready;
  }
  // the worker's answer is webapi.handle's text, {"status": N, "body": ...}: the body is handed on as it is
  // (not parsed and written again here: the page reads it once), or parsed the old way if it looks different
  const HEAD = /^\{"status": (\d{3}), "body": /;
  function answer(out) {
    const m = HEAD.exec(out);
    if (m && out.endsWith("}")) return new Response(out.slice(m[0].length, -1), { status: Number(m[1]), headers: { "Content-Type": "application/json" } });
    const r = JSON.parse(out);
    return json(r.body, r.status);
  }
  // timeout: restart the engine if it never answers (by default after 3 minutes: Python stuck in a loop, or
  // the worker gone without a word, would otherwise leave the page waiting for good)
  async function engine(method, path, query, body, timeout = 180000) {
    try { await boot(); } catch (e) { return json({ error: `The engine couldn't start in this browser (${e.message}). Reload the page to try again.` }, 503); }
    const id = ++n;
    let timer = 0;
    const out = await new Promise((resolve) => {
      waiting.set(id, resolve);
      worker.postMessage({ id, method, path, query, body });
      if (timeout) timer = setTimeout(() => { if (waiting.has(id)) restart("the engine stopped answering"); }, timeout);
    });
    clearTimeout(timer);
    return answer(out);
  }
  function restart(why) {   // the engine crashed or got stuck: answer everything waiting on it, and start it again
    try { worker?.terminate(); } catch (e) { /* already gone */ }
    worker = null; ready = null;
    Object.assign(state, { stage: "Restarting the engine…", error: null, done: false });
    const gone = JSON.stringify({ status: 503, body: { error: `${why}; it's starting again` } });
    for (const w of waiting.values()) w(gone);
    waiting.clear();
    boot();
  }

  // ---- a small note while the engine warms up (the first visit downloads Python once, then it's cached)
  let el = null, shownAt = 0;
  function banner() {
    if (!document.body) { addEventListener("DOMContentLoaded", banner, { once: true }); return; }
    if (!el) {
      el = document.createElement("div");
      el.className = "engine-note";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
      shownAt = performance.now();
    }
    if (state.error) {
      el.className = "engine-note bad";
      el.innerHTML = "";
      el.append(Object.assign(document.createElement("b"), { textContent: "The engine couldn't start." }), ` ${state.error} `);
      const again = Object.assign(document.createElement("button"), { textContent: "Reload", type: "button" });
      again.onclick = () => location.reload();
      el.append(again);
      return;
    }
    if (state.done) {
      el.className = "engine-note done";
      el.textContent = "Engine ready";
      setTimeout(() => el && el.classList.add("gone"), performance.now() - shownAt < 1200 ? 300 : 1400);
      return;
    }
    el.className = "engine-note";
    el.innerHTML = '<i class="spin-inline" aria-hidden="true"></i>';
    el.append(state.stage, Object.assign(document.createElement("small"), { textContent: " first visit: about 15 MB, then it's cached" }));
  }

  // ---- your League client, through the League helper on this PC (league-helper.zip, a small read-only
  // program: a website can't see programs on your PC by itself). It's asked what the client shows, the
  // engine turns that into the board's state (the same Python as the PC version), and the page's live
  // request (/api/client) is answered like the PC version's: at once when something changed, else when it does.
  const HELPER = "http://127.0.0.1:8799";
  const HELPER_NEWEST = "3.0";   // (build_web.py: web/league-helper.ps1's version; an older helper still works, and the League window offers this one)
  // Nothing may stop the board following for good: every look at the helper and every read by the engine has
  // a time limit, a look that never ends is given up on, and a hidden page looks again as soon as it's shown.
  const ASK_MS = 8000, PARSE_MS = 20000, GRACE_MS = 12000;   // (a read by the engine takes well under a second)
  const CL = { v: 0, st: { status: "nohelper" }, last: "", waiters: [], started: false, first: null, timer: 0,
               running: null, gen: 0, startedAt: 0, okAt: 0 };
  function publish(st) {
    const text = JSON.stringify(st);
    if (text === CL.last) return;
    CL.last = text;
    CL.st = st;
    CL.v += 1;
    CL.waiters.splice(0).forEach((wake) => wake());
  }
  // (helper 2.2) the helper's window wears this site's theme: sent when it connects wearing another one
  // (it says which in every answer) and whenever a region is picked here. It keeps the last one itself.
  const TH = { id: "", at: 0 };
  function helperTheme() {   // the theme's colours, as the helper's window uses them (Hextech: the window's own)
    const T = window.ACPTheme;
    const t = T && T.THEMES.find((x) => x.id === T.current());
    if (!t) return null;
    if (t.id === "hextech") return { id: "hextech" };
    const c = t.c;
    const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, k) => `#${hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
    const at = (k) => mix(c.bg0, c.tone, k);   // (the same steps as theme.js: from the darkest background toward the region's tone)
    return { id: t.id, bg: c.bg0, top: at(0.42), chip: at(0.48), chipHot: at(0.8), edge: c.tone, text: c.white,
             dim: mix(c.white, c.bg0, 0.35), faint: mix(c.white, c.bg0, 0.63), gold: c.accent, goldDk: c.accentDk, teal: c.energy };
  }
  function sendTheme() {
    const st = CL.st;
    if (!(st.status === "on" || st.status === "off") || !st.helper || olderThan(st.helper, "2.2")) return;
    const th = helperTheme();
    if (!th || st.helperTheme === th.id) return;   // (it wears it already)
    if (TH.id === th.id && Date.now() - TH.at < 5000) return;   // (just sent: its next answer says so)
    TH.id = th.id; TH.at = Date.now();
    realFetch(`${HELPER}/theme?d=${encodeURIComponent(JSON.stringify(th))}`, { cache: "no-store" }).catch(() => { TH.id = ""; });
  }
  document.addEventListener("acp-theme", () => { TH.id = ""; sendTheme(); });
  // (helper 2.4) this page's music changed (on/off, the volume, it started playing): told to the helper, so the
  // site's pages open at its other addresses, and the helper window's slider, follow it. A slider being dragged
  // sends at most one every 150 ms, and the last one always.
  const MU = { helper: "", t: 0, last: 0, pending: null };
  function sendMusic() {
    const m = MU.pending;
    MU.pending = null;
    MU.last = Date.now();
    if (!m || !MU.helper || olderThan(MU.helper, "2.4")) return;
    realFetch(`${HELPER}/music?d=${encodeURIComponent(JSON.stringify(m))}`, { cache: "no-store" }).catch(() => {});
  }
  document.addEventListener("acp-music-out", (e) => {
    MU.pending = e.detail;
    clearTimeout(MU.t);
    MU.t = setTimeout(sendMusic, Math.max(0, 150 - (Date.now() - MU.last)));
  });
  // The pages that don't follow your client (the Lab, Players...) play the music too: they only ask the helper
  // about the music, every 2.5 s (6 s in a background tab; every 15 s while no helper answers).
  function musicLook() {
    if (CL.started || !window.ACPMusic) return;   // (the board: its look at the client brings the music too)
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000);
    realFetch(`${HELPER}/music`, { cache: "no-store", signal: stop.signal }).then((r) => (r.ok ? r.json() : null)).then((o) => {
      if (!o || !o.helper || olderThan(o.helper, "2.4")) return 15000;
      MU.helper = o.helper;
      window.ACPMusic.remote(o.music);
      return document.hidden ? 6000 : 2500;
    }).catch(() => 15000).then((next) => { clearTimeout(t); setTimeout(musicLook, next); });
  }
  setTimeout(musicLook, 4000);
  async function askHelper() {   // what the client shows right now, through the helper
    const quiet = prefs().quietInGame === true ? 1 : 0;   // (the live score in game, unless "Quiet during games" is on)
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), ASK_MS);
    try {
      const r = await realFetch(`${HELPER}/state?quiet=${quiet}`, { cache: "no-store", signal: stop.signal });
      if (!r.ok) throw new Error(`the helper answered ${r.status}`);
      const raw = await r.json();
      if (!raw || typeof raw !== "object") throw new Error("the helper's answer was empty");
      return raw;
    } finally {
      clearTimeout(t);
    }
  }
  async function look() {   // -> [the board's state (null: keep the last one), ms until the next look]
    let raw;
    try {
      raw = await askHelper();
    } catch (e) {   // not running, too slow, or this browser won't let the page reach it
      // a slow answer while connected (the helper busy for a moment) keeps what the board shows and looks
      // again soon; but no answer at all (a network error: nothing listens there, the helper was closed)
      // says "not connected" at once
      const gone = e instanceof TypeError;
      if (!gone && CL.st.status === "on" && Date.now() - CL.okAt < GRACE_MS) return [null, 1000];
      // no helper: looked for every 3 s for the first half minute, then every 10 s (each miss is a failed
      // request in the browser's console); coming back to the page, or the League button, looks at once
      CL.misses = (CL.misses || 0) + 1;
      return [{ status: "nohelper" }, CL.misses < 10 ? 3000 : 10000];
    }
    CL.okAt = Date.now();
    CL.misses = 0;
    MU.helper = raw.helper;
    if (!olderThan(raw.helper, "2.4")) window.ACPMusic?.remote?.(raw.music);   // (2.4: the music, as every page of the site has it)
    if (!raw.client) return [{ status: "off", helper: raw.helper, helperTheme: raw.theme }, 3000];
    let st;
    try {
      const res = await engine("POST", "/api/client-parse", "", JSON.stringify(raw), PARSE_MS);
      st = await res.json();
      if (!res.ok) throw new Error(st.error || `error ${res.status}`);
    } catch (e) {
      return [{ status: "error", error: `couldn't read what the client shows (${e.message})`, helper: raw.helper }, 3000];
    }
    st.helper = raw.helper;
    st.helperTheme = raw.theme;
    if (raw.boots && typeof raw.boots === "object") st.bootsCmd = { n: Number(raw.boots.n) || 0, to: raw.boots.to === "yes" || raw.boots.to === "no" ? raw.boots.to : "" };   // (helper 2.8: a click on its boots check)
    const ph = st.phase;
    if (ph === "Matchmaking" && CL.st.phase === "Matchmaking" && CL.st.queue_since) st.queue_since = CL.st.queue_since;   // (a steady queue timer)
    return [st, st.paused ? 5000 : ph === "ChampSelect" ? 400 : (ph === "Matchmaking" || ph === "ReadyCheck") ? 700
      : ["GameStart", "InProgress", "Reconnect"].includes(ph) ? 2000 : 1500];
  }
  function pollHelper() {   // look now (one look at a time), then again in a moment, for as long as the page is open
    if (CL.running) return CL.running;
    clearTimeout(CL.timer);
    const gen = ++CL.gen;
    CL.startedAt = Date.now();
    CL.running = (async () => {
      let st = null, next = 3000;
      try {
        [st, next] = await look();
      } catch (e) {
        st = { status: "error", error: `couldn't follow the client (${(e && e.message) || e})` };
      }
      if (gen !== CL.gen) return;   // (given up on: a newer look has taken over)
      CL.running = null;
      if (st) publish(st);
      sendTheme();
      CL.timer = setTimeout(pollHelper, document.visibilityState === "hidden" && CL.st.status !== "on" ? 6000 : next);
    })();
    return CL.running;
  }
  setInterval(() => {   // the safety net: a look that never ended, or no look for a while, starts a fresh one
    if (!CL.started) return;
    const age = Date.now() - CL.startedAt;
    if (CL.running ? age > ASK_MS + PARSE_MS + 5000 : age > 20000) { CL.running = null; CL.gen += 1; pollHelper(); }
  }, 5000);
  const lookSoon = () => { if (CL.started && !CL.running) pollHelper(); };   // (back on the page: fresh at once)
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") lookSoon(); });
  addEventListener("focus", lookSoon);
  addEventListener("pageshow", lookSoon);
  function startClient() {
    if (!CL.started) { CL.started = true; CL.first = pollHelper(); }
    return CL.first;
  }
  window.acpClient = {   // for the League button: look again now (after starting the helper)
    retry: () => { CL.started = true; return pollHelper(); },
    state: () => CL.st,
    helperUrl: file("league-helper.zip"),
    helperNewest: HELPER_NEWEST,
    // your build for the helper's small window during your game (helper 1.8 and later: an older one isn't sent it)
    show: (data) => {
      if (CL.st.status !== "on" || olderThan(CL.st.helper, "1.8")) return;
      realFetch(`${HELPER}/show?d=${data ? encodeURIComponent(JSON.stringify(data)) : ""}`, { cache: "no-store" }).catch(() => {});
    },
  };

  // ---- My Stats: your recent games from the League client (through the helper), worked out by the engine
  // here. Your last look-up stays in this browser, so the tab still shows it while League is closed.
  const MS_NEED = "1.6";   // (the first helper that can read the match history)
  const MS_KEY = "acp-mystats-v1";
  const MS = { queues: new Map(), chain: Promise.resolve() };
  const QUEUE_IDS = { ranked: [420], flex: [440], draft: [400], all: [400, 420, 430, 440, 480, 490, 700] };
  const msSaved = () => { try { return JSON.parse(localStorage.getItem(MS_KEY) || "null"); } catch (e) { return null; } };
  const msSave = (s) => { try { localStorage.setItem(MS_KEY, JSON.stringify(s)); } catch (e) { /* full, or a private window */ } };
  const olderThan = (a, b) => {
    const x = String(a || "0").split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
    return false;
  };
  async function helperGet(path, ms = 20000) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
    try {
      const r = await realFetch(`${HELPER}${path}`, { cache: "no-store", signal: stop.signal });
      if (!r.ok) throw new Error(`the helper answered ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }
  function trimTimeline(tl) {   // what My Stats reads from a game's timeline (the same cut as leagueclient.trim_timeline)
    if (!tl || !Array.isArray(tl.frames)) return null;
    const KEEP = ["totalGold", "xp", "minionsKilled", "jungleMinionsKilled", "level"];
    return { frames: tl.frames.map((fr, i) => {
      const pf = {};
      if (i <= 16) {
        for (const [pid, f] of Object.entries(fr?.participantFrames || {})) {
          const o = {};
          KEEP.forEach((k) => { if (f?.[k] != null) o[k] = f[k]; });
          pf[pid] = o;
        }
      }
      const events = (fr?.events || []).filter((e) => e?.type === "CHAMPION_KILL").map((e) => ({ type: e.type, timestamp: e.timestamp,
        killerId: e.killerId, victimId: e.victimId, assistingParticipantIds: e.assistingParticipantIds }));
      return { timestamp: fr?.timestamp, participantFrames: pf, events };
    }) };
  }
  async function readClient(queue, count) {   // what the client shows about your games -> the engine's raw input
    const fail = (status, body) => Object.assign(new Error(body.error), { status, body });
    let ping;
    try { ping = await helperGet("/ping", 4000); } catch (e) {
      throw fail(409, { error: "Start the League helper (the League button at the top), open League, then press Refresh: "
        + "the website reads your games through it.", no_helper: true });
    }
    if (olderThan(ping.helper, MS_NEED)) {
      throw fail(409, { error: `Your League helper is version ${ping.helper}; My Stats needs ${MS_NEED} or newer. Get the new one with the `
        + "League button at the top (the same steps as before), then Refresh.", old_helper: true });
    }
    const me = await helperGet("/me");
    if (!me.client || !me.data?.puuid) {
      throw fail(409, { error: "The League helper is running, but League isn't open (or not signed in yet): open it, then Refresh.", no_client: true });
    }
    const ranked = await helperGet("/ranked").catch(() => null);
    const want = QUEUE_IDS[queue] || QUEUE_IDS.ranked;
    const hist = new Map();
    for (let page = 0, beg = 0; page < 5; page++) {
      const h = await helperGet(`/history?beg=${beg}&end=${beg + 19}`);
      const chunk = h?.data?.games?.games || [];
      const before = hist.size;
      for (const g of chunk) hist.set(g.gameId, g);
      if (hist.size === before || [...hist.values()].filter((g) => want.includes(Number(g.queueId))).length >= count) break;
      beg += chunk.length;
    }
    const mine = [...hist.values()].filter((g) => want.includes(Number(g.queueId))).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0)).slice(0, count);
    const games = {}, timelines = {};
    for (const g of mine) {   // (one at a time: the helper answers one thing at a time, and the board still needs it too)
      const id = String(g.gameId);
      if (!/^\d+$/.test(id)) continue;
      const full = await helperGet(`/game/${id}`).catch(() => null);
      if (full?.data) games[id] = full.data;
      const tl = await helperGet(`/timeline/${id}`).catch(() => null);
      const t = trimTimeline(tl?.data);
      if (t) timelines[id] = t;
    }
    return { me: me.data, ranked: ranked?.data || null, history: mine, games, timelines };
  }
  async function myStats(params) {
    const queue = QUEUE_IDS[params.get("queue")] ? params.get("queue") : "ranked";
    const count = Math.max(5, Math.min(Number(params.get("count")) || 20, 50));
    const role = params.get("role") || "";
    const fresh = params.get("fresh") === "1";
    const cached = MS.queues.get(queue);
    const saved = cached ? null : msSaved();
    let st = cached?.state || (saved?.queue === queue ? saved : null);
    let stale = false, why = "";
    if (!(cached && st.count >= count && !fresh && Date.now() - cached.at < 300000)) {
      try {
        const raw = await readClient(queue, count);
        const res = await engine("POST", "/api/mystats-parse", "", JSON.stringify({ raw, queue, count, fetched: new Date().toISOString() }), 120000);
        const body = await res.json();
        if (!res.ok) {
          if (body.empty) { MS.queues.delete(queue); return json(body, 404); }
          throw Object.assign(new Error(body.error || `error ${res.status}`), { status: res.status, body });
        }
        st = body;
        MS.queues.set(queue, { state: st, at: Date.now() });
        msSave(st);
      } catch (e) {
        const body = e.body || { error: `Couldn't read your games through the League helper (${e.message || e}): is it still running?`, no_helper: true };
        if (!st) return json(body, e.status || 409);
        stale = true;   // (League or the helper is closed: the last games read, marked as such, and why)
        why = body.no_helper ? "The League helper isn't running (or this browser can't reach it)." : body.error || "";
      }
    }
    return engine("POST", "/api/mystats-compare", "", JSON.stringify({ state: st, role, count, stale, why }), 60000);
  }

  // ---- after a game: one game from your match history and its whole timeline (through the helper), turned into
  // the game's graph by the engine here (acp/aftergame.py). id: the game, or "latest" (the newest game started
  // after `since`, ms). A game's timeline doesn't change, so the answer is kept for this visit.
  const AG = new Map();
  const AG_EVENTS = { CHAMPION_KILL: ["killerId", "victimId", "assistingParticipantIds", "position"],
    ELITE_MONSTER_KILL: ["killerId", "killerTeamId", "monsterType", "monsterSubType"],
    BUILDING_KILL: ["teamId", "buildingType", "towerType", "laneType", "killerId"], TURRET_PLATE_DESTROYED: ["teamId", "laneType"],
    DRAGON_SOUL_GIVEN: ["teamId", "name"], CHAMPION_SPECIAL_KILL: ["killType", "killerId"], GAME_END: ["winningTeam"],
    ITEM_PURCHASED: ["participantId", "itemId"], ITEM_UNDO: ["participantId", "beforeId", "afterId"] };
  function trimWholeTimeline(tl) {   // (the same cut as aftergame.trim_timeline: every minute, the events the graph reads)
    if (!tl || !Array.isArray(tl.frames)) return null;
    const KEEP = ["totalGold", "xp", "minionsKilled", "jungleMinionsKilled", "level"];
    return { frames: tl.frames.map((fr) => {
      const pf = {};
      for (const [pid, f] of Object.entries(fr?.participantFrames || {})) {
        const o = {};
        KEEP.forEach((k) => { if (f?.[k] != null) o[k] = f[k]; });
        pf[pid] = o;
      }
      const events = (fr?.events || []).filter((e) => AG_EVENTS[e?.type]).map((e) => {
        const o = { type: e.type, timestamp: e.timestamp };
        AG_EVENTS[e.type].forEach((k) => { if (e[k] != null) o[k] = e[k]; });
        return o;
      });
      return { timestamp: fr?.timestamp, participantFrames: pf, events };
    }) };
  }
  async function afterGame(params) {
    let id = String(params.get("id") || "latest").replace("client-", "");
    if (id !== "latest" && !/^\d{1,15}$/.test(id)) return json({ error: "no such game" }, 400);
    if (AG.has(id)) return json(AG.get(id));
    let ping;
    try { ping = await helperGet("/ping", 4000); } catch (e) {
      return json({ error: "Start the League helper (the League button at the top) and open League: the graph reads the game through it.", no_helper: true }, 409);
    }
    if (olderThan(ping.helper, MS_NEED)) {
      return json({ error: `Your League helper is version ${ping.helper}; the game graph needs ${MS_NEED} or newer. Get the new one with the League button at the top.`, old_helper: true }, 409);
    }
    try {
      const me = await helperGet("/me");
      if (!me.client || !me.data?.puuid) return json({ error: "Open League (and sign in): the graph reads the game from its match history.", no_client: true }, 409);
      if (id === "latest") {
        const since = Number(params.get("since")) || 0;
        const h = await helperGet("/history?beg=0&end=4");
        const rift = (QUEUE_IDS.all || []);
        const g = (h?.data?.games?.games || []).filter((x) => rift.includes(Number(x.queueId)) && (x.gameCreation || 0) >= since)
          .sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0))[0];
        if (!g) return json({ error: "League hasn't put that game in your match history yet: try again in a minute.", not_yet: true }, 404);
        id = String(g.gameId);
        if (AG.has(id)) return json(AG.get(id));
      }
      const game = await helperGet(`/game/${id}`);
      const tl = await helperGet(`/timeline/${id}`, 30000).catch(() => null);
      const res = await engine("POST", "/api/aftergame-parse", "", JSON.stringify({ raw: { me: me.data, game: game?.data, timeline: trimWholeTimeline(tl?.data) } }), 60000);
      const body = await res.json();
      if (res.ok) AG.set(id, body);
      return json(body, res.status);
    } catch (e) {
      return json({ error: `Couldn't read that game through the League helper (${e.message || e}): is it still running?`, no_helper: true }, 409);
    }
  }

  // ---- the Ranked Ladder: LoLalytics' ranked statistics at your rank. A website can't read another site, so
  // the League helper on this PC (2.0 and later) reads each page it needs from LoLalytics (a lane's tier list, a
  // champion's counters) at LoLalytics' pace: one at a time, 2.5 s apart, at most 150 an hour, nothing for 15
  // minutes after a refusal or a check page. The engine lists the pages an answer needs ("want"); they're read
  // here one at a time and handed to it. What's read stays in this browser (IndexedDB: LoLalytics' data is never
  // on the website): tier lists for 12 hours, counters for 3 days, then read again (the old copy shows meanwhile).
  const LD_NEED = "2.0";   // (the first helper that reads LoLalytics)
  const LD_KEEP_S = 14 * 86400;   // (a page older than this is dropped from this browser)
  const LD = { queue: [], queued: new Set(), busy: null, pump: null, helper: "none", version: null, checkedAt: 0,
               pausedUntil: 0, why: null, loadedFor: null, loading: null };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let idbOpen = null;
  function idb() {
    if (!idbOpen) {
      idbOpen = new Promise((resolve, reject) => {
        const rq = indexedDB.open("acp-ladder", 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore("pages");
        rq.onsuccess = () => resolve(rq.result);
        rq.onerror = () => reject(rq.error);
        rq.onblocked = () => reject(new Error("blocked"));
      });
      idbOpen.catch(() => { idbOpen = null; });
    }
    return idbOpen;
  }
  async function idbAll() {   // every page kept here, {key: {at, data}} (and the old ones dropped)
    const db = await idb();
    return new Promise((resolve, reject) => {
      const out = {}, tx = db.transaction("pages", "readwrite"), cut = Date.now() / 1000 - LD_KEEP_S;
      tx.objectStore("pages").openCursor().onsuccess = (e) => {
        const c = e.target.result;
        if (!c) return;
        if (c.value && c.value.at > cut) out[c.key] = c.value; else c.delete();
        c.continue();
      };
      tx.oncomplete = () => resolve(out);
      tx.onerror = () => reject(tx.error);
    });
  }
  async function idbPut(key, rec) {
    const db = await idb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("pages", "readwrite");
      tx.objectStore("pages").put(rec, key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  function ladderReady() {   // the pages kept in this browser, in the engine (once each time it starts)
    if (LD.loadedFor && LD.loadedFor === worker) return Promise.resolve();
    if (!LD.loading) {
      LD.loading = (async () => {
        await boot();
        const w = worker;
        let records = {};
        try { records = await idbAll(); } catch (e) { /* (no storage: a private window, so pages are read each visit) */ }
        const res = await engine("POST", "/api/ladder-load", "", JSON.stringify({ records }), 60000);
        if (res.ok && w === worker) LD.loadedFor = w;
      })().catch(() => {}).finally(() => { LD.loading = null; });
    }
    return LD.loading;
  }
  async function ladderHelper() {   // is the helper running, and new enough? (asked again after a while)
    if (Date.now() - LD.checkedAt < (LD.helper === "ok" ? 60000 : 2500)) return;
    LD.checkedAt = Date.now();
    try {
      const p = await helperGet("/ping", 3000);
      LD.version = p.helper || null;
      LD.helper = olderThan(p.helper, LD_NEED) ? "old" : "ok";
    } catch (e) { LD.helper = "none"; }
  }
  const ladderIO = () => {   // what the engine is told about the reading
    const paused = Math.max(0, Math.round((LD.pausedUntil - Date.now()) / 1000));
    return { helper: LD.helper, version: LD.version, need: LD_NEED, busy: LD.busy, queued: [...LD.queued], paused_s: paused,
             error: LD.helper === "ok" ? LD.why : null };
  };
  function ladderAsk(url) {   // a LoLalytics address the engine wants -> the helper's question (these two kinds only)
    if (/^opgg:(meta|duo\?)/.test(url)) {   // (2026-12-14) OP.GG's teammate pairs and lane list: helper 2.9 and later
      if (LD.helper !== "ok" || olderThan(LD.version, "2.9")) return null;
      const [kind, q] = url.slice(5).split("?");
      return { path: "/opgg", q: new URLSearchParams({ kind, ...Object.fromEntries(new URLSearchParams(q || "")) }) };
    }
    let u;
    try { u = new URL(url); } catch (e) { return null; }
    if (u.origin !== "https://lolalytics.com") return null;
    const q = u.searchParams, lane = q.get("lane") || "", tier = q.get("tier") || "";
    if (u.pathname === "/lol/tierlist/") return { path: "/lolalytics", q: new URLSearchParams({ kind: "tier", lane, tier }) };
    const m = u.pathname.match(/^\/lol\/([a-z0-9]+)\/counters\/$/);
    return m ? { path: "/lolalytics", q: new URLSearchParams({ kind: "counters", champ: m[1], lane, vslane: q.get("vslane") || "", tier }) } : null;
  }
  async function ladderRead(w) {   // one page through the helper -> {text} | {missing: true} | null (not now)
    const ask = ladderAsk(w.url);
    if (!ask) return null;
    for (let i = 0; i < 120; i++) {   // (a page takes a second or two: the helper says when to ask again)
      let r, o = {};
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
      try {
        r = await realFetch(`${HELPER}${ask.path}?${ask.q}`, { cache: "no-store", signal: stop.signal });
        if (r.status === 200) { const text = await r.text(); LD.why = null; return { text }; }
        o = await r.json().catch(() => ({}));
      } catch (e) {   // (the helper went away: the next answer looks for it again)
        LD.helper = "none";
        LD.checkedAt = 0;
        return null;
      } finally {
        clearTimeout(t);
      }
      if (r.status === 202) { await sleep(Math.max(300, Math.min(5000, Number(o.wait_ms) || 1000))); continue; }
      if (r.status === 404) return { missing: true };
      if (r.status === 429) {   // (LoLalytics asked to wait, or this hour's pages are used up)
        LD.pausedUntil = Date.now() + Math.max(5, Number(o.wait_s) || 900) * 1000;
        LD.why = o.why || "LoLalytics asked to wait";
        return null;
      }
      LD.why = o.error || `the League helper answered ${r.status}`;
      return null;
    }
    return null;
  }
  async function ladderPump() {   // read what's waiting, one page at a time, for as long as the helper can
    while (LD.queue.length && LD.helper === "ok" && Date.now() >= LD.pausedUntil) {
      const w = LD.queue.shift();
      LD.queued.delete(w.key);
      LD.busy = w.key;
      try {
        const got = await ladderRead(w);
        if (got) {
          const res = await engine("POST", "/api/ladder-put", "", JSON.stringify({ key: w.key, ...got }), 60000);
          const out = await res.json();
          if (res.ok && out.rec) idbPut(w.key, out.rec).catch(() => {});
        }
      } catch (e) {
        LD.why = `couldn't read a page through the League helper (${(e && e.message) || e})`;
      } finally {
        LD.busy = null;
      }
    }
  }
  async function ladderAnalyze(body) {   // the board's answer on the Ranked Ladder: from the pages here, and what it still needs
    await Promise.all([ladderReady(), ladderHelper()]);
    body.ladder_io = ladderIO();
    const res = await engine("POST", "/api/analyze", "", JSON.stringify(body));
    if (!res.ok) return res;
    const out = await res.json();
    const L = out.ladder;
    if (L) {
      const want = Array.isArray(L.want) ? L.want : [];
      delete L.want;
      LD.queue = [];   // (only what this answer needs, tier lists first: an older draft's pages aren't read any more)
      LD.queued.clear();
      if (LD.helper === "ok") {
        for (const w of want) {
          if (!w || typeof w.key !== "string" || w.key === LD.busy || LD.queued.has(w.key) || !ladderAsk(w.url)) continue;
          LD.queued.add(w.key);
          LD.queue.push(w);
        }
        if (LD.queue.length && !LD.pump) LD.pump = ladderPump().finally(() => { LD.pump = null; });
      }
      L.pending = Math.max(L.pending || 0, LD.queue.length + (LD.busy ? 1 : 0));
      L.web = true;
    }
    return json(out, res.status);
  }

  // ---- every /api/... request the pages make
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    const at = url.pathname.indexOf("/api/");
    if (at < 0 || url.origin !== location.origin) return realFetch(input, init);
    const path = url.pathname.slice(at);
    const method = (init.method || "GET").toUpperCase();
    if (STATIC[path]) return realFetch(file(STATIC[path]));
    if (path === "/api/client") {   // your League client (through the helper): answers when something changes
      await startClient();
      const v = Number(url.searchParams.get("v"));
      if (v === CL.v) await new Promise((wake) => { CL.waiters.push(wake); setTimeout(wake, 20000); });
      return json({ ...CL.st, v: CL.v, prefs: prefs() });
    }
    if (path === "/api/prefs") {
      if (method === "POST") {
        let add = {};
        try { add = JSON.parse(init.body || "{}") || {}; } catch (e) { /* ignore */ }
        const p = { ...prefs(), ...add };
        savePrefs(p);
        return json(p);
      }
      return json(prefs());
    }
    if (path === "/api/ping") return json({ app: "ai-counter-picker", web: true });
    if (path === "/api/my-pool") return json({ riot_id: null, games: 0, main_role: null, roles: {}, web: true });   // (the same as the engine's answer here, without waiting for it: the board draws at once)
    if (path === "/api/mystats") {   // (one look-up at a time: a role switch waits for a read that's under way)
      const run = MS.chain.then(() => myStats(url.searchParams));
      MS.chain = run.catch(() => {});
      return run;
    }
    if (path === "/api/aftergame") {   // (in turn with My Stats: the helper answers one thing at a time)
      const run = MS.chain.then(() => afterGame(url.searchParams));
      MS.chain = run.catch(() => {});
      return run;
    }
    if (path === "/api/analyze" && method === "POST" && typeof init.body === "string" && init.body.includes('"ladder"')) {
      let body = null;
      try { body = JSON.parse(init.body); } catch (e) { body = null; }
      if (body && body.mode === "ladder") return ladderAnalyze(body);   // (the Ranked Ladder: pages read through the helper)
    }
    if (path === "/api/games") return json([]);
    if (path === "/api/game") return json({ error: "Replaying a pro game (judged only with the games played before it) needs the desktop version." }, 400);
    if (path.startsWith("/api/players") || ["/api/window", "/api/quit"].includes(path)) {
      return json({ error: "That needs the desktop version (it runs on your PC next to League)." }, 404);
    }
    return engine(method, path, url.search.slice(1), typeof init.body === "string" ? init.body : "");
  };
  // start warming up at once, while the page draws; the Lab, Casual and Players pages never ask the engine
  // anything, so there it only starts if a page does (it's a big download and a few seconds of work)
  if (!/\/(lab|casual|players)\.html$/.test(location.pathname)) boot();
})();
