// The header unicorn's horn. Hovering or focusing the horn makes it glow (a WebGL halo on its own
// see-through canvas behind the Pixel Bloom shader, main.js). Hovering, clicking or pressing it
// sends a spray of glimmers out of the tip: the same small white twinkles that appear around the
// header (header-glimmer.js), drifting up and out from the horn as they twinkle.

import { glimmer } from "./header-glimmer.js";

const SETTINGS = {
  hornGlow: 0.4, glowSpread: 49, glowColour: "#fc81c5",
  burst: {
    count: 14,              // glimmers per burst
    spreadDeg: 200,         // the fan they fly out across, centred up and to the left
    travel: [40, 190],      // how far each drifts from the tip (px)
    size: [6, 17],          // glimmer size (px)
    seconds: [0.9, 1.5],    // how long each twinkles
    stagger: 0.35,          // all of them start within this many seconds
  },
};

// In the unicorn drawing's own units (695 × 500.1, Figma 439:1437).
const UW = 695.003;
const HORN = [[8.28125, 0], [136.299, 94.1143], [97.4688, 123.366]];   // the horn triangle
const TIP = [14, 8];                                                   // where the glimmers leave from
// How far the canvas reaches past the unicorn box (layout px); keep in step with styles.css.
const PAD_LEFT = 380, PAD_TOP = 380;

const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;
uniform float uTime,uHorn,uHornGlow,uSpread;uniform vec2 uH0,uH1,uH2;uniform vec3 uHL;
float sdTri(vec2 p,vec2 p0,vec2 p1,vec2 p2){vec2 e0=p1-p0,e1=p2-p1,e2=p0-p2;vec2 v0=p-p0,v1=p-p1,v2=p-p2;
 vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.);vec2 q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.);vec2 q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
 float s=sign(e0.x*e2.y-e0.y*e2.x);
 vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
 return -sqrt(d.x)*sign(d.y);}
void main(){vec2 fc=gl_FragCoord.xy;
 // the glow is full strength on the horn itself and fades out from its edges, with no step at the
 // edge (a step there drew a hard line across the head)
 float d=sdTri(fc,uH0,uH1,uH2);
 float a=clamp(exp(-max(d,0.)/uSpread)*uHorn*uHornGlow*(.92+.08*sin(uTime*3.))*.75,0.,.9);
 gl_FragColor=vec4(uHL*a,a);}`;   // premultiplied

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const rand = (a, b) => a + Math.random() * (b - a);

const unicorn = document.querySelector(".unicorn");
const canvas = unicorn?.querySelector(".unicorn-fx");
const horn = unicorn?.querySelector(".unicorn-horn");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

if (unicorn && horn && !reduceMotion) {
  // the glimmers sit in a layer of their own above the unicorn
  const sparkles = document.createElement("div");
  sparkles.className = "horn-glimmers";
  sparkles.setAttribute("aria-hidden", "true");
  unicorn.append(sparkles);

  // A fresh, slightly different spray each time.
  function burst() {
    const B = SETTINGS.burst, s = unicorn.offsetWidth / UW;
    if (!s) return;
    const x0 = TIP[0] * s, y0 = TIP[1] * s;
    for (let i = 0; i < B.count; i++) {
      const slot = B.count === 1 ? 0.5 : i / (B.count - 1);
      const a = (-128 + (slot - 0.5) * B.spreadDeg + rand(-8, 8)) * Math.PI / 180;
      const dist = rand(B.travel[0], B.travel[1]);
      const big = i % 4 === 0;   // every fourth is one of the bigger, brighter ones
      glimmer(sparkles, x0, y0, big ? rand(B.size[1] * 0.8, B.size[1]) : rand(B.size[0], B.size[1] * 0.7), {
        delay: rand(0, B.stagger) * 1000,
        seconds: rand(B.seconds[0], B.seconds[1]),
        peak: big ? 1 : rand(0.65, 0.95),
        dx: Math.cos(a) * dist,
        dy: Math.sin(a) * dist - 14,
      });
    }
  }

  const glow = startGlow();
  horn.addEventListener("pointerenter", () => { glow.on(true); burst(); });
  horn.addEventListener("pointerleave", () => glow.on(false));
  horn.addEventListener("focus", () => glow.on(true));
  horn.addEventListener("blur", () => glow.on(false));
  horn.addEventListener("click", burst);
}

// The halo around the horn, drawn only while it's on or fading.
function startGlow() {
  const none = { on() {} };
  const gl = canvas?.getContext("webgl", { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) return none;
  let ok = true;
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); ok = false; }
    return s;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!ok || !gl.getProgramParameter(pr, gl.LINK_STATUS)) return none;

  const P = SETTINGS;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ["uTime", "uHorn", "uHornGlow", "uSpread", "uH0", "uH1", "uH2", "uHL"]) u[n] = gl.getUniformLocation(pr, n);
  gl.uniform3fv(u.uHL, hex(P.glowColour));
  gl.uniform1f(u.uHornGlow, P.hornGlow);

  // k = canvas pixels per layout px (covers the page zoom --s and retina screens); the drawing's
  // units map to canvas pixels with WebGL's y running upward
  let ready = false;
  function resize() {
    const r = canvas.getBoundingClientRect(), lw = canvas.offsetWidth;
    if (!lw || !r.width) return;   // hidden (phones)
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (W === canvas.width && H === canvas.height && ready) return;
    canvas.width = W; canvas.height = H;
    gl.viewport(0, 0, W, H);
    const k = W / lw, s = unicorn.offsetWidth / UW * k;
    HORN.forEach((v, i) => gl.uniform2f(u["uH" + i], PAD_LEFT * k + v[0] * s, H - (PAD_TOP * k + v[1] * s)));
    gl.uniform1f(u.uSpread, Math.max(2, P.glowSpread) * k);
    ready = true;
    wake();
  }

  let lit = false, glow = 0, raf = 0, last = 0, time = 0;
  function draw(now) {
    raf = 0;
    if (!ready) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now; time += dt;
    glow += ((lit ? 1 : 0) - glow) * Math.min(1, dt * (lit ? 9 : 4));
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uHorn, glow);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (lit || glow > 0.005) raf = requestAnimationFrame(draw);
  }
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(draw);
  }

  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  addEventListener("resize", resize);   // the page zoom (--s) changes the canvas's on-screen size
  return { on(v) { lit = v; wake(); } };
}
