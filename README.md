# Lightest Bridge: Truss Design with a Proof of the Optimum

A browser truss designer and Python solver that give each bar its best thickness and prove the minimum weight.

### [▶ Play in your browser](https://kursat6155.github.io/lightest-bridge/)

[![A triangular bridge weighs 39.3 kg, 20% above the optimum. More bars are added and the weight drops to the proven minimum of 32.7 kg.](docs/img/game.gif)](https://kursat6155.github.io/lightest-bridge/)

[![CI](https://github.com/Kursat6155/lightest-bridge/actions/workflows/ci.yml/badge.svg)](https://github.com/Kursat6155/lightest-bridge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-blue.svg)](https://www.python.org/)

Draw a truss. Get its exact weight. See how far it is from the lightest one possible, **with a proof that nothing lighter exists**.

You choose where the bars go. A linear program gives each bar its best thickness and reports the weight. A second linear program has already found the best layout among every possible one, together with a certificate that your browser can check in milliseconds.

## Six levels

| Level | The difficulty | Possible bars | Proven minimum |
| --- | --- | ---: | ---: |
| [Footbridge](https://kursat6155.github.io/lightest-bridge/#footbridge) | One load, one sliding support | 74 | 32.7 kg |
| [Wall bracket](https://kursat6155.github.io/lightest-bridge/#bracket) | Two anchors, a load far away | 289 | 103 kg |
| [Valley](https://kursat6155.github.io/lightest-bridge/#arch) | Three loads, supports that push back | 632 | 126 kg |
| [Road bridge](https://kursat6155.github.io/lightest-bridge/#deck) | Five loads, one sliding support | 251 | 180 kg |
| [Room for ships](https://kursat6155.github.io/lightest-bridge/#ship) | A channel that must stay clear | 328 | 110 kg |
| [Crane](https://kursat6155.github.io/lightest-bridge/#crane) | Reach over a building | 396 | 249 kg |

Weights are for loads of 100 kN, a 1 m grid and steel stressed to 160 MPa.

## Why should you believe the minimum?

Take the footbridge and let its span and height grow finer. In 1904 A. G. M. Michell showed on paper that the lightest structure for this load, built above the line of supports, needs a volume of exactly $\pi Fa/\sigma$, where $a$ is half the span. The program knows nothing about $\pi$. It finds it:

![Optimal trusses on four grids. Their volumes approach pi: 27.3%, 6.1%, 2.6% and 0.9% above.](docs/img/michell.png)

Three independent checks run on every change:

- **Exact results.** The optima approach both of Michell's closed forms, $\pi$ and $1 + \pi/2$, from above.
- **A certificate.** Each level's minimum is confirmed by virtual work, which needs no trust in the solver.
- **Two solvers.** The simplex method written for the browser agrees with HiGHS on 48 designs, including 20 that cannot stand.

The mathematics, from a hand calculation to duality, is in [**How the proof works**](docs/PROOF.md).

## Use it from Python

```bash
pip install git+https://github.com/Kursat6155/lightest-bridge
```

```python
from lightest_bridge import Problem, lower_bound, solve

nodes = [(x, y) for x in range(7) for y in range(4)]
problem = Problem(
    nodes,
    supports={(0, 0): (1, 1), (6, 0): (0, 1)},  # fixed, and sliding along x
    loads={(3, 0): (0, -1)},
)
best = solve(problem)
print(round(best.volume, 4))                                 # 10.0
print(round(lower_bound(problem, best.displacement), 4))     # 10.0
```

Volumes are in units of load × grid step / allowed stress. `best.bars` and `best.tension` hold the layout and the force in each bar.

## Limits

- **No buckling.** Real compression members must be thicker than here, above all when they are long.
- **No cost for joints, no self-weight, one load case.** Optimal layouts can have many thin bars, and some would fold sideways under a different load.
- **The minimum holds for the given joints.** A finer grid allows lighter trusses, down to Michell's limit.

These are the classic assumptions of layout optimisation. The result is a lower limit and a good starting layout, not a design you may build.

## Related projects

- [balance-the-shortest-pole](https://github.com/Kursat6155/balance-the-shortest-pole): balance a shrinking pole and compare with the proven limit for your reaction time
- [draw-a-wind-tunnel](https://github.com/Kursat6155/draw-a-wind-tunnel): draw a shape, measure its drag and beat the record; the flow solver is compared with a published benchmark
- [simulations-that-lie](https://github.com/Kursat6155/simulations-that-lie): two simulations, one with wrong physics; can you spot it?
- [grid-operator-sim](https://github.com/Kursat6155/grid-operator-sim): keep a power grid alive in a browser game on real grid physics
- [strategic-program-planner](https://github.com/Kursat6155/strategic-program-planner): optimal project schedules under limited resources and risk
- [guard-the-grid](https://github.com/Kursat6155/guard-the-grid): stop false meter readings that no alarm can see, at the lowest possible price
- [fewer-lines-more-power](https://github.com/Kursat6155/fewer-lines-more-power): switch off power lines and deliver more, with a proven maximum

## Related simulations

- [Truss FEM](https://eigenarium.com/en/sim/truss-fem/): forces and deflection in a truss.

[Eigenarium](https://eigenarium.com/en/) is my free, open collection of interactive science simulations.

## Contributing

Ideas for new levels are welcome: a level needs supports, loads and one interesting difficulty. See [CONTRIBUTING](CONTRIBUTING.md).

## Citation and author

Citation data is in [`CITATION.cff`](CITATION.cff). Written by [Kürşat Deniz](https://github.com/Kursat6155) ([kursatdeniz.me](https://kursatdeniz.me)). MIT licence.
