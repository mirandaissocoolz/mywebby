// About → "my media gems": clicking Albums / Books / Movies / Dramas shows that shelf.
// Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern).

import { glimmer } from "./glimmer.js";

const tabs = [...document.querySelectorAll(".media-tab")];
const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));

// Hand-drawn underlines: each heading's line draws itself on along its stroke when you reach that
// section (the moment it turns green in the side nav, below); the nav's "about" draws as the page
// opens. (The footer's "Thanks for visiting!" and glow live in site-footer.js.)
// With Reduce Motion on they simply show.
const armed = "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches;
if (armed) {
  // every line draws left to right: a path that was drawn from its right end starts its dash
  // from the far end instead (.ul-rev)
  for (const p of document.querySelectorAll(".ul path")) {
    const n = p.getTotalLength();
    if (p.getPointAtLength(0).x > p.getPointAtLength(n).x) p.closest(".ul").classList.add("ul-rev");
  }
  document.documentElement.classList.add("ul-armed");
  const navLink = document.querySelector(".site-nav-links a[aria-current]");
  requestAnimationFrame(() => requestAnimationFrame(() => navLink?.classList.add("is-drawn")));
}

// The side nav (Figma 684:3072) stays beside the content as you scroll (position: sticky) and
// marks the section you're reading in green: the last one whose top has passed 40% of the way down
// the window, or the last section once you reach the bottom of the page. Reaching a section draws
// its heading's underline.
{
  const toc = document.querySelector(".toc");
  const links = [...document.querySelectorAll(".toc > a")];
  const sections = links.map((a) => document.getElementById(a.hash.slice(1)));
  let current = -1, queued = false;
  const update = () => {
    queued = false;
    const line = innerHeight * 0.4;
    let i = 0;
    sections.forEach((s, j) => { if (s && s.getBoundingClientRect().top <= line) i = j; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) {
      // at the very bottom, the last section counts once its heading is on screen
      const last = sections.length - 1;
      if (sections[last].getBoundingClientRect().top < innerHeight) i = last;
    }
    if (i === current) return;
    current = i;
    sections[i]?.querySelector(".hl-title")?.classList.add("is-drawn");
    showShelves(sections[i]?.id === "media");
    links.forEach((a, j) => (j === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };
  // Media Gems' shelves (Albums, Books, Movies, Dramas) unfold under it while you're there, one by
  // one, drifting in from blurred to sharp (about.css); they fold away again when you leave. The
  // shelf that's showing is green; clicking one switches to it.
  const subs = [...document.querySelectorAll(".toc-sub a")];
  const calmNav = matchMedia("(prefers-reduced-motion: reduce)");
  function showShelves(on) {
    if (toc && toc.classList.contains("in-media") !== on) toc.classList.toggle("in-media", on);
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
  // clicking a section glides to it (jumps with Reduce Motion) and marks it straight away
  links.forEach((a, j) => a.addEventListener("click", (e) => {
    const s = sections[j];
    if (!s) return;
    e.preventDefault();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", a.hash);
  }));
  subs.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const i = +a.dataset.tab;
    if (!tabs[i].classList.contains("is-active")) select(i);
    const media = document.getElementById("media");
    const r = media.getBoundingClientRect();
    // bring the shelf into view if the covers aren't on screen yet
    if (r.top > innerHeight * 0.4 || r.bottom < innerHeight * 0.5) media.scrollIntoView({ behavior: calmNav.matches ? "auto" : "smooth", block: "start" });
  }));
}

// keep the side nav's shelves in step with the media tabs: the one showing is green
function markShelf(i) {
  document.querySelectorAll(".toc-sub a").forEach((a) => a.classList.toggle("is-on", +a.dataset.tab === i));
}
markShelf(Math.max(0, tabs.findIndex((t) => t.classList.contains("is-active"))));

const stagger = (panel) => [...panel.children].forEach((el, i) => el.style.setProperty("--i", i));
panels.forEach(stagger);

function select(i, focus) {
  tabs.forEach((tab, j) => {
    const on = i === j;
    tab.classList.toggle("is-active", on);
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    panels[j].hidden = !on;
    panels[j].classList.remove("is-entering");
  });
  glide();
  markShelf(i);
  void panels[i].offsetWidth; // restart the deal-in animation
  panels[i].classList.add("is-entering");
  if (focus) tabs[i].focus();
}

// The grey pill behind the selected tab. Tabs change width as their icons open and close, so each
// frame the pill eases a share of the way toward wherever the selected tab is right now, and it
// rides along with that resize instead of aiming at a spot that is still moving.
const pill = document.querySelector(".media-pill");
const still = matchMedia("(prefers-reduced-motion: reduce)");
let pillX = 0, pillW = 0, gliding = 0;
function placePill() {
  const tab = tabs.find((t) => t.classList.contains("is-active"));
  pill.style.top = `${tab.offsetTop}px`;
  pill.style.height = `${tab.offsetHeight}px`;
  pill.style.transform = `translateX(${pillX}px)`;
  pill.style.width = `${pillW}px`;
}
function glide() {
  cancelAnimationFrame(gliding);
  const step = () => {
    const tab = tabs.find((t) => t.classList.contains("is-active"));
    const x = tab.offsetLeft, w = tab.offsetWidth;
    if (still.matches) { pillX = x; pillW = w; placePill(); return; }
    pillX += (x - pillX) * 0.2;
    pillW += (w - pillW) * 0.2;
    const done = Math.abs(x - pillX) < 0.3 && Math.abs(w - pillW) < 0.3;
    if (done) { pillX = x; pillW = w; }
    placePill();
    if (!done) gliding = requestAnimationFrame(step);
  };
  gliding = requestAnimationFrame(step);
}
{
  const tab = tabs.find((t) => t.classList.contains("is-active"));
  pillX = tab.offsetLeft; pillW = tab.offsetWidth; placePill();
  document.fonts?.ready.then(() => { pillX = tab.offsetLeft; pillW = tab.offsetWidth; placePill(); glide(); });
  addEventListener("resize", glide);
}

tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => { if (!tab.classList.contains("is-active")) select(i); });
  tab.addEventListener("keydown", (e) => {
    const n = tabs.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(to, true);
  });
});

