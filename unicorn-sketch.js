// The pencil-sketch unicorn (index.html, data-unicorn="sketch") draws itself on when the page opens,
// as if someone were drawing it: one stroke at a time in the order they sit in the markup (the star,
// the horn, the face and jaw, the eye, then the rest of the body from left to right), every stroke drawn left to right (or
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
