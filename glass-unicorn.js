// The Home unicorn in chrome glass (Figma 722:1103 for the shape; the look grew out of Miranda's
// "Chrome Glass Unicorn" experiment and keeps its settings' names).
//
// One WebGL2 shader draws everything, layer for layer as the experiment's SVG does: clear glass
// that magnifies and warps what is behind it, an iridescent film of the palette's drifting blobs
// (strongest at the edges), a bevel and gloss lit like SVG lighting, fog, a split-colour
// dispersion line, a shimmer sweeping across, a soft halo and a breathing colour glow outside, and
// sparkles twinkling at the unicorn's corners.
//
// The shape is turned into fields once, on the CPU: how far each point is inside and outside the
// outline (the edges, the film, the glows) and the outline blurred (the bevel and gloss, from its
// slope). The crisp outline itself comes from drawing the path at the canvas's own resolution.
//
// createGlassUnicorn(canvas, box, settings) → { setActive(on), update(settings), destroy(), failed }
//   canvas: where to draw (any size; it is mapped onto the unicorn by measuring `box`)
//   box:    an element laid out exactly over the unicorn's 1076.56 × 771 shape

const W = 1076.56, H = 771;
const SHAPE = "M215.212 145.097L296.911 83.4922C306.458 76.3193 324.707 76.8995 331.089 89.6631L452.028 332.019C469.328 366.723 492.43 386.291 529.455 398.369L659.731 440.88C683.255 448.527 711.525 436.239 723.709 416.302L781.989 320.784C795.07 299.318 818.014 275.161 841.643 265.456C897.497 242.46 956.411 275.003 978.353 328.854C1012.64 412.979 971.18 505.965 1001.4 615.724C1012.53 656.23 1039.06 681.336 1076.56 693.52H1076.51C935.156 691.463 827.191 610.555 833.836 466.988C834.258 457.6 826.083 441.143 819.543 436.08C792.222 414.825 748.445 461.134 737.105 509.71L866.801 770.524L633.254 770.999C629.878 681.336 560.574 616.357 477.346 615.407C394.117 614.458 322.597 681.389 319.169 770.735H162.574L236.784 325.53C237.417 321.838 236.625 311.976 234.938 309.075C226.393 294.518 88.3121 310.288 13.9971 300.003C61.624 256.384 104.452 228.008 155.349 190.191L17.8467 0L215.212 145.097ZM87.0957 402.237L120.443 392.84L109.749 425.794L139.975 442.729L109.11 458.47L118.508 491.816L85.5537 481.122L68.6191 511.348L52.8789 480.483L19.5312 489.882L30.2256 456.927L0 439.992L30.8643 424.252L21.4668 390.905L54.4209 401.599L71.3555 371.374L87.0957 402.237ZM168.688 238.117C159.366 238.117 151.81 245.674 151.81 254.995C151.81 264.316 159.366 271.873 168.688 271.873C178.009 271.873 185.565 264.317 185.565 254.995C185.565 245.674 178.009 238.117 168.688 238.117Z";

// the sparkles sit on the outline's corners and hop from one to the next (the experiment's pool)
const POOL = [
  [17.8, 0], [1076, 693], [905, 258], [300, 80], [168.7, 255], [866, 770], [14, 300], [1001, 616],
  [90, 100], [391, 210], [452, 332], [560, 405], [690, 440], [723, 416], [780, 322], [841, 265],
  [978, 329], [990, 470], [900, 640], [750, 770], [633, 771], [319, 770], [162.5, 770], [199, 548],
  [236, 325], [124, 296], [737, 510], [801, 640], [477, 615],
];
// [size, seconds per twinkle, start offset (s)]
const SLOTS = [
  [1.7, 4.6, -0.2], [1.5, 4.2, -2.2], [1.2, 3.4, -0.9], [0.9, 2.8, -1.6],
  [1.05, 3.8, -3.0], [1.1, 4.4, -1.2], [0.85, 3.0, -2.5], [0.7, 3.2, -0.4],
  [0.75, 3.6, -2.9], [0.65, 2.9, -1.9], [0.6, 3.3, -0.7], [0.55, 4.0, -3.4],
  [0.55, 3.1, -2.1], [0.5, 2.7, -1.3],
];
const MAX_SPARKS = SLOTS.length;

