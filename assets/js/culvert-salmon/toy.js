// Figure 2: a toy river network contrasting summed site gains with habitat reachable from the sea.
// Distances are made up for illustration.
import { h, s, clear, segmented } from "./lib.js";

const BARRIERS = {
  A: { x: 200, y: 392, angle: 0, kind: "partial", label: "A", side: -1, desc: "a partial barrier on the main river" },
  B: { x: 268, y: 268, angle: -28, kind: "blocked", label: "B", side: 1, desc: "a culvert on the east creek" },
  C: { x: 318, y: 186, angle: -70, kind: "blocked", label: "C", side: 1, desc: "a culvert farther up the east creek" },
  D: { x: 148, y: 166, angle: 22, kind: "blocked", label: "D", side: -1, desc: "a culvert on the west creek" },
};
const PASS = { blocked: 0, partial: 1 / 3, fixed: 1 };

// Each reach: path, length in km, and the barriers between it and the sea.
const REACHES = [
  { d: "M200,440 L200,392", km: 2, below: [], lx: 212, ly: 424 },
  { d: "M200,392 L200,300", km: 3, below: ["A"], lx: 212, ly: 352 },
  { d: "M200,300 C202,240 204,200 205,160 C206,120 208,90 210,48", km: 6, below: ["A"], lx: 218, ly: 110 },
  { d: "M200,300 C225,290 250,280 268,268", km: 2, below: ["A"], lx: 238, ly: 302 },
  { d: "M268,268 C290,250 308,220 318,186", km: 3, below: ["A", "B"], lx: 306, ly: 238 },
  { d: "M318,186 C330,150 340,110 352,62", km: 5, below: ["A", "B", "C"], lx: 352, ly: 128 },
  { d: "M204,200 C185,190 165,178 148,166", km: 1.5, below: ["A"], lx: 170, ly: 212 },
  { d: "M148,166 C120,140 98,108 80,64", km: 4, below: ["A", "D"], lx: 120, ly: 100 },
];

const PRESETS = [
  { value: "none", label: "Nothing fixed", fixed: [] },
  { value: "c", label: "Fix C only", fixed: ["C"] },
  { value: "bc", label: "Fix B and C", fixed: ["B", "C"] },
  { value: "all", label: "Fix all four", fixed: ["A", "B", "C", "D"] },
];

const fmt = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "");

