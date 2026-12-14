// Home → experiments (Figma 683:2354): Recents, 1st Year and Other open and shut like the awards on
// About, one at a time: opening one shuts the one that was open. Recents starts open. Each open group shows a row of work that scrolls sideways: while there's
// more to the right, the row fades out on that side and a glass arrow there moves it along; at the end
// the fade and arrow flip to the left and move it back. "Open me :)" writes
// itself on beside 1st Year with the footer's pen (pen-write.js) once you've scrolled Recents to its
// end, unless 1st Year has already been opened this visit; opening 1st Year takes it away until the
// next visit.

import { penWrite } from "./pen-write.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const OPENED = "exp-opened-1st-year"; // set once 1st Year has been opened, for this visit (this tab)

// 1st Year already opened this visit: no "Open me :)" at all. (It used to be remembered for good, so
// anyone who'd ever opened 1st Year never saw it again: that old flag is cleared.)
try { localStorage.removeItem(OPENED); } catch {}
try { if (sessionStorage.getItem(OPENED)) document.querySelectorAll(".open-me").forEach((el) => el.remove()); } catch {}

// ---- open and shut: clicking the caret or the name flips aria-expanded; CSS turns the caret and
// folds the row open or shut (.fold in styles.css). A shut row is inert, so it can't be tabbed into.
// Only one is open at a time, like the awards: opening one shuts whichever was open.
const rows = [...document.querySelectorAll(".exp-row")];
function setOpen(btn, open) {
  const fold = document.getElementById(btn.getAttribute("aria-controls"));
  btn.setAttribute("aria-expanded", String(open));
  if (fold) fold.inert = !open;
  // videos only play while they can be seen
  for (const v of fold?.querySelectorAll("video") ?? []) open ? v.play().catch(() => {}) : v.pause();
}
for (const btn of rows) {
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    if (open) for (const other of rows) if (other !== btn && other.getAttribute("aria-expanded") === "true") setOpen(other, false);
    setOpen(btn, open);
    // once 1st Year has been opened, its "Open me :)" is done with: it fades out and is removed, so it
    // doesn't show (or write) again this visit, even if 1st Year is shut or the page reloaded
    if (open && btn.querySelector(".open-me")) {
      btn.querySelectorAll(".open-me").forEach((el) => {
        el.style.opacity = "0";
        setTimeout(() => el.remove(), 350);
      });
      try { sessionStorage.setItem(OPENED, "1"); } catch {} // and remembered for the rest of this visit
    }
  });
}
for (const btn of document.querySelectorAll('.exp-row[aria-expanded="false"]')) {
  for (const v of document.getElementById(btn.getAttribute("aria-controls"))?.querySelectorAll("video") ?? []) v.pause();
}

// ---- the rows of work ----------------------------------------------------------------------------
const phone = matchMedia("(max-width: 800px)");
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

  // On phones the piece you can see is in colour (home.css .is-seen), one at a time: the one with
  // the most of it in view, left of the fade (which covers the row's last 80px while there's more)
  const seen = () => {
    if (!phone.matches) { items.forEach((el) => el.classList.remove("is-seen")); return; }
    const r = row.getBoundingClientRect();
    const right = r.right - (strip.classList.contains("no-more") || back ? 0 : 80);
    let best = null, most = 0;
    for (const el of items) {
      const b = el.getBoundingClientRect();
      const vis = Math.min(b.right, right) - Math.max(b.left, r.left);
      if (vis > most) { most = vis; best = el; }
    }
    items.forEach((el) => el.classList.toggle("is-seen", el === best));
  };
  const update = () => { sync(); seen(); };

  row.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(row);
  phone.addEventListener("change", update);
  update();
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
        if (!btn.querySelector(".open-me")) return; // 1st Year has already been opened: never write it
        setTimeout(write, 150);
      };
      recents.addEventListener("scroll", go, { passive: true });
    }).catch(() => {});
  }
}
