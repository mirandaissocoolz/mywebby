// About's receipt section (after Figma 828:702): "Click to print your receipt!" stacked over the
// receipt machine, seen from above.
//
// The words are Figma Hand lettering, written on with the footer's pen (pen-write.js) once they come
// into view. With Reduce Motion on (or no IntersectionObserver) they're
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

const hint = card?.querySelector("img.receipt-hint");

// ---- the words, written on once they're well into view
if (hint && !reduced && "IntersectionObserver" in window) {
  penWrite(hint).then((write) => {
    if (!write) return;
    const svg = card.querySelector(".receipt-hint");
    fitRt();
    // like the footer's "Thanks for visiting!": once it's well on screen
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio < 0.6) return;
      io.disconnect();
      setTimeout(() => write(), 250);
    }, { threshold: [0, 0.6], rootMargin: "0px 0px -20% 0px" });
    io.observe(svg);
  });
}

// ---- on narrow screens the drawing (printer, paper) shrinks to fit inside the card's padding, never
// bigger than its full size; the words undo the zoom so they keep their 14px size
const rt = card?.querySelector(".rt");
const W = 358.517; // receipt/thumb.css .receipt-print
function fitRt() {
  if (!rt) return;
  const cs = getComputedStyle(card);
  const room = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const z = Math.min(1, room / W);
  rt.style.zoom = z < 1 ? z.toFixed(4) : "";
  const words = rt.querySelector(".receipt-hint");
  if (words) words.style.zoom = z < 1 ? (1 / z).toFixed(4) : "";
}
if (rt) { fitRt(); new ResizeObserver(fitRt).observe(card); }

// ---- pulling the paper: drag it straight down; let go and it slides back
const paper = link?.querySelector(".receipt-out");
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
  // how far down, in the page's own px
  const along = dy / pull.zoom;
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