const PAD = 200;   // the fields reach this far past the shape, for the glows (units)
const STEP = 1;    // field resolution: units per texel

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// ---- fields (CPU, once) ----------------------------------------------------------------------
// exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher), in place on a w × h grid
function edt(f, w, h) {
  const n = Math.max(w, h), g = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len) => {
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s;
      for (;;) {
        const r = v[k];
        s = ((g[q] + q * q) - (g[r] + r * r)) / (2 * q - 2 * r);
        if (s <= z[k]) { if (--k < 0) { k = 0; break; } } else break;
      }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + g[r]; }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) g[y] = f[y * w + x];
    pass(h);
    for (let y = 0; y < h; y++) f[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) g[x] = f[o + x];
    pass(w);
    for (let x = 0; x < w; x++) f[o + x] = d[x];
  }
  return f;
}
// three box blurs ≈ a Gaussian of the given sigma (in texels)
function blur(src, w, h, sigma) {
  const r = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2)), k = 1 / (2 * r + 1);
  const a = Float32Array.from(src), b = new Float32Array(src.length);
  // one running-sum pass along a line of `len` values, `stride` apart, starting at `o`
  const line = (from, to, o, stride, len) => {
    const last = o + (len - 1) * stride;
    let acc = from[o] * (r + 1);
    for (let i = 1; i <= r; i++) acc += from[o + Math.min(i, len - 1) * stride];
    for (let i = 0; i < len; i++) {
      to[o + i * stride] = acc * k;
      const add = i + r + 1 < len ? o + (i + r + 1) * stride : last;
      const sub = i - r >= 0 ? o + (i - r) * stride : o;
      acc += from[add] - from[sub];
    }
  };
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < h; y++) line(a, b, y * w, 1, w);
    for (let x = 0; x < w; x++) line(b, a, x, w, h);
  }
  return a;
}
function buildFields(inflation) {
  const gw = Math.ceil((W + 2 * PAD) / STEP), gh = Math.ceil((H + 2 * PAD) / STEP);
  const c = new OffscreenCanvasOr(gw, gh), x = c.getContext("2d");
  x.setTransform(1 / STEP, 0, 0, 1 / STEP, PAD / STEP, PAD / STEP);
  x.fill(new Path2D(SHAPE));
  const px = x.getImageData(0, 0, gw, gh).data, n = gw * gh;
  const fin = new Float64Array(n), fout = new Float64Array(n), mask = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = px[i * 4 + 3] / 255, on = a > 0.5;
    mask[i] = a;
    fin[i] = on ? 1e20 : 0;   // distance (inside) to the nearest outside texel
    fout[i] = on ? 0 : 1e20;  // distance (outside) to the nearest inside texel
  }
  edt(fin, gw, gh); edt(fout, gw, gh);
  // the experiment lights the glass like an SVG filter does: from the outline blurred, as if it
  // were a height map. One blur for the bevel (softer the more inflated), a tight one for the gloss.
  const bev = blur(mask, gw, gh, bevelBlur(inflation) / STEP);
  const glo = blur(mask, gw, gh, 2.5 / STEP);
  const data = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    data[j] = bev[i];
    data[j + 1] = glo[i];
    data[j + 2] = Math.sqrt(fout[i]) * STEP;
    data[j + 3] = Math.sqrt(fin[i]) * STEP;
  }
  return { data, gw, gh };
}
// the experiment's bevel: blur 3 + 9 × inflation, height 2 + 8 × inflation
const bevelBlur = (inflation) => 3 + 9 * inflation;
const bevelHeight = (inflation) => 2 + 8 * inflation;
function OffscreenCanvasOr(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas"); c.width = w; c.height = h; return c;
}

