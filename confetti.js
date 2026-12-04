// Confetti: two throws in from the window's top left and top right corners, aimed in towards the
// middle and a little up, so it arcs over and rains down. Tiny pieces in the site's colours burst out, tumble, fall and fade within ~2.4s. One
// canvas over the window, removed when they're done. Nothing with Reduce Motion on.
//
// confetti()

const COLOURS = ["#b6ff00", "#fc81c5", "#fe7814", "#0059ff"];   // green, pink, orange, the resume unicorn's blue
const still = matchMedia("(prefers-reduced-motion: reduce)");
const rand = (a, b) => a + Math.random() * (b - a);

export function confetti({ perSide = 80, life = 2800 } = {}) {
  if (still.matches) return;
  const W = innerWidth, H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const cv = document.createElement("canvas");
  cv.width = W * dpr; cv.height = H * dpr;
  Object.assign(cv.style, { position: "fixed", left: 0, top: 0, width: `${W}px`, height: `${H}px`, pointerEvents: "none", zIndex: 1000 });
  cv.setAttribute("aria-hidden", "true");
  document.body.append(cv);
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);

  const piece = (x, y, angle, speed, delay) => ({
    x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, delay,
    w: rand(4, 7), h: rand(2.5, 4), rot: rand(0, Math.PI), spin: rand(-0.25, 0.25), flip: rand(0, Math.PI),
    c: COLOURS[(Math.random() * COLOURS.length) | 0],
  });
  const bits = [];
  // from the top corners: thrown from the top tenth or so of each edge, in towards the middle,
  // anywhere from a little up to a little down
  const reach = Math.min(1.25, Math.max(0.8, W / 1440));   // a wider window, a harder throw
  for (let i = 0; i < perSide; i++) {
    const y = H * rand(-0.02, 0.12), speed = rand(7, 16) * reach, a = rand(-0.14, 0.12) * Math.PI;
    bits.push(piece(-6, y, a, speed, rand(0, 220)));                   // top left, aimed right
    bits.push(piece(W + 6, y, Math.PI - a, speed, rand(0, 220)));      // top right, aimed left
  }

  const t0 = performance.now();
  let last = t0;
  const frame = (now) => {
    const t = now - t0, k = Math.min((now - last) / 16.7, 3);
    last = now;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - life * 0.6) / (life * 0.4));   // fade over the last 40%
    for (const b of bits) {
      if (t < b.delay) continue;
      b.vy += 0.16 * k; b.vx *= 0.975 ** k; b.vy *= 0.985 ** k;   // gravity and air
      b.x += b.vx * k; b.y += b.vy * k; b.rot += b.spin * k; b.flip += 0.18 * k;
      ctx.save();
      ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.scale(1, Math.cos(b.flip));   // tumbling
      ctx.fillStyle = b.c;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    if (t < life) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}
