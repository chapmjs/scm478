// app.js — the page: problem picker, algebra, graph, answer and number editor.
// The thinking happens in model.js; this file only shows the results.
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const num = n => (Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n) + 0) : (+n.toFixed(2)).toString());
  const SIGN = { "<=": "≤", ">=": "≥", "=": "=" };

  let problems = clone(PROBLEMS);
  let current = 0;
  const P = () => problems[current];

  // objective value with its money sign and unit, e.g. "$3,600 per week" or "$10 million"
  const objText = (p, v) => `${p.objective.money}${Number(num(v)).toLocaleString()} ${p.objective.unit}`;

  // a linear expression like "300D + 500W" or "−TV + 4PM"
  function expr(coef, ids) {
    let s = "";
    ids.forEach(id => {
      const c = coef[id] || 0;
      if (!c) return;
      const mag = Math.abs(c) === 1 ? "" : num(Math.abs(c));
      s += s ? (c < 0 ? " − " : " + ") : (c < 0 ? "−" : "");
      s += `${mag}${id}`;
    });
    return s || "0";
  }

  // ---- problem picker
  function renderTabs() {
    $("tabs").innerHTML = problems.map((p, i) => `<button data-i="${i}" aria-pressed="${i === current}">${esc(p.name)}</button>`).join("");
  }

  // ---- algebra + story
  function renderAlgebra() {
    const p = P(), ids = p.variables.map(v => v.id);
    $("pname").textContent = p.name;
    $("story").textContent = p.story;
    $("alg").innerHTML = `
      <div class="vars">${p.variables.map(v => `${esc(v.id)} = ${esc(v.unit)}`).join("<br>")}</div>
      <div><b>${p.sense === "max" ? "Maximize" : "Minimize"}</b> ${esc(p.objective.letter)} = ${esc(expr(p.objective.coef, ids))}</div>
      <div><b>subject to</b></div>
      ${p.constraints.map(c => `<div>${esc(expr(c.coef, ids))} ${SIGN[c.sign]} ${num(c.rhs)} <span class="note">${esc(c.name)}</span></div>`).join("")}
      <div>and ${ids.map(esc).join(" ≥ 0, ")} ≥ 0</div>`;
  }

  // ---- the answer
  function renderAnswer(s) {
    const p = P();
    const msg = $("msg");
    if (s.status !== "optimal") {
      msg.className = "msg bad";
      msg.textContent = s.status === "infeasible"
        ? "No plan meets every constraint. Check the signs and the right-hand sides."
        : `The ${p.objective.name.toLowerCase()} can keep ${p.sense === "max" ? "growing" : "shrinking"} forever, so there is no best plan. A constraint is probably missing or has the wrong sign.`;
      $("answer").innerHTML = ""; $("rowsTable").innerHTML = "";
      return;
    }
    const b = s.best;
    msg.className = "msg";
    msg.textContent = (b.binding.length ? `Binding constraints: ${b.binding.join(" and ")}.` : "No constraint is binding.")
      + (s.multiple ? " More than one corner ties for best, so there are many best plans; this is one of them." : "");
    $("answer").innerHTML = [
      ...p.variables.map(v => `<div><span class="note">${esc(v.name)} (${esc(v.id)})</span><b>${num(b.x[v.id])}</b>${esc(v.unit)}</div>`),
      `<div><span class="note">${p.sense === "max" ? "Most" : "Least"} ${esc(p.objective.name.toLowerCase())}</span><b>${esc(objText(p, b.objective).split(" ")[0])}</b>${esc(p.objective.unit)}</div>`
    ].join("");
    $("rowsTable").innerHTML = `<thead><tr><th>Constraint</th><th>Used</th><th></th><th>Limit</th><th>${p.constraints.some(c => c.sign === ">=") ? "Slack or surplus" : "Slack"}</th></tr></thead><tbody>` +
      b.rows.map(r => `<tr><td>${esc(r.name)}${Math.abs(r.gap) < 1e-6 ? ' <span class="tag">binding</span>' : ""}</td><td class="n">${num(r.used)}</td><td>${SIGN[r.sign]}</td><td class="n">${num(r.rhs)}</td><td class="n">${num(Math.abs(r.gap))} ${esc(r.unit)}</td></tr>`).join("") + "</tbody>";
  }

  // ---- number editor (rebuilt only when the problem changes, so typing keeps focus)
  function buildEditor() {
    const p = P(), ids = p.variables.map(v => v.id);
    const cell = (key, val) => `<td><input id="${key}" type="number" inputmode="decimal" step="any" value="${num(val)}" aria-label="${key}"></td>`;
    $("editor").innerHTML =
      `<thead><tr><th></th>${ids.map(id => `<th>${esc(id)}</th>`).join("")}<th>Sign</th><th>Limit</th></tr></thead><tbody>` +
      `<tr><td><select id="sense" aria-label="Maximize or minimize"><option value="max"${p.sense === "max" ? " selected" : ""}>Maximize ${esc(p.objective.name.toLowerCase())}</option><option value="min"${p.sense === "min" ? " selected" : ""}>Minimize ${esc(p.objective.name.toLowerCase())}</option></select></td>${ids.map(id => cell(`obj-${id}`, p.objective.coef[id])).join("")}<td></td><td></td></tr>` +
      p.constraints.map((c, i) => `<tr><td>${esc(c.name)}</td>${ids.map(id => cell(`c${i}-${id}`, c.coef[id] || 0)).join("")}
        <td><select id="c${i}-sign" aria-label="Sign for ${esc(c.name)}">${Object.keys(SIGN).map(k => `<option value="${k}"${c.sign === k ? " selected" : ""}>${SIGN[k]}</option>`).join("")}</select></td>
        ${cell(`c${i}-rhs`, c.rhs)}</tr>`).join("") + "</tbody>";
  }
  $("editor").addEventListener("input", e => {
    const t = e.target, p = P();
    if (t.id === "sense") p.sense = t.value;
    else {
      const m = t.id.match(/^(obj|c(\d+))-(.+)$/);
      if (!m) return;
      if (t.tagName === "SELECT") p.constraints[+m[2]].sign = t.value;
      else {
        const v = parseFloat(t.value);
        if (Number.isNaN(v)) return;
        if (m[1] === "obj") p.objective.coef[m[3]] = v;
        else if (m[3] === "rhs") p.constraints[+m[2]].rhs = v;
        else p.constraints[+m[2]].coef[m[3]] = v;
      }
    }
    update();
  });
  $("editor").addEventListener("change", e => { if (e.target.tagName === "SELECT") e.target.dispatchEvent(new Event("input", { bubbles: true })); });

  // ---- the graph
  const svg = $("chart");
  const colors = ["#2e6f8e", "#c1121f", "#8a6d00", "#5b4a8a", "#1f7a4d"];
  function draw(s) {
    const p = P(), [a, b] = p.variables.map(v => v.id);
    const W = svg.clientWidth || 600, H = Math.round(Math.min(W * 0.8, 460));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const pad = { l: 50, r: 16, t: 14, b: 46 };

    // how far the axes reach: past every intercept and every corner
    const xs = [4], ys = [4];
    p.constraints.forEach(c => {
      if ((c.coef[a] || 0) > 0 && c.rhs > 0) xs.push(c.rhs / c.coef[a]);
      if ((c.coef[b] || 0) > 0 && c.rhs > 0) ys.push(c.rhs / c.coef[b]);
    });
    if (s.status === "optimal") s.corners.forEach(c => { xs.push(c.x[a]); ys.push(c.x[b]); });
    const xMax = Math.max(...xs) * 1.2, yMax = Math.max(...ys) * 1.2;
    const X = v => pad.l + (v / xMax) * (W - pad.l - pad.r);
    const Y = v => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
    const step = m => { const e = Math.pow(10, Math.floor(Math.log10(m))); return m / e > 5 ? 2 * e : e; };
    let out = "";

    for (let v = 0; v <= xMax; v += step(xMax)) out += `<line x1="${X(v)}" x2="${X(v)}" y1="${Y(0)}" y2="${Y(yMax)}" stroke="var(--line)"/><text x="${X(v)}" y="${Y(0) + 18}" text-anchor="middle">${num(v)}</text>`;
    for (let v = 0; v <= yMax; v += step(yMax)) out += `<line x1="${X(0)}" x2="${X(xMax)}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${X(0) - 8}" y="${Y(v) + 4}" text-anchor="end">${num(v)}</text>`;
    out += `<text x="${(X(0) + X(xMax)) / 2}" y="${H - 6}" text-anchor="middle">${esc(p.variables[0].name)} (${esc(a)})</text>`;
    out += `<text transform="translate(14 ${(Y(0) + Y(yMax)) / 2}) rotate(-90)" text-anchor="middle">${esc(p.variables[1].name)} (${esc(b)})</text>`;

    // shaded region, cut off at the edge of the chart
    const view = Model.corners(p, { [a]: xMax, [b]: yMax });
    if (view.length > 2) {
      const cx = view.reduce((t, q) => t + q[a], 0) / view.length, cy = view.reduce((t, q) => t + q[b], 0) / view.length;
      const poly = view.slice().sort((q, r) => Math.atan2(q[b] - cy, q[a] - cx) - Math.atan2(r[b] - cy, r[a] - cx));
      out += `<polygon points="${poly.map(q => `${X(q[a])},${Y(q[b])}`).join(" ")}" fill="#e4572e" fill-opacity=".16"/>`;
    }

    // a line clipped to the chart: c1·x + c2·y = rhs
    const segment = (c1, c2, rhs) => {
      const cand = [];
      if (c2) { cand.push([0, rhs / c2], [xMax, (rhs - c1 * xMax) / c2]); }
      if (c1) { cand.push([rhs / c1, 0], [(rhs - c2 * yMax) / c1, yMax]); }
      const inside = cand.filter(([x, y]) => x >= -1e-9 && x <= xMax + 1e-9 && y >= -1e-9 && y <= yMax + 1e-9);
      const uniq = inside.filter((q, i) => inside.findIndex(r => Math.abs(r[0] - q[0]) < 1e-9 && Math.abs(r[1] - q[1]) < 1e-9) === i);
      return uniq.length >= 2 ? uniq.slice(0, 2) : null;
    };

    p.constraints.forEach((c, i) => {
      const seg = segment(c.coef[a] || 0, c.coef[b] || 0, c.rhs);
      if (!seg) return;
      const col = colors[i % colors.length], [q, r] = seg;
      out += `<line x1="${X(q[0])}" y1="${Y(q[1])}" x2="${X(r[0])}" y2="${Y(r[1])}" stroke="${col}" stroke-width="2.5"/>`;
      const end = q[1] >= r[1] ? q : r, right = X(end[0]) > W * 0.62;
      out += `<text x="${right ? X(end[0]) - 6 : X(end[0]) + 6}" y="${Math.max(Y(end[1]) + 16, pad.t + 12)}" text-anchor="${right ? "end" : "start"}" style="fill:${col};font-weight:600">${esc(c.name)}</text>`;
    });

    if (s.status === "optimal") {
      const seg = segment(p.objective.coef[a], p.objective.coef[b], s.best.objective);
      if (seg) out += `<line x1="${X(seg[0][0])}" y1="${Y(seg[0][1])}" x2="${X(seg[1][0])}" y2="${Y(seg[1][1])}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="7 6"/>`;
      s.corners.forEach(c => { out += `<circle cx="${X(c.x[a])}" cy="${Y(c.x[b])}" r="5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>`; });
      const bx = s.best.x;
      out += `<circle cx="${X(bx[a])}" cy="${Y(bx[b])}" r="9" fill="#e4572e" stroke="var(--bg)" stroke-width="2"/>`;
      const right = X(bx[a]) > W * 0.6;
      out += `<text x="${right ? X(bx[a]) - 14 : X(bx[a]) + 14}" y="${Y(bx[b]) - 10}" text-anchor="${right ? "end" : "start"}" style="fill:var(--ink);font-weight:600">(${num(bx[a])}, ${num(bx[b])}) · ${esc(objText(p, s.best.objective))}</text>`;
    }
    svg.innerHTML = out;
  }
  let lastSolve = null;
  const chartWatcher = new ResizeObserver(() => { if (lastSolve) draw(lastSolve); });
  chartWatcher.observe(svg);

  // ---- tie it together
  function update() {
    lastSolve = Model.solve(P());
    renderAlgebra(); renderAnswer(lastSolve); draw(lastSolve);
    window.claude?.hot?.snapshot?.(() => ({ problems, current }));
  }
  function show(i) { current = i; renderTabs(); buildEditor(); update(); }

  $("tabs").addEventListener("click", e => { const t = e.target.closest("button[data-i]"); if (t) show(+t.dataset.i); });
  $("reset").addEventListener("click", () => { problems[current] = clone(PROBLEMS[current]); show(current); });

  function start(saved) {
    if (saved && saved.problems) { problems = saved.problems; current = saved.current || 0; }
    show(current);
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
