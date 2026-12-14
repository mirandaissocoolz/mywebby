// A photo through the Figma "Receipt print" shader (receipt 814:724 → photo 814:854), in plain
// JavaScript on a 2D canvas, so every browser gets the same receipt look. (It used to run the design's
// WebGPU shader, receipt-print-effect.js, which many phones and in-app browsers can't run; they got a
// plain greyscale photo instead; that file is in git history.) This is the shader's fragment code, line for line, with its maths
// rounded to 32-bit floats as the GPU does, so the grain lands where the shader put it.
// The params are the ones set on the layer in Figma (814:854, 821:1450).

const PARAMS = { dotSize: 0.25, threshold: 0.4399999976158142, ditherStrength: 0.35999998450279236, printWear: 0.03999999910593033 };

const f = Math.fround;
const fract = (x) => f(x - Math.floor(x));

// the shader's hash2: a number in [0, 1) from a 2D point
function hash2(px, py) {
  let x = fract(f(px * f(0.1031))), y = fract(f(py * f(0.1031))), z = fract(f(px * f(0.1031)));
  const d = f(f(f(x * f(y + f(33.33))) + f(y * f(z + f(33.33)))) + f(z * f(x + f(33.33))));
  x = f(x + d); y = f(y + d); z = f(z + d);
  return fract(f(f(x + y) * z));
}

// source: an image, canvas or bitmap; w × h: the size it'll be seen at, in device pixels.
// Resolves to an image URL of the result
export async function ditherPhoto(source, w, h) {
  const { dotSize, threshold, ditherStrength, printWear } = PARAMS;
  // the photo at the output size (the shader samples it at the same size it draws)
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, w, h);
  const src = g.getImageData(0, 0, w, h).data;

  // the shader's sampler: bilinear, clamped to the edge, at uv in [0, 1]; luminance only
  const lumAt = (u, v) => {
    const x = Math.min(Math.max(u * w - 0.5, 0), w - 1), y = Math.min(Math.max(v * h - 0.5, 0), h - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
    const fx = x - x0, fy = y - y0;
    const L = (xx, yy) => { const i = (yy * w + xx) * 4; return 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]; };
    const top = L(x0, y0) * (1 - fx) + L(x1, y0) * fx, bot = L(x0, y1) * (1 - fx) + L(x1, y1) * fx;
    return (top * (1 - fy) + bot * fy) / 255;
  };

  // one cell of the dot grid: black or white, with the print's wear
  const evalCell = (px, py) => {
    const cx = Math.floor(px / dotSize), cy = Math.floor(py / dotSize);
    const ax = f(cx * f(1.73)), ay = f(cy * f(1.73));
    const jx = (hash2(ax, ay) - 0.5) * 0.3, jy = (hash2(f(ax + f(127.1)), f(ay + f(311.7))) - 0.5) * 0.3;
    const u = Math.min(Math.max(((cx + 0.5 + jx) * dotSize) / w, 0), 1);
    const v = Math.min(Math.max(((cy + 0.5 + jy) * dotSize) / h, 0), 1);
    const lum = lumAt(u, v);
    const noise = hash2(cx + 43, cy + 17);
    let val = lum + (noise - 0.5) * ditherStrength > threshold ? 1 : 0;
    if (printWear > 0) {
      if (hash2(cx + 91, cy + 53) < printWear * 0.3 * (1 - lum)) val = 0;
      val *= 1 - printWear * 0.15 * (hash2(cy, 0) - 0.5);
    }
    return Math.min(Math.max(val, 0), 1);
  };

  const out = g.createImageData(w, h), d = out.data;
  const q = 0.25; // dots under a pixel: 2 × 2 samples a quarter-pixel either side of its centre
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5, py = y + 0.5;
      const bw = dotSize >= 1 ? evalCell(px, py)
        : (evalCell(px - q, py - q) + evalCell(px + q, py - q) + evalCell(px - q, py + q) + evalCell(px + q, py + q)) / 4;
      const i = (y * w + x) * 4, k = Math.round(bw * 255);
      d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const blob = await new Promise((res) => c.toBlob(res, "image/png"));
  return blob ? URL.createObjectURL(blob) : null;
}

// the same, falling back to null on any error (the caller shows the photo greyscale instead)
export async function tryDither(source, w, h) {
  try { return await ditherPhoto(source, w, h); } catch (e) { console.warn("receipt print:", e); return null; }
}
