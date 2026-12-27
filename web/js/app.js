import { LEVELS } from "./levels.js";
import { KG_PER_VOLUME, checkProof, key, nodeAt, parse, segments, solve } from "./truss.js";

const $ = (id) => document.getElementById(id);
const PAGE = "https://kursat6155.github.io/lightest-bridge/";
const NS = "http://www.w3.org/2000/svg";
const kg = (volume) => {
  const v = volume * KG_PER_VOLUME;
  return `${v < 100 ? v.toFixed(1) : v.toFixed(0)} kg`;
};
const over = (volume, level) => volume / level.volume - 1;
const percent = (x) => (x < 0.1 ? `${Math.max(0.1, 100 * x).toFixed(1)}%` : `${(100 * x).toFixed(0)}%`);

let current = 0;
let selected = null;
let revealed = false;
let notice = "";
const designs = LEVELS.map(() => new Set());
const history = LEVELS.map(() => []);
let hinted = LEVELS.map(() => 0);
let best = LEVELS.map(() => null);

try {
  const saved = JSON.parse(localStorage.getItem("lightest-bridge"));
  if (Array.isArray(saved)) best = LEVELS.map((_, i) => (Number.isFinite(saved[i]) ? saved[i] : null));
} catch { /* private mode or damaged data: start fresh */ }

function save() {
  try { localStorage.setItem("lightest-bridge", JSON.stringify(best)); } catch { /* not stored */ }
}

function el(name, attributes, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
  parent?.append(e);
  return e;
}

function mirrorOf(level, i) {
  const width = Math.max(...level.nodes.map((n) => n[0]));
  return nodeAt(level, width - level.nodes[i][0], level.nodes[i][1]);
}

function remember() {
  history[current].push([...designs[current]]);
}

function toggle(i, j) {
  const level = LEVELS[current];
  const parts = segments(level, i, j);
  if (!parts) {
    notice = "No steel may enter the blue area.";
    return;
  }
  remember();
  const design = designs[current];
  const all = [...parts];
  if (level.mirror && $("mirror").checked) {
    all.push(...parts.map(([a, b]) => [mirrorOf(level, a), mirrorOf(level, b)]));
  }
  const keys = [...new Set(all.map(([a, b]) => key(a, b)))];
  const remove = parts.every(([a, b]) => design.has(key(a, b)));
  keys.forEach((k) => (remove ? design.delete(k) : design.add(k)));
}

function choose(i) {
  notice = "";
  if (selected === null) selected = i;
  else {
    if (selected !== i) toggle(selected, i);
    selected = null;
  }
  update();
}

function line(level, k, className, width, parent) {
  const [a, b] = parse(k).map((i) => level.nodes[i]);
  el("line", { x1: a[0], y1: -a[1], x2: b[0], y2: -b[1], class: `bar ${className}`, "stroke-width": width }, parent);
}