// Media shelves come from Supabase: one table per tab, one row per cover. Hovering a cover shows
// its title plus the artist (albums), author (books) or year (movies, dramas). created_at holds the
// release date, so it sets the order (newest first) and the year. If a request fails, the covers
// already in about.html stay as they are.
const SUPABASE_URL = "https://nioduagbvcawrgfhjfog.supabase.co";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5pb2R1YWdidmNhd3JnZmhqZm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4OTA3NjksImV4cCI6MjA5NzQ2Njc2OX0.PcgwFXrTjJpSWHbmwMkS2wtJtzlHki8WtYG95FP9I3k";
const COVER_BUCKET = "mywebby"; // covers live in a folder per table: mywebby/albums/…, mywebby/books/…

const SHELVES = [
  { table: "albums", panel: "panel-albums", sub: (r) => r.artist },
  { table: "books", panel: "panel-books", sub: (r) => r.author },
  { table: "movies", panel: "panel-movies", sub: (r) => r.year || clean(r.created_at).slice(0, 4) },
  { table: "dramas", panel: "panel-dramas", sub: (r) => r.year || clean(r.created_at).slice(0, 4) },
];

const clean = (v) => (v == null ? "" : String(v).trim());
const coverSrc = (folder, file) =>
  /^(https?:)?\/\//.test(file) || file.startsWith("assets/")
    ? file
    : `${SUPABASE_URL}/storage/v1/object/public/${COVER_BUCKET}/${folder}/${encodeURIComponent(file)}`;

