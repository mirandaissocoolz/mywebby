// About → awards: each open award shows a row of photos that scrolls sideways. While there are more
// photos to the right, the row fades out on that side and a glass arrow there moves it along
// (two clicks to the end). At the end the fade and arrow flip to the left side and move back the other way, until
// the start, where they flip back. Kept in its own file so nothing else on the page can stop it.

const GAP = 25; // px between photos (about.css)

for (const strip of document.querySelectorAll(".award-strip")) {
  const row = strip.querySelector(".award-photos");
  const btn = strip.querySelector(".award-next");
  const photos = [...row.querySelectorAll(".award-photo")];
  if (!btn || photos.length < 2) continue;

  let back = false; // true once the row has reached its end: the arrow points left
  const max = () => row.scrollWidth - row.clientWidth;
  const sync = () => {
    if (max() <= 4) { strip.classList.add("no-more"); return; }
    strip.classList.remove("no-more");
    if (row.scrollLeft >= max() - 4) back = true;
    else if (row.scrollLeft <= 4) back = false;
    strip.classList.toggle("is-back", back);
    btn.setAttribute("aria-label", back ? "Previous photos" : "Next photos");
  };

  // The row stops in three places: the start, a photo's left edge about halfway along, and the end.
  // So it's two clicks to the end and the same two clicks back.
  const stops = () => {
    const step = photos[0].offsetWidth + GAP, m = max();
    const mid = Math.max(1, Math.round(m / 2 / step)) * step;
    return mid > 4 && mid < m - 4 ? [0, mid, m] : [0, m];
  };
  btn.addEventListener("click", () => {
    const list = stops(), x = row.scrollLeft;
    const to = back
      ? [...list].reverse().find((p) => p < x - 4) ?? 0
      : list.find((p) => p > x + 4) ?? list[list.length - 1];
    glide(to);
  });

  // Slide to `to` ourselves (ease-out, ~0.5s) rather than with smooth scrolling, which some browsers
  // (Safari) skip on a row that snaps to its photos. Snapping is paused while it slides.
  let anim = 0;
  function glide(to) {
    cancelAnimationFrame(anim);
    const from = row.scrollLeft;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(to - from) < 1) { row.scrollLeft = to; sync(); return; }
    const t0 = performance.now(), dur = 500;
    row.style.scrollSnapType = "none";
    row.style.scrollBehavior = "auto";
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      row.scrollLeft = from + (to - from) * e;
      if (t < 1) anim = requestAnimationFrame(step);
      else { row.style.scrollSnapType = ""; row.style.scrollBehavior = ""; sync(); }
    };
    anim = requestAnimationFrame(step);
  }

  row.addEventListener("scroll", sync, { passive: true });
  new ResizeObserver(sync).observe(row);
  sync();
}
