// glimmer(): one tiny white twinkle (components/glimmer.css). Used for the glimmers down the page and
// in the footer (glimmer-zone.js), the glimmer cursor (glimmer-cursor.js) and About's twinkles
// (about.js).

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
