// The light in the colourful glass unicorn follows the mouse. While the mouse is over the header the
// light eases after it and fades up; when the mouse leaves the header (or the page) the light drifts
// back to rest over the unicorn's neck and fades down to the glass as drawn in Figma. It sets, on the
// unicorn box, --lx/--ly (the light, in the box's own px, so page zoom doesn't matter), --dx/--dy (a
// step of 1.6px pointing away from the light, for the edge fringes) and --lit (0 to 1). The layers it
// drives are in index.html and styled in home.css. Nothing on touch screens.

const REST = { x: 330, y: 300 };   // in the 1076.56 × 771 box
const CENTRE = { x: 560, y: 470 }; // roughly the middle of the unicorn's body
const SPLIT = 1.6;

export function unicornLight(box, area) {
  if (!box || !area || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let x = REST.x, y = REST.y, tx = x, ty = y, lit = 0, tlit = 0, raf = 0;

  const step = () => {
    const ease = still.matches ? 1 : 0.1;
    x += (tx - x) * ease; y += (ty - y) * ease;
    lit += (tlit - lit) * (still.matches ? 1 : 0.06);
    const vx = CENTRE.x - x, vy = CENTRE.y - y, len = Math.hypot(vx, vy) || 1;
    const s = box.style;
    s.setProperty("--lx", x.toFixed(1) + "px");
    s.setProperty("--ly", y.toFixed(1) + "px");
    s.setProperty("--dx", ((vx / len) * SPLIT).toFixed(2) + "px");
    s.setProperty("--dy", ((vy / len) * SPLIT).toFixed(2) + "px");
    s.setProperty("--lit", lit.toFixed(3));
    raf = Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3 || Math.abs(tlit - lit) > 0.002 ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  const rest = () => { tx = REST.x; ty = REST.y; tlit = 0; kick(); };

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const a = area.getBoundingClientRect();
    if (e.clientY < a.top || e.clientY > a.bottom) { if (tlit) rest(); return; }
    const r = box.getBoundingClientRect();
    const k = box.offsetWidth / r.width || 1;
    tx = (e.clientX - r.left) * k; ty = (e.clientY - r.top) * k; tlit = 1;
    kick();
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", rest);
  addEventListener("scroll", () => { if (tlit && area.getBoundingClientRect().bottom < 0) rest(); }, { passive: true });
}
