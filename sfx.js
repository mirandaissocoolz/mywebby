// UI sound effects: a tap when the pointer moves onto anything hoverable, a toggle click when anything
// clickable is pressed, and a celebration when Contact copies the email (played from contact.js).
// Uses Web Audio so the very short tap plays with no delay. Browsers keep audio muted until the
// visitor's first click, tap or key press on the page, so hover sounds start after that.

const SOUNDS = {
  hover: "soundeffects/tap_05.wav",
  click: "soundeffects/toggle_off.wav",
  celebrate: "soundeffects/celebration.wav",
};
// Every hoverable thing on the site plays the tap when the pointer moves onto it: links, buttons,
// media tabs, media covers, memory photos and cards. When one sits inside another (a link inside a
// card), only the outer one counts, so moving within it stays quiet.
const HOVER_TARGETS = "a, button, [role='tab'], .cover, .memory, .card";
// Anything clickable plays the toggle-off click when pressed. Contact plays the celebration instead.
const CLICK_TARGETS = "a[href], button, [role='tab'], summary, label, input, select";
const CLICK_SKIP = ".contact-toggle";

// How loud each sound plays (1 = the file's own level). The Contact celebration is the loudest file,
// so it's turned down the most.
const VOLUME = { hover: 0.7, click: 0.7, celebrate: 0.4 };

const Ctx = window.AudioContext || window.webkitAudioContext;
const ctx = Ctx ? new Ctx() : null;
const buffers = {};

if (ctx) {
  for (const [name, url] of Object.entries(SOUNDS)) {
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buf) => { buffers[name] = buf; })
      .catch(() => {}); // a missing sound should never break the page
  }

  // Wake the audio context on the first gesture (browsers start it suspended).
  // Browsers differ in which events count as the gesture (Safari is pickier), so listen to them all.
  const unlock = () => { if (ctx.state !== "running") ctx.resume().catch(() => {}); };
  for (const type of ["pointerdown", "mousedown", "click", "touchend", "keydown"]) {
    addEventListener(type, unlock, { capture: true });
  }
}

function start(name) {
  const buf = buffers[name];
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = VOLUME[name] ?? 1;
  src.connect(gain).connect(ctx.destination);
  src.start();
}

// The speaker on Home (Figma "Component 2") mutes and unmutes every sound on the site; the choice
// is remembered for the next visit.
let muted = false;
try { muted = localStorage.getItem("muted") === "1"; } catch {}
const soundBtn = document.querySelector(".sound");
function showMuted() {
  if (!soundBtn) return;
  soundBtn.setAttribute("aria-pressed", String(muted));
  soundBtn.setAttribute("aria-label", muted ? "Unmute sounds" : "Mute sounds");
}
showMuted();
soundBtn?.addEventListener("click", () => {
  muted = !muted;
  try { localStorage.setItem("muted", muted ? "1" : "0"); } catch {}
  showMuted();
  if (!muted) play("click"); // a little confirmation that sound is back on
});

// Plays a sound now, or once the audio context has woken up (on the visitor's first click).
export function play(name) {
  if (!ctx || muted) return;
  if (ctx.state === "running") start(name);
  else ctx.resume().then(() => start(name));
}

// Plays a sound only if audio is already awake: for sounds that follow scrolling rather than a
// click, so they never pile up and all fire at once on the visitor's first click.
export function playIfReady(name) {
  if (ctx && !muted && ctx.state === "running") start(name);
}

// One listener for the whole page, so covers added later (the media shelves load from Supabase)
// play too. Some things lift on hover and can slip out from under a still cursor for a moment;
// the short cooldown stops that from sounding like a double tap.
function hoverTarget(node) {
  let hit = null;
  for (let el = node instanceof Element ? node : null; el && el !== document.body; el = el.parentElement) {
    if (el.matches(HOVER_TARGETS)) hit = el; // keep climbing: the outermost match wins
  }
  return hit;
}
let current = null, lastEl = null, lastAt = 0;
addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse") return;
  const el = hoverTarget(e.target);
  if (el === current) return;
  current = el;
  if (!el || !ctx || muted) return;
  const now = performance.now();
  if (el === lastEl && now - lastAt < 250) return;
  lastEl = el; lastAt = now;
  if (ctx.state === "running") { start("hover"); return; }
  // Not woken yet: ask anyway (some browsers allow it once the visitor has interacted with the site),
  // but only play if it wakes straight away, so a late tap never sounds after the pointer has moved on.
  const asked = performance.now();
  ctx.resume().then(() => { if (performance.now() - asked < 150 && current === el) start("hover"); }).catch(() => {});
});
addEventListener("pointerout", (e) => { if (!e.relatedTarget) current = null; });

addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const el = e.target instanceof Element ? e.target.closest(CLICK_TARGETS) : null;
  if (el && !el.matches(CLICK_SKIP + ", .sound") && !el.disabled) play("click");
}, { capture: true });
