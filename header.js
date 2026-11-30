// Header click states. Clicking Work / Play / About makes it the current page (Medium). The
// shooting star toggles on click (on = plain ink at full opacity, no glow). The site is dark only.

const links = document.querySelectorAll(".nav a");
for (const link of links) {
  link.addEventListener("click", () => {
    for (const l of links) l.removeAttribute("aria-current");
    link.setAttribute("aria-current", "page");
  });
}

const star = document.querySelector(".shooting-star");
star?.addEventListener("click", (e) => {
  e.preventDefault(); // no page yet: don't jump to the top
  const on = star.classList.toggle("is-active");
  star.setAttribute("aria-pressed", String(on));
});
