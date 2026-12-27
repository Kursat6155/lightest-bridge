"""Layout optimisation of trusses as a linear program, with a checkable proof.

Units are free: lengths in grid steps, loads in units of one reference load F.
Volumes are in F * step / sigma, where sigma is the allowed stress.
"""

from dataclasses import dataclass, field
from math import gcd

import numpy as np
from scipy.optimize import linprog
from scipy.sparse import coo_matrix


@dataclass
class Problem:
    """A grid of joints with supports and loads.

    nodes     list of (x, y) integer grid positions
    supports  {node: (holds_x, holds_y)}
    loads     {node: (Fx, Fy)}
    """

    nodes: list
    supports: dict
    loads: dict
    blocked: list = field(default_factory=list)  # rectangles (x0, y0, x1, y1) with no steel

    def __post_init__(self):
        self.nodes = [tuple(n) for n in self.nodes]
        self.index = {n: i for i, n in enumerate(self.nodes)}

    def free(self):
        """Mask of the displacement components that supports do not hold."""
        mask = np.ones(2 * len(self.nodes), dtype=bool)
        for node, (hold_x, hold_y) in self.supports.items():
            i = self.index[tuple(node)]
            mask[2 * i] = not hold_x
            mask[2 * i + 1] = not hold_y
        return mask

    def load_vector(self):
        f = np.zeros(2 * len(self.nodes))
        for node, force in self.loads.items():
            i = self.index[tuple(node)]
            f[2 * i : 2 * i + 2] = force
        return f


def crosses(p, q, box):
    """True if the segment pq passes through the inside of an axis-aligned box."""
    x0, y0, x1, y1 = box
    low, high = 0.0, 1.0
    for a, d, lo, hi in ((p[0], q[0] - p[0], x0, x1), (p[1], q[1] - p[1], y0, y1)):
        if d == 0:
            if a <= lo or a >= hi:
                return False
            continue
        t0, t1 = sorted(((lo - a) / d, (hi - a) / d))
        low, high = max(low, t0), min(high, t1)
    return high - low > 1e-12


def candidate_bars(problem):
    """Every possible bar between two joints that does not pass over a third one.

    A longer bar that passes over a joint is the same as two shorter bars in line,
    so leaving it out loses nothing.
    """
    bars = []
    nodes, index = problem.nodes, problem.index
    for i, p in enumerate(nodes):
        for j in range(i + 1, len(nodes)):
            q = nodes[j]
            dx, dy = q[0] - p[0], q[1] - p[1]
            g = gcd(abs(dx), abs(dy))
            between = ((p[0] + dx // g * k, p[1] + dy // g * k) for k in range(1, g))
            if any(b in index for b in between):
                continue
            if any(crosses(p, q, box) for box in problem.blocked):
                continue
            bars.append((i, j))
    return bars


def geometry(problem, bars):
    """Bar lengths and the equilibrium matrix B: B @ tension = -load on free joints."""
    xy = np.array(problem.nodes, dtype=float)
    ends = np.array(bars, dtype=int).reshape(-1, 2)
    d = xy[ends[:, 1]] - xy[ends[:, 0]]
    length = np.hypot(d[:, 0], d[:, 1])
    unit = d / length[:, None]
    m = len(ends)
    rows = np.concatenate([2 * ends[:, 0], 2 * ends[:, 0] + 1, 2 * ends[:, 1], 2 * ends[:, 1] + 1])
    values = np.concatenate([unit[:, 0], unit[:, 1], -unit[:, 0], -unit[:, 1]])
    B = coo_matrix((values, (rows, np.tile(np.arange(m), 4))), shape=(2 * len(xy), m)).tocsr()
    return length, B


@dataclass
class Solution:
    volume: float
    bars: list
    tension: np.ndarray  # positive in tension, negative in compression
    displacement: np.ndarray  # the virtual displacement that proves optimality


def solve(problem, bars=None):
    """Lightest truss that uses only the given bars (default: every possible bar).

    Returns None when these bars cannot carry the load.
    """
    bars = candidate_bars(problem) if bars is None else list(bars)
    if not bars:
        return None
    length, B = geometry(problem, bars)
    free = problem.free()
    A = B[free]
    f = problem.load_vector()[free]
    from scipy.sparse import hstack

    result = linprog(
        np.concatenate([length, length]),
        A_eq=hstack([A, -A]),
        b_eq=-f,
        bounds=(0, None),
        method="highs-ds",
    )
    if result.status == 2:
        return None
    if result.status != 0:
        raise RuntimeError(result.message)
    m = len(bars)
    u = np.zeros(len(free))
    u[free] = -result.eqlin.marginals
    return Solution(result.fun, bars, result.x[:m] - result.x[m:], u)


def lower_bound(problem, displacement, bars=None):
    """A volume that no truss on this grid can beat, from any virtual displacement.

    Virtual work: for any displacement u that respects the supports,
        load . u = sum(tension * elongation) <= max|strain| * sum(|tension| * length),
    and the last sum is the volume. So volume >= load . u / max|strain|.
    The proof needs no trust in the solver that produced u.
    """
    bars = candidate_bars(problem) if bars is None else bars
    u = np.where(problem.free(), displacement, 0.0)
    length, B = geometry(problem, bars)
    strain = np.abs(B.T @ u) / length
    return float(abs(problem.load_vector() @ u) / strain.max())
