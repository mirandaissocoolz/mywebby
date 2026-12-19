// Home → experiments (Figma 683:2354): Recents, 1st Year and Other open and shut like the awards on
// About, one at a time: opening one shuts the one that was open. Recents starts open. Each open group shows a row of work that scrolls sideways: while there's
// more to the right, the row fades out on that side and a glass arrow there moves it along; at the end
// the fade and arrow flip to the left and move it back. "Open me :)" writes
// itself on beside 1st Year with the footer's pen (pen-write.js) once you've scrolled Recents to its
// end, unless 1st Year has already been opened this visit; opening 1st Year takes it away until the
// next visit.

import { penWrite } from "./pen-write.js";
import { play } from "./sfx.js";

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

// ---- a piece of work, opened (Figma "open experiment" 890:1686; home.css .exp-view): click (or
// press Enter on) a piece with data-open and a dark card with its story rises from the bottom of
// the window to float in the middle, filled from the <template> of that id. It scrolls inside; click outside it or press Esc and
// it drops back down.
{
  const view = document.querySelector(".exp-view");
  const sheet = view?.querySelector(".ev-sheet");
  let from = null; // the piece that opened it, to hand focus back to
  let byKey = false; // opened from the keyboard (only then does focus go back to it, ring and all)
  const open = (item, key = false) => {
    const tpl = document.getElementById(item.dataset.open);
    if (!view || !tpl || view.open) return;
    from = item; byKey = key;
    sheet.replaceChildren(tpl.content.cloneNode(true));
    sheet.querySelectorAll(".ev-related").forEach(slider);
    sheet.querySelectorAll(".ev-film").forEach(film);
    view.setAttribute("aria-label", item.querySelector("figcaption")?.textContent.trim() || "Experiment");
    view.classList.remove("is-closing");
    // focus the sheet itself (not its first link, which showModal would pick and, the sheet being still
    // below the window as it starts to rise, scroll the view down to)
    sheet.setAttribute("tabindex", "-1");
    sheet.setAttribute("autofocus", "");
    view.showModal();
    sheet.scrollTop = 0;
  };
  const close = () => {
    if (!view?.open || view.classList.contains("is-closing")) return;
    play("close");
    stopFilm?.(); // and the film goes quiet straight away
    stopFilm = null;
    const done = () => {
      view.close(); view.classList.remove("is-closing"); sheet.replaceChildren();
      // closing hands focus back to the piece; after a click or tap that would light up its focus ring
      // (the green outline), so then let go of it
      if (byKey) from?.focus({ preventScroll: true }); else if (document.activeElement === from) from.blur();
    };
    if (still.matches) return done();
    view.classList.add("is-closing"); // drop down, then close
    setTimeout(done, 290);
  };
  // a film, streamed from Mux: nothing loads until you press play. Safari (and every iPhone
  // browser) plays the stream by itself; the others get hls.js (vendor/), fetched only then. (Chrome
  // says it can too, but stumbles on this stream.) The still stays up, its button pulsing, until the
  // film is really moving. Then there are no browser controls: clicking the film pauses it or plays it
  // on (.ev-toggle). As it starts or carries on, the pause button (Figma 972:237) shows for a moment
  // and fades out; moving the mouse over the film brings it back for a moment. Paused, the play button
  // (Figma 908:212) stays up.
  let stopFilm = null;
  function film(box) {
    const video = box.querySelector("video"), btn = box.querySelector(".ev-play"), tog = box.querySelector(".ev-toggle");
    let fade = 0;
    const flash = () => {
      box.classList.add("show-ctl");
      clearTimeout(fade);
      fade = setTimeout(() => { if (!video.paused) box.classList.remove("show-ctl"); }, 1200);
    };
    const url = `https://stream.mux.com/${box.dataset.mux}.m3u8`;
    let hls = null, loaded = false, stopped = false;
    const reset = () => { clearTimeout(fade); box.classList.remove("is-playing", "is-loading", "is-paused", "show-ctl"); if (tog) tog.tabIndex = -1; };
    const start = () => video.play().catch(() => { if (!stopped) reset(); }); // couldn't start: the play button comes back
    const viaHls = async () => {
      try {
        if (!window.Hls) await new Promise((ok, no) => {
          const s = document.createElement("script");
          s.src = "vendor/hls.min.js"; s.onload = ok; s.onerror = () => { s.remove(); no(); };
          document.head.append(s);
        });
        if (stopped) return;
        if (!window.Hls.isSupported()) throw 0;
        hls = new window.Hls();
        hls.on(window.Hls.Events.ERROR, (_, d) => { if (d.fatal) { hls.destroy(); hls = null; loaded = false; reset(); } });
        hls.loadSource(url);
        hls.attachMedia(video);
        start();
      } catch { loaded = false; reset(); }
    };
    btn.addEventListener("click", () => {
      if (box.classList.contains("is-loading")) return;
      box.classList.add("is-loading");
      if (loaded) { start(); return; }
      loaded = true;
      if (navigator.vendor.startsWith("Apple") && video.canPlayType("application/vnd.apple.mpegurl")) {
        video.onerror = () => { video.onerror = null; video.removeAttribute("src"); viaHls(); };
        video.src = url;
        video.play().catch((e) => { if (!stopped && e.name === "NotAllowedError") reset(); });
      } else viaHls();
    });
    video.addEventListener("playing", () => {
      if (box.classList.contains("is-loading")) {
        box.classList.replace("is-loading", "is-playing");
        if (tog) { tog.tabIndex = 0; tog.focus({ preventScroll: true }); }
      }
      if (!box.classList.contains("is-playing")) return;
      box.classList.remove("is-paused");
      tog?.setAttribute("aria-label", "Pause TENSE");
      flash();
    });
    video.addEventListener("pause", () => {
      if (!box.classList.contains("is-playing") || video.ended) return;
      clearTimeout(fade);
      box.classList.add("is-paused", "show-ctl");
      tog?.setAttribute("aria-label", "Play TENSE");
    });
    tog?.addEventListener("click", () => { if (video.paused) start(); else video.pause(); });
    tog?.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !video.paused) flash(); });
    video.addEventListener("ended", () => {
      if (document.fullscreenElement === video) document.exitFullscreen().catch(() => {});
      video.currentTime = 0;
      reset();
    });
    stopFilm = () => { stopped = true; video.onerror = null; video.pause(); hls?.destroy(); };
  }
  // related works: one piece at a time; the arrows (or a swipe) move along, and at either end only
  // the arrow that goes somewhere shows
  function slider(box) {
    const track = box.querySelector(".ev-track"), pics = [...track.children];
    const name = box.querySelector(".ev-slide-name"), count = box.querySelector(".ev-count");
    const prev = box.querySelector(".ev-prev"), next = box.querySelector(".ev-next");
    let i = 0;
    const go = (n) => {
      i = Math.max(0, Math.min(pics.length - 1, n));
      track.style.setProperty("--i", i);
      name.textContent = pics[i].dataset.name || "";
      count.textContent = `${i + 1}/${pics.length}`;
      const pFocus = document.activeElement === prev, nFocus = document.activeElement === next;
      prev.hidden = i === 0;
      next.hidden = i === pics.length - 1;
      // an arrow that just hid can't keep focus: hand it to the one that's left
      if (pFocus && prev.hidden) next.focus(); else if (nFocus && next.hidden) prev.focus();
      pics.forEach((p, k) => p.toggleAttribute("inert", k !== i));
      if (pics[i + 1]) pics[i + 1].loading = "eager"; // fetch the next one before it's needed
    };
    prev.addEventListener("click", () => go(i - 1));
    next.addEventListener("click", () => go(i + 1));
    let x0 = null;
    const slides = box.querySelector(".ev-slides");
    slides.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
    slides.addEventListener("pointerup", (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
    });
    slides.addEventListener("pointercancel", () => { x0 = null; });
    go(0);
  }
  for (const item of document.querySelectorAll(".exp-item[data-open]")) {
    item.addEventListener("click", () => open(item));
    item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(item, true); } });
  }
  view?.addEventListener("click", (e) => { if (e.target === view) close(); }); // outside the sheet
  view?.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
}
