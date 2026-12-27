import math

import numpy as np
import pytest

from lightest_bridge import Problem, candidate_bars, lower_bound, solve
from lightest_bridge.levels import LEVELS

PIN, ROLLER = (1, 1), (0, 1)


def michell(n, below=0):
    """Central load between a pin and a roller; joints above (and below) the line."""
    nodes = [(x, y) for x in range(2 * n + 1) for y in range(-below, n + 1)]
    return Problem(nodes, {(0, 0): PIN, (2 * n, 0): ROLLER}, {(n, 0): (0, -1)})


def test_triangle_by_hand():
    # Span 2a = 2, height 1: V = F (2h + 2a^2/h) = 4 for a = h = 1.
    assert solve(michell(1)).volume == pytest.approx(4)


def test_vertical_hanger():
    p = Problem([(0, 0), (0, 3)], {(0, 3): PIN}, {(0, 0): (0, -2)})
    s = solve(p)
    assert s.volume == pytest.approx(6)
    assert s.tension == pytest.approx([2])


def test_converges_to_michell_from_above():
    # Michell (1904): pi F a when steel must stay above the line of supports.
    ratios = [solve(michell(n)).volume / n for n in (1, 2, 4, 8)]
    assert all(a > b for a, b in zip(ratios, ratios[1:], strict=False))
    assert math.pi < ratios[-1] < 1.02 * math.pi


def test_converges_to_michell_full_plane():
    # Michell (1904): (1 + pi/2) F a when steel may also go below.
    ratio = solve(michell(4, below=4)).volume / 4
    assert 1 + math.pi / 2 < ratio < 1.05 * (1 + math.pi / 2)


@pytest.mark.parametrize("item", LEVELS, ids=lambda x: x["id"])
def test_level_is_proven(item):
    p = item["problem"]
    bars = candidate_bars(p)
    s = solve(p, bars)
    assert lower_bound(p, s.displacement, bars) == pytest.approx(s.volume, rel=1e-9)


def test_any_displacement_gives_a_valid_bound():
    rng = np.random.default_rng(0)
    p = LEVELS[1]["problem"]
    best = solve(p).volume
    for _ in range(50):
        assert lower_bound(p, rng.normal(size=2 * len(p.nodes))) <= best + 1e-9


def test_impossible_design_returns_none():
    p = michell(2)
    assert solve(p, []) is None
    assert solve(p, [(p.index[(0, 0)], p.index[(0, 1)])]) is None


def test_blocked_box_is_respected():
    p = LEVELS[4]["problem"]
    x0, y0, x1, y1 = p.blocked[0]
    for i, j in candidate_bars(p):
        a, b = np.array(p.nodes[i]), np.array(p.nodes[j])
        for t in np.linspace(0, 1, 41):
            x, y = a + t * (b - a)
            assert not (x0 + 1e-9 < x < x1 - 1e-9 and y0 + 1e-9 < y < y1 - 1e-9)


def test_readme_numbers():
    from pathlib import Path

    text = (Path(__file__).parents[1] / "README.md").read_text(encoding="utf-8")
    kg = 100e3 * 7850 / 160e6
    for item in LEVELS:
        p = item["problem"]
        bars = candidate_bars(p)
        w = solve(p, bars).volume * kg
        shown = f"{w:.1f}" if w < 100 else f"{w:.0f}"
        assert f"#{item['id']})" in text
        row = next(x for x in text.splitlines() if f"#{item['id']})" in x)
        assert row.endswith(f"| {len(bars)} | {shown} kg |")
    code = text.split("```python\n")[1].split("```")[0]
    printed = []
    exec(code, {"print": printed.append})
    assert [f"{v}" in text for v in printed] == [True, True]
    assert printed[0] == printed[1] == 10.0
