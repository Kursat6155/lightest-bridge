"""The levels of the browser game. Grid step 1 m, reference load 100 kN."""

from .core import Problem

PIN = (1, 1)
ROLLER = (0, 1)


def grid(width, height, blocked=()):
    inside = [
        (x, y)
        for x in range(width + 1)
        for y in range(height + 1)
        if not any(x0 < x < x1 and y0 < y < y1 for x0, y0, x1, y1 in blocked)
    ]
    return Problem(inside, {}, {}, list(blocked))


def level(width, height, supports, loads, blocked=()):
    p = grid(width, height, blocked)
    return Problem(p.nodes, supports, loads, list(blocked))


LEVELS = [
    {
        "id": "footbridge",
        "title": "The footbridge",
        "text": "One load in the middle, one support at each end. "
        "The left support is fixed, the right one can slide.",
        "mirror": True,
        "problem": level(4, 2, {(0, 0): PIN, (4, 0): ROLLER}, {(2, 0): (0, -1)}),
    },
    {
        "id": "bracket",
        "title": "The wall bracket",
        "text": "Hold the load away from the wall. You can use two anchors.",
        "mirror": False,
        "problem": level(5, 4, {(0, 1): PIN, (0, 3): PIN}, {(5, 2): (0, -1)}),
    },
    {
        "id": "arch",
        "title": "The valley",
        "text": "Both supports are fixed now, so they can also push sideways. Three loads.",
        "mirror": True,
        "problem": level(
            8, 4, {(0, 0): PIN, (8, 0): PIN}, {(2, 0): (0, -1), (4, 0): (0, -1), (6, 0): (0, -1)}
        ),
    },
    {
        "id": "deck",
        "title": "The road bridge",
        "text": "Five loads along the road, and the right support slides.",
        "mirror": True,
        "problem": level(
            6, 3, {(0, 0): PIN, (6, 0): ROLLER}, {(x, 0): (0, -1) for x in range(1, 6)}
        ),
    },
    {
        "id": "ship",
        "title": "Room for ships",
        "text": "The road is on top. No steel may enter the shipping channel.",
        "mirror": True,
        "problem": level(
            8,
            4,
            {(0, 0): PIN, (8, 0): PIN},
            {(x, 3): (0, -1) for x in (1, 3, 5, 7)},
            [(2, -1, 6, 2)],
        ),
    },
    {
        "id": "crane",
        "title": "The crane",
        "text": "Reach over the building. Both feet are fixed to the ground.",
        "mirror": False,
        "problem": level(7, 6, {(0, 0): PIN, (2, 0): PIN}, {(7, 5): (0, -1)}, [(3, -1, 8, 4)]),
    },
]