export default function (fig) {
  const body = clear(fig.querySelector("[data-chart]"));
  const controls = fig.querySelector("[data-controls]");
  const state = Object.fromEntries(Object.entries(BARRIERS).map(([k, b]) => [k, b.kind]));
  const reachable = (r, st) => r.km * r.below.reduce((p, b) => p * PASS[st[b]], 1);
  const initial = Object.fromEntries(Object.entries(BARRIERS).map(([k, b]) => [k, b.kind]));
  const base = REACHES.reduce((a, r) => a + reachable(r, initial), 0);

  const preset = segmented(controls, "Try", PRESETS.map(({ value, label }) => ({ value, label })), "none", (v) => {
    const p = PRESETS.find((x) => x.value === v);
    for (const k of Object.keys(state)) state[k] = p.fixed.includes(k) ? "fixed" : BARRIERS[k].kind;
    render();
  });

  const svg = s("svg", { viewBox: "40 20 360 440", role: "group", "aria-label": "Toy river network with four barriers" }, body);
  s("rect", { class: "toy-sea", x: 40, y: 440, width: 360, height: 20 }, svg);
  s("text", { class: "toy-sea-label", x: 200, y: 455, "text-anchor": "middle", text: "To the sea" }, svg);
  const reachEls = REACHES.map((r) => {
    const p = s("path", { class: "toy-reach", d: r.d }, svg);
    s("text", { class: "toy-km", x: r.lx, y: r.ly, text: `${fmt(r.km)} km` }, svg);
    return p;
  });
  const barrierEls = Object.entries(BARRIERS).map(([k, b]) => {
    const g = s("g", { class: "toy-barrier", tabindex: 0, role: "button", transform: `translate(${b.x},${b.y})` }, svg);
    s("rect", { x: -13, y: -6, width: 26, height: 12, rx: 3, transform: `rotate(${b.angle})` }, g);
    s("circle", { r: 18, fill: "transparent" }, g); // larger hit target
    s("text", { x: b.side * 22, y: 5, "text-anchor": b.side < 0 ? "end" : "start", text: b.label }, g);
    const toggle = () => {
      state[k] = state[k] === "fixed" ? b.kind : "fixed";
      const match = PRESETS.find((p) => Object.keys(state).every((x) => (state[x] === "fixed") === p.fixed.includes(x)));
      preset.set(match ? match.value : null);
      render();
    };
    g.addEventListener("click", toggle);
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
    return [k, g];
  });

  const panel = h("div", { class: "toy-panel" }, body);
  const legend = h("ul", { class: "legend toy-legend" }, panel);
  [["key-sq", "var(--ink)", "Full barrier"], ["key-sq", "var(--ink-3)", "Partial barrier"], ["key-sq", "var(--s2)", "Fixed"]].forEach(([c, col, t]) => {
    const li = h("li", {}, legend);
    h("span", { class: c, style: `background:${col}` }, li);
    h("span", { text: t }, li);
  });
  const legend2 = h("ul", { class: "legend toy-legend" }, panel);
  [["var(--s1)", "Fully reachable", 1], ["var(--s1)", "Partly reachable", 0.4], ["var(--neutral)", "Cut off", 1]].forEach(([col, t, op]) => {
    const li = h("li", {}, legend2);
    h("span", { class: "key-line", style: `background:${col};height:4px;opacity:${op}` }, li);
    h("span", { text: t }, li);
  });
  const statSum = h("div", { class: "toy-stat" }, panel);
  h("div", { class: "lbl", text: "Habitat gained, adding up each fixed site's survey" }, statSum);
  const vSum = h("div", { class: "val" }, statSum);
  const statNet = h("div", { class: "toy-stat network" }, panel);
  h("div", { class: "lbl", text: "Habitat gained that fish can reach from the sea" }, statNet);
  const vNet = h("div", { class: "val" }, statNet);
  const note = h("p", { class: "toy-note", role: "status", "aria-live": "polite" }, panel);

  function upstreamOf(k) {
    return REACHES.filter((r) => r.below.includes(k)).reduce((a, r) => a + r.km, 0);
  }

  function render() {
    REACHES.forEach((r, i) => {
      const p = r.below.reduce((acc, b) => acc * PASS[state[b]], 1);
      reachEls[i].setAttribute("class", "toy-reach " + (p >= 0.999 ? "reach-on" : p > 0 ? "reach-part" : "reach-off"));
    });
    barrierEls.forEach(([k, g]) => {
      const st = state[k];
      g.setAttribute("class", "toy-barrier " + st);
      const word = st === "fixed" ? "fixed" : st === "partial" ? "partial barrier" : "full barrier";
      g.setAttribute("aria-label", `Barrier ${k}, ${BARRIERS[k].desc}: ${word}. Press to ${st === "fixed" ? "restore" : "fix"}.`);
      g.setAttribute("aria-pressed", String(st === "fixed"));
    });
    const fixed = Object.keys(state).filter((k) => state[k] === "fixed");
    const summed = fixed.reduce((a, k) => a + upstreamOf(k), 0);
    const net = REACHES.reduce((a, r) => a + reachable(r, state), 0) - base;
    clear(vSum).append(`+${fmt(summed)} `);
    h("small", { text: "km" }, vSum);
    clear(vNet).append(`+${fmt(net)} `);
    h("small", { text: "km" }, vNet);

    let msg = "Click a barrier, or pick a scenario above.";
    const strandedBy = (k) => REACHES.find((r) => r.below.includes(k)).below.filter((b) => b !== k && state[b] === "blocked");
    const stranded = fixed.filter((k) => strandedBy(k).length);
    const doubled = fixed.filter((k) => fixed.some((j) => j !== k && REACHES.some((r) => r.below.includes(k) && r.below.includes(j))));
    if (stranded.length) {
      const k = stranded[0];
      msg = `${k} is fixed, but ${strandedBy(k).join(" and ")} below it still blocks fish. The survey sum credits ${fmt(upstreamOf(k))} km; fish can reach none of it.`;
    } else if (doubled.length >= 2) {
      const top = REACHES.map((r) => r.below.filter((b) => state[b] === "fixed")).sort((a, b) => b.length - a.length)[0];
      const times = ["", "once", "twice", "three times", "four times"][top.length];
      msg = `The habitat above ${top[top.length - 1]} sits in ${top.length} sites' surveys, so the sum counts it ${times}.`;
      if (state.A === "partial") msg += " And every fish still has to get past A, which passes a third of them.";
    } else if (fixed.length && state.A === "partial") {
      msg = "Fish reaching the fix still have to pass A, a partial barrier, so only a third of the new habitat counts.";
    } else if (fixed.length) {
      msg = "With nothing blocking below, both measures agree.";
    }
    note.textContent = msg;
  }
  render();
}
