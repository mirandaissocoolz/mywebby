// "miranda su  loves pinterest memes": beside the name in the nav, one thing Miranda loves, in
// Figma Hand (Figma 722:775; the list is 733:2205). Every 10 seconds the pen takes the current thing
// back off, stroke by stroke, then writes the next one, with the same pen as the footer's
// "Thanks for visiting!" (about.js). "loves" stays put; only the thing changes.
//
// The lettering is Figma's own outlines (assets/loves/*.svg; Figma Hand isn't a web font). As in the
// footer, the words always show as those exact shapes, uncovered (or covered again) by a pen that
// traces each letter's outline from both ends at once.
//
// The things come in a shuffled order, a new shuffle each time round (never the same thing twice in a
// row), so a visit doesn't always start with the same one.
//
// Moving between pages carries on where it was (sessionStorage): the thing already written stays
// written, shown from the new page's very first frame (its shapes are kept too, and the pages wait
// for this script before showing: blocking="render"), and the swap comes when its 10 seconds are up. With Reduce Motion on, it just swaps.

const THINGS = [
  ["pinterest-memes", "pinterest memes"],
  ["food", "food"],
  ["passion-fruit", "passion fruit"],
  ["rainbows", "rainbows"],
  ["being-weird", "being weird"],
  ["film-cameras", "film cameras"],
  ["romance-books", "romance books"],
  ["lime-green", "lime green"],
  ["sticky-notes", "sticky notes"],
  // “i ♥ nyc” shirts: the heart is part of the drawing; it's a solid shape (outline 2 of the file),
  // so it fills in as its outline is drawn, and empties as it's erased
  ["i-love-nyc-shirts", "“i love nyc” shirts", { solid: [2] }],
];
const EVERY = 10000;   // ms each thing stays
const LOVES_W = 34;    // "loves" at 13px
const SPACE = 5;       // a space at 13px, so the thing starts 39px in, as in Figma
const H = 16;
const SPEED = 520;     // px of outline per second while writing (the footer's pace)
const ERASE = 2.2;     // erasing runs this much faster
const GAP = 0.045;     // the pen lifts briefly between strokes (s)
const KEY = "loves";

const NS = "http://www.w3.org/2000/svg";
const make = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
const still = matchMedia("(prefers-reduced-motion: reduce)");
const cache = new Map();
// The shapes are kept for the rest of the visit (sessionStorage), so the next page draws "loves …"
// straight away, with no fetch: switching pages doesn't blank it for a moment
const outline = (name) => {
  if (!cache.has(name)) {
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(`loves-shape:${name}`)); } catch {}
    cache.set(name, kept ? Promise.resolve(kept) : fetch(`/assets/loves/${name}.svg`).then((r) => r.text()).then((src) => {
      const shape = {
        w: parseFloat(src.match(/viewBox="0 0 ([\d.]+)/)?.[1]) || 0,
        ds: [...src.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]),
      };
      try { sessionStorage.setItem(`loves-shape:${name}`, JSON.stringify(shape)); } catch {}
      return shape;
    }));
  }
  return cache.get(name);
};

