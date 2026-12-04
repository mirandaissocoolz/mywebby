// The pen that writes Figma Hand lettering on: the footer's "Thanks for visiting!" (site-footer.js)
// and Home's "Open me :)" beside the closed experiments (exp.js).
//
// What shows is always the exact finished lettering (Figma's outlines, an svg file), uncovered by a
// pen that traces each letter: the pen's strokes are only a mask, a little wider than the letters,
// so the writing and the finished words are the very same shapes and nothing changes when it's done.
// Each letter's outline starts at the pen's starting point, so tracing it from both ends at once
// moves along the stroke like a pen.
//
// penWrite(img, { inkClass }) swaps the <img> for the masked lettering (hidden, ready to write) and
// returns write(), which writes it out and resolves when it's done.

let uid = 0;
const NS = "http://www.w3.org/2000/svg";
const make = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

export async function penWrite(img, { inkClass, penClass = "pen-stroke" } = {}) {
  const src = await (await fetch(img.src)).text();
  const path = src.match(/<path\b[^>]*?\sd="([^"]+)"[^>]*>/);
  const d = path?.[1];
  if (!d) return null;
  const [w, h] = (src.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) || [0, img.width, img.height]).slice(1).map(Number);
  const id = `pen-${++uid}`;
  const svg = make("svg", { ...(img.className ? { class: img.className } : {}), viewBox: `0 0 ${w} ${h}`, width: String(w), height: String(h), ...(img.alt ? { role: "img", "aria-label": img.alt } : { "aria-hidden": "true" }) });
  const mask = make("mask", { id, maskUnits: "userSpaceOnUse", x: "-4", y: "-4", width: String(w + 8), height: String(h + 8) });
  const strokes = (d.match(/M[^M]+/g) || []).map((sd) => make("path", { d: sd, class: penClass }));
  mask.append(...strokes);
  const defs = make("defs", {});
  defs.append(mask);
  const words = make("path", { d, mask: `url(#${id})` });
  if (inkClass) words.setAttribute("class", inkClass);
  else { // the file's own colour
    const fill = path[0].match(/\sfill="([^"]+)"/)?.[1], op = path[0].match(/\sfill-opacity="([^"]+)"/)?.[1];
    if (fill) words.setAttribute("fill", fill);
    if (op) words.setAttribute("fill-opacity", op);
  }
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

  return () => new Promise((done) => {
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
      else { words.removeAttribute("mask"); done(); } // all written: the plain lettering
    };
    requestAnimationFrame(frame);
  });
}
