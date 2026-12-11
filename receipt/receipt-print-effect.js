// Figma shader effect "Receipt print" (receipt 814:724 → photo 814:854), copied from the design.
// Only the TypeScript annotations on defineProperties were removed so it runs as a plain ES module.
// receipt.js drives setup/render with its own WebGPU device; see ditherPhoto there.

// Property metadata is only used in Figma Design, so this is a no-op.
function defineProperties(
  _component,
  _properties,
) {}

export default function Effect() { }
export function setup(device, frame) {
    var wgsl = `
diagnostic(off,derivative_uniformity);
struct Uniforms {
  frameData: vec4f,
  inputDimsData: vec4f,
  threshold: vec4f,
  ditherStrength: vec4f,
  dotSize: vec4f,
  printWear: vec4f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var inputTex: texture_2d<f32>;

struct VsIn {
  @location(0) pos: vec2f,
  @location(1) uv: vec2f,
};
struct VsOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
};

fn sampleInput(p: vec2f) -> vec4f {
  return textureSampleLevel(inputTex, samp, clamp(p, vec2f(0.0), vec2f(1.0)), 0.0);
}

// Like sampleInput but returns transparent (premultiplied zero) outside the
// input rect instead of repeating the edge texel.
fn sampleInputOrZero(p: vec2f) -> vec4f {
  let inside = step(vec2f(0.0), p) * step(p, vec2f(1.0));
  return sampleInput(p) * (inside.x * inside.y);
}

fn hash2(p: vec2f) -> f32 {

  var p3 = fract(vec3f(p.xyx) * 0.1031);

  p3 = p3 + dot(p3, p3.yzx + 33.33);

  return fract((p3.x + p3.y) * p3.z);

}

fn hash2v(p: vec2f) -> vec2f {
  return vec2f(hash2(p), hash2(p + vec2f(127.1, 311.7)));
}

// Evaluate one dot-grid cell and return a 0/1 black-or-white value with wear.
fn evalCell(px: vec2f, cellSz: f32, threshold: f32, ditherStrength: f32, printWear: f32, dims: vec2f) -> vec2f {
  // returns vec2f(bw, alpha)
  let cell = floor(px / cellSz);
  let cellRand = hash2(cell);
  let cellRandV = hash2v(cell * 1.73);
  let jitter = (cellRandV - 0.5) * 0.3;
  let cellCenter = (cell + 0.5 + jitter) * cellSz;
  let sampleUv = clamp(cellCenter / dims, vec2f(0.0), vec2f(1.0));
  let col = sampleInputOrZero(sampleUv);
  let lum = dot(col.rgb / max(col.a, 0.001), vec3f(0.299, 0.587, 0.114));
  let ditherNoise = hash2(cell + vec2f(43.0, 17.0));
  let ditherOffset = (ditherNoise - 0.5) * ditherStrength;
  let val = select(0.0, 1.0, lum + ditherOffset > threshold);
  var wearMask = 1.0;
  if (printWear > 0.0) {
    let dropout = hash2(cell + vec2f(91.0, 53.0));
    let dropoutChance = printWear * 0.3 * (1.0 - lum);
    if (dropout < dropoutChance) {
      wearMask = 0.0;
    }
    let rowNoise = hash2(vec2f(cell.y, 0.0));
    wearMask = wearMask * (1.0 - printWear * 0.15 * (rowNoise - 0.5));
  }
  let bw = clamp(val * wearMask, 0.0, 1.0);
  return vec2f(bw, col.a);
}

@vertex fn vs_main(in: VsIn) -> VsOut {
  var out: VsOut;
  out.position = vec4f(in.pos, 0.0, 1.0);
  out.uv = in.uv;
  return out;
}

@fragment fn fs_main(@location(0) outputUv_in: vec2f) -> @location(0) vec4f {
  let time = u.frameData.x;
  let outputUv = outputUv_in;
  let dims = max(u.frameData.yz, vec2f(1.0));
  let inputDims = max(u.inputDimsData.xy, vec2f(1.0));
  let inputTexel = vec2f(1.0) / inputDims;
  let uv = outputUv;
  let threshold = u.threshold.x;
  let ditherStrength = u.ditherStrength.x;
  let dotSize = u.dotSize.x;
  let printWear = u.printWear.x;
  let p = uv * dims;

  // For subpixel dot sizes (< 1), 2x2 supersample for anti-aliased fine grain
  var bw = 0.0;
  var outA = 0.0;
  if (dotSize >= 1.0) {
    let r = evalCell(p, dotSize, threshold, ditherStrength, printWear, dims);
    bw = r.x;
    outA = r.y;
  } else {
    // 2x2 supersampling within the pixel
    let halfTexel = 0.25; // quarter-pixel offsets
    var accBw = 0.0;
    var accA = 0.0;
    let p00 = p + vec2f(-halfTexel, -halfTexel);
    let r00 = evalCell(p00, dotSize, threshold, ditherStrength, printWear, dims);
    accBw = accBw + r00.x;
    accA = accA + r00.y;
    let p10 = p + vec2f(halfTexel, -halfTexel);
    let r10 = evalCell(p10, dotSize, threshold, ditherStrength, printWear, dims);
    accBw = accBw + r10.x;
    accA = accA + r10.y;
    let p01 = p + vec2f(-halfTexel, halfTexel);
    let r01 = evalCell(p01, dotSize, threshold, ditherStrength, printWear, dims);
    accBw = accBw + r01.x;
    accA = accA + r01.y;
    let p11 = p + vec2f(halfTexel, halfTexel);
    let r11 = evalCell(p11, dotSize, threshold, ditherStrength, printWear, dims);
    accBw = accBw + r11.x;
    accA = accA + r11.y;
    bw = accBw * 0.25;
    outA = accA * 0.25;
  }

  return vec4f(vec3f(bw) * outA, outA);
}
`;
    frame.state.module = device.createShaderModule({ code: wgsl });
    frame.state.pipeline = null;
    frame.state.pipelineFormat = null;
    frame.state.quad = device.createBuffer({
        size: 6 * 4 * 4,
        usage: GPUBufferUsage.VERTEX,
        mappedAtCreation: true,
    });
    new Float32Array(frame.state.quad.getMappedRange()).set([
        -1, -1, 0, 1,
        1, -1, 1, 1,
        -1, 1, 0, 0,
        -1, 1, 0, 0,
        1, -1, 1, 1,
        1, 1, 1, 0,
    ]);
    frame.state.quad.unmap();
    frame.state.uniformBuf = device.createBuffer({
        size: 96,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    frame.state.sampler = device.createSampler({
        magFilter: 'linear',
        minFilter: 'linear',
        addressModeU: 'clamp-to-edge',
        addressModeV: 'clamp-to-edge',
    });
    frame.state.placeholder = device.createTexture({
        size: [1, 1, 1],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture({ texture: frame.state.placeholder }, new Uint8Array([0, 0, 0, 0]), { bytesPerRow: 4 }, { width: 1, height: 1, depthOrArrayLayers: 1 });
}
export function render(device, frame) {
    var params = frame.params || {};
    function finiteNumber(value, fallback) {
        var num = Number(value);
        return Number.isFinite(num) ? num : fallback;
    }
    function numberParam(name, fallback) {
        return finiteNumber(params[name], fallback);
    }
    function boolParam(name, fallback) {
        if (typeof params[name] === 'boolean')
            return params[name] ? 1 : 0;
        return fallback ? 1 : 0;
    }
    function selectParam(name, count, fallbackIndex) {
        // A select is a numeric dropdown: params[name] is the chosen option's index.
        var index = Math.round(Number(params[name]));
        return Number.isFinite(index) && index >= 0 && index < count ? index : fallbackIndex;
    }
    function colorParam(name, fallback) {
        var value = params[name] || {};
        return [
            finiteNumber(value.r, fallback[0]),
            finiteNumber(value.g, fallback[1]),
            finiteNumber(value.b, fallback[2]),
            finiteNumber(value.a, fallback[3]),
        ];
    }
    function pointParam(name, fallback) {
        var value = params[name] || {};
        return [
            finiteNumber(value.x, fallback[0]),
            finiteNumber(value.y, fallback[1]),
        ];
    }
    function pointRadiusParam(name, fallback) {
        var value = params[name] || {};
        return [
            finiteNumber(value.x, fallback[0]),
            finiteNumber(value.y, fallback[1]),
            finiteNumber(value.radius, fallback[2]),
        ];
    }
    function pointPointLineParam(name, fallback) {
        var value = params[name] || {};
        return [
            finiteNumber(value.x, fallback[0]),
            finiteNumber(value.y, fallback[1]),
            finiteNumber(value.x2, fallback[2]),
            finiteNumber(value.y2, fallback[3]),
        ];
    }
    function pointAngleRadiusParam(name, fallback) {
        var value = params[name] || {};
        return [
            finiteNumber(value.x, fallback[0]),
            finiteNumber(value.y, fallback[1]),
            finiteNumber(value.radius, fallback[2]),
            finiteNumber(value.angle, fallback[3]),
        ];
    }
    function colorPointParam(name, fallback) {
        var value = params[name] || {};
        var color = value.color || {};
        return [
            finiteNumber(value.x, fallback[0]),
            finiteNumber(value.y, fallback[1]),
            0,
            0,
            finiteNumber(color.r, fallback[2]),
            finiteNumber(color.g, fallback[3]),
            finiteNumber(color.b, fallback[4]),
            finiteNumber(color.a, fallback[5]),
        ];
    }
    function gradientParam(name, fallback) {
        var value = params[name] || {};
        var stops = Array.isArray(value.stops) && value.stops.length > 0 ? value.stops : fallback;
        // Layout: 8 stop colors (rgba), then 8 positions packed 4-per-vec4, then the live count.
        var out = new Array(44).fill(0);
        var count = Math.min(stops.length, 8);
        for (var i = 0; i < count; i++) {
            var stop = stops[i] || {};
            var color = stop.color || {};
            out[i * 4] = finiteNumber(color.r, 0);
            out[i * 4 + 1] = finiteNumber(color.g, 0);
            out[i * 4 + 2] = finiteNumber(color.b, 0);
            out[i * 4 + 3] = finiteNumber(color.a, 1);
            out[32 + i] = finiteNumber(stop.position, 0);
        }
        out[40] = count;
        return out;
    }
    var output = frame.output || {};
    var width = Math.max(1, finiteNumber(output.width, 1));
    var height = Math.max(1, finiteNumber(output.height, 1));
    var time = 0;
    var inputWidth = width;
    var inputHeight = height;
    device.queue.writeBuffer(frame.state.uniformBuf, 0, new Float32Array([
        time, width, height, 0,
        inputWidth, inputHeight, 0, 0,
        numberParam("threshold", 0.55), 0, 0, 0,
        numberParam("ditherStrength", 0.35), 0, 0, 0,
        numberParam("dotSize", 2), 0, 0, 0,
        numberParam("printWear", 0.15), 0, 0, 0,
    ]));
    var inputView = frame.input != null
        ? frame.input.createView()
        : frame.state.placeholder.createView();
    var outputFormat = frame.output.format;
    if (frame.state.pipeline == null || frame.state.pipelineFormat !== outputFormat) {
        frame.state.pipeline = device.createRenderPipeline({
            layout: 'auto',
            vertex: {
                module: frame.state.module,
                entryPoint: 'vs_main',
                buffers: [{
                        arrayStride: 16,
                        attributes: [
                            { shaderLocation: 0, format: 'float32x2', offset: 0 },
                            { shaderLocation: 1, format: 'float32x2', offset: 8 },
                        ],
                    }],
            },
            fragment: {
                module: frame.state.module,
                entryPoint: 'fs_main',
                targets: [{ format: outputFormat }],
            },
            primitive: { topology: 'triangle-list' },
        });
        frame.state.pipelineFormat = outputFormat;
    }
    var bindGroup = device.createBindGroup({
        layout: frame.state.pipeline.getBindGroupLayout(0),
        entries: [
            { binding: 0, resource: { buffer: frame.state.uniformBuf } },
            { binding: 1, resource: frame.state.sampler },
            { binding: 2, resource: inputView },
        ],
    });
    var encoder = device.createCommandEncoder();
    var pass = encoder.beginRenderPass({
        colorAttachments: [{
                view: frame.output.createView(),
                loadOp: 'clear',
                clearValue: { r: 0, g: 0, b: 0, a: 0 },
                storeOp: 'store',
            }],
    });
    pass.setPipeline(frame.state.pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, frame.state.quad);
    pass.draw(6);
    pass.end();
    device.queue.submit([encoder.finish()]);
}
defineProperties(Effect, {
    "threshold": {
        type: "number",
        label: "Threshold",
        defaultValue: 0.55,
        control: "slider",
        min: 0,
        max: 1,
        step: 0.01,
    },
    "ditherStrength": {
        type: "number",
        label: "Dither strength",
        defaultValue: 0.35,
        control: "slider",
        min: 0,
        max: 1,
        step: 0.01,
    },
    "dotSize": {
        type: "number",
        label: "Dot size",
        defaultValue: 2,
        control: "slider",
        min: 0.25,
        max: 6,
        step: 0.25,
    },
    "printWear": {
        type: "number",
        label: "Print wear",
        defaultValue: 0.15,
        control: "slider",
        min: 0,
        max: 1,
        step: 0.01,
    },
});

export const manifest = {
  "version": 3,
  "name": "Receipt print",
  "isAnimated": false,
  "usesMouse": false,
  "renderScaleAware": true
}
