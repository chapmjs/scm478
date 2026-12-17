// model.js — one model for any linear program with two decision variables.
// Pure logic: no HTML. It reads a problem from problems.js and never mentions Wyndor or Profit & Gambit.
// It handles max or min, and <=, >= or = constraints, and it says when a problem has no answer.

const Model = (() => {
  const EPS = 1e-7;     // how close counts as "equal" (computers round a little)
  const BIG = 1e7;      // a fence far out, used to spot a region that never ends

  // 1. CHECK A PLAN — the objective, and for each constraint how much is used and whether it holds
  function evaluate(problem, x) {
    const ids = problem.variables.map(v => v.id);
    const rows = problem.constraints.map(c => {
      const used = ids.reduce((sum, id) => sum + (c.coef[id] || 0) * x[id], 0);
      const ok = c.sign === "<=" ? used <= c.rhs + EPS
               : c.sign === ">=" ? used >= c.rhs - EPS
               : Math.abs(used - c.rhs) <= EPS;
      const gap = c.sign === ">=" ? used - c.rhs : c.rhs - used;   // slack for <=, surplus for >=
      return { name: c.name, unit: c.unit, sign: c.sign, rhs: c.rhs, used, gap, ok };
    });
    const objective = ids.reduce((sum, id) => sum + problem.objective.coef[id] * x[id], 0);
    const noNegatives = ids.every(id => x[id] >= -EPS);
    return { rows, objective, feasible: noNegatives && rows.every(r => r.ok) };
  }

  // 2. FIND THE CORNERS — where two boundary lines cross without breaking any constraint
  //    (an optional box adds a fence, so a region that never ends can still be drawn)
  function corners(problem, box) {
    const [a, b] = problem.variables.map(v => v.id);
    const lines = problem.constraints.map(c => ({ c1: c.coef[a] || 0, c2: c.coef[b] || 0, rhs: c.rhs }));
    lines.push({ c1: 1, c2: 0, rhs: 0 }, { c1: 0, c2: 1, rhs: 0 });            // the two axes
    if (box) lines.push({ c1: 1, c2: 0, rhs: box[a] }, { c1: 0, c2: 1, rhs: box[b] });

    const found = [];
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const p = lines[i], q = lines[j];
        const det = p.c1 * q.c2 - p.c2 * q.c1;
        if (Math.abs(det) < 1e-12) continue;                                  // parallel lines never cross
        const x = { [a]: tidy((p.rhs * q.c2 - p.c2 * q.rhs) / det),
                    [b]: tidy((p.c1 * q.rhs - p.rhs * q.c1) / det) };
        const insideBox = !box || (x[a] <= box[a] + EPS && x[b] <= box[b] + EPS);
        const isNew = !found.some(f => Math.abs(f[a] - x[a]) < 1e-6 && Math.abs(f[b] - x[b]) < 1e-6);
        if (insideBox && isNew && evaluate(problem, x).feasible) found.push(x);
      }
    }
    return found;
  }

  // 3. SOLVE — score every corner and keep the best; report if there is no answer
  function solve(problem) {
    const [a, b] = problem.variables.map(v => v.id);
    const all = corners(problem, { [a]: BIG, [b]: BIG }).map(x => ({ x, ...evaluate(problem, x) }));
    if (!all.length) return { status: "infeasible" };                         // no plan meets every constraint

    const better = (u, v) => (problem.sense === "max" ? u > v + EPS : u < v - EPS);
    const pickBest = list => list.reduce((top, c) => (better(c.objective, top.objective) ? c : top));
    const onFence = c => c.x[a] >= BIG - 1 || c.x[b] >= BIG - 1;
    const real = all.filter(c => !onFence(c));

    if (!real.length || better(pickBest(all).objective, pickBest(real).objective))
      return { status: "unbounded" };                                         // the objective can improve forever

    const best = pickBest(real);
    best.binding = best.rows.filter(r => Math.abs(r.gap) < 1e-6).map(r => r.name);
    const ties = real.filter(c => Math.abs(c.objective - best.objective) <= 1e-6 * Math.max(1, Math.abs(best.objective)));
    return { status: "optimal", best, corners: real, multiple: ties.length > 1 };
  }

  // helper: clean off rounding dust like 5.9999999
  function tidy(v) { return Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) + 0 : v; }

  return { evaluate, corners, solve };
})();