// A cover with a link opens it in a new tab; the click sound comes from sfx.js like every link.
function coverEl(title, sub, src, lazy, w, h, href) {
  const el = document.createElement(href ? "a" : "div");
  el.className = "cover";
  if (href) {
    el.href = href;
    el.target = "_blank";
    el.rel = "noopener";
  }
  const img = document.createElement("img");
  img.src = src;
  img.alt = sub ? `${title} — ${sub}` : title;
  if (lazy) img.loading = "lazy";
  if (+w && +h) { img.width = +w; img.height = +h; } // reserves the cover's shape before it loads
  const cap = document.createElement("span");
  cap.className = "cover-cap";
  const t = document.createElement("span");
  t.className = "cover-title";
  t.textContent = title;
  const s = document.createElement("span");
  s.className = "cover-sub";
  s.textContent = sub;
  cap.append(t, s);
  el.append(img, cap);
  return el;
}

async function loadShelf({ table, panel, sub }) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&order=created_at.desc.nullslast`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  });
  if (!r.ok) throw new Error(`${table}: ${r.status}`);
  const rows = (await r.json()).filter((row) => clean(row.file_name));
  if (!rows.length) return;
  const el = document.getElementById(panel);
  el.replaceChildren(
    ...rows.map((row) => coverEl(clean(row.title), clean(sub(row)), coverSrc(table, clean(row.file_name)), panel !== "panel-albums", row.width, row.height,
      clean(row.links || row.link)))
  );
  stagger(el);
}

for (const shelf of SHELVES) loadShelf(shelf).catch((e) => console.warn("media shelf", e));

// play an orb's wiggle clip while it's focused (none for reduced motion)
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function playWiggle(memory, on) {
  const v = memory.querySelector(".memory-wiggle");
  if (!v || calm.matches) return;
  if (!on) return v.pause();
  if (!v.getAttribute("src")) v.src = v.dataset.src;
  v.play().catch(() => {});
}

// About-me photos come from the Supabase "me" table (files in mywebby/me/). Rows with a caption
// are the core-memory orbs; rows without one aren't shown on the page right now. Each row finds its
// spot by file name (data-me in about.html), so the orbs keep their places and colours.
async function loadMe() {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/me?select=*`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  });
  if (!r.ok) throw new Error(`me: ${r.status}`);
  for (const row of await r.json()) {
    const file = clean(row.file_name);
    const img = file && document.querySelector(`[data-me="${CSS.escape(file.replace(/\.[^.]+$/, ""))}"]`);
    if (!img) continue;
    img.dataset.full ||= img.getAttribute("src"); // the whole photo (about.html), for opening it
    img.src = coverSrc("me", file); // the orb shows Supabase's small square crop
    const memory = img.closest(".memory");
    if (!memory) continue;
    img.removeAttribute("style");
    img.classList.add("is-fitted");
    img.alt = ""; // the caption below names it
    const caption = clean(row.caption);
    if (caption) memory.querySelector(".memory-cap").textContent = caption;
    // the wiggle clip that plays on hover (on phones, while the orb is the one in colour); it loads
    // the first time it's wanted
    const clip = clean(row.heic);
    if (clip && !memory.querySelector(".memory-wiggle")) {
      const v = document.createElement("video");
      v.className = "memory-wiggle";
      v.dataset.src = coverSrc("me", clip);
      v.muted = v.loop = v.playsInline = true;
      v.preload = "none";
      v.setAttribute("aria-hidden", "true");
      v.addEventListener("playing", () => v.classList.add("is-ready"), { once: true });
      img.after(v);
      if (memory.classList.contains("is-focus") || memory.classList.contains("is-lead")) playWiggle(memory, true);
    }
  }
}
loadMe().catch((e) => console.warn("me photos", e));

