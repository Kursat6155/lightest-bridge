import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LEVELS } from "../web/js/levels.js";
import { candidates, checkProof, segments, solve } from "../web/js/truss.js";

const byId = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

for (const level of LEVELS) {
  test(`${level.id}: the stored optimum meets the bound checked in the browser`, () => {
    const proof = checkProof(level);
    assert.equal(proof.bars, level.candidates);
    close(solve(level, level.optimum).volume, level.volume);
    close(proof.bound, level.volume);
  });
}

const vectors = JSON.parse(readFileSync(new URL("./vectors.json", import.meta.url)));
test(`browser solver agrees with HiGHS on ${vectors.length} designs`, () => {
  for (const { level, bars, volume } of vectors) {
    const mine = solve(byId[level], bars);
    if (volume === null) assert.equal(mine, null, level);
    else close(mine?.volume ?? NaN, volume);
  }
});

test("forces are in equilibrium at every free joint", () => {
  for (const level of LEVELS) {
    const { force } = solve(level, level.optimum);
    const sum = new Float64Array(2 * level.nodes.length);
    level.loads.forEach(([i, fx, fy]) => { sum[2 * i] += fx; sum[2 * i + 1] += fy; });
    level.optimum.forEach(([i, j], b) => {
      const d = [0, 1].map((k) => level.nodes[j][k] - level.nodes[i][k]);
      const L = Math.hypot(...d);
      d.forEach((v, k) => { sum[2 * i + k] += (force[b] * v) / L; sum[2 * j + k] -= (force[b] * v) / L; });
    });
    level.supports.forEach(([i, hx, hy]) => { if (hx) sum[2 * i] = 0; if (hy) sum[2 * i + 1] = 0; });
    assert.ok(sum.every((v) => Math.abs(v) < 1e-7), level.id);
  }
});

test("no solution beats the bound, and no design means no bridge", () => {
  for (const level of LEVELS) assert.equal(solve(level, []), null);
  const first = byId.footbridge;
  const all = solve(first, candidates(first));
  close(all.volume, first.volume);
});

test("long bars split at joints, and blocked boxes stay empty", () => {
  const { nodes } = byId.footbridge;
  const at = (x, y) => nodes.findIndex((n) => n[0] === x && n[1] === y);
  assert.equal(segments(byId.footbridge, at(0, 0), at(4, 0)).length, 4);
  const ship = byId.ship;
  const s = (x, y) => ship.nodes.findIndex((n) => n[0] === x && n[1] === y);
  assert.equal(segments(ship, s(0, 0), s(8, 0)), null);
  assert.equal(segments(ship, s(2, 2), s(6, 2)).length, 4);
});