// ---- shader ------------------------------------------------------------------------------------
const VERT = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uField;   // r: outline blurred for the bevel, g: for the gloss, b: distance outside, a: distance inside (units)
uniform sampler2D uCov;     // the outline's coverage, one texel per canvas pixel
uniform vec2 uRes;          // canvas pixels
uniform vec2 uOrigin;       // the canvas's top-left, in unicorn units
uniform float uScale;       // canvas pixels per unit
uniform vec2 uFieldSize;    // field size in units
uniform float uTime;
uniform vec2 uLook;         // where the pointer is, -1…1 across the unicorn (eased)
uniform vec3 uBg, uSparkCol;
uniform vec3 uPal[3];
uniform float uLights, uTint, uRefract, uZoom, uWarp, uGloss, uDisp, uFog, uEdgeWhite, uBevel, uBevelH, uRim;
uniform float uIri, uCentre, uEdgeW;
uniform float uInner, uWhiteGlow, uColourGlow, uGrain, uOpacity;
uniform vec3 uSheen;        // strength, width (units), seconds per sweep
uniform vec4 uBlob[12];     // the film's colour blobs: x, y, rx, ry (units), drifting
uniform vec3 uBlobCol[12];
uniform float uBlobSoft;
uniform vec4 uSpark[${MAX_SPARKS}];   // x, y (units), size, rotation
uniform float uSparkA[${MAX_SPARKS}]; // opacity
uniform int uSparkN;
out vec4 o;

const vec2 S = vec2(${W.toFixed(2)}, ${H.toFixed(1)});
const vec3 CREAM = vec3(0.957, 0.945, 0.922);

vec4 field(vec2 p) { return texture(uField, (p + ${PAD.toFixed(1)}) / uFieldSize); }
float sdf(vec2 p) { vec4 f = field(p); return f.a - f.b; }   // + inside, − outside
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { return (vnoise(p) * .67 + vnoise(p * 2. + 17.) * .33); }
// a blurred edge: how much of a shape whose edge is d inside reaches here once blurred by sigma
float Phi(float x) { return 1. / (1. + exp(-1.702 * x)); }
float band(float d, float halfW, float sigma) { return Phi((halfW - d) / sigma) - Phi((-halfW - d) / sigma); }
vec3 screen(vec3 a, vec3 b) { return 1. - (1. - a) * (1. - b); }
vec3 overlay(vec3 a, vec3 b) { return mix(2. * a * b, 1. - 2. * (1. - a) * (1. - b), step(.5, a)); }
vec3 tri(float x) { x = clamp(x, 0., 1.); return x < .5 ? mix(uPal[0], uPal[1], x * 2.) : mix(uPal[1], uPal[2], x * 2. - 1.); }
// SVG feSpecularLighting from a distant light (azimuth/elevation in degrees, y down)
float specular(vec2 grad, float height, float az, float el, float ks, float ex) {
  vec3 N = normalize(vec3(-height * grad, 1.));
  float a = radians(az), e = radians(el);
  vec3 L = vec3(cos(a) * cos(e), sin(a) * cos(e), sin(e));
  L.xy += uLook * .25; L = normalize(L);
  return ks * pow(max(dot(N, normalize(L + vec3(0, 0, 1))), 0.), ex);
}

// one sparkle: two long rays, two short diagonal ones, a soft glow and a bright core (the experiment's #spark)
float ray(vec2 q, float len, float w, float px) {
  float t = abs(q.x) / len;
  if (t >= 1.) return 0.;
  float half_ = w * (1. - t);
  return (1. - smoothstep(half_ - px, half_ + px, abs(q.y))) * (1. - t);
}
float sparkle(vec2 q, float px) {
  float r = length(q);
  float v = ray(q, 125., 2.2, px) + ray(q.yx, 92., 2.2, px);
  v += .55 * (ray(q, 125., 6., 3.5) + ray(q.yx, 92., 6., 3.5)) * .6;
  vec2 d = mat2(.7071, .7071, -.7071, .7071) * q;
  v += ray(d, 42., 1.4, px) + ray(d.yx, 42., 1.4, px);
  v += .22 * exp(-r * r / (2. * 30. * 30.));
  v += smoothstep(13., 0., r) * .8 + (1. - smoothstep(3.2 - px, 3.2 + px, r));
  return v;
}

