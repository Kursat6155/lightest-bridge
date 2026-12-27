// Truss design as a linear program, solved in the browser. No page access here.

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// Allowed stress 160 MPa, steel 7850 kg/m^3, load 100 kN, grid step 1 m.
export const KG_PER_VOLUME = (100e3 * 7850) / 160e6;

export function barLength(level, [i, j]) {
  const [a, b] = [level.nodes[i], level.nodes[j]];
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export const key = (i, j) => (i < j ? `${i}-${j}` : `${j}-${i}`);
export const parse = (k) => k.split("-").map(Number);

function crosses(p, q, [x0, y0, x1, y1]) {
  let low = 0;
  let high = 1;
  for (const [a, d, lo, hi] of [[p[0], q[0] - p[0], x0, x1], [p[1], q[1] - p[1], y0, y1]]) {
    if (d === 0) {
      if (a <= lo || a >= hi) return false;
      continue;
    }
    const t = [(lo - a) / d, (hi - a) / d].sort((x, y) => x - y);
    low = Math.max(low, t[0]);
    high = Math.min(high, t[1]);
  }
  return high - low > 1e-12;
}

const indices = new WeakMap();
export function nodeAt(level, x, y) {
  if (!indices.has(level)) indices.set(level, new Map(level.nodes.map((n, i) => [`${n}`, i])));
  return indices.get(level).get(`${x},${y}`);
}

// Split i-j at every joint it passes over. Returns null if it enters a blocked box.
export function segments(level, i, j) {
  const [p, q] = [level.nodes[i], level.nodes[j]];
  if (level.blocked.some((box) => crosses(p, q, box))) return null;
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const g = gcd(Math.abs(dx), Math.abs(dy));
  const out = [];
  let last = i;
  for (let k = 1; k <= g; k += 1) {
    const next = nodeAt(level, p[0] + (dx / g) * k, p[1] + (dy / g) * k);
    if (next === undefined) continue;
    out.push(last < next ? [last, next] : [next, last]);
    last = next;
  }
  return out;
}

export function candidates(level) {
  const out = [];
  for (let i = 0; i < level.nodes.length; i += 1) {
    for (let j = i + 1; j < level.nodes.length; j += 1) {
      if (segments(level, i, j)?.length === 1) out.push([i, j]);
    }
  }
  return out;
}

// Lightest sizing of the given bars: min sum(length * |force|) in equilibrium.
// Two-phase simplex on a dense table; designs drawn by hand are small.
export function solve(level, bars) {
  const n = level.nodes.length;
  const held = new Uint8Array(2 * n);
  for (const [i, hx, hy] of level.supports) {
    held[2 * i] = hx;
    held[2 * i + 1] = hy;
  }
  const load = new Float64Array(2 * n);
  for (const [i, fx, fy] of level.loads) {
    load[2 * i] = fx;
    load[2 * i + 1] = fy;
  }
  const used = new Uint8Array(n);
  for (const [i, j] of bars) used[i] = used[j] = 1;
  const rowOf = new Int32Array(2 * n).fill(-1);
  let m = 0;
  for (let d = 0; d < 2 * n; d += 1) {
    if (held[d]) continue;
    if (used[d >> 1]) rowOf[d] = m++;
    else if (load[d]) return null;
  }
  const count = bars.length;
  const width = 2 * count + 1; // forces in tension, forces in compression, right-hand side
  const rows = Array.from({ length: m }, () => new Float64Array(width));
  const cost = new Float64Array(width);
  bars.forEach(([i, j], b) => {
    const length = barLength(level, [i, j]);
    cost[b] = cost[count + b] = length;
    const ux = (level.nodes[j][0] - level.nodes[i][0]) / length;
    const uy = (level.nodes[j][1] - level.nodes[i][1]) / length;
    for (const [d, v] of [[2 * i, ux], [2 * i + 1, uy], [2 * j, -ux], [2 * j + 1, -uy]]) {
      if (rowOf[d] < 0) continue;
      rows[rowOf[d]][b] = v;
      rows[rowOf[d]][count + b] = -v;
    }
  });
  for (let d = 0; d < 2 * n; d += 1) if (rowOf[d] >= 0) rows[rowOf[d]][width - 1] = -load[d];
  for (const r of rows) if (r[width - 1] < 0) for (let c = 0; c < width; c += 1) r[c] = -r[c];

  const basis = new Int32Array(m).fill(-1); // -1 marks an artificial variable
  const EPS = 1e-9;
  const run = (z) => {
    for (let step = 0; step < 20000; step += 1) {
      let enter = -1;
      let best = -EPS;
      for (let c = 0; c < width - 1; c += 1) {
        if (z[c] < best) {
          enter = c;
          if (step > 500) break; // Bland's rule: slower, but it cannot cycle
          best = z[c];
        }
      }
      if (enter < 0) return true;
      let leave = -1;
      let ratio = Infinity;
      for (let r = 0; r < m; r += 1) {
        const a = rows[r][enter];
        // An artificial variable left at zero must not grow again.
        const t = basis[r] < 0 && rows[r][width - 1] < EPS && Math.abs(a) > EPS
          ? 0
          : a > EPS ? rows[r][width - 1] / a : Infinity;
        if (t < ratio - 1e-12 || (t < ratio + 1e-12 && leave >= 0 && basis[r] < basis[leave])) {
          ratio = t;
          leave = r;
        }
      }
      if (leave < 0) return false;
      const pivotRow = rows[leave];
      const pivot = pivotRow[enter];
      for (let c = 0; c < width; c += 1) pivotRow[c] /= pivot;
      for (const target of [...rows, z]) {
        if (target === pivotRow || target[enter] === 0) continue;
        const factor = target[enter];
        for (let c = 0; c < width; c += 1) target[c] -= factor * pivotRow[c];
      }
      basis[leave] = enter;
    }
    return false;
  };

  const phase1 = new Float64Array(width);
  for (const r of rows) for (let c = 0; c < width; c += 1) phase1[c] -= r[c];
  if (!run(phase1) || Math.abs(phase1[width - 1]) > 1e-7) return null;
  const phase2 = Float64Array.from(cost);
  rows.forEach((r, k) => {
    if (basis[k] < 0) return;
    const factor = cost[basis[k]];
    for (let c = 0; c < width; c += 1) phase2[c] -= factor * r[c];
  });
  if (!run(phase2)) return null;
  const force = new Float64Array(count);
  rows.forEach((r, k) => {
    const v = basis[k];
    if (v >= 0) force[v % count] += v < count ? r[width - 1] : -r[width - 1];
  });
  let volume = 0;
  bars.forEach((bar, b) => {
    if (Math.abs(force[b]) < 1e-9) force[b] = 0;
    volume += barLength(level, bar) * Math.abs(force[b]);
  });
  return { volume, force };
}

// Virtual work: volume >= load . u / max|strain| for every displacement u that
// respects the supports. This checks every possible bar and trusts no solver.
export function checkProof(level) {
  const u = Float64Array.from(level.displacement);
  for (const [i, hx, hy] of level.supports) {
    if (hx) u[2 * i] = 0;
    if (hy) u[2 * i + 1] = 0;
  }
  const bars = candidates(level);
  let largest = 0;
  for (const [i, j] of bars) {
    const dx = level.nodes[j][0] - level.nodes[i][0];
    const dy = level.nodes[j][1] - level.nodes[i][1];
    const strain = ((u[2 * j] - u[2 * i]) * dx + (u[2 * j + 1] - u[2 * i + 1]) * dy) / (dx * dx + dy * dy);
    largest = Math.max(largest, Math.abs(strain));
  }
  const work = level.loads.reduce((s, [i, fx, fy]) => s + fx * u[2 * i] + fy * u[2 * i + 1], 0);
  return { bars: bars.length, bound: Math.abs(work) / largest };
}
