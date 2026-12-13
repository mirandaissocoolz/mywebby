import { glimmerZone } from "./glimmer-zone.js";
import { unicornLight } from "./unicorn-light.js";
import "./unicorn-sketch.js";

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

// ---- my inspo for this site (Figma 763:656): the folder in fun features opens (its second variant),
// and a beat later the board rises, all in one piece, up through the lower half of the window to
// the middle.
// Click outside the board or press Esc and it sinks back down, and the folder closes. -----------
{
  const inspo = document.querySelector(".settings-icons .inspo");
  const view = document.querySelector(".inspo-view");
  const fly = view?.querySelector(".inspo-fly");
  const panel = view?.querySelector(".inspo-panel");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // Figma's 1010 × 641 board, zoomed down to stay 20px inside the window
  // and centred on whole pixels, so it never sits on a half pixel and jumps when the rise ends
  const fit = () => {
    const k = Math.min(1, (innerWidth - 40) / 1010, (innerHeight - 40) / 641);
    panel.style.setProperty("--fit", k);
    fly.style.setProperty("--x", `${Math.round((innerWidth - 1010 * k) / 2)}px`);
    fly.style.setProperty("--y", `${Math.round((innerHeight - 641 * k) / 2)}px`);
  };
  // where it rises from, and sinks back to: straight below its place, by a third of the window's
  // height, so it comes up through the lower half of the screen
  const fromBelow = () => `translate3d(0, ${Math.round(innerHeight / 3)}px, 0)`;
  const setFolder = (open) => {
    inspo.setAttribute("aria-pressed", String(open));
    inspo.setAttribute("aria-label", open ? "Close my inspiration" : "My inspiration");
  };
  let closing = false;

  let opening = false;
  const open = async () => {
    if (view.open || opening) return;
    opening = true;
    fit();
    // the folder opens first (its second variant), and the board follows a beat later, out of it;
    // the pictures load in that beat, so the board never shows half of them (at most 0.6s' wait)
    setFolder(true);
    const imgs = [...view.querySelectorAll("img")];
    imgs.forEach((i) => (i.loading = "eager"));
    await Promise.all([
      new Promise((r) => setTimeout(r, 300)),
      Promise.race([Promise.all(imgs.map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 600))]),
    ]);
    opening = false;
    view.showModal();
    if (still.matches) { fly.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: "ease" }); return; }
    // the whole board, pictures and all, rises from below the window into the middle as one
    // straight up (only ever translated on y), quicker, and from faint to full as it rises
    fly.animate([{ transform: fromBelow(), opacity: 0.2 }, { transform: "translate3d(0, 0, 0)", opacity: 1 }],
      { duration: 460, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  };

  const close = () => {
    if (!view.open || closing) return;
    const done = () => { view.close(); view.classList.remove("is-closing"); closing = false; setFolder(false); };
    if (still.matches) { done(); return; }
    closing = true;
    view.classList.add("is-closing");
    fly.animate([{ transform: "translate3d(0, 0, 0)", opacity: 1 }, { transform: fromBelow(), opacity: 0.2 }],
      { duration: 300, easing: "cubic-bezier(0.55, 0, 0.75, 0.2)", fill: "forwards" }).finished.then(() => { done(); fly.getAnimations().forEach((a) => a.cancel()); });
  };

  if (inspo && view) {
    inspo.addEventListener("click", () => (view.open ? close() : open()));
    // a click outside the board closes it (on the board itself, nothing happens)
    view.addEventListener("click", (e) => { if (!panel.contains(e.target)) close(); });
    view.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    addEventListener("resize", () => { if (view.open) fit(); });
  }
}

// ---- the projects list (Figma 722:1200) -----------------------------------------------------------
// It rides beside the cards (position: sticky) and marks the row you're looking at in green: the
// last one whose top has passed 40% of the way down the window. Only "Projects" and "Experiments"
// show until you get there; then the part you're in unfolds its list (home.css .in-projects /
// .in-experiments), and folds it away again when you move on to the other. "Surprise" (the receipt
// card) is a part of its own with nothing to unfold: it turns green itself, and both lists fold away.
{
  const links = [...document.querySelectorAll(".proj-sub a[href^='#'], .proj-nav > a.proj-top[href^='#']")];
  const rows = links.map((a) => document.querySelector(a.getAttribute("href")));
  const nav = document.querySelector(".proj-nav");
  if (links.length && rows.every(Boolean)) {
    let current = -1;
    const update = () => {
      let i = 0;
      rows.forEach((r, k) => { if (r.getBoundingClientRect().top <= innerHeight * 0.4) i = k; });
      // a part's list unfolds once its header is two thirds of the way up the window
      const reached = rows[0].getBoundingClientRect().top <= innerHeight * 0.66;
      const group = reached ? (links[i].closest(".proj-sub")?.dataset.group ?? "") : "";
      nav.classList.toggle("in-projects", group === "projects");
      nav.classList.toggle("in-experiments", group === "experiments");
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

// ---- the ribbons: once the wipe has brought them in, the mask comes off (home.css .is-done), so
// the finished ribbons are plain images and can't flicker when something over them redraws -------
{
  const grad = document.querySelector(".hd-gradient");
  if (grad) {
    const paint = parseFloat(getComputedStyle(grad).getPropertyValue("--paint")) || 5;
    const end = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1.3 : 0.3 + paint + 0.1;
    setTimeout(() => grad.classList.add("is-done"), end * 1000);
  }
}

// ---- the hand-drawn underline under "miranda su" draws on once the page has painted ---------------------------------
requestAnimationFrame(() => requestAnimationFrame(() => {
  document.querySelectorAll(".nav-home").forEach((el) => el.classList.add("is-drawn"));
}));

// ---- glimmers (glimmer-zone.js), as on About: tiny twinkles all down the page, and more of them
// in the header (the footer's are in site-footer.js) --------------------------------------------
// the light in the glass unicorn follows the mouse
{
  const box = document.querySelector(".hd-unicorn-box");
  if (box?.dataset.unicorn === "glass") unicornLight(box, document.querySelector(".hd"));
}

glimmerZone(document.querySelector(".page.home"), {
  avoid: ".site-nav a, .nav-name, .hd-text h1, .hd-text p, .settings, .proj-nav a, .proj-nav p, .proj-head, .exp-row, .exp-item, .card, .footer-row a, .footer-row img, .footer-row svg, .thanks",
});
glimmerZone(document.querySelector(".hd"), {
  avoid: ".site-nav a, .nav-name, .hd-text h1, .hd-text p, .settings",
  // half as many in the header as before: with the page's own (about one a second) this adds about
  // one every 2.9s, where it used to add one every 0.65s
  every: [1.8, 4.0], maxGroups: 2, start: 1.6,
});
