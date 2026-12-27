# How the proof works

Prerequisites: forces at a joint for part 1, matrices for part 2, linear programming for part 3.

## 1. By hand

A load $F$ hangs in the middle of a span $2a$. The simplest truss is a triangle of height $h$: two rafters, a tie along the bottom and a hanger from the top.

A bar with force $N$ and allowed stress $\sigma$ needs the area $|N|/\sigma$. With length $L$ its volume is $|N|L/\sigma$. So the weight of a truss follows from one sum, force times length:

| Bars | Force | Length | Force × length |
| --- | --- | --- | --- |
| Two rafters | $F\sqrt{a^2+h^2}/2h$ | $\sqrt{a^2+h^2}$ | $F(a^2+h^2)/h$ in total |
| Tie | $Fa/2h$ | $2a$ | $Fa^2/h$ |
| Hanger | $F$ | $h$ | $Fh$ |

The total is $F(2h + 2a^2/h)$. It is smallest at $h = a$, where $V = 4Fa/\sigma$. That is the best *triangle*. In the footbridge level it weighs 39.3 kg, 20% more than the best *truss* on the same joints.

## 2. All trusses at once

Draw every possible bar between the joints. This is called the ground structure. Give each bar two non-negative numbers, its tension $s_i$ and its compression $c_i$. Then the lightest truss solves

$$\min \sum_i L_i (s_i + c_i)/\sigma \quad \mathrm{subject\ to} \quad B(s - c) = -f, \quad s, c \ge 0$$

The matrix $B$ holds the directions of the bars, and each row says that the forces on one free joint cancel. Everything is linear. The bars that get no force simply vanish, so the program chooses the layout and the sizes together. W. Dorn, R. Gomory and H. Greenberg published this idea in 1964.

When you play, the same program runs with only your bars. That is why a useless bar costs nothing in the game.

## 3. The certificate

Take any small displacement $u$ of the joints that respects the supports. Let $\varepsilon_i$ be the strain it gives to bar $i$. For every truss in equilibrium, virtual work gives

$$f\cdot u = \sum_i N_i L_i \varepsilon_i \le \max_i|\varepsilon_i| \sum_i |N_i| L_i = \max_i|\varepsilon_i|\thinspace\sigma V$$

Rearranged, this is a limit that no truss can beat:

$$V \ge \frac{f\cdot u}{\sigma\max_i|\varepsilon_i|}$$

*Any* $u$ gives a valid limit; most give a poor one. The dual of the linear program finds the best $u$, and strong duality says that its limit equals the minimum volume. So each level ships with one displacement field. To check it, the browser computes one strain for each possible bar, a few hundred divisions, and takes the largest. It does not need to know how $u$ was found.

`lower_bound()` in [`core.py`](../lightest_bridge/core.py) and `checkProof()` in [`truss.js`](../web/js/truss.js) are this formula and nothing more. Both use ordinary floating-point numbers, so the proof is accurate to rounding, about nine digits here.

## 4. The continuous limit

With more joints the optimum approaches a continuous structure. Michell solved several cases in closed form in 1904. For the central load with half span $a$:

| Region | Exact volume | This program |
| --- | --- | --- |
| Above the line of supports | $\pi Fa/\sigma = 3.1416$ | 3.1708 on a 20 × 10 grid |
| Whole plane | $(1 + \pi/2)Fa/\sigma = 2.5708$ | 2.6111 on a 12 × 12 grid |

Every grid value lies above the exact one, as it must: a truss on a grid is one of the structures that the continuous problem already allows.

## Sources

- A. G. M. Michell, "The limits of economy of material in frame-structures", *Philosophical Magazine* 8 (47), 589–597 (1904).
- W. S. Dorn, R. E. Gomory, H. J. Greenberg, "Automatic design of optimal structures", *Journal de Mécanique* 3, 25–52 (1964).
- M. Gilbert, A. Tyas, "Layout optimization of large-scale pin-jointed frames", *Engineering Computations* 20 (8), 1044–1064 (2003).
