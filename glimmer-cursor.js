// The shooting star on Home turns the pointer into a glimmer: the cursor becomes a small white
// twinkle and moving it leaves a trail of glimmers (the same twinkles as the header,
// header-glimmer.js) that fade behind it. Clicking the star again puts the normal cursor back.
// The choice is remembered on this device. With Reduce Motion on, only the cursor changes.

import { glimmer } from "./header-glimmer.js";

const TRAIL = {
  every: 22,             // px of pointer travel between glimmers
  size: [6, 15],         // glimmer size (px)
  seconds: [0.7, 1.15],  // how long each twinkles
  spread: 10,            // how far from the pointer each one lands (px)
  fall: 14,              // how far each drifts down as it fades (px)
  max: 40,               // most glimmers on screen at once
};
const KEY = "glimmer-cursor";

const star = document.querySelector(".shooting-star");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const rand = (a, b) => a + Math.random() * (b - a);

if (star) {
  // the trail lives outside the zoomed page, so it lines up with the pointer in screen px
  const layer = document.createElement("div");
  layer.className = "cursor-glimmers";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);

  let on = false, last = null, live = 0;

  function set(v) {
    on = v;
    star.setAttribute("aria-pressed", String(on));
    star.setAttribute("aria-label", on ? "Turn off glimmer cursor" : "Glimmer cursor");
    document.documentElement.classList.toggle("glimmer-cursor", on);
    try { on ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch {}
    last = null;
  }

  star.addEventListener("click", () => {
    set(!on);
    if (on) burst(star);
  });

  // a little puff of glimmers from the star when it's switched on
  function burst(el) {
    if (reduceMotion.matches) return;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < 7; i++) {
      const a = rand(0, Math.PI * 2), d = rand(14, 42);
      glimmer(layer, x, y, rand(5, 12), { delay: rand(0, 160), seconds: rand(0.7, 1.1), dx: Math.cos(a) * d, dy: Math.sin(a) * d });
    }
  }

  addEventListener("pointermove", (e) => {
    if (!on || reduceMotion.matches || (e.pointerType !== "mouse" && e.pointerType !== "pen")) return;
    if (!last) { last = { x: e.clientX, y: e.clientY }; return; }
    const d = Math.hypot(e.clientX - last.x, e.clientY - last.y);
    if (d < TRAIL.every || live >= TRAIL.max) return;
    last = { x: e.clientX, y: e.clientY };
    const a = rand(0, Math.PI * 2), r = rand(0, TRAIL.spread);
    live++;
    glimmer(layer, e.clientX + Math.cos(a) * r, e.clientY + Math.sin(a) * r, rand(TRAIL.size[0], TRAIL.size[1]), {
      seconds: rand(TRAIL.seconds[0], TRAIL.seconds[1]),
      peak: rand(0.7, 1),
      dx: rand(-6, 6),
      dy: TRAIL.fall * rand(0.5, 1),
    }).addEventListener("finish", () => live--);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { last = null; });

  let saved = false;
  try { saved = localStorage.getItem(KEY) === "1"; } catch {}
  set(saved && matchMedia("(hover: hover)").matches);
}
