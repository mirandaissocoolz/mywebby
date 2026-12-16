// A project card with a film for its cover (data-film on its .thumb). The card shows the film's first frame,
// a plain image; hovering (or tabbing to) it plays the film, muted and looping, and moving off fades back to
// the still and rewinds. The film is fetched as the card scrolls into view, so it starts at once. Nothing but
// the still loads on touch screens or with reduced motion.

const can = matchMedia("(hover: hover) and (pointer: fine)"), calm = matchMedia("(prefers-reduced-motion: reduce)");

for (const thumb of document.querySelectorAll(".card .thumb[data-film]")) {
  const card = thumb.closest(".card"), video = thumb.querySelector("video");
  let on = false, rewind = 0;

  const load = () => {
    if (video.src || !can.matches || calm.matches) return;
    video.preload = "auto";
    video.src = thumb.dataset.film;
  };
  const play = () => video.play().catch(() => {}); // couldn't start, or moved off again: the still stays
  const start = () => {
    if (!can.matches || calm.matches) return;
    on = true;
    clearTimeout(rewind);
    load();
    if (!video.paused && video.readyState > 2) thumb.classList.add("is-playing"); // back before it had rewound
    else play();
  };
  const stop = () => {
    on = false;
    thumb.classList.remove("is-playing");
    clearTimeout(rewind);
    rewind = setTimeout(() => { video.pause(); if (video.readyState) video.currentTime = 0; }, 300); // once it has faded out
  };
  video.addEventListener("playing", () => { if (on) thumb.classList.add("is-playing"); });

  card.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") start(); });
  card.addEventListener("pointerleave", () => { if (!card.matches(":focus-visible")) stop(); });
  card.addEventListener("focus", () => { if (card.matches(":focus-visible")) start(); });
  card.addEventListener("blur", () => { if (!card.matches(":hover")) stop(); });
  addEventListener("pagehide", stop);
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); }
  }).observe(card);
}
