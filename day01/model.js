// model.js — the optimization model for the Day 1 case.
// Pure logic: no HTML, no buttons, no colours. It takes the case data (and a plan),
// and answers three questions: does this plan fit? where are the corners? which corner is best?

const Model = (() => {

  // 1. CHECK A PLAN — how much of each limit it uses, whether it fits, and what it earns
  function evaluate(data, plan) {
    const usage = data.limits.map(L => {
      const used = data.products.reduce((sum, p) => sum + L.use[p.id] * plan[p.id], 0);
      return { id: L.id, name: L.name, unit: L.unit, available: L.available,
               used, slack: L.available - used, ok: used <= L.available + 1e-9 };
    });
    const noNegatives = data.products.every(p => plan[p.id] >= -1e-9);
    const profit = data.products.reduce((sum, p) => sum + p.profit * plan[p.id], 0);
    return { usage, feasible: noNegatives && usage.every(u => u.ok), profit };
  }

  // 2. FIND THE CORNERS — every point where two boundary lines cross and no limit is broken
  function corners(data) {
    const [a, b] = data.products.map(p => p.id);
    const lines = data.limits.map(L => ({ c1: L.use[a], c2: L.use[b], rhs: L.available }));
    lines.push({ c1: 1, c2: 0, rhs: 0 }, { c1: 0, c2: 1, rhs: 0 });   // the two axes: make none of a product

    const found = [];
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const p = lines[i], q = lines[j];
        const det = p.c1 * q.c2 - p.c2 * q.c1;
        if (Math.abs(det) < 1e-12) continue;                          // parallel lines never cross
        const plan = { [a]: tidy((p.rhs * q.c2 - p.c2 * q.rhs) / det),
                       [b]: tidy((p.c1 * q.rhs - p.rhs * q.c1) / det) };
        const fits = evaluate(data, plan).feasible;
        const isNew = !found.some(f => Math.abs(f[a] - plan[a]) < 1e-6 && Math.abs(f[b] - plan[b]) < 1e-6);
        if (fits && isNew) found.push(plan);
      }
    }
    return found;
  }

  // 3. SOLVE — the best plan of a linear model sits at a corner, so score every corner and keep the highest
  function solve(data) {
    const scored = corners(data).map(plan => ({ plan, ...evaluate(data, plan) }));
    if (!scored.length) return null;                                  // no plan fits every limit
    const best = scored.reduce((top, c) => (c.profit > top.profit ? c : top));
    best.binding = best.usage.filter(u => Math.abs(u.slack) < 1e-6).map(u => u.name);
    return { best, corners: scored };
  }

  // helper: clean off rounding dust like 35.99999999
  function tidy(x) { return Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x; }

  return { evaluate, corners, solve };
})();
