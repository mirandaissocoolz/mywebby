// /receipt: leave a receipt. The page asks whether you want a photo; with a photo it
// asks for the camera and counts 3, 2, 1 with a beep each, the shutter takes the screen dark, and the machine prints your
// receipt by itself, photo and all. Once it's out, the machine fades away and the receipt
// comes off it to the middle of the window.
//
// The paper is a chain of thin strips hinged one under the other (.seg inside .seg …), each a
// window onto its own copy of the receipt. Every frame each hinge gets a small rotateX, so the
// strips together make one smooth 3D curve: stiff and leaning towards you where it leaves the slot,
// hanging under its own weight in the middle, and curling up again at the free end. As it feeds,
// the receipt slides through the windows (bottom of the receipt first, so it reads the right way
// up when it's hanging), the machine hums and the paper buzzes a little. To come off, the curve
// relaxes flat, and a flat copy of the receipt takes the paper's place and glides to the middle.
//
// All lengths here are in Figma px ("u"); U is how many CSS px one of them is right now.

import { tryDither } from './dither.js';
import { saveReceipt } from './save.js';
import { showWall, fmt } from './wall.js';
import { receiptPng } from './png.js';
import { confetti } from '/confetti.js';

const body = document.body;
const stage = document.querySelector('.stage');
const machine = stage.querySelector('.machine');
const paper = stage.querySelector('.paper');
const tpl = document.getElementById('receipt');
const video = document.querySelector('.cam');
const countEl = document.querySelector('.count');
const camText = document.querySelector('[data-camera-text]');
const camHint = document.querySelector('[data-camera-hint]');
const finalEl = document.querySelector('.final');
const finalRc = document.querySelector('.final-rc');
const wallGrid = document.querySelector('.after .wall-grid');
const phone = matchMedia('(max-width: 800px)');
// on phones the wall under yours has its receipts at your receipt's size; on bigger screens they're
// 25% over Figma's 181px, three to a row (receipt.css)
function sizeWall() {
  if (!wallGrid) return;
  if (phone.matches) wallGrid.style.setProperty('--u', finalScale() + 'px');
  else wallGrid.style.removeProperty('--u');
}
// the receipt as designed, before it's filled in with yours: the wall makes everyone else's from it
const blank = tpl.content.firstElementChild.cloneNode(true);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the speaker on Home mutes every sound on the site (sfx.js keeps the choice here)
const muted = () => { try { return localStorage.getItem('muted') === '1'; } catch { return false; } };

const SEG = 8;            // strip height, u
const STUB = 2.5;         // blank paper sticking out of the slot before it prints, u
const SLOT_Y = 22.503;    // slot line in the machine, u
const PRINT_S = reduced ? 1.2 : 3.8;   // feeding time for the whole receipt, s (plus the pause)
const FINAL_U = 272 / 181;             // the printed receipt in the middle is 272px wide (819:1331)

let U = 2;                // px per u
let H = 290;              // receipt height, u (measured)
let PHOTO_END = -1;       // receipt length below the photo, u: feeding pauses before it (-1: no photo)
let segs = [];            // { seg, face, rc }
let L = STUB;             // paper out of the slot, u
let phase = 'idle';       // idle → printing → done → leaving
let flat = 0, flatFrom = 0;            // 0 curled … 1 flat, as it comes off the machine
let swayKick = 0, kickAt = 0;
let pauseUntil = 0, paused = false;
let photoSrc = null;      // your photo after the Figma "Receipt print" shader
let photoReady = null;    // that photo, already decoded
let running = false;
let saved = Promise.resolve(null);   // your visitor number, once Supabase has it

/* ---------------- the steps ---------------- */

const go = (step) => { body.dataset.step = step; };

// the questionnaire's wobbly rule is drawn by an inline script in index.html, right after the box, so
// it's there on the very first paint (from here, as a module, it came in a beat late)

// 819:1294: Yes or No (radios), then Print
const form = document.querySelector('.form');
const choices = [...form.querySelectorAll('.choice')];
const goBtn = form.querySelector('.go');
let want = null;   // 'yes' | 'no'
for (const c of choices) {
  c.addEventListener('click', () => {
    want = c.dataset.choice;
    for (const o of choices) o.setAttribute('aria-checked', String(o === c));
    goBtn.classList.add('is-on');
  });
}
// arrow keys move between the two, as in any radio group
form.querySelector('.options').addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const i = choices.indexOf(document.activeElement);
  const next = choices[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : choices.length - 1)) % choices.length];
  next.focus(); next.click();
});