// Core memories, opened: the photo whole, in its own proportions, with its caption below, over the
// page dimmed to 80% (Figma 724:117). Click anywhere or press Esc to close.
const viewer = document.querySelector(".memory-view");
// The photo is loaded and decoded before the viewer opens, so it never shows the last photo first.
let opening = 0;
async function openMemory(memory) {
  if (!viewer || viewer.open) return;
  const img = memory.querySelector(".memory-photo");
  const cap = memory.querySelector(".memory-cap")?.textContent.trim() || "";
  const ticket = ++opening; // a later click wins over one still loading
  const next = new Image();
  next.src = img.dataset.full || img.getAttribute("src"); // the whole photo, not the orb's square crop
  try { await next.decode(); } catch {}
  if (ticket !== opening || viewer.open) return;
  const photo = viewer.querySelector(".mv-photo");
  photo.src = next.src;
  // sized by the file's own height (landscapes are 1090px, portraits 1283px; see .mv-photo)
  photo.style.setProperty("--hf", next.naturalHeight / 1283);
  photo.style.setProperty("--ar", next.naturalWidth / next.naturalHeight);
  photo.alt = img.getAttribute("alt") || cap;
  viewer.querySelector(".mv-cap").textContent = cap;
  viewer.classList.remove("is-closing");
  viewer.showModal();
}
function closeMemory() {
  if (!viewer?.open || viewer.classList.contains("is-closing")) return;
  if (calm.matches) { viewer.close(); return; }
  viewer.classList.add("is-closing"); // fade out, then close
  setTimeout(() => { viewer.close(); viewer.classList.remove("is-closing"); viewer.querySelector(".mv-photo").removeAttribute("src"); }, 200);
}
viewer?.addEventListener("click", closeMemory);
viewer?.addEventListener("cancel", (e) => { e.preventDefault(); closeMemory(); });

