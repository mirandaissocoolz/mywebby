import { glimmerZone } from "./glimmer-zone.js";
import { unicornLight } from "./unicorn-light.js";

// ---- fun features (Figma 760:527) ----------------------------------------------------------------
// Only "fun features" peeks up from the header's edge. Hovering the card lifts it to show the
// switches, and moving off tucks it back down. On touch screens and from the keyboard, pressing
// "fun features" opens and closes it; tapping elsewhere or Escape tucks it away.
const card = document.querySelector(".settings");
if (card) {
  const tab = card.querySelector(".settings-tab");
  const icons = card.querySelector(".settings-icons");
  const isOpen = () => card.classList.contains("is-open");
  const setOpen = (on) => {
    card.classList.toggle("is-open", on);
    tab.setAttribute("aria-expanded", String(on));
    icons.inert = !on;
  };
  let hovered = false;
  card.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hovered = true; setOpen(true); } });
  // moving the mouse off always tucks it back down, even after clicking a switch (which leaves the
  // focus on it): let go of that focus too, so it doesn't hold the card open
  card.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    hovered = false;
    if (card.contains(document.activeElement)) document.activeElement.blur();
    setOpen(false);
  });
  // a mouse click on the tab while hovering keeps it open; touch and keyboard toggle it
  tab.addEventListener("click", () => { if (!hovered) setOpen(!isOpen()); });
  card.addEventListener("focusout", (e) => { if (!hovered && !card.contains(e.relatedTarget)) setOpen(false); });
  document.addEventListener("pointerdown", (e) => { if (isOpen() && !card.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) { setOpen(false); tab.focus(); }
  });
}

// the inspiration folder: pressing it opens the folder (its second variant) and again closes it.
// What it opens onto is still to come.
{
  const inspo = document.querySelector(".settings-icons .inspo");
  inspo?.addEventListener("click", () => {
    const open = inspo.getAttribute("aria-pressed") !== "true";
    inspo.setAttribute("aria-pressed", String(open));
    inspo.setAttribute("aria-label", open ? "Close my inspiration" : "My inspiration");
  });
}

// ---- the projects list (Figma 722:1200) -----------------------------------------------------------
// It rides beside the cards (position: sticky) and marks the row you're looking at in green: the
// last one whose top has passed 40% of the way down the window.
{
  const links = [...document.querySelectorAll(".proj-sub a[href^='#']")];
  const rows = links.map((a) => document.querySelector(a.getAttribute("href")));
  if (links.length && rows.every(Boolean)) {
    let current = -1;
    const update = () => {
      let i = 0;
      rows.forEach((r, k) => { if (r.getBoundingClientRect().top <= innerHeight * 0.4) i = k; });
      if (i === current) return;
      current = i;
      links.forEach((a, k) => { if (k === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    };
    let queued = false;
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } }, { passive: true });
    addEventListener("resize", update);
    update();
  }
}

// ---- the hand-drawn underlines draw on once the page has painted ---------------------------------
requestAnimationFrame(() => requestAnimationFrame(() => {
  document.querySelectorAll(".hd-name, .hd-magical").forEach((el) => el.classList.add("is-drawn"));
}));

// ---- glimmers (glimmer-zone.js), as on About: tiny twinkles all down the page, and more of them
// in the header (the footer's are in site-footer.js) --------------------------------------------
// the light in the glass unicorn follows the mouse
unicornLight(document.querySelector(".hd-unicorn-box"), document.querySelector(".hd"));

glimmerZone(document.querySelector(".page.home"), {
  avoid: ".hd-nav a, .nav-name, .hd-text h1, .hd-text p, .settings, .proj-nav a, .proj-nav p, .proj-sub span, .card, .footer-row a, .footer-row img, .footer-row svg, .thanks",
});
glimmerZone(document.querySelector(".hd"), {
  avoid: ".hd-nav a, .nav-name, .hd-text h1, .hd-text p, .settings",
  every: [0.4, 0.9], maxGroups: 4, start: 1.6,
});
