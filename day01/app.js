// app.js — the page: draws the controls, bars, map and answer.
// All the thinking happens in model.js; this file only shows the results.
{
  const $ = id => document.getElementById(id);
  const money = n => "$" + Math.round(n).toLocaleString();
  const num = n => (Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : n.toFixed(1));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const KEY = "snakeriver-day1-best";

  let data = clone(CASE);
  let plan = { summit: 5, trail: 10 };
  let best = null, showMap = false, revealed = false;
  try { best = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) {}

  // ---- product controls (built once so typing keeps focus)
  $("prods").innerHTML = data.products.map(p => `
    <div class="prod">
      <h3>${esc(p.name)}</h3>
      <div class="per" id="per-${p.id}"></div>
      <div class="step">
        <button data-p="${p.id}" data-d="-1" aria-label="One fewer case of ${esc(p.name)}">−</button>
        <input id="q-${p.id}" type="number" inputmode="numeric" min="0" step="1" aria-label="Cases of ${esc(p.name)}">
        <button data-p="${p.id}" data-d="1" aria-label="One more case of ${esc(p.name)}">+</button>
      </div>
    </div>`).join("");

  // ---- what-if inputs (built once)
  const whatFields = [
    ...data.products.map(p => ({ id: `w-profit-${p.id}`, label: `Profit per case of ${p.name} ($)`, get: d => d.products.find(x => x.id === p.id).profit, set: (d, v) => d.products.find(x => x.id === p.id).profit = v })),
    ...data.limits.map(L => ({ id: `w-avail-${L.id}`, label: `${L.name} available (${L.unit})`, get: d => d.limits.find(x => x.id === L.id).available, set: (d, v) => d.limits.find(x => x.id === L.id).available = v }))
  ];
  $("whatif").innerHTML = whatFields.map(f => `<div><label for="${f.id}">${esc(f.label)}</label><input id="${f.id}" type="number" inputmode="decimal" min="0" step="1"></div>`).join("");
  const fillWhatIf = () => whatFields.forEach(f => { $(f.id).value = f.get(data); });

  // ---- draw everything that depends on the plan or the data
  function render() {
    data.products.forEach(p => {
      $(`q-${p.id}`).value = plan[p.id];
      $(`per-${p.id}`).textContent = `${money(p.profit)} profit per case`;
    });

    const r = Model.evaluate(data, plan);
    $("profit").textContent = money(r.profit);
    const broken = r.usage.filter(u => !u.ok);
    const st = $("status");
    if (r.feasible) { st.textContent = "This plan fits every limit."; st.className = "status good"; }
    else { st.textContent = broken.map(u => `${u.name} is over by ${num(-u.slack)} ${u.unit}.`).join(" "); st.className = "status bad"; }

    $("bars").innerHTML = r.usage.map(u => `
      <div class="bar">
        <div class="lab"><b>${esc(u.name)}</b><span>${num(u.used)} of ${num(u.available)} ${esc(u.unit)}</span></div>
        <div class="track"><div class="fill${u.ok ? "" : " over"}" style="width:${Math.min(100, u.available > 0 ? (u.used / u.available) * 100 : 100)}%"></div></div>
      </div>`).join("");

    // remember the team's best plan that fits
    if (r.feasible && (!best || r.profit > best.profit)) {
      best = { profit: r.profit, plan: { ...plan } };
      try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {}
    }
    $("best").textContent = best
      ? `${money(best.profit)} — ${data.products.map(p => `${num(best.plan[p.id])} ${p.name}`).join(", ")}`
      : "None yet";

    renderReveal();
    if (showMap) draw();
    snapshot();
  }

  // ---- the answer section
  function renderReveal() {
    $("out").hidden = !revealed;
    $("revealBtn").textContent = revealed ? "Hide the best plan" : "Reveal the best plan";
    if (!revealed) return;
    const s = Model.solve(data);
    if (!s) { $("answer").innerHTML = "<p>No plan fits every limit with these numbers.</p>"; $("gap").textContent = ""; $("cornerBars").innerHTML = ""; return; }
    const b = s.best;
    $("answer").innerHTML = [
      ...data.products.map(p => `<div><span class="note">${esc(p.name)}</span><b>${num(b.plan[p.id])}</b>cases</div>`),
      `<div><span class="note">Weekly profit</span><b>${money(b.profit)}</b>the most any plan can earn</div>`
    ].join("");
    const full = b.binding.length ? `Limits used up completely: ${b.binding.join(" and ")}.` : "No limit is used up completely.";
    const loose = b.usage.filter(u => u.slack > 1e-6).map(u => `${u.name} has ${num(u.slack)} ${u.unit} left over`).join("; ");
    const gap = best ? (best.profit >= b.profit - 1e-6 ? " Your team found it." : ` Your team's best was ${money(b.profit - best.profit)} short.`) : "";
    $("gap").textContent = `${full}${loose ? " " + loose + "." : ""}${gap}`;

    const top = Math.max(...s.corners.map(c => c.profit), 1);
    $("cornerBars").innerHTML = s.corners.slice().sort((x, y) => y.profit - x.profit).map(c => `
      <div class="cornerRow${Math.abs(c.profit - b.profit) < 1e-6 ? " top" : ""}">
        <span>(${num(c.plan.summit)}, ${num(c.plan.trail)})</span>
        <div class="track"><div class="fill" style="width:${(c.profit / top) * 100}%"></div></div>
        <span>${money(c.profit)}</span>
      </div>`).join("");
  }

  // ---- the map: feasible region, limit lines, your plan, and (after reveal) the corners
  const svg = $("chart");
  const NS = "http://www.w3.org/2000/svg";
  const limitColors = ["#2e6f8e", "#c1121f", "#8a6d00", "#5b4a8a"];
  function draw() {
    const W = svg.clientWidth || 600, H = Math.round(Math.min(W * 0.75, 440));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const pad = { l: 52, r: 16, t: 14, b: 46 };
    const s = Model.solve(data);
    const pts = s ? s.corners.map(c => c.plan) : [];
    const xs = [...pts.map(p => p.summit), plan.summit, best ? best.plan.summit : 0, 10];
    const ys = [...pts.map(p => p.trail), plan.trail, best ? best.plan.trail : 0, 10];
    const xMax = Math.max(...xs) * 1.2, yMax = Math.max(...ys) * 1.2;
    const X = v => pad.l + (v / xMax) * (W - pad.l - pad.r);
    const Y = v => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
    let out = "";

    // axes and gridlines
    const ticks = m => { const step = Math.pow(10, Math.floor(Math.log10(m))) * (m / Math.pow(10, Math.floor(Math.log10(m))) > 5 ? 2 : 1); const t = []; for (let v = 0; v <= m; v += step) t.push(v); return t; };
    ticks(xMax).forEach(v => { out += `<line x1="${X(v)}" x2="${X(v)}" y1="${Y(0)}" y2="${Y(yMax)}" stroke="var(--line)"/><text x="${X(v)}" y="${Y(0) + 18}" text-anchor="middle">${v}</text>`; });
    ticks(yMax).forEach(v => { out += `<line x1="${X(0)}" x2="${X(xMax)}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${X(0) - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`; });
    out += `<text x="${(X(0) + X(xMax)) / 2}" y="${H - 6}" text-anchor="middle">${esc(data.products[0].name)} (cases)</text>`;
    out += `<text transform="translate(14 ${(Y(0) + Y(yMax)) / 2}) rotate(-90)" text-anchor="middle">${esc(data.products[1].name)} (cases)</text>`;

    // shaded feasible region
    if (pts.length > 2) {
      const cx = pts.reduce((a, p) => a + p.summit, 0) / pts.length, cy = pts.reduce((a, p) => a + p.trail, 0) / pts.length;
      const poly = pts.slice().sort((p, q) => Math.atan2(p.trail - cy, p.summit - cx) - Math.atan2(q.trail - cy, q.summit - cx));
      out += `<polygon points="${poly.map(p => `${X(p.summit)},${Y(p.trail)}`).join(" ")}" fill="#e4572e" fill-opacity=".16" stroke="#e4572e" stroke-width="2"/>`;
    }

    // one line per limit, labelled where it meets the edge of the chart
    data.limits.forEach((L, i) => {
      const a = L.use.summit, b = L.use.trail, c = L.available, col = limitColors[i % limitColors.length];
      const cand = [];
      if (b) { cand.push([0, c / b]); cand.push([xMax, (c - a * xMax) / b]); }
      if (a) { cand.push([c / a, 0]); cand.push([(c - b * yMax) / a, yMax]); }
      const inBox = cand.filter(([x, y]) => x >= -1e-9 && x <= xMax + 1e-9 && y >= -1e-9 && y <= yMax + 1e-9);
      if (inBox.length < 2) return;
      const [p, q] = inBox;
      out += `<line x1="${X(p[0])}" y1="${Y(p[1])}" x2="${X(q[0])}" y2="${Y(q[1])}" stroke="${col}" stroke-width="2.5"/>`;
      const end = p[1] >= q[1] ? p : q;
      const tx = Math.min(X(end[0]) + 6, W - pad.r - 4), anchor = X(end[0]) > W * 0.7 ? "end" : "start";
      out += `<text x="${anchor === "end" ? X(end[0]) - 6 : tx}" y="${Math.max(Y(end[1]) + 16, pad.t + 12)}" text-anchor="${anchor}" style="fill:${col};font-weight:600">${esc(L.name)}</text>`;
    });

    // corners and the best plan, only after the reveal
    if (revealed && s) {
      s.corners.forEach(c => { out += `<circle cx="${X(c.plan.summit)}" cy="${Y(c.plan.trail)}" r="5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>`; });
      const b = s.best.plan;
      out += `<circle cx="${X(b.summit)}" cy="${Y(b.trail)}" r="9" fill="#e4572e" stroke="var(--bg)" stroke-width="2"/>`;
      out += `<text x="${X(b.summit) + 12}" y="${Y(b.trail) - 10}" style="fill:var(--ink);font-weight:600">Best: ${money(s.best.profit)}</text>`;
    }

    // the team's current plan
    const ok = Model.evaluate(data, plan).feasible;
    out += `<circle cx="${X(plan.summit)}" cy="${Y(plan.trail)}" r="8" fill="${ok ? "#1d3557" : "#c1121f"}" stroke="var(--bg)" stroke-width="2"/>`;
    out += `<text x="${X(plan.summit) + 12}" y="${Y(plan.trail) + 18}" style="fill:var(--ink)">Your plan</text>`;

    svg.innerHTML = out;
  }
  const chartWatcher = new ResizeObserver(() => { if (showMap) draw(); });
  chartWatcher.observe(svg);

  // ---- events
  document.addEventListener("click", e => {
    const btn = e.target.closest("button[data-p]");
    if (btn) { const id = btn.dataset.p; plan[id] = Math.max(0, (plan[id] || 0) + Number(btn.dataset.d)); render(); }
  });
  data.products.forEach(p => $(`q-${p.id}`).addEventListener("input", e => {
    const v = parseFloat(e.target.value); if (!Number.isNaN(v) && v >= 0) { plan[p.id] = v; render(); }
  }));
  $("toggleMap").addEventListener("click", () => {
    showMap = !showMap; $("mapBody").hidden = !showMap;
    $("toggleMap").textContent = showMap ? "Hide the map" : "Show the map";
    if (showMap) draw(); snapshot();
  });
  $("revealBtn").addEventListener("click", () => { revealed = !revealed; render(); });
  $("clearBest").addEventListener("click", () => { best = null; try { localStorage.removeItem(KEY); } catch (e) {} render(); });
  whatFields.forEach(f => $(f.id).addEventListener("input", e => {
    const v = parseFloat(e.target.value); if (!Number.isNaN(v) && v >= 0) { f.set(data, v); best = null; render(); }
  }));
  $("resetData").addEventListener("click", () => { data = clone(CASE); best = null; fillWhatIf(); render(); });

  // ---- keep what students typed if the page reloads
  function snapshot() { window.claude?.hot?.snapshot?.(() => ({ plan, best, showMap, revealed, data })); }
  function start(saved) {
    if (saved && saved.plan) { plan = saved.plan; best = saved.best ?? best; showMap = !!saved.showMap; revealed = !!saved.revealed; if (saved.data) data = saved.data; }
    $("mapBody").hidden = !showMap; $("toggleMap").textContent = showMap ? "Hide the map" : "Show the map";
    fillWhatIf(); render();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
