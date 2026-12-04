// Home → experiments (Figma 683:2354): Recents, 1st Year and Other open and shut like the awards on
// About. Recents starts open. Each open group shows a row of work that scrolls sideways: while there's
// more to the right, the row fades out on that side and a glass arrow there moves it along; at the end
// the fade and arrow flip to the left and move it back. "Open me :)" writes
// itself on beside 1st Year with the footer's pen (pen-write.js) once you've scrolled Recents to its
// end, and fades away once 1st Year is open.

import { penWrite } from "./pen-write.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- open and shut: clicking the caret or the name flips aria-expanded; CSS turns the caret and
// folds the row open or shut (.fold in styles.css). A shut row is inert, so it can't be tabbed into.
for (const btn of document.querySelectorAll(".exp-row")) {
  const fold = document.getElementById(btn.getAttribute("aria-controls"));
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    if (fold) fold.inert = !open;
    // videos only play while they can be seen
    for (const v of fold?.querySelectorAll("video") ?? []) open ? v.play().catch(() => {}) : v.pause();
  });
}
for (const btn of document.querySelectorAll('.exp-row[aria-expanded="false"]')) {
  for (const v of document.getElementById(btn.getAttribute("aria-controls"))?.querySelectorAll("video") ?? []) v.pause();
}

// ---- the rows of work ----------------------------------------------------------------------------
for (const strip of document.querySelectorAll(".exp-strip")) {
  const row = strip.querySelector(".exp-items");
  const btn = strip.querySelector(".exp-next");
  const items = [...row.children];
  if (!btn || !items.length) continue;

  let back = false; // true once the row has reached its end: the arrow points left
  const max = () => row.scrollWidth - row.clientWidth;
  const sync = () => {
    if (max() <= 4) { strip.classList.add("no-more"); return; }
    strip.classList.remove("no-more");
    if (row.scrollLeft >= max() - 4) back = true;
    else if (row.scrollLeft <= 4) back = false;
    strip.classList.toggle("is-back", back);
    btn.setAttribute("aria-label", back ? "Previous" : "Next");
  };

  // The pieces are all different widths, so each click moves on to the last piece that starts
  // within the next three quarters of the row (at least one piece), and stops at either end.
  btn.addEventListener("click", () => {
    const x = row.scrollLeft, w = row.clientWidth * 0.75, m = max();
    const lefts = items.map((el) => Math.min(m, el.offsetLeft - row.firstElementChild.offsetLeft));
    let to;
    if (!back) {
      const ahead = lefts.filter((l) => l > x + 4);
      to = ahead.filter((l) => l <= x + w).pop() ?? ahead[0] ?? m;
    } else {
      const behind = lefts.filter((l) => l < x - 4);
      to = behind.find((l) => l >= x - w) ?? behind[behind.length - 1] ?? 0;
    }
    glide(to);
  });

  // Slide to `to` ourselves (ease-out, ~0.5s), as the awards do, rather than with smooth scrolling,
  // which some browsers (Safari) skip
  let anim = 0;
  function glide(to) {
    cancelAnimationFrame(anim);
    const from = row.scrollLeft;
    if (still.matches || Math.abs(to - from) < 1) { row.scrollLeft = to; sync(); return; }
    const t0 = performance.now(), dur = 500;
    row.style.scrollBehavior = "auto";
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      row.scrollLeft = from + (to - from) * (1 - Math.pow(1 - t, 3));
      if (t < 1) anim = requestAnimationFrame(step);
      else { row.style.scrollBehavior = ""; sync(); }
    };
    anim = requestAnimationFrame(step);
  }

  row.addEventListener("scroll", sync, { passive: true });
  new ResizeObserver(sync).observe(row);
  sync();
}

// ---- "Open me :)" beside 1st Year: written on once you've scrolled the Recents row to its end
// (by the arrow or by swiping), and only while 1st Year is still shut. With Reduce Motion on (or
// no IntersectionObserver) it's simply there.
if ("IntersectionObserver" in window && !still.matches) {
  const img = document.querySelector("#e-1st-year .exp-row img.open-me");
  const recents = document.querySelector("#e-recents .exp-items");
  if (img && recents) {
    const btn = img.closest(".exp-row");
    penWrite(img).then((write) => {
      if (!write) return;
      const atEnd = () => recents.scrollWidth - recents.clientWidth > 4 && recents.scrollLeft >= recents.scrollWidth - recents.clientWidth - 4;
      const go = () => {
        if (!atEnd()) return;
        recents.removeEventListener("scroll", go);
        if (btn.getAttribute("aria-expanded") === "true") return write(); // already open: it's hidden anyway
        setTimeout(write, 150);
      };
      recents.addEventListener("scroll", go, { passive: true });
    }).catch(() => {});
  }
}
