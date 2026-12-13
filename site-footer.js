// The footer shared by Home and About (site-footer.css): "Thanks for visiting!" writes itself on,
// and the colour under the big name glows up as you reach the end of the page.

import { glimmerZone } from "./glimmer-zone.js";
import { penWrite } from "./pen-write.js";

const armed = "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches;

// "Thanks for visiting!" writes itself out letter by letter, as if by pen (pen-write.js), the first
// time the footer comes into view.
async function writeThanks(p) {
  const write = await penWrite(p.querySelector("img"), { inkClass: "thanks-ink" });
  if (!write) return;
  await new Promise((go) => {
    const io = new IntersectionObserver(([e]) => { if (e.intersectionRatio >= 0.6) { io.disconnect(); go(); } }, { threshold: [0, 0.6] });
    io.observe(p);
  });
  await new Promise((r) => setTimeout(r, 250));
  await write();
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
  // the big name, or on phones (where it's hidden) the footer's row
  let name = document.querySelector(".footer-name");
  if (name && getComputedStyle(name).display === "none") name = document.querySelector(".about-footer .footer-row");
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
