// Live sliders for the glass unicorn, only on /?tune (main.js loads this). Move them, then press
// "Copy settings" and paste the result over SETTINGS in main.js.

const SPEC = [
  ["Glass", [
    ["background", "color"], ["backdropLights", 0, 1, 0.01],
    ["glass.tint", 0, 0.5, 0.01], ["glass.refraction", 0, 1, 0.01], ["glass.zoom", 1, 1.5, 0.01],
    ["glass.warp", 0, 120, 1], ["glass.gloss", 0, 1.5, 0.01], ["glass.dispersion", 0, 1, 0.01],
    ["glass.fog", 0, 1, 0.01], ["glass.edgeWhite", 0, 1, 0.01], ["glass.inflation", 0, 1, 0.05],
    ["glass.bevel", 0, 2, 0.05], ["glass.rim", 0, 1, 0.01],
  ]],
  ["Iridescence", [
    ["iridescence.strength", 0, 1, 0.01], ["iridescence.centre", 0, 1, 0.01], ["iridescence.edgeWidth", 0, 200, 1],
    ["iridescence.softness", 5, 120, 1], ["iridescence.flowSec", 2, 40, 0.5],
    ["iridescence.palette.0", "color"], ["iridescence.palette.1", "color"], ["iridescence.palette.2", "color"],
  ]],
  ["Glow", [["glow.innerLight", 0, 1, 0.01], ["glow.whiteGlow", 0, 1, 0.01], ["glow.colourGlow", 0, 1, 0.01]]],
  ["Shimmer", [["shimmer.strength", 0, 1, 0.05], ["shimmer.widthPx", 150, 1600, 10], ["shimmer.speedSec", 2, 16, 0.5]]],
  ["Sparkles", [
    ["sparkles.count", 0, 14, 1], ["sparkles.size", 0.2, 2.5, 0.05], ["sparkles.twinkleSpeed", 0.3, 3, 0.1],
    ["sparkles.spinDeg", 0, 360, 5], ["sparkles.driftPx", 0, 80, 2], ["sparkles.wander", "bool"], ["sparkles.colour", "color"],
  ]],
  ["Texture", [["opacity", 0, 1, 0.01], ["grain", 0, 1, 0.01], ["motion", "bool"]]],
];

const get = (o, path) => path.split(".").reduce((a, k) => a?.[k], o);
// a patch that sets one path, e.g. "colour.palette.1" → { colour: { palette: [...] } }
const patchFor = (settings, path, value) => {
  const keys = path.split(".");
  const root = {};
  let out = root, cur = settings;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) { out[k] = value; return; }
    cur = cur[k];
    out[k] = Array.isArray(cur) ? [...cur] : {};
    out = out[k];
  });
  return root;
};

export function tune(glass) {
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;z-index:9999;top:12px;right:12px;width:270px;max-height:calc(100vh - 24px);overflow:auto;" +
    "padding:12px 14px;border-radius:12px;background:rgba(20,20,25,.9);color:#f4f1eb;font:12px/1.3 ui-monospace,Menlo,monospace;" +
    "border:1px solid rgba(244,241,235,.2);backdrop-filter:blur(8px)";
  const rows = [];
  for (const [title, items] of SPEC) {
    const h = document.createElement("div");
    h.textContent = title; h.style.cssText = "margin:10px 0 4px;opacity:.55";
    panel.append(h);
    for (const [path, a, b, step] of items) {
      const row = document.createElement("label");
      row.style.cssText = "display:grid;grid-template-columns:1fr 90px 34px;align-items:center;gap:6px;margin:3px 0";
      const name = document.createElement("span"); name.textContent = path.split(".").slice(-1)[0];
      if (/^\d$/.test(name.textContent)) name.textContent = "palette " + (+name.textContent + 1);
      const input = document.createElement("input"), out = document.createElement("span");
      if (a === "color") input.type = "color";
      else if (a === "bool") input.type = "checkbox";
      else Object.assign(input, { type: "range", min: a, max: b, step });
      const show = () => {
        const v = get(glass.settings(), path);
        if (input.type === "checkbox") input.checked = !!v; else input.value = v;
        out.textContent = input.type === "range" ? (+v).toFixed(step < 1 ? 2 : 0) : "";
      };
      input.addEventListener("input", () => {
        const v = input.type === "checkbox" ? input.checked : input.type === "range" ? +input.value : input.value;
        glass.update(patchFor(glass.settings(), path, v));
        show();
      });
      rows.push(show); show();
      row.append(name, input, out);
      panel.append(row);
    }
  }
  const copy = document.createElement("button");
  copy.type = "button"; copy.textContent = "Copy settings";
  copy.style.cssText = "margin-top:12px;width:100%;min-height:36px;border:0;border-radius:8px;background:#b6ff00;color:#141419;font:inherit;cursor:pointer";
  copy.addEventListener("click", async () => {
    const s = glass.settings(); delete s.still; delete s.onFail;
    const text = JSON.stringify(s, null, 2);
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { console.log(text); copy.textContent = "Couldn't copy: it's in the console"; }
    setTimeout(() => (copy.textContent = "Copy settings"), 1600);
  });
  panel.append(copy);
  document.body.append(panel);
}