// Core memories: a carousel. All the orbs ride one big tilted ring, so the ones at the back shrink
// and fade while the front ones come forward, and each breathes a little, out of step with the
// rest. Hover or focus one and the others blur and fade back (blur via CSS .has-focus / .is-focus)
// while the ring eases almost to a stop; the focused orb comes to the front and grows.
// Values tuned in the "Memory orbs motion lab" artifact.
{
  const field = document.querySelector(".memory-field");
  const orbs = field ? [...field.querySelectorAll(".memory")] : [];
  const SPEED = 0.4, SYNC = 0.8, BREATHE = 0.025, SHIMMER = 0.45;
  const DIM = 0.5, BLUR = 6, CALM = 0.9, LIFT = 1.15;
  const DEPTH_BLUR = 5; // px of blur on the orb at the very back of the ring; the front one is sharp
  const SIZE = 256, TAU = Math.PI * 2;
  // the ring: a wide, flat oval tipped a few degrees. Its width is fitted (fit below) so the
  // outermost orbs just reach the field's edges, which sit on the page's 120px side padding.
  const RY = 205, CY = 335;
  const EDGE = 56; // px kept clear inside each side of the column (glow ≈ 30px + the hovered orb's growth)
  let RX = 480, CX = 600;
  // K scales the whole ring (orbs, ring and field together). Laptops draw it at full size in the
  // content column. Phones keep the laptop's proportions but draw the ring twice as wide as the
  // screen, with its centre on the screen's right edge, so only its left half shows: orbs come out
  // from the right edge, sweep round the curve and go back off it (cropped by the field).
  let K = 1, phone = false;
  const narrow = matchMedia("(max-width: 800px)");
  const TIP = (-7 * Math.PI) / 180, COS = Math.cos(TIP), SIN = Math.sin(TIP);
  // size by depth: every orb on the front half of the ring is the same size (none swells as it
  // passes the middle); along the back half they ease down to half that at the very back
  // Sized so orbs only ever overlap a little: at most about a sixth of a front orb is covered
  // by another, and about a fifth of any orb (checked by simulating a full turn of the ring)
  const FRONT = 0.7, BACK = 0.35;
  const sizeAt = (d) => { const k = Math.min(1, d / 0.5); return BACK + (FRONT - BACK) * k * k * (3 - 2 * k); };
  // how far the ring reaches from its centre (orb edges included, at full breath) for a given width
  const reach = (rx) => {
    let m = 0;
    for (let a = 0; a < TAU; a += TAU / 360) {
      const ex = rx * Math.cos(a), ey = RY * Math.sin(a);
      m = Math.max(m, Math.abs(ex * COS - ey * K * SIN) + (SIZE * K * sizeAt((Math.sin(a) + 1) / 2) * (1 + BREATHE)) / 2);
    }
    return m;
  };
  // Phones: no ring. The orbs sit in a row across the screen (LINE below): the middle one big and in
  // colour with its caption under it, smaller black-and-white ones either side on a gentle curve,
  // fading into the page at the edges. Swipe to move along; it settles with an orb in the middle, and
  // that orb plays its wiggle clip.
  let pos = 0, target = 0, SP = 150, MID = 0; // pos: which orb is in the middle (fractional while moving)
  // the orb in colour (the middle one on phones) plays its wiggle clip while it's there
  const setLead = (o, on) => {
    if (o.classList.contains("is-lead") === on) return;
    o.classList.toggle("is-lead", on);
    if (!o.classList.contains("is-focus")) playWiggle(o, on);
  };
  const LINE = { big: 0.8, small: 0.44, curve: 40, top: 128 }; // curve: px the orbs either side sit lower, so the row arcs up to the middle
  const fit = () => {
    phone = narrow.matches;
    field.classList.toggle("is-line", phone);
    if (phone) {
      const w = field.clientWidth;
      MID = w / 2; SP = Math.max(150, w * 0.47); // room between the orbs
      K = 1; field.style.setProperty("--k", 1); field.style.height = "";
      return;
    }
    const w = field.clientWidth; // on phones the field sits inside the padding (about.css)
    const half = phone ? w : w / 2; // phones: the ring is 2 × the field, centred on its right edge
    K = phone ? (2 * w) / 1200 : 1; // the same proportions as the 1200px laptop ring
    field.style.setProperty("--k", K);
    field.style.height = K !== 1 ? `${Math.round(680 * K)}px` : "";
    CX = phone ? w : half;
    // laptops: the ring stays inside the content column with room to spare for each orb's glow
    // and for the hovered orb growing (LIFT), so nothing reaches past the column's edges
    const room = phone ? half - 20 : half - EDGE; // phones: room for the leftmost orb's glow and its growing (LEAD)
    RX = Math.max(0, room - 125 * K);
    for (let i = 0; i < 4; i++) RX = Math.max(0, RX - (reach(RX) - room));
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let focus = -1, t = 0, eff = 1, last = 0, raf = 0, onScreen = true;
  let spin = 0; // extra turn speed from a swipe, easing away
  const dims = orbs.map(() => 1); // eases 1 → 0 as an orb fades back for another's focus
  const leads = orbs.map(() => 0); // eases 0 → 1 while an orb is the coloured one furthest left (phones)
  const LEAD = 1.12; // how much bigger the coloured orb grows
  // only touch an orb's style when a value actually changes (each write costs a restyle)
  const last3 = orbs.map(() => ({}));
  const set = (o, st, k, v) => { if (st[k] !== v) { st[k] = v; o.style[k] = v; } };
  // weak machines: no depth blur or turning sheen, fewer frames
  const LITE = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  const setFocus = (i) => {
    focus = i;
    field.classList.toggle("has-focus", i >= 0);
    orbs.forEach((o, j) => {
      if (o.classList.contains("is-focus") !== (i === j)) playWiggle(o, i === j);
      o.classList.toggle("is-focus", i === j);
    });
  };
  orbs.forEach((o, i) => {
    o.style.left = o.style.top = "0";
    o.addEventListener("mouseenter", () => { if (!phone) setFocus(i); });
    o.addEventListener("mouseleave", () => { if (focus === i) setFocus(-1); });
    o.addEventListener("focus", () => { if (!phone) setFocus(i); });
    o.addEventListener("blur", () => { if (focus === i) setFocus(-1); });
  });

  // the row on phones: d is each orb's distance from the middle, in orbs (wrapping round, so the row
  // never ends); the nearest to the middle is in colour with its caption showing (about.css .is-lead)
  const wrapD = (i) => { const n = orbs.length; let d = (((i - pos) % n) + n) % n; if (d >= n / 2) d -= n; return d; };
  const placeLine = (dt) => {
    if (!drag) {
      pos += (target - pos) * (still ? 1 : Math.min(1, dt * 4)); // gliding onto the target orb
      if (Math.abs(target - pos) < 0.001) pos = target;
    }
    const lead = Math.round(((pos % orbs.length) + orbs.length) % orbs.length) % orbs.length;
    orbs.forEach((o, i) => {
      const d = wrapD(i), ad = Math.abs(d);
      setLead(o, i === lead);
      const near = Math.max(0, 1 - ad); // 1 in the middle, 0 a whole orb away
      const scale = LINE.small + (LINE.big - LINE.small) * near * near * (3 - 2 * near) - Math.max(0, ad - 1) * 0.06;
      const x = MID + d * SP - SIZE / 2;
      const y = LINE.top + LINE.curve * d * d - SIZE / 2; // the ends dip a little: a gentle curve
      const st = last3[i];
      set(o, st, "transform", `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${Math.max(0.2, scale).toFixed(3)})`);
      set(o, st, "filter", "none");
      set(o, st, "opacity", (ad > 2.6 ? 0 : 0.55 + 0.45 * near).toFixed(2));
      set(o, st, "zIndex", String(Math.round(100 - ad * 10)));
      const z = scale.toFixed(2); if (st.z !== z) { st.z = z; o.style.setProperty("--z", z); }
      if (!LITE) {
        const sheen = Math.round(((t * SHIMMER * 90 + i * 47) % 360) / 4) * 4;
        if (st.sheen !== sheen) { st.sheen = sheen; o.style.setProperty("--sheen", `${sheen}deg`); }
      }
    });
    if (!still) t += dt * 0.4; // only the sheen keeps turning
  };
  const place = (dt) => {
    if (phone) { placeLine(dt); return; }
    eff += ((focus >= 0 ? 1 - CALM : 1) - eff) * Math.min(1, dt * 3.5);
    if (!still) t += dt * eff * SPEED + spin * dt;
    spin *= Math.exp(-dt * 2.5);
    const n = orbs.length;
    const lead = -1;
    orbs.forEach((o, i) => {
      setLead(o, i === lead);
      const phase = (SYNC * i * TAU) / n;
      const ang = t * 0.6 + (i * TAU) / n;
      const d = (Math.sin(ang) + 1) / 2; // 0 at the back of the ring, 1 at the front
      const on = focus === i;
      const breath = 1 + BREATHE * Math.sin(t * 2.2 + phase * 1.3);
      leads[i] += ((i === lead ? 1 : 0) - leads[i]) * Math.min(1, dt * 4);
      const scale = breath * (on ? LIFT : 1) * (1 + (LEAD - 1) * leads[i]) * sizeAt(d) * K;
      dims[i] += ((focus >= 0 && !on ? 0 : 1) - dims[i]) * Math.min(1, dt * 6);
      const back = 1 - dims[i];
      const ex = RX * Math.cos(ang), ey = RY * K * Math.sin(ang);
      const x = CX + ex * COS - ey * SIN - SIZE / 2, y = CY * K + ex * SIN + ey * COS - SIZE / 2;
      const st = last3[i];
      set(o, st, "transform", `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`);
      let op = 1 - back * (1 - DIM);
      // Phones skip the blur: mobile browsers clip a blurred element's soft glow at a hard edge,
      // which showed up as stray pink lines. Orbs further back fade a little instead.
      // Re-blurring an orb is the costliest thing here, so the depth blur moves in 0.5px steps
      // (an orb only re-blurs a few times per lap) and the sheen in 4° steps.
      const blur = on || phone || LITE ? back * (phone ? 0 : BLUR) : (1 - d) * DEPTH_BLUR + back * BLUR;
      const qb = Math.round(blur * 2) / 2;
      set(o, st, "filter", qb > 0 ? `blur(${qb}px)` : "none");
      if (phone) op *= 0.55 + 0.45 * d;
      set(o, st, "opacity", op.toFixed(2));
      set(o, st, "zIndex", String(on ? 200 : Math.round(10 + d * 100)));
      // the caption scales with its orb, so the focused orb tells it how big it's drawn and the
      // caption undoes that (about.css), staying at the page's text size
      if (on) { const z = scale.toFixed(2); if (st.z !== z) { st.z = z; o.style.setProperty("--z", z); } }
      if (!LITE) {
        const sheen = Math.round(((t * SHIMMER * 90 + i * 47) % 360) / 4) * 4;
        if (st.sheen !== sheen) { st.sheen = sheen; o.style.setProperty("--sheen", `${sheen}deg`); }
      }
    });
  };
  // 30 frames a second is plenty for a slow ring, and it halves the work; weak machines get 20
  const STEP = 1000 / (LITE ? 20 : 30);
  let acc = 0;
  const frame = (now) => {
    raf = onScreen && !document.hidden ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now; acc += dt * 1000;
    if (acc < STEP - 2) return;
    place(Math.min(0.05, acc / 1000)); acc = 0;
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && onScreen && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });

  // touch: swipe sideways to spin the ring (it coasts to a stop), tap an orb to bring it forward
  // and show its caption, tap anywhere else to let it go
  let drag = null, tapFrom = -1, swiped = false;
  field?.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    tapFrom = focus; swiped = false; // the tap's own emulated mouseenter/focus changes focus before click
    drag = { x: e.clientX, last: e.clientX, time: performance.now(), moved: false, v: 0 };
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.last, now = performance.now();
    if (Math.abs(e.clientX - drag.x) > 6) drag.moved = true;
    if (!drag.moved) return;
    if (phone) { pos -= dx / SP; drag.v = (-dx / SP) / Math.max(0.008, (now - drag.time) / 1000); drag.last = e.clientX; drag.time = now; if (still) place(0); return; }
    const turn = -dx * 0.0075; // a swipe across the phone turns the ring about a quarter
    t += turn;
    drag.v = turn / Math.max(0.008, (now - drag.time) / 1000);
    drag.last = e.clientX; drag.time = now;
    if (still) place(0);
  });
  const endDrag = () => {
    if (drag?.moved) {
      swiped = true;
      // phones: settle on the orb it's heading for (a quick flick carries on a little further)
      if (phone) target = Math.round(pos + Math.max(-2, Math.min(2, drag.v * 0.12)));
      else if (!still) spin = Math.max(-6, Math.min(6, drag.v));
    }
    drag = null;
    if (phone && still) place(0);
  };
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);
  // Clicking an orb opens its photo (Figma 724:117). With a mouse, hover has already brought it
  // forward; on a touch screen the first tap brings it forward and a second tap opens it.
  orbs.forEach((o, i) => {
    o.addEventListener("click", (e) => {
      e.preventDefault();
      if (swiped) return;
      if (phone) {
        if (o.classList.contains("is-lead")) openMemory(o);
        else { target = Math.round(pos + wrapD(i)); if (still) place(0); }
        return;
      }
      if (matchMedia("(hover: hover)").matches || tapFrom === i) { openMemory(o); return; }
      setFocus(i);
      if (still) place(1);
    });
    o.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMemory(o); }
    });
  });
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" && focus >= 0 && !e.target.closest?.(".memory")) { setFocus(-1); if (still) place(1); }
  });

  if (orbs.length) {
    fit();
    addEventListener("resize", () => { fit(); if (still) place(0); });
    place(0); // lay the ring out once, so it's right even before (or without) the motion
    // reduced motion: the ring stands still, and focusing an orb still blurs the rest
    if (!still) {
      // only animate while the field is on screen
      new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        if (onScreen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      }).observe(field);
    } else {
      orbs.forEach((o) => {
        const redo = () => place(1); // dims settle at once
        o.addEventListener("mouseenter", redo); o.addEventListener("mouseleave", redo);
        o.addEventListener("focus", redo); o.addEventListener("blur", redo);
      });
    }
  }
}


