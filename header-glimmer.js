// Header glimmers: every few seconds a small group of tiny white sparkles twinkles somewhere in the
// header (over the gradient or the empty dark), then fades away. Kept small so it stays subtle.
// They never land on the text, and they twinkle on top of the unicorn too. Nothing appears with Reduce Motion on, on phones, or
// while the tab is hidden. glimmer() is also used by the unicorn's horn (horn-sparkle.js).

const SETTINGS = {
  everySeconds: [1.3, 2.8],   // wait between groups (random in this range)
  maxGroups: 3,               // groups twinkling at the same time
  perGroup: [2, 5],           // sparkles in a group
  groupRadius: 46,            // how far a group's sparkles spread from its centre (px)
  size: [6, 15],              // sparkle size (px): the biggest in a group gets the top of the range
  twinkleSeconds: [1.1, 1.9], // how long one sparkle lasts
  keepClear: 18,              // px kept clear around the text
};

const STAR = "M0 -10C0.35 -1.3 1.3 -0.35 10 0C1.3 0.35 0.35 1.3 0 10C-0.35 1.3 -1.3 0.35 -10 0C-1.3 -0.35 -0.35 -1.3 0 -10Z";   // a thin-rayed 4-point twinkle

// One twinkle at (x, y) inside parent (a positioned element): it grows, turns a little and fades.
// Optional dx, dy make it drift that far (px) while it twinkles. Returns its Animation.
export function glimmer(parent, x, y, size, { delay = 0, seconds = 1.5, peak = 1, dx = 0, dy = 0 } = {}) {
  const el = document.createElement("span");
  el.className = "glimmer";
  el.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px`;
  el.innerHTML = `<svg viewBox="-10 -10 20 20"><path d="${STAR}"/></svg>`;
  parent.append(el);
  const spin = (Math.random() - 0.5) * 100;
  const at = (f) => `translate(calc(-50% + ${(dx * f).toFixed(1)}px), calc(-50% + ${(dy * f).toFixed(1)}px))`;
  const anim = el.animate([
    { opacity: 0, transform: `${at(0)} scale(0) rotate(0deg)` },
    { opacity: peak, transform: `${at(0.55)} scale(1) rotate(${spin * 0.5}deg)`, offset: 0.4 },
    { opacity: 0, transform: `${at(1)} scale(0.2) rotate(${spin}deg)` },
  ], { duration: seconds * 1000, delay, easing: "ease-in-out", fill: "both" });
  anim.onfinish = () => el.remove();
  return anim;
}

const hero = document.querySelector(".hero");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 800px)");

if (hero && "animate" in Element.prototype) {
  const layer = document.createElement("div");
  layer.className = "glimmers";
  layer.setAttribute("aria-hidden", "true");
  hero.append(layer);

  const rand = (a, b) => a + Math.random() * (b - a);
  let live = 0;

  // places to stay off, in the layer's own px (the page is zoomed, so undo that)
  function blocked() {
    const L = layer.getBoundingClientRect();
    const k = layer.offsetWidth / L.width || 1;
    const els = document.querySelectorAll(".hello, .nav, .welcome, .contact-toggle");
    return [...els].map((el) => {
      const r = el.getBoundingClientRect();
      return { x0: (r.left - L.left) * k, y0: (r.top - L.top) * k, x1: (r.right - L.left) * k, y1: (r.bottom - L.top) * k };
    }).filter((r) => r.x1 > r.x0 && r.y1 > r.y0);
  }
  const clear = (x, y, rects, m) => rects.every((r) => x < r.x0 - m || x > r.x1 + m || y < r.y0 - m || y > r.y1 + m);

  function spawnGroup() {
    const W = layer.offsetWidth, H = layer.offsetHeight;
    if (!W || !H) return;
    const rects = blocked();
    const R = SETTINGS.groupRadius;
    // find a spot for the group's centre with room around it
    let cx, cy, tries = 0;
    do { cx = rand(R, W - R); cy = rand(R, H - R); } while (!clear(cx, cy, rects, SETTINGS.keepClear + R * 0.5) && ++tries < 40);
    if (tries >= 40) return;

    const n = Math.round(rand(SETTINGS.perGroup[0], SETTINGS.perGroup[1]));
    let done = 0;
    live++;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), d = i === 0 ? 0 : rand(0.3, 1) * R;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (i > 0 && !clear(x, y, rects, SETTINGS.keepClear)) { if (++done === n) live--; continue; }
      // the first sparkle is the group's biggest; the rest are smaller
      const s = i === 0 ? SETTINGS.size[1] : rand(SETTINGS.size[0], SETTINGS.size[1] * 0.75);
      const anim = glimmer(layer, x, y, s, {
        delay: i === 0 ? 0 : rand(80, 700),
        seconds: rand(SETTINGS.twinkleSeconds[0], SETTINGS.twinkleSeconds[1]),
        peak: rand(0.7, 1),
      });
      anim.addEventListener("finish", () => { if (++done === n) live--; });
    }
  }

  function tick() {
    if (!reduceMotion.matches && !narrow.matches && !document.hidden && live < SETTINGS.maxGroups) spawnGroup();
    setTimeout(tick, rand(SETTINGS.everySeconds[0], SETTINGS.everySeconds[1]) * 1000);
  }
  setTimeout(tick, 1800);   // let the gradient start painting in first
}
