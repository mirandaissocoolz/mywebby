// Glimmers in a part of the page: every second or so a small group of tiny twinkles (the same ones
// as About, from header-glimmer.js) appears somewhere in the zone, in the part of it that's on
// screen, never on text, links or photos. Several zones can run at once (the whole page, plus
// extra in the header and the footer). None with Reduce Motion on, on phones, or while the tab is
// hidden.
//
// glimmerZone(zone, { avoid, every, maxGroups, perGroup, radius, size, seconds, keepClear, start })
//   zone:  a positioned element; the twinkles go in a layer covering it
//   avoid: a selector for what they stay off

import { glimmer } from "./header-glimmer.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 800px)");
const rand = (a, b) => a + Math.random() * (b - a);

export function glimmerZone(zone, opts = {}) {
  if (!zone || !("animate" in Element.prototype)) return;
  const G = { every: [0.55, 1.3], maxGroups: 4, perGroup: [2, 5], radius: 44, size: [6, 15], seconds: [1.2, 2.0], keepClear: 14, start: 1.2, avoid: "", ...opts };
  const layer = document.createElement("div");
  layer.className = "glimmer-zone";
  layer.setAttribute("aria-hidden", "true");
  zone.append(layer);
  let live = 0;

  const spawn = () => {
    const L = layer.getBoundingClientRect();
    if (!L.width || L.bottom < 0 || L.top > innerHeight) return;   // the zone is off screen
    const k = layer.offsetWidth / L.width || 1;                   // the page may be zoomed: work in its own px
    const W = layer.offsetWidth, R = G.radius;
    // the part of the zone in the window right now
    const top = Math.max(0, -L.top * k) + R, bottom = Math.min(layer.offsetHeight, (innerHeight - L.top) * k) - R;
    if (bottom - top < R) return;
    const rects = [];
    if (G.avoid) for (const el of zone.querySelectorAll(G.avoid)) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      rects.push({ x0: (r.left - L.left) * k, y0: (r.top - L.top) * k, x1: (r.right - L.left) * k, y1: (r.bottom - L.top) * k });
    }
    const clear = (x, y, m) => rects.every((r) => x < r.x0 - m || x > r.x1 + m || y < r.y0 - m || y > r.y1 + m);
    let cx, cy, tries = 0;
    do { cx = rand(R + 10, W - R - 10); cy = rand(top, Math.max(top, bottom)); } while (!clear(cx, cy, G.keepClear + R * 0.4) && ++tries < 50);
    if (tries >= 50) return;
    const n = Math.round(rand(G.perGroup[0], G.perGroup[1]));
    let done = 0;
    live++;
    const end = () => { if (++done === n) live--; };
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), dist = i === 0 ? 0 : rand(0.3, 1) * R;
      const x = cx + Math.cos(a) * dist, y = cy + Math.sin(a) * dist;
      if (i > 0 && !clear(x, y, G.keepClear)) { end(); continue; }
      // the first sparkle is the group's biggest; the rest are smaller
      const s = i === 0 ? G.size[1] : rand(G.size[0], G.size[1] * 0.75);
      glimmer(layer, x, y, s, { delay: i === 0 ? 0 : rand(80, 700), seconds: rand(G.seconds[0], G.seconds[1]), peak: rand(0.7, 1) })
        .addEventListener("finish", end);
    }
  };
  const tick = () => {
    if (!still.matches && !narrow.matches && !document.hidden && live < G.maxGroups) spawn();
    setTimeout(tick, rand(G.every[0], G.every[1]) * 1000);
  };
  setTimeout(tick, G.start * 1000);
}
