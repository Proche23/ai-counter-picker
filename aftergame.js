"use strict";
/* After the game: where it shifted and why (the engine's acp/aftergame.py works it out from the game's timeline in
   your League client's match history). One picture, three panels on one time axis: your team's win chance (the
   swings shaded and numbered), what happened (objectives, towers and fights per team, and your own kills, deaths
   and items), and the gold (your team's lead, and yours over your lane opponent). One crosshair runs through all
   three. Below: each swing with what each side got in it and what the model weighed, the lane phase, a table of
   every minute.
   Opened from the toast after a game the board followed, and from My Stats ("Your games": Graph). */
(() => {
  const st = { h: {}, seq: 0, timer: 0, data: null };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pct = (p) => `${Math.round(100 * p)}%`;
  const k1 = (v) => (Math.abs(v) < 50 ? "even" : `${v > 0 ? "+" : "−"}${(Math.abs(v) / 1000).toFixed(1)}k`);
  const sgn = (v, d = 0) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const ROLE = { TOP: "Top", JNG: "Jungle", MID: "Mid", BOT: "Bot", SUP: "Support" };
  const KIND = { comeback: "Comeback win", thrown: "Lead thrown", draft_win: "Won as the draft said", draft_loss: "Lost the draft, then the game", won: "Victory", lost: "Defeat" };
  const GLYPH = { dragon: "D", elder: "E", baron: "B", herald: "H", grubs: "G", atakhan: "A", soul: "S", inhib: "I" };
  const img = (n, cls = "") => { const s = st.h.champImg?.(n); return s ? `<img src="${esc(s)}" alt="" class="${cls}" loading="lazy">` : ""; };

  function modal(html) {
    const m = $("#modal"), body = $("#modalBody");
    if (!m || !body) return null;
    m.classList.add("open", "ag-modal");
    body.innerHTML = html;
    return body;
  }

  async function open(id = "latest", since = 0) {
    const seq = ++st.seq;
    clearTimeout(st.timer);
    modal(`<div class="ag"><h2>Your game</h2><p class="muted ag-wait" role="status"><i class="spin-inline" aria-hidden="true"></i>Reading the game from League…</p></div>`);
    let tries = 0;
    const go = async () => {
      let r = null, data = {};
      try {
        const q = new URLSearchParams({ id: String(id) });
        if (since) q.set("since", String(since));
        r = await fetch(`/api/aftergame?${q}`, { cache: "no-store" });
        data = (await r.json().catch(() => null)) || {};
      } catch (e) { data = { error: `Couldn't read the game (${e.message || e}).` }; }
      if (seq !== st.seq || !$("#modal")?.classList.contains("ag-modal")) return;
      if (r?.ok && Array.isArray(data.curve) && data.curve.length) {
        try { st.data = data; draw(data); return; }
        catch (e) { data = { error: `Couldn't draw the game (${e.message || e}).` }; }   // (not stuck on "Reading…")
      }
      if (data.not_yet && tries++ < 12) {   // (League puts a game in the match history a little after it ends)
        const w = $(".ag-wait");
        if (w) w.innerHTML = `<i class="spin-inline" aria-hidden="true"></i>League hasn't saved the game in your match history yet. Trying again in 10 s…`;
        st.timer = setTimeout(go, 10000);
        return;
      }
      const fix = data.no_helper || data.old_helper ? `<button type="button" data-ag="league">League helper</button>` : "";
      modal(`<div class="ag"><h2>Your game</h2><p class="ag-err">${esc(data.error || `Couldn't read the game (error ${r?.status ?? "?"}).`)}</p>
        <div class="ag-acts">${fix}<button type="button" class="gold" data-ag="retry">Try again</button></div></div>`);
      $("#modalBody [data-ag=retry]")?.addEventListener("click", () => open(id, since));
      $("#modalBody [data-ag=league]")?.addEventListener("click", () => { window.ACPAfterGame.close(); st.h.league?.(); });
    };
    go();
  }

  // ---------------------------------------------------------------- the picture
  const W = 900, L = 74, R = 16;
  const P1 = { y: 46, h: 200 }, STRIP = { y: 266, row: 19 }, P2 = { y: 350, h: 120 }, AX = 490, H = 504;

  function chart(d) {
    const us = d.side === "B" ? "var(--blue)" : "var(--red)", them = d.side === "B" ? "var(--red)" : "var(--blue)";
    const c = d.curve, M = Math.max(1, d.dur / 60);
    const x = (m) => L + (W - L - R) * Math.min(m, M) / M;
    const y1 = (p) => P1.y + P1.h * (1 - p);
    const line = c.map((pt, i) => `${i ? "L" : "M"}${x(pt.m).toFixed(1)} ${y1(pt.p).toFixed(1)}`).join("");
    const lastX = x(c[c.length - 1].m);
    const area = `${line}L${lastX.toFixed(1)} ${y1(0.5)}L${x(0)} ${y1(0.5)}Z`;
    let s = `<defs><clipPath id="agUp"><rect x="0" y="${P1.y}" width="${W}" height="${P1.h / 2}"/></clipPath>
      <clipPath id="agDown"><rect x="0" y="${y1(0.5)}" width="${W}" height="${P1.h / 2}"/></clipPath>
      <clipPath id="agGoldUp"><rect x="0" y="${P2.y}" width="${W}" height="${P2.h / 2}"/></clipPath>
      <clipPath id="agGoldDown"><rect x="0" y="${P2.y + P2.h / 2}" width="${W}" height="${P2.h / 2}"/></clipPath></defs>`;
    // swing bands (behind everything), numbered at the top
    d.swings.forEach((sw, i) => {
      const a = x(sw.from), b = x(sw.to), col = sw.who === "us" ? us : them;
      s += `<rect class="ag-band" x="${a.toFixed(1)}" y="${P1.y}" width="${Math.max(2, b - a).toFixed(1)}" height="${P1.h}" style="fill:${col}"/>`;
      s += `<g class="ag-badge" data-sw="${i}"><title>${esc(`Swing ${i + 1}: ${sw.from}–${sw.to} min, ${sw.dp > 0 ? "▲" : "▼"} ${Math.abs(100 * sw.dp).toFixed(0)} pts (click: its details below)`)}</title><circle cx="${((a + b) / 2).toFixed(1)}" cy="${P1.y - 12}" r="9" style="stroke:${col}"/>
        <text x="${((a + b) / 2).toFixed(1)}" y="${P1.y - 8}">${i + 1}</text></g>`;
    });
    // grid and the 50% line
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      s += `<line class="${p === 0.5 ? "ag-mid" : "ag-grid"}" x1="${L}" x2="${W - R}" y1="${y1(p)}" y2="${y1(p)}"/>
        <text class="ag-tick" x="${L - 8}" y="${y1(p) + 4}" text-anchor="end">${pct(p)}</text>`;
    }
    s += `<text class="ag-panel" x="${L}" y="12">Your team's win chance</text>`;
    s += `<path d="${area}" clip-path="url(#agUp)" class="ag-fill" style="fill:${us}"/><path d="${area}" clip-path="url(#agDown)" class="ag-fill" style="fill:${them}"/>`;
    s += `<path d="${line}" class="ag-line"/>`;
    // the draft's number, the peak and the low (labelled; every other value is in the crosshair)
    const sty = d.story;
    const mark = (m, p, txt, above) => `<circle class="ag-dot" cx="${x(m)}" cy="${y1(p)}" r="4"/>
      <text class="ag-label" x="${Math.min(W - R - 4, Math.max(L + 4, x(m)))}" y="${y1(p) + (above ? -9 : 17)}" text-anchor="${m === 0 ? "start" : x(m) > W - 80 ? "end" : "middle"}">${txt}</text>`;
    const rises = (c[Math.min(3, c.length - 1)].p > c[0].p);   // (the label goes on the side the line leaves free)
    s += mark(0, c[0].p, `Draft ${pct(c[0].p)}`, rises ? c[0].p < 0.12 : c[0].p < 0.88);
    if (sty.peak.m) s += mark(sty.peak.m, sty.peak.p, `High ${pct(sty.peak.p)}`, true);
    if (sty.low.m && sty.low.m !== sty.peak.m) s += mark(sty.low.m, sty.low.p, `Low ${pct(sty.low.p)}`, false);

    // what happened: one row per team, one for you
    const rows = [["us", "Your team"], ["them", "Enemy"], ["you", "You"]];
    rows.forEach(([, label], i) => {
      const yy = STRIP.y + i * STRIP.row;
      s += `<line class="ag-grid" x1="${L}" x2="${W - R}" y1="${yy + STRIP.row / 2}" y2="${yy + STRIP.row / 2}"/>
        <text class="ag-tick" x="${L - 8}" y="${yy + STRIP.row / 2 + 4}" text-anchor="end">${label}</text>`;
    });
    const used = { us: [], them: [], you: [] };
    const place = (row, px) => {   // (nudge a glyph that would sit on another one in the same row)
      let q = px;
      for (const o of used[row].slice().sort((a, b) => a - b)) if (Math.abs(q - o) < 13) q = o + 13;
      used[row].push(q);
      return q;
    };
    for (const e of d.events) {
      const row = e.kind === "item" || (e.kind === "kill" && e.you) ? "you" : e.team === "us" ? "us" : e.team === "them" ? "them" : null;
      if (!row || (e.kind === "kill" && !e.you)) continue;
      const cy = STRIP.y + rows.findIndex((r) => r[0] === row) * STRIP.row + STRIP.row / 2;
      const px = place(row, x(e.t / 60)), col = row === "you" ? (e.you === "died" ? them : e.you === "item" ? "var(--accent)" : us) : row === "us" ? us : them;
      const tip = `${clock(e.t)} · ${e.label}`;
      let g;
      if (e.kind === "fight") {
        const r = Math.min(8, 3 + e.size);
        g = `<path d="M${px - r} ${cy - r}L${px + r} ${cy + r}M${px + r} ${cy - r}L${px - r} ${cy + r}" class="ag-fight" style="stroke:${col}"/>`;
        if (e.you === "died") g += `<circle cx="${px}" cy="${cy}" r="${r + 2}" class="ag-you-ring" style="stroke:${them}"/>`;
      } else if (e.kind === "tower") {
        g = `<path d="M${px} ${cy - 6}L${px + 5.5} ${cy + 5}L${px - 5.5} ${cy + 5}Z" class="ag-tower" style="fill:${col}"/>`;
      } else if (e.kind === "item") {
        g = `<path d="M${px} ${cy - 6}L${px + 5} ${cy}L${px} ${cy + 6}L${px - 5} ${cy}Z" style="fill:${col}"/>`;
      } else if (e.kind === "kill") {
        g = e.you === "died"
          ? `<path d="M${px - 5} ${cy - 5}L${px + 5} ${cy + 5}M${px + 5} ${cy - 5}L${px - 5} ${cy + 5}" class="ag-death" style="stroke:${col}"/>`
          : `<circle cx="${px}" cy="${cy}" r="4.5" style="fill:${col}"/>`;
      } else {
        g = `<circle cx="${px}" cy="${cy}" r="8" class="ag-obj" style="fill:${col}"/><text class="ag-glyph" x="${px}" y="${cy + 3.5}">${GLYPH[e.kind] || "?"}</text>`;
      }
      s += `<g class="ag-ev"><title>${esc(tip)}</title>${g}</g>`;
    }

    // the gold: your team's lead (area) and yours over your lane opponent (dashed)
    const vals = c.flatMap((pt) => [pt.gold, pt.lane ?? 0]).map(Math.abs);
    const top = [1000, 2000, 3000, 5000, 8000, 10000, 15000, 20000].find((v) => v >= Math.max(...vals)) || 30000;
    const y2 = (v) => P2.y + P2.h / 2 - (P2.h / 2) * v / top;
    for (const v of [-top, -top / 2, 0, top / 2, top]) {
      s += `<line class="${v === 0 ? "ag-mid" : "ag-grid"}" x1="${L}" x2="${W - R}" y1="${y2(v)}" y2="${y2(v)}"/>
        <text class="ag-tick" x="${L - 8}" y="${y2(v) + 4}" text-anchor="end">${v === 0 ? "even" : k1(v)}</text>`;
    }
    s += `<text class="ag-panel" x="${L}" y="${P2.y - 10}">Gold lead</text>`;
    const gl = c.map((pt, i) => `${i ? "L" : "M"}${x(pt.m).toFixed(1)} ${y2(pt.gold).toFixed(1)}`).join("");
    const ga = `${gl}L${lastX.toFixed(1)} ${y2(0)}L${x(0)} ${y2(0)}Z`;
    s += `<path d="${ga}" clip-path="url(#agGoldUp)" class="ag-fill" style="fill:${us}"/><path d="${ga}" clip-path="url(#agGoldDown)" class="ag-fill" style="fill:${them}"/>`;
    s += `<path d="${gl}" class="ag-line thin"/>`;
    if (c.some((pt) => pt.lane != null)) {
      const ll = c.filter((pt) => pt.lane != null).map((pt, i) => `${i ? "L" : "M"}${x(pt.m).toFixed(1)} ${y2(pt.lane).toFixed(1)}`).join("");
      s += `<path d="${ll}" class="ag-lane"/>`;
    }
    // minutes
    const step = M > 40 ? 10 : 5;
    for (let m = 0; m <= M; m += step) s += `<text class="ag-tick" x="${x(m)}" y="${AX}" text-anchor="middle">${m}${m ? "" : " min"}</text>`;
    s += `<line class="ag-cross" x1="0" x2="0" y1="${P1.y}" y2="${P2.y + P2.h}" visibility="hidden"/>
      <circle class="ag-cross-dot" r="4.5" visibility="hidden"/>
      <rect class="ag-hit" x="${L}" y="${P1.y - 4}" width="${W - L - R}" height="${P2.y + P2.h - P1.y + 8}"/>`;
    const sum = `Your team's win chance from ${pct(c[0].p)} at the draft to ${d.won ? "a win" : "a loss"} at ${clock(d.dur)}; high ${pct(sty.peak.p)} at ${sty.peak.m} min, low ${pct(sty.low.p)} at ${sty.low.m} min. ${d.swings.length} swings, listed below. Left and right arrow keys step through the minutes.`;
    return `<div class="ag-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(sum)}">${s}</svg><div class="ag-tip" hidden></div></div>
      <div class="ag-legend"><span><i class="sw" style="background:${us}"></i>Your team ahead</span><span><i class="sw" style="background:${them}"></i>Enemy ahead</span>
        <span><i class="ln"></i>Team gold lead</span>${c.some((pt) => pt.lane != null) ? `<span><i class="ln dash"></i>You vs ${esc(d.opp_champ || "your lane opponent")}</span>` : ""}
        <span><b class="g">D</b> Drake · <b class="g">E</b> Elder · <b class="g">B</b> Baron · <b class="g">H</b> Herald · <b class="g">G</b> Grubs · <b class="g">A</b> Atakhan · <b class="g">S</b> Soul · <b class="g">I</b> Inhibitor · ▲ tower · ✕ fight</span>
        <span>You: ● kill · ✕ death · ◆ item</span></div>`;
  }

  function hover(d) {
    const box = $("#modalBody .ag-chart");
    if (!box) return;
    const svg = box.querySelector("svg"), tip = box.querySelector(".ag-tip"), cross = svg.querySelector(".ag-cross"), dot = svg.querySelector(".ag-cross-dot");
    const c = d.curve, M = Math.max(1, d.dur / 60);
    let cur = -1;   // (the minute shown: a pointer move inside the same minute changes nothing)
    const show = (ev) => {
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      const px = (ev.clientX - r.left) * (W / r.width);
      at(Math.max(0, Math.min(c.length - 1, Math.round((px - L) / (W - L - R) * M))));
    };
    const at = (m) => {
      if (m === cur && !tip.hidden) return;
      cur = m;
      const pt = c[m], cx = L + (W - L - R) * Math.min(pt.m, M) / M;
      cross.setAttribute("x1", cx); cross.setAttribute("x2", cx); cross.setAttribute("visibility", "visible");
      dot.setAttribute("cx", cx); dot.setAttribute("cy", P1.y + P1.h * (1 - pt.p)); dot.setAttribute("visibility", "visible");
      const evs = d.events.filter((e) => e.t > (pt.m - 1) * 60 && e.t <= pt.m * 60 && (e.kind !== "kill" || e.you));
      tip.innerHTML = `<b>${pt.m} min</b><div>Win chance <b>${pct(pt.p)}</b>${m ? ` <small>(${sgn(100 * (pt.p - c[m - 1].p), 1)} pts)</small>` : " <small>(the draft)</small>"}</div>
        <div>Team gold <b>${pt.gold === 0 ? "even" : k1(pt.gold)}</b>${pt.lane != null ? ` · you <b>${k1(pt.lane)}</b>` : ""}</div>
        <div>Kills ${sgn(pt.kills)} · towers ${sgn(pt.towers)} · drakes ${sgn(pt.dragons)}</div>
        ${evs.length ? `<ul>${evs.slice(0, 6).map((e) => `<li>${clock(e.t)} ${esc(e.label)}</li>`).join("")}</ul>` : ""}`;
      tip.hidden = false;
      const bw = box.clientWidth, left = (cx / W) * bw;
      tip.style.left = `${Math.min(bw - tip.offsetWidth - 4, Math.max(4, left + 14))}px`;
      if (left + 14 + tip.offsetWidth > bw) tip.style.left = `${Math.max(4, left - tip.offsetWidth - 14)}px`;
    };
    const hide = () => { cur = -1; tip.hidden = true; cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); };
    const hit = svg.querySelector(".ag-hit");
    hit.addEventListener("pointermove", show);
    hit.addEventListener("pointerdown", show);
    hit.addEventListener("pointerleave", hide);
    // the keyboard: Tab to the graph, then the arrows walk the crosshair minute by minute (Home/End: start/end)
    svg.setAttribute("tabindex", "0");
    svg.addEventListener("keydown", (ev) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
      let m = null;
      if (step) m = cur < 0 ? 0 : cur + step;
      else if (ev.key === "Home") m = 0;
      else if (ev.key === "End") m = c.length - 1;
      if (m == null || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      ev.preventDefault();
      at(Math.max(0, Math.min(c.length - 1, m)));
    });
    svg.addEventListener("blur", hide);
    svg.querySelectorAll(".ag-badge").forEach((b) => b.addEventListener("click", () => {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(`agSw${b.dataset.sw}`)?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    }));
  }

  // ---------------------------------------------------------------- the words
  function head(d) {
    const g = d.game || {}, s = d.story;
    const settled = s.settled == null ? "It stayed open until the end."
      : s.settled === 0 ? `${s.won ? "Your team" : "The enemy"} was favoured from the draft on, and never lost it.`
      : `${s.won ? "Your team" : "The enemy"} was favoured for good from ${s.settled} min.`;
    const path = s.path ? `${s.won ? "You won" : "They won"} by: <b>${esc(s.path)}</b> <span class="muted">(${esc(s.path_text)})</span>` : "";
    const edges = (side) => (d.drivers?.[side] || []).map(([r, ch, v]) => `${esc(ch)} <span class="muted">${esc(ROLE[r] || r)} +${v.toFixed(1)}</span>`).join(", ");
    return `<div class="ag-head">
      <div class="ag-who">${img(d.champ, "ag-me")}<div><h2>${esc(KIND[s.kind] || (s.won ? "Victory" : "Defeat"))} <span class="ag-res ${s.won ? "win" : "loss"}">${s.won ? "Win" : "Loss"} · ${clock(d.dur)}</span></h2>
        <div class="muted">${esc(d.champ)} ${esc(ROLE[d.role] || "")}${d.opp_champ ? ` vs ${esc(d.opp_champ)}` : ""}${g.k != null ? ` · ${g.k} / ${g.d} / ${g.a}` : ""}${g.queue ? ` · ${esc(g.queue)}` : ""}${g.date ? ` · ${esc(g.date)}` : ""}</div></div></div>
      <div class="ag-teams">${["us", "them"].map((t) => `<div class="ag-team ${t}"><span>${t === "us" ? "Your team" : "Enemy"}</span>${(d.teams?.[t] || []).map((p) => `<span class="ag-pick${p.pid === d.me ? " me" : ""}" title="${esc(p.champ)} · ${esc(ROLE[p.role] || p.role || "")}">${img(p.champ)}</span>`).join("")}</div>`).join("")}</div>
      <p class="ag-story">The draft gave your team <b>${pct(s.draft)}</b>. From 5 min on: high <b>${pct(s.peak.p)}</b> at ${s.peak.m} min, low <b>${pct(s.low.p)}</b> at ${s.low.m} min. ${settled} ${path}</p>
      ${edges("us") || edges("them") ? `<p class="muted ag-edges">Draft edges · yours: ${edges("us") || "none clear"} · theirs: ${edges("them") || "none clear"}</p>` : ""}
    </div>`;
  }

  function swings(d) {
    if (!d.swings.length) return `<h3>Where it shifted</h3><p class="muted">No stretch moved the win chance 7 points or more: a steady game.</p>`;
    const col = { us: d.side === "B" ? "var(--blue)" : "var(--red)", them: d.side === "B" ? "var(--red)" : "var(--blue)" };
    const items = d.swings.map((sw, i) => {
      const up = sw.dp > 0, side = up ? "us" : "them";
      const tally = (sw.tally || []).map((t) => `<span class="ag-chip ${t.side || "even"}">${esc(t.text)}</span>`).join("");
      const facs = (sw.factors || []).filter((f) => Math.abs(f.pts) >= 1).map((f) => `<span class="ag-fac ${f.pts > 0 ? "us" : "them"}">${esc(f.name)} ${sgn(f.pts, 1)}</span>`).join("");
      return `<li id="agSw${i}" class="ag-sw ${side}" style="--sw:${col[side]}"><span class="ag-num" style="border-color:${col[side]}">${i + 1}</span><div>
        <div class="ag-sw-top"><b>${sw.from}–${sw.to} min</b><span class="ag-dp ${side}">${up ? "▲" : "▼"} ${Math.abs(100 * sw.dp).toFixed(0)} pts</span><span class="muted">${pct(sw.p0)} → ${pct(sw.p1)}</span></div>
        <div class="ag-sw-head">${esc(sw.headline)}</div>
        ${tally ? `<div class="ag-tally"><span class="muted">In those minutes:</span> ${tally}</div>` : ""}
        ${facs ? `<div class="ag-facs"><span class="muted">What the model weighed (pts):</span> ${facs}</div>` : ""}
        ${sw.events.length > 1 ? `<details><summary>Everything that happened (${sw.events.length})</summary><ul>${sw.events.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></details>` : ""}
      </div></li>`;
    }).join("");
    return `<h3>Where it shifted <span class="muted">· the stretches that moved your team's chance 7+ points</span></h3><ol class="ag-swings">${items}</ol>`;
  }

  function lanes(d) {
    const rows = ["TOP", "JNG", "MID", "BOT", "SUP"].map((r) => {
      const a = d.lanes.find((x) => x.role === r && x.m === 10), b = d.lanes.find((x) => x.role === r && x.m === 14);
      if (!a && !b) return "";
      const mine = d.teams.us.find((p) => p.role === r), theirs = d.teams.them.find((p) => p.role === r);
      const cell = (v, f) => v == null ? "–" : `<span class="${v > 0 ? "ag-up" : v < 0 ? "ag-down" : ""}">${f(v)}</span>`;
      return `<tr class="${mine?.pid === d.me ? "me" : ""}"><td>${esc(ROLE[r])}</td><td><span class="ag-ch">${img(mine?.champ)}${esc(mine?.champ || "?")}</span></td>
        <td><span class="ag-ch">${img(theirs?.champ)}${esc(theirs?.champ || "?")}</span></td>
        <td>${cell(a?.gold, k1)}</td><td>${cell(b?.gold, k1)}</td><td>${cell(b?.cs, (v) => sgn(v))}</td><td>${cell(b?.xp, (v) => sgn(v))}</td></tr>`;
    }).join("");
    if (!rows) return "";
    return `<h3>Lane phase <span class="muted">· each lane's lead, your side minus theirs (plates fall at 14 min)</span></h3>
      <div class="ag-scroll"><table class="ag-table"><thead><tr><th>Lane</th><th>Yours</th><th>Theirs</th><th>Gold @10</th><th>Gold @14</th><th>CS @14</th><th>XP @14</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function you(d) {
    const items = d.events.filter((e) => e.kind === "item");
    const deaths = d.events.filter((e) => e.you === "died");
    const phase = (a, b) => deaths.filter((e) => e.t >= a * 60 && e.t < b * 60).length;
    const lines = [];
    if (items.length) lines.push(`<div><b>Items</b> ${items.map((e) => `<span class="ag-item">${esc(e.label.replace("You finished ", ""))} <span class="muted">${clock(e.t)}</span></span>`).join("")}</div>`);
    if (deaths.length) lines.push(`<div><b>Deaths</b> ${deaths.length}: ${phase(0, 14)} before 14 min, ${phase(14, 25)} at 14–25, ${phase(25, 999)} after 25.
      <span class="muted">${deaths.slice(0, 8).map((e) => `${clock(e.t)} ${esc(e.label.replace(/ \(.*\)$/, ""))}`).join(" · ")}</span></div>`);
    return lines.length ? `<h3>Your game</h3><div class="ag-you">${lines.join("")}</div>` : "";
  }

  function table(d) {
    const rows = d.curve.map((pt) => `<tr><td>${pt.m}</td><td>${pct(pt.p)}</td><td>${pt.gold === 0 ? "even" : k1(pt.gold)}</td><td>${pt.lane == null ? "–" : k1(pt.lane)}</td>
      <td>${sgn(pt.kills)}</td><td>${sgn(pt.towers)}</td><td>${sgn(pt.dragons)}</td></tr>`).join("");
    return `<details class="ag-minutes"><summary>Every minute as a table</summary><div class="ag-scroll"><table class="ag-table">
      <thead><tr><th>Min</th><th>Win chance</th><th>Team gold</th><th>You vs lane</th><th>Kills</th><th>Towers</th><th>Drakes</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }

  function draw(d) {
    // (a remake or a cut-off timeline may leave parts out: draw what there is)
    for (const k of ["swings", "events", "lanes"]) if (!Array.isArray(d[k])) d[k] = [];
    d.teams = { us: d.teams?.us || [], them: d.teams?.them || [] };
    const c0 = d.curve[0], cN = d.curve[d.curve.length - 1];
    d.story = { won: !!d.won, draft: c0.p, settled: null, ...(d.story || {}) };
    if (!d.story.peak) d.story.peak = { m: cN.m, p: cN.p };
    if (!d.story.low) d.story.low = { m: cN.m, p: cN.p };
    if (!(d.dur > 0)) d.dur = 60 * (cN.m || 1);
    const body = modal(`<div class="ag">${head(d)}${chart(d)}${swings(d)}${lanes(d)}${you(d)}${table(d)}
      <p class="ag-foot muted">Win chance: the same minute-by-minute model as the board's live card (trained on pro games, with the solo queue correction for leads that get thrown), starting from the draft's own prediction; the models start at 5 min, so minutes 1–4 blend in from the draft. "What the model weighed": how much of a swing each part of the score carried. Towers and kills count mostly through the gold they pay, so they show up in the gold; a tower or objective the enemy took never counts as points for you. From your League client's match history; nothing leaves this PC.</p></div>`);
    if (body) hover(d);
  }

  window.ACPAfterGame = {
    open,
    setHelp(h) { st.h = h || {}; },
    close() { st.seq++; clearTimeout(st.timer); $("#modal")?.classList.remove("ag-modal"); },
  };
})();
