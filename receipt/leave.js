// About's receipt section (Figma 863:247): "Click to print / your receipt" and an arrow pointing at the
// receipt machine, seen from above.
//
// The words are Figma Hand lettering, written on with the footer's pen (pen-write.js) once they come
// into view, then the arrow draws itself in. With Reduce Motion on (or no IntersectionObserver) they're
// simply there.
//
// The paper can be pulled: drag it and more blank paper comes out, following the hand (a little
// stiffer the further it goes); let go and it slides back in.
//
// About → /receipt: clicking the machine or its paper (not pulling it) opens /receipt straight away.

import { penWrite } from "../pen-write.js";

const card = document.querySelector(".receipt-card");
const link = card?.querySelector(".receipt-print");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- the words, written on once they're well into view
const hint = card?.querySelector("img.receipt-hint");
if (hint && !reduced && "IntersectionObserver" in window) {
  penWrite(hint).then((write) => {
    if (!write) { arrow?.classList.remove("is-waiting"); return; }
    const svg = card.querySelector(".receipt-hint");
    fitRt();
    // like the footer's "Thanks for visiting!": once it's well on screen
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio < 0.6) return;
      io.disconnect();
      setTimeout(() => write().then(drawArrow), 250);
    }, { threshold: [0, 0.6], rootMargin: "0px 0px -20% 0px" });
    io.observe(svg);
  }).catch(() => arrow?.classList.remove("is-waiting"));
}

// ---- on narrow screens the drawing (arrow, printer, paper) shrinks to fit inside the card's padding,
// never bigger than Figma's size; the words keep their 14px size
const rt = card?.querySelector(".rt");
const W = 500; // the drawing's own width (receipt/thumb.css .rt)
function fitRt() {
  if (!rt) return;
  {
    const cs = getComputedStyle(card);
    const room = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const z = Math.min(1, room / W);
    rt.style.zoom = z < 1 ? z.toFixed(4) : "";
    // the words stay at their 14px size: they undo the zoom, and the arrow and printer move down by
    // however much taller the words now are than the shrunken drawing made room for
    const words = rt.querySelector(".receipt-hint");
    if (words) words.style.zoom = z < 1 ? (1 / z).toFixed(4) : "";
    rt.style.setProperty("--dy", z < 1 ? `${((35 * (1 - z)) / z).toFixed(2)}px` : "0px");
  }
}
if (rt) { fitRt(); new ResizeObserver(fitRt).observe(card); }

// ---- the arrow: hidden until the words are written, then drawn in, the curve and then its head
const arrow = card?.querySelector(".rt-arrow");
if (arrow && hint && !reduced && "IntersectionObserver" in window) arrow.classList.add("is-waiting");
function drawArrow() {
  if (!arrow) return;
  const [curve, head] = arrow.querySelectorAll("path");
  const draw = (path, duration, delay) => path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
    { duration, delay, easing: "cubic-bezier(0.45, 0, 0.35, 1)", fill: "forwards" });
  draw(curve, 650, 120);
  draw(head, 260, 770).finished.then(() => {
    arrow.classList.remove("is-waiting");
    arrow.querySelectorAll("path").forEach((p) => p.getAnimations().forEach((a) => a.cancel()));
  });
}

// ---- pulling the paper: drag it out along its own (tilted) direction; let go and it slides back
const paper = link?.querySelector(".receipt-out");
const TILT = 9.75 * Math.PI / 180;
const MAX = 240;      // the most it ever comes out, however far it's dragged
let pull = null;      // { id, x, y, zoom } while a pull is under way
let pulled = false;   // a pull just ended: the click that follows it isn't a click
paper?.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  const zoom = parseFloat(getComputedStyle(card.querySelector(".rt")).zoom) || 1;
  pull = { id: e.pointerId, x: e.clientX, y: e.clientY, zoom, far: 0 };
  paper.setPointerCapture(e.pointerId);
  link.classList.remove("is-released");
  link.classList.add("is-pulling");
});
paper?.addEventListener("pointermove", (e) => {
  if (!pull || e.pointerId !== pull.id) return;
  const dx = e.clientX - pull.x, dy = e.clientY - pull.y;
  pull.far = Math.max(pull.far, Math.hypot(dx, dy));
  // how far along the paper's own direction (down, turned 9.75°), in the page's own px
  const along = (dy * Math.cos(TILT) - dx * Math.sin(TILT)) / pull.zoom;
  const out = along <= 0 ? 0 : MAX * (1 - Math.exp(-along / MAX)); // stiffer as it nears MAX
  link.style.setProperty("--pull", `${out.toFixed(2)}px`);
});
const letGo = (e) => {
  if (!pull || e.pointerId !== pull.id) return;
  pulled = pull.far > 5;
  pull = null;
  link.classList.remove("is-pulling");
  link.classList.add("is-released");
  link.style.setProperty("--pull", "0px");
  setTimeout(() => { pulled = false; }, 0);
};
paper?.addEventListener("pointerup", letGo);
paper?.addEventListener("pointercancel", letGo);
paper?.addEventListener("transitionend", () => link.classList.remove("is-released"));
link?.addEventListener("dragstart", (e) => e.preventDefault());

// ---- off to /receipt: an ordinary link, so the page switches instantly (no fade, by request); only a
// pull isn't a click
link?.addEventListener("click", (e) => {
  if (pulled) { e.preventDefault(); pulled = false; }
});