function draw(level, bars, result) {
  const focused = document.activeElement?.dataset?.joint;
  const xs = level.nodes.map((n) => n[0]);
  const ys = level.nodes.map((n) => n[1]);
  const [w, h] = [Math.max(...xs), Math.max(...ys)];
  const svg = el("svg", { viewBox: `-0.7 ${-h - 0.6} ${w + 1.4} ${h + 1.9}`, role: "group", "aria-label": "Drawing board" });
  for (const [x0, , x1, y1] of level.blocked) {
    const right = Math.min(x1, w + 0.7);
    el("rect", { x: x0 + 0.12, y: -y1 + 0.12, width: right - x0 - (x1 > w ? 0.12 : 0.24), height: y1 + 1.2, class: "blocked" }, svg);
  }
  if (revealed) {
    const answer = solve(level, level.optimum);
    level.optimum.forEach((b, n) => line(level, key(...b), "ghost", 0.1 + 0.07 * Math.sqrt(Math.abs(answer.force[n])), svg));
  }
  bars.forEach(([i, j], n) => {
    const q = result?.force[n] ?? 0;
    const className = q > 0 ? "pull" : q < 0 ? "push" : "idle";
    line(level, key(i, j), className, q ? 0.05 + 0.08 * Math.sqrt(Math.abs(q)) : 0.05, svg);
  });
  for (const [i, hx] of level.supports) {
    const [x, y] = level.nodes[i];
    const g = el("g", { transform: `translate(${x} ${-y})`, class: "support" }, svg);
    el("path", { d: "M0 0.1 L0.28 0.5 L-0.28 0.5 Z" }, g);
    if (!hx) for (const c of [-0.16, 0.16]) el("circle", { cx: c, cy: 0.61, r: 0.09 }, g);
    else el("rect", { x: -0.36, y: 0.52, width: 0.72, height: 0.08 }, g);
  }
  for (const [i] of level.loads) {
    const [x, y] = level.nodes[i];
    const g = el("g", { transform: `translate(${x} ${-y})`, class: "load" }, svg);
    el("line", { x1: 0, y1: 0.15, x2: 0, y2: 0.7 }, g);
    el("path", { d: "M0 0.95 L0.15 0.65 L-0.15 0.65 Z", "stroke-width": 0 }, g);
  }
  const names = new Map([...level.supports.map(([i]) => [i, ", support"]), ...level.loads.map(([i]) => [i, ", load"])]);
  level.nodes.forEach(([x, y], i) => {
    const g = el("g", {
      class: `joint${selected === i ? " on" : ""}`, tabindex: 0, role: "button", "data-joint": i,
      "aria-label": `Joint ${x}, ${y}${names.get(i) ?? ""}`, "aria-pressed": selected === i,
    }, svg);
    el("circle", { cx: x, cy: -y, r: selected === i ? 0.24 : 0.46, class: "hit" }, g);
    el("circle", { cx: x, cy: -y, r: 0.09, class: "dot" }, g);
    g.onclick = () => choose(i);
    g.onkeydown = (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      choose(i);
    };
  });
  $("board").replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-joint="${focused}"]`)?.focus({ preventScroll: true });
}

function describe(level, bars, result) {
  const target = `The lightest possible weighs ${kg(level.volume)}.`;
  if (notice) return notice;
  if (selected !== null) return "Now tap a second joint. The same two joints again remove the bar.";
  if (!bars.length) return `${target} Tap two joints to start.`;
  if (!result) return `Not standing yet: these bars cannot bring the load to the supports. ${target}`;
  const extra = over(result.volume, level);
  if (extra < 1e-6) {
    return `<strong>${kg(result.volume)}. Perfect.</strong> It is proven that nobody can draw a lighter one on these joints.`;
  }
  return `<strong>${kg(result.volume)}</strong>, ${percent(extra)} above the lightest possible (${kg(level.volume)}).`;
}

function update() {
  const level = LEVELS[current];
  const bars = [...designs[current]].map(parse);
  const result = bars.length ? solve(level, bars) : null;
  draw(level, bars, result);
  $("status").innerHTML = describe(level, bars, result);
  const gauge = $("gauge");
  gauge.firstElementChild.style.width = result ? `${100 * (level.volume / result.volume)}%` : "0";
  gauge.className = result && over(result.volume, level) < 1e-6 ? "best" : "";
  if (result && !revealed && !hinted[current]) {
    const extra = Math.max(0, over(result.volume, level));
    if (best[current] === null || extra < best[current]) {
      best[current] = extra;
      save();
    }
  }
  $("undo").disabled = !history[current].length;
  $("clear").disabled = !bars.length;
  $("copy").disabled = !result;
  [...$("levels").children].forEach((b, i) => {
    b.setAttribute("aria-current", i === current);
    b.lastElementChild.textContent = best[i] === null ? "\u2013" : best[i] < 1e-6 ? "perfect" : `+${percent(best[i])}`;
  });
}

function open(index) {
  current = index;
  selected = null;
  revealed = false;
  notice = "";
  const level = LEVELS[current];
  $("title").textContent = level.title;
  $("text").textContent = level.text;
  $("mirror-label").hidden = !level.mirror;
  $("reveal").setAttribute("aria-pressed", false);
  $("proof").textContent = "";
  $("share").hidden = true;
  $("copy").textContent = "Copy my result";
  update();
}

LEVELS.forEach((level, i) => {
  const b = document.createElement("button");
  b.append(level.title.replace(/^The /, "").replace(/^./, (c) => c.toUpperCase()), document.createElement("small"));
  b.onclick = () => open(i);
  $("levels").append(b);
});

$("undo").onclick = () => {
  designs[current] = new Set(history[current].pop());
  selected = null;
  notice = "";
  update();
};
$("clear").onclick = () => {
  remember();
  designs[current] = new Set();
  hinted[current] = 0;
  selected = null;
  notice = "";
  update();
};
$("hint").onclick = () => {
  const level = LEVELS[current];
  const missing = level.optimum.filter((b) => !designs[current].has(key(...b)));
  selected = null;
  if (!missing.length) notice = "You already have every bar of the lightest bridge.";
  else {
    remember();
    hinted[current] += 1;
    designs[current].add(key(...missing[Math.floor(Math.random() * missing.length)]));
    notice = "";
  }
  update();
};
$("reveal").onclick = () => {
  revealed = !revealed;
  if (revealed) hinted[current] += 1;
  $("reveal").setAttribute("aria-pressed", revealed);
  update();
};
$("next").onclick = () => {
  open((current + 1) % LEVELS.length);
  $("levels").scrollIntoView({ block: "start" });
};
$("prove").onclick = () => {
  const level = LEVELS[current];
  const { bars, bound } = checkProof(level);
  $("proof").textContent =
    `Checked all ${bars} possible bars of "${level.title}". None stretches beyond the limit, so every design weighs at least ${kg(bound)}. ` +
    `A design with ${kg(level.volume)} exists, so it is the lightest.`;
};
$("copy").onclick = async () => {
  const level = LEVELS[current];
  const { volume } = solve(level, [...designs[current]].map(parse));
  const extra = over(volume, level);
  const helped = hinted[current] ? " (with hints)" : "";
  const link = `${PAGE}#${level.id}`;
  const text = extra < 1e-6
    ? `I drew the lightest possible bridge${helped}: ${kg(volume)}, proven. Level: ${level.title}\n${link}`
    : `My bridge is ${percent(extra)} heavier than the lightest possible${helped}. Level: ${level.title}. Can you do better?\n${link}`;
  try {
    await navigator.clipboard.writeText(text);
    $("copy").textContent = "Copied";
  } catch {
    $("share").hidden = false;
    $("share").value = text;
    $("share").select();
  }
};

function fromAddress() {
  open(Math.max(0, LEVELS.findIndex((l) => l.id === location.hash.slice(1))));
}
addEventListener("hashchange", fromAddress);
fromAddress();