// Glimmers follow you down the page: every second or so a small group of tiny twinkles (the same
// ones as Home's header, glimmer.js) appears somewhere in the part of the page you're
// looking at, around the awards, the ring, the covers..., never on text or photos. Up to four
// groups at once. None with Reduce Motion on, on phones, or while the tab is hidden.
{
  const page = document.querySelector(".page.about");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 800px)");
  if (page && "animate" in Element.prototype) {
    const G = { every: [0.55, 1.3], maxGroups: 4, perGroup: [2, 5], radius: 44, size: [6, 15], seconds: [1.2, 2.0], keepClear: 14 };
    // what the twinkles stay off: text, photos, covers and the orbs
    const AVOID = ".site-nav a, .toc a, .hl-title, .prose p, .award-list li > span, .award-row > span, .award-photo, " +
      ".media-tab, .media-grid:not([hidden]) .cover img, .cover-cap, .memory-orb, .footer-row a, .footer-row img, .footer-row svg, .thanks";
    const layer = document.createElement("div");
    layer.className = "page-glimmers";
    layer.setAttribute("aria-hidden", "true");
    page.append(layer);
    const rand = (a, b) => a + Math.random() * (b - a);
    let live = 0;

    const spawn = () => {
      const L = layer.getBoundingClientRect();
      const k = layer.offsetWidth / L.width || 1; // the page may be zoomed: work in its own px
      const W = layer.offsetWidth, R = G.radius;
      // the part of the page in the window right now
      const top = Math.max(0, -L.top * k) + R, bottom = Math.min(layer.offsetHeight, (innerHeight - L.top) * k) - R;
      if (bottom - top < 2 * R) return;
      const rects = [];
      for (const el of page.querySelectorAll(AVOID)) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
        rects.push({ x0: (r.left - L.left) * k, y0: (r.top - L.top) * k, x1: (r.right - L.left) * k, y1: (r.bottom - L.top) * k });
      }
      const clear = (x, y, m) => rects.every((r) => x < r.x0 - m || x > r.x1 + m || y < r.y0 - m || y > r.y1 + m);
      let cx, cy, tries = 0;
      do { cx = rand(R + 20, W - R - 20); cy = rand(top, bottom); } while (!clear(cx, cy, G.keepClear + R * 0.4) && ++tries < 50);
      if (tries >= 50) return;
      const n = Math.round(rand(G.perGroup[0], G.perGroup[1]));
      let done = 0;
      live++;
      const end = () => { if (++done === n) live--; };
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), dist = i === 0 ? 0 : rand(0.3, 1) * R;
        const x = cx + Math.cos(a) * dist, y = cy + Math.sin(a) * dist;
        if (i > 0 && !clear(x, y, G.keepClear)) { end(); continue; }
        // the first sparkle is the group's biggest; the rest are smaller
        const s = i === 0 ? G.size[1] : rand(G.size[0], G.size[1] * 0.75);
        glimmer(layer, x, y, s, { delay: i === 0 ? 0 : rand(80, 700), seconds: rand(G.seconds[0], G.seconds[1]), peak: rand(0.7, 1) })
          .addEventListener("finish", end);
      }
    };
    const tick = () => {
      if (!still.matches && !narrow.matches && !document.hidden && live < G.maxGroups) spawn();
      setTimeout(tick, rand(G.every[0], G.every[1]) * 1000);
    };
    setTimeout(tick, 1200);
  }
}
