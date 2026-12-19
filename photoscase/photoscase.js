// Photos case study: the Solution Summary toggle opens and shuts its films, and Link to Live Site
// bursts sparkles out of its icon, like the footer unicorn (footer-unicorn.js). The side nav is
// components/side-nav.js.

const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- Summary: the caret turns and the films fold open (components/fold.css); shut, they're inert ----
{
  const btn = document.querySelector(".pc-summary-row");
  const fold = btn && document.getElementById(btn.getAttribute("aria-controls"));
  btn?.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    fold.inert = !open;
  });
}

// ---- the banner film loops by itself; with Reduce Motion on it holds still on its first frame ----
if (still.matches) document.querySelector(".pc-banner video")?.pause();

// ---- Link to Live Site: three diamonds shoot straight up out of the middle of the icon and its
// words ("Link to Live Site"), fanning out evenly and fading, upright (no spin), with the footer
// unicorn's timing and easing. Every hover
// gives a small, faint burst (HINT); the first click the full one. Colour from data-burst-color.
// Nothing with Reduce Motion on. ----
{
  const link = document.querySelector(".pc-live");
  const NS = "http://www.w3.org/2000/svg";
  const B = { size: 6, travel: 120, seconds: 1.4, spinDeg: 0, stagger: 0.05, fade: 0.5, launch: 0.05 };
  const FULL = { size: 1, travel: 1, alpha: 1 };
  const HINT = { size: 0.55, travel: 0.6, alpha: 0.35 }; // on hover: smaller, shorter, fainter
  // up-left, straight up, up-right (the unicorn's fan, turned so it points straight up)
  const DIRS = [{ a: -130, d: 0.82, s: 0.72, o: 0.5 }, { a: -90, d: 1, s: 1, o: 1 }, { a: -50, d: 0.82, s: 0.72, o: 0.5 }];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeBack = (t) => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const f2 = (n) => Math.round(n * 1000) / 1000;

  if (link) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "pc-burst");
    svg.setAttribute("aria-hidden", "true");
    link.append(svg);
    const fill = link.dataset.burstColor || "currentColor";
    let bursts = [], raf = 0;

    const frame = (ts) => {
      const now = ts / 1000;
      // the middle of the icon and the words together
      const icon = link.querySelector("img"), words = link.querySelector("span");
      const ox = (icon.offsetLeft + words.offsetLeft + words.offsetWidth) / 2, oy = link.clientHeight / 2;
      const len = B.launch + B.stagger * 2 + B.seconds;
      bursts = bursts.filter((b) => {
        if (b.at == null) b.at = now;
        if (now - b.at <= len) return true;
        b.ds.forEach((d) => d.remove());
        return false;
      });
      for (const b of bursts) {
        DIRS.forEach((dd, i) => {
          const d = b.ds[i];
          const t = (now - b.at - B.launch - i * B.stagger) / B.seconds;
          if (t <= 0 || t >= 1) { d.setAttribute("opacity", 0); return; }
          const a = dd.a * Math.PI / 180;
          const dist = B.travel * b.k.travel * dd.d * easeOut(t / 0.75);
          const x = ox + Math.cos(a) * dist, y = oy + Math.sin(a) * dist - 2.5 * t;
          let s = t < 0.22 ? easeBack(t / 0.22) : t < 0.62 ? 1 + 0.06 * Math.sin((t - 0.22) * 30) : 1 - smooth((t - 0.62) / 0.38);
          s *= dd.s * b.k.size;
          const spin = (i % 2 ? -1 : 1) * B.spinDeg * easeOut(t);
          const o = (t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1) * (1 - B.fade * (1 - dd.o)) * b.k.alpha;
          d.setAttribute("transform", `translate(${f2(x)} ${f2(y)}) rotate(${f2(spin)}) scale(${f2(Math.max(0, s))})`);
          d.setAttribute("opacity", f2(o));
        });
      }
      raf = bursts.length ? requestAnimationFrame(frame) : 0;
    };

    const burst = (k) => {
      const r = B.size;
      const ds = DIRS.map(() => {
        const p = document.createElementNS(NS, "path");
        p.setAttribute("d", `M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`);
        p.setAttribute("fill", fill);
        p.setAttribute("opacity", 0);
        svg.append(p);
        return p;
      });
      bursts.push({ at: null, ds, k });
      if (!raf) raf = requestAnimationFrame(frame);
    };
    let done = false; // clicked once: later clicks just open the site (hovering still sparkles)
    link.addEventListener("click", (e) => {
      if (still.matches || done) return;
      done = true;
      // the new tab would cover the sparkles, so it opens once they're out (a plain click only:
      // cmd/ctrl/shift clicks and middle clicks are left to the browser)
      if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) {
        e.preventDefault();
        // (open() with "noopener" always returns null, so the opener is cut by hand; if a blocker
        // stopped the tab, the link opens here instead)
        setTimeout(() => { const w = open(link.href, "_blank"); if (w) w.opener = null; else location.href = link.href; }, 450);
      }
      burst(FULL);
    });
    link.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !still.matches) burst(HINT); });
  }
}
