"""Watch the optimum approach the exact answer A. G. M. Michell published in 1904."""

import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from lightest_bridge import Problem, solve

fig, axes = plt.subplots(1, 4, figsize=(14, 3.1))
for ax, n in zip(axes, (1, 2, 4, 10), strict=True):
    nodes = [(x, y) for x in range(2 * n + 1) for y in range(n + 1)]
    problem = Problem(nodes, {(0, 0): (1, 1), (2 * n, 0): (0, 1)}, {(n, 0): (0, -1)})
    best = solve(problem)
    for (i, j), q in zip(best.bars, best.tension, strict=True):
        if abs(q) > 1e-7:
            x, y = zip(nodes[i], nodes[j], strict=True)
            colour = "#1558c0" if q > 0 else "#c22f1c"
            ax.plot([v / n for v in x], [v / n for v in y], color=colour, lw=0.6 + 3 * abs(q))
    ratio = best.volume / n
    print(f"{2 * n:2d} x {n:2d} grid: V = {ratio:.4f} F a / sigma, {ratio / math.pi - 1:+.1%}")
    above = f"{100 * (ratio / math.pi - 1):.1f}%"
    ax.set_title(f"{2 * n} × {n} grid\n{ratio:.3f}, {above} above π", fontsize=12)
    ax.set_aspect("equal")
    ax.axis("off")
fig.tight_layout()
out = Path(__file__).resolve().parents[1] / "docs/img/michell.png"
fig.savefig(out, dpi=130)
