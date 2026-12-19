// Side nav (components/side-nav.css): marks the part of the page you're reading and unfolds a
// sub-list only once you get to it. Load it on any page with a <nav class="side-nav">.
//
// - The part you're reading is the last one whose top has passed 40% of the way down the window; at
//   the very bottom of the page, the last part counts once it's on screen. Its link turns green.
// - A sub-list unfolds while you're in its part: on one of its own links' parts, or on the part of the
//   link just above it. Nothing unfolds until the first part is two thirds of the way up the window.
// - Links to parts not on the page (yet) are left alone, as are links carrying data-tab (About's media
//   shelves, which its own script runs).
// - Clicking a link glides to its part (jumps with Reduce Motion on).
// - Each time the part changes the nav fires "side-nav:change" (detail: { target }), so a page can
//   do more there (About draws the section's underline).

const calm = matchMedia("(prefers-reduced-motion: reduce)");

for (const nav of document.querySelectorAll(".side-nav")) {
  const links = [...nav.querySelectorAll("a[href^='#']:not([data-tab])")]
    .filter((a) => document.getElementById(a.hash.slice(1)));
  const targets = links.map((a) => document.getElementById(a.hash.slice(1)));
  const subs = [...nav.querySelectorAll(".side-nav-sub")];
  subs.forEach((sub) => sub.querySelectorAll("a").forEach((a, i) => a.style.setProperty("--i", i)));
  if (!links.length) continue;

  let current = -1, reached = null, queued = false;
  const update = () => {
    queued = false;
    const line = innerHeight * 0.4;
    let i = 0;
    targets.forEach((t, k) => { if (t.getBoundingClientRect().top <= line) i = k; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) {
      const last = targets.length - 1;
      if (targets[last].getBoundingClientRect().top < innerHeight) i = last;
    }
    const now = targets[0].getBoundingClientRect().top <= innerHeight * 0.66;
    if (i === current && now === reached) return;
    const changed = i !== current;
    current = i; reached = now;
    const link = links[i];
    links.forEach((a) => (a === link ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    for (const sub of subs) sub.classList.toggle("is-open", now && (sub.contains(link) || sub.previousElementSibling === link));
    if (changed) nav.dispatchEvent(new CustomEvent("side-nav:change", { detail: { target: targets[i] } }));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();

  links.forEach((a, k) => a.addEventListener("click", (e) => {
    e.preventDefault();
    targets[k].scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", a.hash);
  }));
}
