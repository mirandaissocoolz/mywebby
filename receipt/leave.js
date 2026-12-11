// Home's receipt section (Figma 828:702): "Click to print your receipt" over the receipt machine.
//
// The words are Figma Hand lettering, written on with the footer's pen (pen-write.js) once they come
// into view. With Reduce Motion on (or no IntersectionObserver) they're simply there.
//
// Home → /receipt: clicking the machine or its paper fades the whole page gently to white, the white
// /receipt starts on, and the question there fades in. With Reduce Motion on it just goes.

import { penWrite } from "../pen-write.js";

const card = document.querySelector(".receipt-card");
const link = card?.querySelector(".receipt-print");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let leaving = false;

// ---- the words, written on once they're well into view
const hint = card?.querySelector("img.receipt-hint");
if (hint && !reduced && "IntersectionObserver" in window) {
  penWrite(hint).then((write) => {
    if (!write) return;
    const svg = card.querySelector(".receipt-hint");
    // like the footer's "Thanks for visiting!": once it's well on screen
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio < 0.6) return;
      io.disconnect();
      setTimeout(write, 250);
    }, { threshold: [0, 0.6], rootMargin: "0px 0px -20% 0px" });
    io.observe(svg);
  }).catch(() => {});
}

// ---- off to /receipt
link?.addEventListener("click", (e) => {
  if (reduced || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  if (leaving) return;
  leaving = true;
  // the whole page fades gently to white; /receipt starts on that same white and fades its question in
  const wipe = document.createElement("div");
  wipe.className = "receipt-wipe";
  document.body.append(wipe);
  const grow = wipe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "ease-in-out", fill: "forwards" });

  grow.finished.then(() => { location.href = link.href; });
});

// back from /receipt (the browser may show this page from its cache, wipe and all): undo it
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  document.querySelector(".receipt-wipe")?.remove();
  leaving = false;
});