let started = false;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!want) { choices[0].focus(); return; }   // Enter before picking: point at the question
  if (started) return; started = true;
  sound.unlock();
  if (want === 'yes') {
    go('camera');
    const shot = await takePhoto();
    toPrint(shot, !!shot);
  } else {
    toPrint(null, false);
  }
});

async function takePhoto() {
  if (!navigator.mediaDevices?.getUserMedia) return noCamera('This browser can’t open a camera here.');
  let stream;
  try {
    // show "Give us access to your camera" for a moment even when the browser doesn't need to ask
    [stream] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }),
      wait(900),
    ]);
  } catch (e) {
    return noCamera(e && e.name === 'NotAllowedError' ? 'No camera, no problem.' : 'We couldn’t find a camera.');
  }
  video.srcObject = stream;
  try { await video.play(); } catch {}

  go('count');
  warmUp();
  await wait(500);
  for (const n of [3, 2, 1]) {
    countEl.textContent = n;
    countEl.classList.remove('tick'); void countEl.offsetWidth; countEl.classList.add('tick');
    sound.beep(n);
    await wait(1000);
  }
  sound.shutter();
  const shot = capture(video);
  stream.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  return shot;
}

async function noCamera(msg) {
  camText.textContent = msg;
  camHint.textContent = 'We’ll print your receipt without a photo.';
  await wait(2200);
  return null;
}

// the middle of the frame at the receipt photo's 1962 × 1308, mirrored like a selfie camera
function capture(v) {
  const vw = v.videoWidth || 1280, vh = v.videoHeight || 720, aspect = 1962 / 1308;
  let sw = vw, sh = vw / aspect;
  if (sh > vh) { sh = vh; sw = vh * aspect; }
  const w = Math.round(Math.min(1500, sw)), h = Math.round(w / aspect);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.translate(w, 0); g.scale(-1, 1);
  g.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
  return c;
}

async function toPrint(shot, shutter) {
  if (shutter) { body.classList.add('is-shutter'); setTimeout(() => body.classList.remove('is-shutter'), 400); }
  body.classList.add('is-dark');
  go('dark');

  if (!segs.length) {   // no countdown, so nothing's warmed up yet
    fillReceipt(!!shot);
    await document.fonts.ready;
    measure();
    fit();
  }
  if (shot) {
    await new Promise((res) => requestAnimationFrame(() => setTimeout(res)));   // let the dark paint first
    await shadePhoto(shot);
  }
  // onto the receipt wall; the visitor number comes back while it prints (the header prints last)
  saved = saveReceipt(photoSrc, times);
  saved.then((n) => { if (n) setNumber(n); });
  if (segs.length) {
    for (const ph of paper.querySelectorAll('.rc-photo')) { ph.src = photoSrc; ph.alt = 'Your photo'; }
  } else build();
  stage.classList.add('is-warm');
  draw(0);
  if (!running) { running = true; requestAnimationFrame(tick); }

  // no waiting about: the machine's there straight after the shutter and starts feeding as it fades in
  if (!shutter) await wait(300);
  // and already feeding as it appears, so the machine never sits there still. If the screen is stuck
  // (the camera closing, a slow first draw), it stays dark till it's moving again
  await smoothFrames();
  print();
  go('print');
}

// the machine and paper, drawn once during the countdown, next to invisible (.is-warm): the first time
// is the slow one for the browser, and this way it's done before the photo's even taken
async function warmUp() {
  fillReceipt(true);
  await document.fonts.ready;
  measure();
  fit();
  build();
  stage.classList.add('is-warm');
  for (const out of [20, 60, 120, H]) {
    L = out; draw(0);
    await new Promise((res) => requestAnimationFrame(res));
  }
  L = STUB; draw(0);
}

