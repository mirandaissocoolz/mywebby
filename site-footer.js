// The footer shared by Home and About (site-footer.css): "Thanks for visiting!" writes itself on,
// and the colour under the big name glows up as you reach the end of the page.

import { glimmerZone } from "./glimmer-zone.js";

const armed = "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches;

// "Thanks for visiting!" writes itself out letter by letter, as if by pen, the first time the footer
// comes into view. What shows is always the exact finished lettering (Figma Hand's letter shapes,
// assets/about/thanks-for-visiting.svg), uncovered by a pen that traces each letter: the pen's
// strokes are only a mask, a little wider than the letters, so the writing and the finished words
// are the very same shapes and nothing changes when it's done. Each letter's outline starts at the
// pen's starting point, so tracing it from both ends at once moves along the stroke like a pen.
async function writeThanks(p) {
  const img = p.querySelector("img");
  const src = await (await fetch(img.src)).text();
  const d = src.match(/\sd="([^"]+)"/)?.[1];
  if (!d) return;
  const NS = "http://www.w3.org/2000/svg";
  const make = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const svg = make("svg", { viewBox: "0 0 157 17", width: "157", height: "17", role: "img", "aria-label": img.alt });
  const mask = make("mask", { id: "thanks-pen", maskUnits: "userSpaceOnUse", x: "-4", y: "-4", width: "165", height: "25" });
  const strokes = (d.match(/M[^M]+/g) || []).map((sd) => make("path", { d: sd, class: "thanks-pen" }));
  mask.append(...strokes);
  const defs = make("defs", {});
  defs.append(mask);
  const words = make("path", { d, class: "thanks-ink", mask: "url(#thanks-pen)" });
  svg.append(defs, words);
  img.replaceWith(svg);

  const SPEED = 520;  // px of outline per second (half that along the letter, as both ends grow)
  const GAP = 0.045;  // a short lift of the pen between strokes (s)
  let t = 0;
  const plan = strokes.map((s) => {
    const L = s.getTotalLength();
    s.style.strokeDasharray = `0 ${L}`;
    s.style.visibility = "hidden"; // a round pen tip would uncover a dot before the letter starts
    const step = { s, L, at: t, dur: Math.max(0.06, L / SPEED) };
    t += step.dur + GAP;
    return step;
  });
  const total = t;
  const ease = (x) => 1 - Math.pow(1 - x, 2);

  await new Promise((go) => {
    const io = new IntersectionObserver(([e]) => { if (e.intersectionRatio >= 0.6) { io.disconnect(); go(); } }, { threshold: [0, 0.6] });
    io.observe(p);
  });
  await new Promise((r) => setTimeout(r, 250));
  const t0 = performance.now();
  const frame = (now) => {
    const e = (now - t0) / 1000;
    for (const st of plan) {
      const k = ease(Math.min(1, Math.max(0, (e - st.at) / st.dur)));
      if (k > 0) st.s.style.visibility = "";
      const a = (k * st.L) / 2; // grown from both ends of the outline
      st.s.style.strokeDasharray = k >= 1 ? "none" : `${a} ${Math.max(0, st.L - 2 * a)} ${a}`;
    }
    if (e < total) requestAnimationFrame(frame);
    else words.removeAttribute("mask"); // all written: the plain lettering, exactly as before
  };
  requestAnimationFrame(frame);
}
{
  const p = document.querySelector(".thanks");
  if (p && armed) writeThanks(p).catch(() => {});
}

// The footer's colour glows up as you reach the end of the page: once the big name is mostly on
// screen the glow grows in (site-footer.css .is-glowing), and it resets once the footer is out of view,
// so coming back down grows it again. With Reduce Motion on it's simply there.
{
  const glow = document.querySelector(".footer-glow");
  const name = document.querySelector(".footer-name");
  if (glow && name) {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) glow.classList.add("is-glowing");
    else new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.5) glow.classList.add("is-glowing");
      else if (!e.isIntersecting) glow.classList.remove("is-glowing");
    }, { threshold: [0, 0.5] }).observe(name);
  }
}

// Extra glimmers in the footer (glimmer-zone.js), over the glow and the big name, off the links.
glimmerZone(document.querySelector(".about-footer"), {
  avoid: ".footer-row a, .footer-row img, .footer-row svg, .thanks",
  every: [0.4, 0.9], maxGroups: 4, start: 0.8,
});
