// "miranda su  loves pinterest memes": beside the name in the nav, one thing Miranda loves, in
// Figma Hand (Figma 722:775; the list is 733:2205). Every 10 seconds the pen takes the current thing
// back off, stroke by stroke, then writes the next one, with the same pen as the footer's
// "Thanks for visiting!" (about.js). "loves" stays put; only the thing changes.
//
// The lettering is Figma's own outlines (assets/loves/*.svg; Figma Hand isn't a web font). As in the
// footer, the words always show as those exact shapes, uncovered (or covered again) by a pen that
// traces each letter's outline from both ends at once.
//
// Moving between pages carries on where it was (sessionStorage): the thing already written stays
// written, and the swap comes when its 10 seconds are up. With Reduce Motion on, it just swaps.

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
  ["i-love-nyc-shirts", "i love nyc shirts"], // "i ♥ nyc shirts": the heart is part of the drawing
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
const outline = (name) => {
  if (!cache.has(name)) {
    cache.set(name, fetch(`/assets/loves/${name}.svg`).then((r) => r.text()).then((src) => ({
      w: parseFloat(src.match(/viewBox="0 0 ([\d.]+)/)?.[1]) || 0,
      ds: [...src.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]),
    })));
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
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
  const fresh = !state || !(state.i >= 0 && state.i < THINGS.length);
  if (fresh) state = { i: 0, at: 0 };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

  let current = null; // { g, plan, total }
  const build = async (i) => {
    const [name, label] = THINGS[i];
    const shape = await outline(name);
    const id = `loves-pen-${++uid}`;
    const g = make("g", { transform: `translate(${LOVES_W + SPACE} 0)` });
    const mask = make("mask", { id, maskUnits: "userSpaceOnUse", x: -4, y: -4, width: shape.w + 8, height: H + 8 });
    const strokes = shape.ds.flatMap((d) => d.match(/M[^M]+/g) || []).map((sd) => make("path", { d: sd, class: "loves-pen" }));
    mask.append(...strokes);
    const defs = make("defs");
    defs.append(mask);
    const ink = make("path", { d: shape.ds.join(" "), class: "loves-ink", mask: `url(#${id})` });
    g.append(defs, ink);
    svg.append(g);
    let t = 0;
    const plan = strokes.map((s) => {
      const L = s.getTotalLength();
      const step = { s, L, at: t, dur: Math.max(0.06, L / SPEED) };
      t += step.dur + GAP;
      return step;
    });
    return { g, ink, plan, total: t, w: LOVES_W + SPACE + shape.w, label };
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
  current = await build(state.i);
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
    state.i = (state.i + 1) % THINGS.length;
    const next = build(state.i).then((c) => { paint(c, 0); return c; }); // fetch while erasing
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
