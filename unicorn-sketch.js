// The pencil-sketch unicorn (index.html, data-unicorn="sketch") draws itself on when the page opens,
// as if someone were drawing it: one stroke at a time in the order they sit in the markup
// (the horn, the face and jaw, the eye, then the rest of the body from left to right), every stroke drawn left to right (or
// top to bottom where it's upright), so it always moves towards the right, where wide pages cut the
// unicorn off. Each is pulled along
// at a pencil's pace, quicker through the middle than where it starts and stops, with a short lift
// between strokes. The light second passes go over their line quickly, straight after it.
// With Reduce Motion on, it's simply there.

const SPEED = 1150;   // px a second through the middle of a stroke
const AGAIN = 1.8;    // second passes go this much faster
const LIFT = 0.09;    // s between strokes
const START = 0.35;   // s before the first line

const svg = document.querySelector('.hd-unicorn-box[data-unicorn="sketch"] .uni-sketch');
if (svg) {
  const pens = [...svg.querySelectorAll(".pen")];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    svg.classList.add("is-ready");
  } else {
    let t = START;
    const plan = pens.map((p) => {
      const L = p.getTotalLength();
      const again = p.classList.contains("pen--again");
      const dur = Math.max(0.12, L / (SPEED * (again ? AGAIN : 1)));
      const step = { p, L, at: t, dur };
      t += dur + (again ? LIFT * 0.5 : LIFT);
      p.style.strokeDasharray = `${L} ${L + 2}`;
      p.style.strokeDashoffset = L;
      return step;
    });
    svg.classList.add("is-ready");
    const ease = (k) => 0.5 - Math.cos(Math.PI * k) / 2; // slower where the pencil lands and lifts
    const t0 = performance.now();
    const frame = (now) => {
      const e = (now - t0) / 1000;
      let busy = false;
      for (const s of plan) {
        if (s.done) continue;
        const k = Math.min(1, Math.max(0, (e - s.at) / s.dur));
        s.p.style.strokeDashoffset = s.L * (1 - ease(k));
        if (k >= 1) { s.done = true; s.p.style.strokeDasharray = "none"; } else busy = true;
      }
      if (busy) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}

// ---- the boil: the lines never quite sit still, like a pencil drawing filmed frame by frame. A fine
// noise nudges every line a px or two in small, tight waves, and ~6 times a second the noise is swapped for another
// (a new seed), so the wobble jumps in steps rather than flowing. Paused while the header is off
// screen or the tab is hidden; with Reduce Motion on, the lines stay still.
if (svg && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const NS = "http://www.w3.org/2000/svg";
  const FPS = 6, SEEDS = [1, 2, 3, 4], WOBBLE = 1.8; // frames a second, the frames, px of wobble
  const mk = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const filter = mk("filter", { id: "uni-boil", x: "-2%", y: "-2%", width: "104%", height: "104%" });
  const noise = mk("feTurbulence", { type: "fractalNoise", baseFrequency: "0.05", numOctaves: "2", seed: "1", result: "n" });
  filter.append(noise, mk("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: String(WOBBLE * 2), xChannelSelector: "R", yChannelSelector: "G" }));
  (svg.querySelector("defs") || svg.insertBefore(mk("defs", {}), svg.firstChild)).append(filter);
  svg.classList.add("is-boiling");

  let frame = 0, timer = 0, onScreen = true;
  const tick = () => {
    frame = (frame + 1 + Math.floor(Math.random() * (SEEDS.length - 1))) % SEEDS.length; // never the same frame twice
    noise.setAttribute("seed", SEEDS[frame]);
  };
  const run = () => {
    const go = onScreen && !document.hidden;
    if (go && !timer) timer = setInterval(tick, 1000 / FPS);
    if (!go && timer) { clearInterval(timer); timer = 0; }
  };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; run(); }).observe(svg);
  document.addEventListener("visibilitychange", run);
  run();
}