// resolves once the screen has drawn a few frames in a row on time (or after 3s, whatever happens)
function smoothFrames(need = 6, max = 3000) {
  return new Promise((res) => {
    const t0 = performance.now();
    let prev = t0, good = 0;
    const f = (now) => {
      good = now - prev < 45 ? good + 1 : 0;
      prev = now;
      if (good >= need || now - t0 > max) res(); else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}

/* ---------------- the receipt: your time on each page, your photo ---------------- */

// time on Home, About and Resume this visit, kept by /visit-time.js as you browse
let times = {};
function fillReceipt(hasPhoto) {
  let t = {};
  try { t = JSON.parse(sessionStorage.getItem('pageTime')) || {}; } catch {}
  times = t;
  const rc = tpl.content.firstElementChild;
  rc.querySelector('.rc-head p').textContent = 'VISITOR';   // the number once Supabase gives it
  for (const el of rc.querySelectorAll('[data-time]')) el.textContent = fmt(t[el.dataset.time]);
  if (!hasPhoto) rc.querySelector('.rc-photo')?.remove();
}

// VISITOR #0042, on the template and every copy of the receipt already made
function setNumber(n) {
  const text = `VISITOR #${String(n).padStart(4, '0')}`;
  tpl.content.firstElementChild.querySelector('.rc-head p').textContent = text;
  for (const p of document.querySelectorAll('.rc-head p')) p.textContent = text;
}

/* ---------------- layout ---------------- */

function measure() {
  stage.style.setProperty('--u', '1px');
  const probe = tpl.content.firstElementChild.cloneNode(true);
  probe.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0';
  stage.append(probe);
  H = probe.offsetHeight;
  const ph = probe.querySelector('.rc-photo');
  PHOTO_END = ph ? H - (ph.offsetTop + ph.offsetHeight) : -1;
  probe.remove();
}

// the machine and its paper no bigger than the receipt will be in the middle (272px wide), with
// plenty of room round them: 80px or more above and below, 15% of the width to each side
function fit() {
  const w = innerWidth, h = innerHeight;
  const tall = SLOT_Y + H * 0.93 + 20;   // the curled paper hangs a bit shorter than flat
  U = Math.max(0.8, Math.min(FINAL_U, (w * 0.7) / 280, (h - 200) / tall));
  stage.style.setProperty('--u', U + 'px');
  stage.style.setProperty('--top', Math.max(90, (h - tall * U) / 2 + 20) + 'px');
  if (finalRc.querySelector('.rc')) finalRc.style.setProperty('--u', finalScale() + 'px');
  sizeWall();
}
// the receipt in the middle: Figma's 272px, smaller if the window's too short for it and the button
const finalScale = () => Math.min(FINAL_U, (innerHeight - 180) / H, (innerWidth - 60) / 181);

function build() {
  paper.textContent = '';
  paper.style.setProperty('--h', `calc(${SEG} * var(--u))`);
  segs = [];
  let parent = paper;
  const n = Math.ceil(H / SEG) + 1;
  for (let i = 0; i < n; i++) {
    const seg = document.createElement('div');
    seg.className = 'seg';
    const face = document.createElement('div');
    face.className = 'face';
    const rc = makeReceipt();
    face.append(rc);
    seg.append(face);
    parent.append(seg);
    parent = seg;
    segs.push({ seg, face, rc });
  }
}
function makeReceipt() {
  const rc = tpl.content.firstElementChild.cloneNode(true);
  const ph = rc.querySelector('.rc-photo');
  if (ph && photoSrc) { ph.src = photoSrc; ph.alt = 'Your photo'; }
  return rc;
}

/* ---------------- the shape of the paper ---------------- */

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// angle of the paper (deg from hanging straight down; + leans its lower end towards you) at
// distance s along it from the slot, with `len` of it out and the clock at t seconds
function angle(s, len, t) {
  const out = Math.min(1, len / 150);
  const exit = (70 - 28 * out) * Math.exp(-s / (16 + 14 * out)); // stiff where it leaves the slot
  const curl = 52 * smooth(len - 75, len, s) * Math.min(1, len / 70);   // the free end curls up
  const lean = 5 * (s / H);
  let a = exit + curl + lean;
  if (!reduced) {
    const along = s / Math.max(len, 1);
    const idle = 0.9 + swayKick * Math.exp(-(t - kickAt) * 1.5);
    a += idle * Math.sin(t * 2.1 - s * 0.035) * along;
    if (phase === 'printing' && !paused) a += 0.5 * Math.sin(t * 61) * along; // motor buzz
  }
  return a * (1 - flat);
}

// shade of a strip at that angle: light from above and in front of the machine
function shade(a, s) {
  const r = a * Math.PI / 180;
  const lit = (0.6 * Math.sin(r) + Math.cos(r)) / 1.166;
  let alpha = Math.max(0, 1 - lit) * 0.55;
  if (s < 7) alpha += 0.5 * (1 - s / 7) ** 2;   // still in the dark of the slot
  return (Math.min(0.75, alpha) * (1 - flat)).toFixed(3);
}

function draw(t) {
  let prev = 0;
  for (let i = 0; i < segs.length; i++) {
    const { seg, face, rc } = segs[i];
    const s = i * SEG;
    const shown = Math.min(SEG + 1, L - s);   // a little past the next hinge, so no seam opens between strips
    // strips still inside the machine aren't there at all (each holds the next), so nothing is drawn for them
    const out = shown > 0;
    if (segs[i].out !== out) { segs[i].out = out; seg.style.display = out ? '' : 'none'; }
    if (!out) break;
    const a = angle(s, L, t);
    const twist = reduced ? 0 : 0.22 * Math.sin(t * 0.9 + 1) * Math.min(1, L / 120) * (1 - flat);
    seg.style.transform = `rotateX(${(a - prev).toFixed(3)}deg) rotateY(${twist.toFixed(3)}deg)`;
    prev = a;
    face.style.height = (shown * U).toFixed(2) + 'px';
    rc.style.transform = `translate(0, ${(-(H - L + s) * U).toFixed(2)}px)`;
    face.style.setProperty('--a0', shade(a, s));
    face.style.setProperty('--a1', shade(angle(s + SEG, L, t), s + SEG));
  }
  machine.style.setProperty('--shadow', (Math.min(1, L / 40) * (1 - flat)).toFixed(3));
}

/* ---------------- printing ---------------- */

let last = 0;
let humming = false;      // the printer's sound is on: never before there's paper coming out
function tick(now) {
  if (!running) return;
  const t = now / 1000;
  const dt = Math.min(0.2, last ? t - last : 0);   // keeps up with the clock when the browser drops frames
  last = t;

  if (phase === 'printing') {
    if (L > 22) humming = true;
    if (humming && !paused) sound.motor(true);   // every frame: if the screen ever sticks, the sound stops with it
    if (!paused && pauseUntil === 0 && PHOTO_END > 0 && L >= PHOTO_END - 0.5 && !reduced) {
      // a breath before the photo, like the printer is thinking about it
      paused = true; pauseUntil = t + 0.38; L = PHOTO_END - 0.5;
      machine.classList.remove('is-feeding'); sound.motor(false);
    }
    if (paused && t >= pauseUntil) {
      paused = false; pauseUntil = -1;
      machine.classList.add('is-feeding');
    }
    if (!paused) {
      // thermal printers feed in quick line-by-line bursts, not at a smooth speed
      const step = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 7);
      const v = (H / PRINT_S) * (0.45 + 0.85 * step);
      const rush = 1 + 1.6 * (1 - smooth(25, 65, L));   // the first lines come out quicker, so there's paper to see straight away
      L = Math.min(H, L + v * dt * rush);
      if (L >= H) finish(t);
    }
  }
  if (phase === 'leaving') {
    const k = Math.min(1, (t - flatFrom) / (reduced ? 0.2 : 0.85));
    flat = 1 - (1 - k) ** 3;
  }
  draw(t);
  requestAnimationFrame(tick);
}

function print() {
  phase = 'printing'; paused = false; pauseUntil = 0;
  machine.classList.add('is-printing', 'is-feeding');
  humming = false;   // the sound waits for the paper (tick)
}

async function finish(t) {
  phase = 'done';
  machine.classList.remove('is-printing', 'is-feeding');
  sound.motor(false);
  swayKick = 4; kickAt = t;   // the paper swings as the feed stops
  await wait(reduced ? 200 : 1100);

  // the machine fades away and the paper relaxes flat…
  sound.cut(); // the receipt is cut free of the machine
  phase = 'leaving'; flatFrom = performance.now() / 1000;
  stage.classList.add('is-leaving');
  await wait(reduced ? 250 : 900);

  // …then a flat copy takes its place and comes to the middle
  const rc = makeReceipt();
  rc.style.transformOrigin = '0 0';
  finalRc.prepend(rc);
  finalRc.style.setProperty('--u', finalScale() + 'px');
  sizeWall();
  finalEl.classList.add('is-on');
  const to = rc.getBoundingClientRect();
  const from = segs[0].face.getBoundingClientRect();
  const k0 = (181 * U) / to.width;
  const dx = from.left - to.left, dy = from.top - to.top;
  paper.style.visibility = 'hidden';
  running = false;
  const lerp = (a, b, x) => a + (b - a) * x;
  const move = rc.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${k0})` },
    { transform: `translate(${lerp(dx, 0, 0.55)}px, ${lerp(dy, 0, 0.45) - 14}px) scale(${lerp(k0, 1, 0.5)})`, offset: 0.5 }, // straight up and over: no tilt, no drift sideways
    { transform: 'none' },
  ], { duration: reduced ? 1 : 1250, easing: 'cubic-bezier(0.55, 0, 0.2, 1)' });
  await move.finished.catch(() => {});
  finalEl.classList.add('is-landed');
  stage.style.visibility = 'hidden';

  // then the page opens up: scroll on down to everyone else's receipts
  body.classList.add('is-wall');
  await showWall({ template: blank, own: await saved });
  peek();
}

// a hint that there's more below: a moment after your receipt lands, the page glides down until the top
// of the wall's first row shows at the bottom of the window. Your receipt stays clear of the nav, and
// nothing moves if there are no other receipts yet or you've already scrolled
async function peek() {
  const first = document.querySelector('.wall-item');
  if (!first) return;
  await wait(reduced ? 150 : 450);
  if (scrollY > 4) return;
  const SHOW = 150;                                      // px of the first row to show
  const want = first.getBoundingClientRect().top - (innerHeight - SHOW);
  const room = finalRc.getBoundingClientRect().top - 60; // how far before your receipt meets the nav
  const by = Math.min(want, room);
  if (by <= 8) return;
  if (reduced) { scrollTo(0, by); return; }
  glide(by, 1600);
}

// scroll to y over ms, easing in and out (easeInOutCubic: slow to start, slow to settle). Stops as soon
// as you scroll, touch or press a key yourself
function glide(y, ms) {
  const from = scrollY, t0 = performance.now();
  let stop = false;
  const cancel = () => { stop = true; };
  const evs = ['wheel', 'touchstart', 'keydown', 'mousedown'];
  for (const e of evs) addEventListener(e, cancel, { once: true, passive: true });
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const step = (now) => {
    if (stop) return;
    const k = Math.min(1, (now - t0) / ms);
    scrollTo(0, from + (y - from) * ease(k));
    if (k < 1) requestAnimationFrame(step);
    else for (const e of evs) removeEventListener(e, cancel);
  };
  requestAnimationFrame(step);
}

/* ---------------- Download PNG (Figma 916:215) ---------------- */

const dl = document.querySelector('.final .download');
let saving = false;
dl.addEventListener('click', async () => {
  const rc = finalRc.querySelector('.rc');
  if (!rc || saving) return;
  saving = true;
  confetti();   // as when the resume's downloaded
  try {
    const url = URL.createObjectURL(await receiptPng(rc));
    const a = document.createElement('a');
    a.href = url; a.download = 'mirandaissoocool receipt.png';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { console.warn('receipt download:', e); }
  saving = false;
});

/* ---------------- your photo, through the Figma "Receipt print" shader (dither.js) ---------------- */

async function shadePhoto(shot) {
  // sharp at the bigger of the two sizes it's seen at: hanging from the machine, or in the middle
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(141 * Math.max(U, finalScale()) * dpr), h = Math.round(w * 1308 / 1962);
  let src = await tryDither(shot, w, h);
  if (!src) src = greyPhoto(shot, w, h);
  photoSrc = src;
  // unpacked now and kept, so it's ready when the paper reaches it
  photoReady = new Image(); photoReady.src = src;
  await photoReady.decode().catch(() => {});
}

// if the print effect ever fails (dither.js): the photo greyscale and contrasty instead, done in the
// pixels (not CSS) so it goes onto the wall looking the same
function greyPhoto(shot, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(shot, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, (y - 128) * 1.35 + 128));
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/jpeg', 0.88);
}

/* ---------------- sound: beeps, a shutter and a little thermal printer, in Web Audio ---------------- */

const sound = (() => {
  let ac = null, out = null, motorGain = null;
  function unlock() {
    if (muted()) return;
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
    makeMotor();   // silent until it prints; made now so nothing's left to set up then
  }
  function noiseBuffer(sec) {
    const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * sec), ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // the motor: a buzz plus a rasp of filtered noise, chopped at the feed's 7 Hz steps
  function makeMotor() {
    motorGain = ac.createGain(); motorGain.gain.value = 0; motorGain.connect(out);
    const chop = ac.createGain(); chop.gain.value = 0.55; chop.connect(motorGain);
    const lfo = ac.createOscillator(); lfo.frequency.value = 7;
    const depth = ac.createGain(); depth.gain.value = 0.45;
    lfo.connect(depth).connect(chop.gain); lfo.start();
    const buzz = ac.createOscillator(); buzz.type = 'sawtooth'; buzz.frequency.value = 96;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const bg = ac.createGain(); bg.gain.value = 0.11;
    buzz.connect(lp).connect(bg).connect(chop); buzz.start();
    const noise = ac.createBufferSource(); noise.buffer = noiseBuffer(1); noise.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.9;
    const ng = ac.createGain(); ng.gain.value = 0.16;
    noise.connect(bp).connect(ng).connect(chop); noise.start();
  }
  function motor(on) {
    if (!ac) return;
    if (!motorGain) makeMotor();
    const g = motorGain.gain, t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(on ? 0.5 : 0, t, on ? 0.03 : 0.05);
    if (on) g.setTargetAtTime(0, t + 0.25, 0.05);   // dies away by itself unless it's asked for again
  }
  // a self-timer beep for each number: the same pitch for 3 and 2, a step up for 1
  function beep(n) {
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = n === 1 ? 1568 : 1175;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (n === 1 ? 0.32 : 0.16));
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.4);
  }
  // the shutter: the blades snapping open and shut, two quick clicks with a low knock
  function shutter() {
    if (!ac) return;
    const t = ac.currentTime;
    for (const [at, level] of [[0, 0.55], [0.075, 0.4]]) {
      const n = ac.createBufferSource(); n.buffer = noiseBuffer(0.06);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.7;
      const g = ac.createGain();
      g.gain.setValueAtTime(level, t + at);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.045);
      n.connect(bp).connect(g).connect(out); n.start(t + at);
    }
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
    const g = ac.createGain(); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.12);
  }
  // scissors through paper: the blades crunching through it (a short dry rasp that thins out, no
  // rising pitch), then the soft tick of the blades meeting
  function cut() {
    if (!ac) return;
    const t = ac.currentTime;
    // the crunch: noise, low-mid and papery, in tiny grains like fibres giving way
    const n = ac.createBufferSource(); n.buffer = noiseBuffer(0.16);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(1500, t + 0.11);
    const grain = ac.createGain(); grain.gain.value = 0.6;
    const lfo = ac.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 85;
    const depth = ac.createGain(); depth.gain.value = 0.4;
    lfo.connect(depth).connect(grain.gain); lfo.start(t); lfo.stop(t + 0.16);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    n.connect(bp).connect(grain).connect(g).connect(out); n.start(t); n.stop(t + 0.16);
    // the blades meeting: a short, low tick, no ringing
    const k = ac.createBufferSource(); k.buffer = noiseBuffer(0.03);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const kg = ac.createGain();
    kg.gain.setValueAtTime(0.0001, t + 0.105);
    kg.gain.exponentialRampToValueAtTime(0.35, t + 0.108);
    kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    k.connect(lp).connect(kg).connect(out); k.start(t + 0.105);
  }
  return { unlock, motor, beep, shutter, cut };
})();

addEventListener('resize', (() => {
  let rt;
  return () => { clearTimeout(rt); rt = setTimeout(() => { if (segs.length) fit(); }, 80); };
})());

// the back arrow left of the name: back to the page you came from on this site (Home, usually, where
// you were), else to Home
document.querySelector('.nav-back')?.addEventListener('click', (e) => {
  let fromHere = false;
  try { fromHere = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch {}
  if (fromHere && history.length > 1) { e.preventDefault(); history.back(); }
});
