// A receipt as a picture, for the paper coming out of the machine and for "Download PNG": a receipt on
// the page (.rc) drawn onto a canvas piece by piece, each where the browser laid it out, so it matches
// what you see in every browser.

const WIDTH = 1086;   // px: six times Figma's 181

// rc: the receipt on the page, lying flat. Resolves to a PNG blob
export async function receiptPng(rc) {
  const c = await receiptCanvas(rc, WIDTH);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no picture'))), 'image/png'));
}

// the same as a canvas, `width` px wide
export async function receiptCanvas(rc, width) {
  await document.fonts.ready;
  const box = rc.getBoundingClientRect();
  const k = width / box.width;
  const c = document.createElement('canvas');
  c.width = width; c.height = Math.round(box.height * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, box.width, box.height);
  const at = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
  };

  // the stars, dots, photo and smiley
  for (const img of rc.querySelectorAll('img')) {
    await img.decode().catch(() => {});
    if (!img.naturalWidth) continue;
    const { x, y, w, h } = at(img);
    g.drawImage(img, x, y, w, h);
  }

  // the words, each line in the middle of its box as CSS sets it
  g.textBaseline = 'alphabetic';
  for (const p of rc.querySelectorAll('p')) {
    const { x, y, h } = at(p), s = getComputedStyle(p);
    g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    g.fillStyle = s.color;
    const m = g.measureText(p.textContent);
    g.fillText(p.textContent, x, y + (h + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
  }

  // the dashed rules (.rc-line in parts.css): half a dash at each end
  g.fillStyle = 'rgba(0, 0, 0, 0.5)';
  for (const line of rc.querySelectorAll('.rc-line')) {
    const { x, y, w, h } = at(line), u = box.width / 181, step = 1.9859 * u;
    for (let d = -0.4965 * u; d < w; d += step) {
      const from = Math.max(0, d), to = Math.min(w, d + 0.993 * u);
      g.fillRect(x + from, y, to - from, h);
    }
  }

  return c;
}
