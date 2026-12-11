// A photo through the Figma "Receipt print" shader (receipt-print-effect.js, the design's module,
// unchanged), run once with WebGPU; hands back an image URL of the result, or null when the browser
// can't run it. Figma renders it through ShaderEffect, which also needs the HTML-in-Canvas API that
// browsers don't ship yet; the photo is the effect's only input, so this feeds it the photo directly.
// The params are the ones set on the layer in Figma (814:854, 821:1450).

import { setup, render } from "./receipt-print-effect.js";

const PARAMS = { dotSize: 0.25, threshold: 0.4399999976158142, ditherStrength: 0.35999998450279236, printWear: 0.03999999910593033 };

// source: an image, canvas or bitmap; w × h: the size it'll be seen at, in device pixels
export async function ditherPhoto(source, w, h) {
  if (!navigator.gpu || typeof OffscreenCanvas === "undefined") return null;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const bmp = await createImageBitmap(source, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
  const input = device.createTexture({
    size: [w, h], format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: bmp }, { texture: input, premultipliedAlpha: true }, [w, h]);

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("webgpu");
  ctx.configure({ device, format: navigator.gpu.getPreferredCanvasFormat(), alphaMode: "premultiplied" });
  const frame = { state: {}, params: PARAMS, input };
  setup(device, frame);
  frame.output = ctx.getCurrentTexture();
  render(device, frame);
  await device.queue.onSubmittedWorkDone();

  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  out.getContext("2d").drawImage(canvas.transferToImageBitmap(), 0, 0);
  const blob = await new Promise((res) => out.toBlob(res, "image/png"));
  device.destroy();
  return blob ? URL.createObjectURL(blob) : null;
}

// the same, falling back to null on any error (the caller shows the photo greyscale instead)
export async function tryDither(source, w, h) {
  try { return await ditherPhoto(source, w, h); } catch (e) { console.warn("receipt shader:", e); return null; }
}
