// Footer unicorn sparkle (from "Unicorn motion playground.html", with the settings tuned there).
// The unicorn itself never moves. Reaching the very bottom of the page, or clicking anywhere on it (star included), makes
// three diamonds burst from the horn while the little star beside it does one full turn, easing in
// and out. Hovering the unicorn spins the star on its own. Everything else is drawn in
// the footer mark's CSS colour. No glint at the horn.
// With Reduce Motion on, nothing animates.

const SETTINGS = {
  burst: { size: 0.55, travel: 270, seconds: 1.4, spinDeg: 270, staggerSeconds: 0.05, fade: 0.5 },
  star: { seconds: 1.2, turns: 1 },
};

const INK = "currentColor";
const SVG_NS = "http://www.w3.org/2000/svg";

// The footer drawing (assets/footer-unicorn.svg) at its large size (assets/unicorn.svg), split into body + eye and star.
const BODY = "M136.299 94.1152L189.292 54.1562C195.484 49.5038 207.321 49.8802 211.461 58.1592L289.907 215.359C301.129 237.87 316.114 250.563 340.13 258.397L424.631 285.972C439.889 290.932 458.227 282.961 466.13 270.029L503.933 208.073C512.417 194.149 527.299 178.48 542.626 172.186C578.856 157.27 617.07 178.378 631.302 213.308C653.539 267.874 626.649 328.189 646.252 399.382C653.471 425.656 670.679 441.941 695.003 449.844H694.969C603.283 448.51 533.252 396.029 537.562 302.906C537.836 296.817 532.533 286.143 528.291 282.858C510.57 269.072 482.175 299.109 474.819 330.617L558.944 499.792L407.457 500.101C405.268 441.942 360.314 399.793 306.329 399.177C252.344 398.561 205.953 441.975 203.729 499.929H102.156L150.291 211.152C150.702 208.758 150.188 202.359 149.094 200.478C143.55 191.036 53.9866 201.265 5.7832 194.594C36.6757 166.301 64.4552 147.895 97.4688 123.366L8.28027 0L136.299 94.1152ZM106.121 154.452C100.075 154.452 95.174 159.353 95.1738 165.399C95.1738 171.446 100.075 176.348 106.121 176.348C112.167 176.347 117.069 171.446 117.069 165.399C117.069 159.353 112.167 154.452 106.121 154.452Z";
const STAR_D = "M42.099 245.2148L52.2406 276.6611L85.2817 276.5889L58.5084 295.9515L68.7874 327.3532L42.099 307.8737L15.4106 327.3532L25.6896 295.9515L-1.0837 276.5889L31.9574 276.6611Z";
const DIAMOND = "M0 -30L30 0L0 30L-30 0Z";

const STAR = [42.1, 290.6];   // the little star's centre
const HORN = [14, 8];         // the horn tip
const LAUNCH = 0.16;
const DIRS = [{ a: -168, d: 1, s: 1, o: 1 }, { a: -128, d: 0.82, s: 0.72, o: 0.5 }, { a: -88, d: 0.66, s: 0.56, o: 0 }];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeBack = (t) => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const f2 = (n) => Math.round(n * 1000) / 1000;

const mark = document.querySelector(".footer-mark");
const img = mark?.querySelector("img");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