let uid = 0;
export async function loves(host) {
  const svg = make("svg", { height: H, viewBox: `0 0 ${LOVES_W} ${H}`, width: LOVES_W, overflow: "visible", "aria-hidden": "true" });
  const word = make("g");
  svg.append(word);
  host.append(svg);
  const lovesShape = await outline("loves");
  word.append(make("path", { d: lovesShape.ds.join(" "), class: "loves-ink" }));

  // where we are: which thing, and when it was written (shared by the pages of this visit)
  // state: { order: a shuffle of THINGS' indices, p: where we are in it, at: when it was written }
  const shuffle = (avoidFirst) => {
    const a = THINGS.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a[0] === avoidFirst) [a[0], a[1]] = [a[1], a[0]]; // no repeat across rounds
    return a;
  };
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
  const fresh = !state || !Array.isArray(state.order) || state.order.length !== THINGS.length || !(state.p >= 0 && state.p < THINGS.length);
  if (fresh) state = { order: shuffle(), p: 0, at: 0 };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

  let current = null; // { g, plan, total }
  const build = async (i) => {
    const [name, label, opts = {}] = THINGS[i];
    const shape = await outline(name);
    const id = `loves-pen-${++uid}`;
    const g = make("g", { transform: `translate(${LOVES_W + SPACE} 0)` });
    const mask = make("mask", { id, maskUnits: "userSpaceOnUse", x: -4, y: -4, width: shape.w + 8, height: H + 8 });
    // each outline's strokes, remembering which outline they came from
    const owner = [];
    const strokes = shape.ds.flatMap((d, k) => (d.match(/M[^M]+/g) || []).map((sd) => { owner.push(k); return make("path", { d: sd, class: "loves-pen" }); }));
    mask.append(...strokes);
    // solid shapes (the heart): the pen only traces their outline, so their middle is filled in the
    // mask too, as much as their outline has been drawn
    const fills = (opts.solid || []).filter((k) => shape.ds[k]).map((k) => {
      const f = make("path", { d: shape.ds[k], fill: "#fff", opacity: "0" });
      mask.append(f);
      return { f, k };
    });
    const defs = make("defs");
    defs.append(mask);
    const ink = make("path", { d: shape.ds.join(" "), class: "loves-ink", mask: `url(#${id})` });
    g.append(defs, ink);
    svg.append(g);
    let t = 0;
    const plan = strokes.map((s, n) => {
      const L = s.getTotalLength();
      const step = { s, L, at: t, dur: Math.max(0.06, L / SPEED), k: owner[n] };
      t += step.dur + GAP;
      return step;
    });
    for (const fl of fills) fl.steps = plan.filter((st) => st.k === fl.k);
    return { g, ink, plan, fills, total: t, w: LOVES_W + SPACE + shape.w, label };
  };
  // the line takes the width of the thing being written (the nav lays out around it)
  const fit = (c) => {
    svg.setAttribute("width", c.w);
    svg.setAttribute("viewBox", `0 0 ${c.w} ${H}`);
    host.setAttribute("aria-label", `loves ${c.label}`);
  };

  // k = how much of each stroke is drawn, from the pen's place in the plan at time e (s)
  const paint = (c, e) => {
    for (const st of c.plan) {
      const k = Math.min(1, Math.max(0, (e - st.at) / st.dur));
      const kk = 1 - Math.pow(1 - k, 2);
      st.s.style.visibility = kk > 0 ? "" : "hidden"; // a round tip would leave a dot before a stroke starts
      const a = (kk * st.L) / 2;
      st.s.style.strokeDasharray = kk >= 1 ? "none" : `${a} ${Math.max(0, st.L - 2 * a)} ${a}`;
      st.kk = kk;
    }
    // a solid shape fills in with its outline: from half drawn to fully drawn
    for (const fl of c.fills) {
      const d = fl.steps.reduce((m, st) => m + st.kk, 0) / (fl.steps.length || 1);
      fl.f.setAttribute("opacity", Math.min(1, Math.max(0, (d - 0.5) * 2)).toFixed(3));
    }
  };
  const run = (c, from, to, speed) => new Promise((done) => {
    const t0 = performance.now();
    const span = c.total / speed;
    const frame = (now) => {
      const p = Math.min(1, (now - t0) / 1000 / span);
      paint(c, (from + (to - from) * p) * c.total);
      if (p < 1) requestAnimationFrame(frame); else done();
    };
    requestAnimationFrame(frame);
  });
  const write = async (c) => {
    if (still.matches) { paint(c, c.total); return; }
    paint(c, 0);
    await run(c, 0, 1, 1);
  };
  const erase = async (c) => {
    if (!still.matches) {
      // run the writing backwards: the last stroke written is the first taken away
      c.ink.setAttribute("mask", c.ink.dataset.mask);
      await run(c, 1, 0, ERASE);
    }
    c.g.remove();
  };
  const show = (c) => { paint(c, c.total); c.ink.dataset.mask = c.ink.getAttribute("mask"); c.ink.removeAttribute("mask"); };

  // first thing: already written if this visit has seen it, otherwise written now
  current = await build(state.order[state.p]);
  fit(current);
  if (fresh || !state.at) {
    paint(current, 0);
    await new Promise((r) => setTimeout(r, 600));
    await write(current);
    state.at = Date.now();
    save();
  }
  show(current);

  const visible = () => document.visibilityState === "visible" ? Promise.resolve()
    : new Promise((r) => document.addEventListener("visibilitychange", function on() {
        if (document.visibilityState === "visible") { document.removeEventListener("visibilitychange", on); r(); }
      }));

  for (;;) {
    await new Promise((r) => setTimeout(r, Math.max(0, state.at + EVERY - Date.now())));
    await visible(); // no swapping while the tab is hidden: you'd miss it
    state.p++;
    if (state.p >= state.order.length) { state.order = shuffle(state.order[state.order.length - 1]); state.p = 0; }
    const next = build(state.order[state.p]).then((c) => { paint(c, 0); return c; }); // fetch while erasing
    await erase(current);
    current = await next;
    fit(current);
    await new Promise((r) => setTimeout(r, still.matches ? 0 : 250));
    await write(current);
    show(current);
    state.at = Date.now();
    save();
  }
}

const host = document.querySelector(".loves");
if (host) loves(host).catch(() => host.remove());