// what sits behind the glass: the background, and (backdropLights) the palette's soft lights
vec3 backdrop(vec2 q) {
  vec3 c = uBg;
  if (uLights > 0.) {
    vec3 L[5] = vec3[5](vec3(560, 640, 230), vec3(980, 330, 190), vec3(140, 260, 170), vec3(-120, 760, 220), vec3(1220, -60, 200));
    int K[5] = int[5](1, 2, 0, 2, 0);
    for (int i = 0; i < 5; i++) c = mix(c, uPal[K[i]], Phi((L[i].z - length(q - L[i].xy)) / 90.) * uLights);
  }
  return c;
}

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = uOrigin + fc / uScale;     // unicorn units, y down
  float px = 1. / uScale;             // one canvas pixel, in units
  vec4 f = field(p);
  float cov = texelFetch(uCov, ivec2(fc), 0).r; // the outline was drawn top down, like fc
  float dOut = f.b, dIn = f.a;

  vec4 col = vec4(0.);

  // ---- outside: a soft white halo and the palette's glow, breathing (drawn under the body too,
  // so the outline's half-covered pixels have it behind them) ----
  if (cov < 1.) {
    float breathe = .45 + .55 * (.5 - .5 * cos(uTime * 6.2832 / 4.5));
    float halo = Phi((7. - dOut) / 26.) * .55 * uWhiteGlow;
    float glow = clamp(band(dOut, 2.5, 14.) * 2.2, 0., 1.) * uColourGlow * breathe;
    vec3 g = tri(p.x / S.x);
    float a = glow + halo * (1. - glow);
    col = vec4(g * glow + CREAM * halo * (1. - glow), a);
  }

  // ---- the glass body ----
  if (cov > 0.) {
    // glass: the backdrop seen through it, magnified, warped and brightened
    vec2 c0 = vec2(538, 385);
    vec2 q = (p - c0) / uZoom + c0 - uLook * 12.;
    q += uWarp * (vec2(fbm(q * vec2(.004, .009) * 4.), fbm(q * vec2(.004, .009) * 4. + 31.)) - .5);
    vec3 body = mix(uBg, min(backdrop(q) * 1.9, 1.), uRefract);
    body = mix(body, CREAM, uTint);

    // the iridescent film: the palette's blobs drifting, strongest at the edges
    vec3 fc3 = vec3(0.); float fa = 0.;
    for (int i = 0; i < 12; i++) {
      vec4 b = uBlob[i];
      vec2 d = (p - b.xy) / b.zw;
      float r = length(d), rm = (b.z + b.w) * .5;
      float a = Phi((1. - r) * rm / uBlobSoft);
      fc3 = mix(fc3, uBlobCol[i], a); fa = a + fa * (1. - a);
    }
    float filmMask = uCentre + band(dIn, uEdgeW * .5, uEdgeW * .35) * (1. - uCentre);
    float fk = clamp(fa * filmMask * uIri, 0., 1.);
    body = mix(body, fc3 / max(fa, 1e-4), fk);

    // light on the surface: the bevel and the gloss, from the outline's slope
    vec2 e = vec2(1.5, 0);
    vec4 fx = field(p + e.xy) - field(p - e.xy), fy = field(p + e.yx) - field(p - e.yx);
    vec2 gB = vec2(fx.r, fy.r) / 3., gG = vec2(fx.g, fy.g) / 3.;
    body = screen(body, CREAM * specular(gB, uBevelH, 225., 38., 1.1, 24.) * uBevel);

    // the light inside, the fog settling at the bottom, and the gloss
    float r = length(p - vec2(420, 380)) / 620.;
    float il = r < .55 ? mix(.9, .35, r / .55) : mix(.35, .1, clamp((r - .55) / .45, 0., 1.));
    body = screen(body, CREAM * il * uInner);
    float fy2 = clamp((p.y - 330.) / 450., 0., 1.);
    float fog = fy2 < .6 ? mix(0., .08, fy2 / .6) : mix(.08, .26, (fy2 - .6) / .4);
    body = screen(body, CREAM * fog * uFog);
    body = screen(body, CREAM * specular(gG, 3., 235., 28., 1.2, 48.) * uGloss);

    // dispersion: the palette split along the edge, slightly out of register
    vec3 dc = vec3(0.); float da = 0.;
    vec2 off[3] = vec2[3](vec2(-3, -2), vec2(3, 2), vec2(-1, 4));
    float wd[3] = float[3](3.5, 3.5, 2.5);
    int K[3] = int[3](1, 2, 0);
    for (int i = 0; i < 3; i++) {
      float a = band(abs(sdf(p - off[i])), wd[i], 2.2);
      dc = dc * (1. - a) + uPal[K[i]] * a; da = a + da * (1. - a);
    }
    body = screen(body, dc * uDisp);

    // a soft white line just inside the edge
    body = screen(body, CREAM * band(dIn, 8., 7.) * uEdgeWhite);

    // the shimmer sweeping across, tilted 18°
    float cyc = fract(uTime / uSheen.z) / .65;
    float k = clamp(cyc, 0., 1.); k = k * k * (3. - 2. * k);
    vec2 sp = p - vec2(mix(-1000., 2000., k), 0.);
    float sx = abs(dot(sp, vec2(cos(.314), sin(.314)))) / (uSheen.y * .5);
    float sh = sx < .2 ? mix(.55, .28, sx / .2) : sx < .56 ? mix(.28, .04, (sx - .2) / .36) : mix(.04, 0., clamp((sx - .56) / .44, 0., 1.));
    body = screen(body, CREAM * sh * uSheen.x * step(cyc, 1.));

    // film grain
    body = mix(body, overlay(body, vec3(.5 + (hash(fc + floor(uTime * 12.)) - .5) * .6)), uGrain * .6);

    col = vec4(body * cov, cov) + col * (1. - cov);
  }

  // the thin rim line around the outline
  float sd = dIn - dOut;
  float rim = (1. - smoothstep(.8 - px * .7, .8 + px * .7, abs(sd))) * uRim;
  col = vec4(col.rgb * (1. - rim) + CREAM * rim, col.a + rim * (1. - col.a));

  // ---- sparkles, over everything ----
  for (int i = 0; i < ${MAX_SPARKS}; i++) {
    if (i >= uSparkN) break;
    vec4 s = uSpark[i];
    if (uSparkA[i] <= 0. || s.z <= 0.) continue;
    vec2 q = p - s.xy;
    if (dot(q, q) > pow(130. * s.z, 2.)) continue;
    float c = cos(s.w), sn = sin(s.w);
    q = mat2(c, -sn, sn, c) * q / s.z;
    float v = clamp(sparkle(q, px / s.z), 0., 1.5) * uSparkA[i];
    col.rgb += uSparkCol * v;
    col.a = min(1., col.a + v);
  }
  o = col * uOpacity;   // the whole unicorn, glows and sparkles too
}`;

// ---- the renderer -----------------------------------------------------------------------------
export function createGlassUnicorn(canvas, box, initial) {
  let settings = initial;
  const api = { failed: false, setActive() {}, update() {}, destroy() {}, look() {} };
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) { api.failed = true; return api; }

  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn("[glass unicorn]", err);
    api.failed = true; return api;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(aLoc);
  gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  const u = (name) => (U[name] ??= gl.getUniformLocation(prog, name));

  // fields (rebuilt only when the inflation changes)
  const fieldTex = gl.createTexture();
  let builtInflation = null;
  const uploadFields = () => {
    const inf = settings.glass.inflation;
    if (inf === builtInflation) return;
    builtInflation = inf;
    const t0 = performance.now();
    const { data, gw, gh } = buildFields(inf);
    api.buildMs = performance.now() - t0;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, gw, gh, 0, gl.RGBA, gl.FLOAT, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(u("uField"), 0);
    gl.uniform2f(u("uFieldSize"), gw * STEP, gh * STEP);
  };

  // the outline at the canvas's resolution, redrawn whenever the canvas changes size
  const covTex = gl.createTexture();
  const cov = document.createElement("canvas");
  const shape = new Path2D(SHAPE);
  let scale = 1, origin = [0, 0];
  const layout = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr ?? 1.5);
    const cr = canvas.getBoundingClientRect(), br = box.getBoundingClientRect();
    if (!cr.width || !br.width) return false;
    const w = Math.max(1, Math.round(cr.width * dpr)), h = Math.max(1, Math.round(cr.height * dpr));
    const unitPx = br.width / W;                      // css px per unit (includes the page zoom)
    const sc = (w / cr.width) * unitPx;               // canvas px per unit
    const og = [(cr.left - br.left) / unitPx, (cr.top - br.top) / unitPx];
    if (w === canvas.width && h === canvas.height && Math.abs(sc - scale) < 1e-6 && Math.abs(og[0] - origin[0]) < 1e-3 && Math.abs(og[1] - origin[1]) < 1e-3) return true;
    canvas.width = w; canvas.height = h; scale = sc; origin = og;
    cov.width = w; cov.height = h;
    const x = cov.getContext("2d");
    x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
    x.setTransform(sc, 0, 0, sc, -og[0] * sc, -og[1] * sc);
    x.fillStyle = "#fff"; x.fill(shape);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, covTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, cov);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(u("uCov"), 1);
    gl.viewport(0, 0, w, h);
    return true;
  };

  // sparkles: the CSS twinkle of the experiment (grow and turn in, drift, shrink away), hopping to
  // another corner each time round when wander is on
  const ease = (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const sparkData = new Float32Array(MAX_SPARKS * 4), sparkA = new Float32Array(MAX_SPARKS);
  const sparkles = (time) => {
    const sp = settings.sparkles;
    const n = Math.min(MAX_SPARKS, Math.round(sp.count));
    for (let i = 0; i < n; i++) {
      const [sc, dur0, del0] = SLOTS[i];
      const dur = dur0 / sp.twinkleSpeed, del = del0 / sp.twinkleSpeed;
      const run = (time - del) / dur;
      const hop = sp.wander ? Math.max(0, Math.floor(run)) : 0;
      const k = run - Math.floor(run);
      const key = i * 41 + hop * 17;
      const [x, y] = POOL[(i * 3 + hop * 11 + i * hop * 5) % POOL.length];
      const rot = (((key * 37) % 90) - 45) * Math.PI / 180;
      const ang = ((key * 73) % 360) * Math.PI / 180;
      const spin = (i % 2 ? -1 : 1) * sp.spinDeg * Math.PI / 180;
      const m = ease(k);
      const grow = k < 0.5 ? ease(k * 2) : 1 - ease((k - 0.5) * 2);
      const alpha = k < 0.18 ? k / 0.18 : k > 0.82 ? 1 - 0.15 * ((k - 0.82) / 0.18) - (k > 0.95 ? (k - 0.95) / 0.05 * 0.85 : 0) : 1;
      sparkData.set([x + Math.cos(ang) * sp.driftPx * m, y + Math.sin(ang) * sp.driftPx * m, sc * sp.size * grow, rot + spin * (m - 0.5)], i * 4);
      sparkA[i] = Math.max(0, alpha);
    }
    gl.uniform4fv(u("uSpark"), sparkData);
    gl.uniform1fv(u("uSparkA"), sparkA);
    gl.uniform1i(u("uSparkN"), n);
  };

  // the film's colour blobs (the experiment's twelve ellipses), each drifting back and forth
  // [x, y, rx, ry, palette colour, drift, share of flowSec]
  const BLOBS = [
    [40, 90, 120, 110, 0, 0, 0.7], [230, 250, 170, 140, 1, 1, 0.85], [120, 430, 120, 120, 0, 2, 0.6],
    [390, 290, 120, 150, 2, 0, 0.9], [520, 520, 210, 150, 1, 2, 0.75], [250, 680, 140, 120, 0, 1, 0.8],
    [690, 470, 170, 140, 2, 0, 0.95], [820, 700, 130, 110, 1, 1, 0.7], [900, 330, 150, 140, 1, 2, 0.85],
    [980, 470, 140, 170, 2, 1, 1.0], [1000, 640, 130, 110, 1, 0, 0.75], [1075, 700, 90, 70, 0, 2, 0.65],
  ];
  const DRIFT = [[-70, 30, 90, -40], [60, -30, -80, 50], [0, 60, -60, -50]];
  const blobData = new Float32Array(48);
  const blobs = (time) => {
    const flow = settings.iridescence.flowSec;
    BLOBS.forEach(([x, y, rx, ry, , dr, share], i) => {
      const run = time / (flow * share), ph = run % 2, s = ph < 1 ? ph : 2 - ph;
      const k = s * s * (3 - 2 * s), [x0, y0, x1, y1] = DRIFT[dr];
      blobData.set([x + x0 + (x1 - x0) * k, y + y0 + (y1 - y0) * k, rx, ry], i * 4);
    });
    gl.uniform4fv(u("uBlob"), blobData);
  };

  const setUniforms = () => {
    const s = settings, g = s.glass, ir = s.iridescence, gw = s.glow;
    const pal = ir.palette.map(hex);
    gl.uniform3fv(u("uPal[0]"), pal.flat());
    gl.uniform3fv(u("uBlobCol"), BLOBS.flatMap((b) => pal[b[4]]));
    gl.uniform3fv(u("uBg"), hex(s.background));
    gl.uniform3fv(u("uSparkCol"), hex(s.sparkles.colour ?? "#F4F1EB"));
    gl.uniform1f(u("uLights"), s.backdropLights);
    gl.uniform1f(u("uTint"), g.tint);
    gl.uniform1f(u("uRefract"), g.refraction);
    gl.uniform1f(u("uZoom"), g.zoom);
    gl.uniform1f(u("uWarp"), g.warp);
    gl.uniform1f(u("uGloss"), g.gloss);
    gl.uniform1f(u("uDisp"), g.dispersion);
    gl.uniform1f(u("uFog"), g.fog);
    gl.uniform1f(u("uEdgeWhite"), g.edgeWhite);
    gl.uniform1f(u("uBevel"), g.bevel);
    gl.uniform1f(u("uBevelH"), bevelHeight(g.inflation));
    gl.uniform1f(u("uRim"), g.rim);
    gl.uniform1f(u("uIri"), ir.strength);
    gl.uniform1f(u("uCentre"), ir.centre);
    gl.uniform1f(u("uEdgeW"), ir.edgeWidth);
    gl.uniform1f(u("uBlobSoft"), Math.max(1, ir.softness));
    gl.uniform1f(u("uInner"), gw.innerLight);
    gl.uniform1f(u("uWhiteGlow"), gw.whiteGlow);
    gl.uniform1f(u("uColourGlow"), gw.colourGlow);
    gl.uniform1f(u("uGrain"), s.grain);
    gl.uniform1f(u("uOpacity"), s.opacity ?? 1);
    gl.uniform3f(u("uSheen"), s.shimmer.strength, s.shimmer.widthPx, s.shimmer.speedSec);
  };

  let look = [0, 0], lookGoal = [0, 0];
  const draw = (time) => {
    if (!layout()) return;
    gl.uniform2f(u("uRes"), canvas.width, canvas.height);
    gl.uniform2f(u("uOrigin"), origin[0], origin[1]);
    gl.uniform1f(u("uScale"), scale);
    gl.uniform1f(u("uTime"), time);
    gl.uniform2f(u("uLook"), look[0], look[1]);
    sparkles(time); blobs(time);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  uploadFields();
  setUniforms();

  // a still frame when motion is off: sparkles caught mid-twinkle, the shimmer off to the side
  const STILL_T = 1.1;
  let raf = 0, active = false, t0 = performance.now(), last = t0;
  const moving = () => settings.motion && !settings.still;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = Math.min(1, dt * 2.5);
    look = [look[0] + (lookGoal[0] - look[0]) * k, look[1] + (lookGoal[1] - look[1]) * k];
    draw((now - t0) / 1000);
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (!active) return;
    if (moving()) { last = performance.now(); raf = requestAnimationFrame(frame); }
    else draw(STILL_T);
  };
  const onResize = () => { if (!moving() || !active) draw(STILL_T); };
  addEventListener("resize", onResize);

  api.setActive = (on) => { if (on === active) return; active = on; start(); };
  api.update = (patch) => {
    const merge = (a, b) => { for (const k in b) a[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? merge({ ...a[k] }, b[k]) : b[k]; return a; };
    settings = merge({ ...settings }, patch);
    uploadFields(); setUniforms(); start();
  };
  api.look = (x, y) => { lookGoal = [x, y]; };
  api.settings = () => JSON.parse(JSON.stringify(settings));
  api.destroy = () => {
    cancelAnimationFrame(raf); removeEventListener("resize", onResize);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(raf); api.failed = true; settings.onFail?.(); });
  return api;
}