if (mark && img) {
  const el = (tag, attrs) => { const n = document.createElementNS(SVG_NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const svg = el("svg", { viewBox: "0 0 695.003 500.101", "aria-hidden": "true", focusable: "false" });
  // the unicorn faces left, horn and star on the left, as drawn (by request; it was mirrored before)
  const body = el("path", { d: BODY, fill: INK });
  const star = el("path", { d: STAR_D, fill: INK });
  // each burst gets its own three diamonds, so a new click can shoot more while earlier ones fly
  const layer = el("g", {});
  svg.append(body, star, layer);
  img.replaceWith(svg);

  const horn = document.createElement("button");
  horn.type = "button";
  horn.className = "footer-horn";
  horn.setAttribute("aria-label", "Make the unicorn sparkle"); // covers the whole unicorn and star
  mark.append(horn);

  // a page can set its own burst on the mark: data-burst-size, -travel, -seconds, -stagger, -fade
  // (how much fainter the later diamonds are) and -color
  const ds = mark.dataset, num = (v, d) => (v != null && isFinite(+v) ? +v : d);
  const B = {
    ...SETTINGS.burst,
    size: num(ds.burstSize, SETTINGS.burst.size),
    travel: num(ds.burstTravel, SETTINGS.burst.travel),
    seconds: num(ds.burstSeconds, SETTINGS.burst.seconds),
    staggerSeconds: num(ds.burstStagger, SETTINGS.burst.staggerSeconds),
    fade: num(ds.burstFade, SETTINGS.burst.fade),
  };
  const burstFill = ds.burstColor || INK;
  const S = SETTINGS.star;
  const burstLen = LAUNCH + B.staggerSeconds * 2 + B.seconds;
  // the star and the burst keep their own clocks, so the star can turn on its own (hover)
  let starAt = null, wantStar = false, wantBurst = 0, raf = 0;
  let bursts = []; // { at, diamonds }

  function rest() {
    mark.classList.remove("is-bursting");
    star.removeAttribute("transform");
    bursts.forEach((b) => b.diamonds.forEach((d) => d.remove()));
    bursts = [];
  }

  function frame(ts) {
    const now = ts / 1000;
    if (wantStar) { starAt = now; wantStar = false; }
    for (; wantBurst > 0; wantBurst--) {
      const diamonds = DIRS.map(() => el("path", { d: DIAMOND, fill: burstFill, opacity: 0 }));
      layer.append(...diamonds);
      bursts.push({ at: now, diamonds });
    }
    if (starAt != null && now - starAt > S.seconds) { starAt = null; star.removeAttribute("transform"); }
    bursts = bursts.filter((b) => { if (now - b.at <= burstLen) return true; b.diamonds.forEach((d) => d.remove()); return false; });
    // the mark tips while it's sparkling (site-footer.css, phones) and settles once the last burst is gone
    mark.classList.toggle("is-bursting", bursts.length > 0);
    if (starAt == null && !bursts.length) { raf = 0; rest(); return; }

    // the star: one turn on its centre, easing in and out
    if (starAt != null) {
      const r = 360 * S.turns * easeInOut((now - starAt) / S.seconds);
      star.setAttribute("transform", `rotate(${f2(r)} ${STAR[0]} ${STAR[1]})`);
    }
    // each burst: three diamonds pop out of the horn, drift apart and fade
    for (const b of bursts) {
    const e = now - b.at;
    DIRS.forEach((dd, i) => {
      const d = b.diamonds[i];
      const t = (e - LAUNCH - i * B.staggerSeconds) / B.seconds;
      if (t <= 0 || t >= 1) { d.setAttribute("opacity", 0); return; }
      const a = dd.a * Math.PI / 180;
      const dist = B.travel * dd.d * easeOut(t / 0.75);
      const x = HORN[0] + Math.cos(a) * dist;
      const y = HORN[1] + Math.sin(a) * dist - 18 * t;
      let s = t < 0.22 ? easeBack(t / 0.22) : t < 0.62 ? 1 + 0.06 * Math.sin((t - 0.22) * 30) : 1 - smooth((t - 0.62) / 0.38);
      s *= B.size * dd.s;
      const spin = (i % 2 ? -1 : 1) * B.spinDeg * easeOut(t);
      const o = (t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1) * (1 - B.fade * (1 - dd.o));
      d.setAttribute("transform", `translate(${f2(x)} ${f2(y)}) rotate(${f2(spin)}) scale(${f2(Math.max(0, s))})`);
      d.setAttribute("opacity", f2(o));
    });
    }

    raf = requestAnimationFrame(frame);
  }

  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };
  // let a turn finish before the next one, so the star never jumps mid-turn
  function spinStar() {
    if (reduceMotion.matches || starAt != null || wantStar) return;
    wantStar = true; run();
  }
  // every click shoots a new burst, even while earlier ones are still flying
  function sparkle() {
    if (reduceMotion.matches) return;
    wantBurst++; spinStar(); run();
  }

  horn.addEventListener("click", sparkle);
  // hovering shrinks it a little (site-footer.css); a click springs it back to full size until the
  // pointer leaves (or focus moves on)
  horn.addEventListener("click", () => mark.classList.add("is-pressed"));
  mark.addEventListener("mouseleave", () => mark.classList.remove("is-pressed"));
  horn.addEventListener("blur", () => mark.classList.remove("is-pressed"));
  mark.addEventListener("mouseenter", spinStar);

  // reaching the very bottom of the page sets it off; scrolling back up a little re-arms it
  let armed = true;
  addEventListener("scroll", () => {
    const gap = document.documentElement.scrollHeight - (scrollY + innerHeight);
    if (gap <= 6 && armed) { armed = false; sparkle(); }
    else if (gap > 120) armed = true;
  }, { passive: true });
}
