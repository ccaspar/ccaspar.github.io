// Figure 6: event study, with toggles for the comparison design and the habitat measure.
import { load, s, h, clear, linear, onWidth, tooltip, rel, tableView, segmented, pctTicks, pctAxisY, fmtPct, badge } from "./lib.js";

const SPECS = [
  { value: "ddd", label: "Same watershed and year (main)" },
  { value: "did", label: "Same species statewide" },
  { value: "region", label: "Same species and region" },
];
const MEASURES = [
  { value: "v3", label: "Network-reachable habitat" },
  { value: "v2", label: "Summed site gains (first version)" },
];

export default async function (fig) {
  const { event_study: es } = await load("results.json");
  const body = clear(fig.querySelector("[data-chart]"));
  const controls = fig.querySelector("[data-controls]");
  let spec = "ddd";
  let measure = "v3";
  segmented(controls, "Habitat measure", MEASURES, measure, (v) => { measure = v; draw(); table(); });
  segmented(controls, "Compare with", SPECS, spec, (v) => { spec = v; draw(); table(); });

  const status = h("div", { class: "map-readout", role: "status", "aria-live": "polite" }, body);
  const legend = h("ul", { class: "legend" }, body);
  [["var(--ink-3)", "Before treatment"], ["var(--s1)", "After treatment"]].forEach(([c, t]) => {
    const li = h("li", {}, legend);
    h("span", { class: "key-dot", style: `background:${c}` }, li);
    h("span", { text: t }, li);
  });
  const host = h("div", { style: "position:relative" }, body);
  const svg = s("svg", { role: "img" }, host);
  const tip = tooltip(host);

  // One y-domain for every view, so toggling never rescales the axis.
  const all = Object.values(es).flatMap((v) => v.points);
  const lo = Math.max(Math.min(...all.map((p) => p.lo)), Math.log(0.15));
  const hi = Math.min(Math.max(...all.map((p) => p.hi)), Math.log(3));
  const tmin = Math.min(...all.map((p) => p.t));
  const tmax = Math.max(...all.map((p) => p.t));
  let W = 700;
  const H = 370;
  const m = { l: 50, r: 12, t: 56, b: 40 };

  function draw() {
    const cur = es[`${measure}_${spec}`];
    clear(svg);
    clear(status);
    const ok = cur.pretrend_p >= 0.05;
    h("span", { class: "map-count", text: "Pre-trend test" }, status);
    badge(status, ok, `${ok ? "Passes" : "Fails"}, p = ${cur.pretrend_p.toFixed(2)}`);

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const x = linear([tmin - 0.7, tmax + 0.7], [m.l, W - m.r]);
    const y = linear([lo, hi], [H - m.b, m.t]);
    s("rect", { class: "band", x: x(tmin - 0.7), y: m.t, width: x(-0.5) - x(tmin - 0.7), height: H - m.t - m.b }, svg);
    s("text", { class: "annot", x: x(-0.5) - 6, y: 14, "text-anchor": "end", text: "Before" }, svg);
    s("text", { class: "annot", x: x(-0.5) + 6, y: 14, text: "After habitat passes the threshold" }, svg);
    pctAxisY(svg, y, pctTicks([lo, hi]), m.l, W - m.r);
    s("line", { class: "zero-line", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }, svg);
    s("line", { class: "baseline", x1: x(-0.5), x2: x(-0.5), y1: 4, y2: H - m.b }, svg);
    const ax = s("g", { class: "ax" }, svg);
    for (let t = Math.ceil(tmin / 2) * 2; t <= tmax; t += W < 520 ? 4 : 2) s("text", { x: x(t), y: H - m.b + 18, "text-anchor": "middle", text: t > 0 ? `+${t}` : String(t) }, ax);
    s("text", { class: "ax-title", x: (m.l + W - m.r) / 2, y: H - 4, "text-anchor": "middle", text: "Years since reopened habitat passed the threshold" }, svg);
    const gx = x(3), gx2 = x(tmax);
    s("path", { d: `M${gx},${m.t - 6}v-6H${gx2}v6`, fill: "none", stroke: "var(--ink-3)", "stroke-width": 1 }, svg);
    s("text", { class: "annot", x: gx2, y: m.t - 18, "text-anchor": "end", text: W < 520 ? "Headline estimate" : "Headline estimate: years from one generation on" }, svg);

    const clamp = (v) => Math.max(lo, Math.min(hi, v));
    cur.points.forEach((p) => {
      const col = p.pre ? "var(--ink-3)" : "var(--s1)";
      const g = s("g", { tabindex: 0, role: "img", "aria-label": `Year ${p.t}: ${fmtPct(p.est)}, interval ${fmtPct(p.lo)} to ${fmtPct(p.hi)}` }, svg);
      s("line", { x1: x(p.t), x2: x(p.t), y1: y(clamp(p.lo)), y2: y(clamp(p.hi)), stroke: col, "stroke-width": 2, "stroke-linecap": "round", opacity: 0.55 }, g);
      if (p.lo < lo) s("path", { d: `M${x(p.t) - 4},${y(lo) - 5}L${x(p.t)},${y(lo)}L${x(p.t) + 4},${y(lo) - 5}`, fill: "none", stroke: col, "stroke-width": 1.5 }, g);
      if (p.hi > hi) s("path", { d: `M${x(p.t) - 4},${y(hi) + 5}L${x(p.t)},${y(hi)}L${x(p.t) + 4},${y(hi) + 5}`, fill: "none", stroke: col, "stroke-width": 1.5 }, g);
      s("circle", { cx: x(p.t), cy: y(clamp(p.est)), r: 4.5, fill: col, stroke: "var(--chart-bg)", "stroke-width": 2 }, g);
      const hit = s("rect", { x: x(p.t) - 10, y: m.t, width: 20, height: H - m.t - m.b, fill: "transparent" }, g);
      const show = (px, py) => tip.show([{ strong: fmtPct(p.est) }, { text: `Year ${p.t > 0 ? "+" + p.t : p.t}`, muted: true }, { text: `95% CI ${fmtPct(p.lo)} to ${fmtPct(p.hi)}`, muted: true }], px, py);
      hit.addEventListener("pointermove", (e) => show(...rel(e, host)));
      hit.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("focus", () => show((x(p.t) * host.clientWidth) / W, (y(p.est) * host.clientWidth) / W));
      g.addEventListener("blur", () => tip.hide());
    });
    const mName = MEASURES.find((o) => o.value === measure).label;
    svg.setAttribute("aria-label", `Event study, ${mName}, compared with ${SPECS.find((o) => o.value === spec).label}. Pre-trend test p = ${cur.pretrend_p.toFixed(2)}.`);
  }

  function table() {
    const cur = es[`${measure}_${spec}`];
    tableView(fig, "Event-study estimates for the selected view", ["Years since threshold", "Estimate", "95% CI low", "95% CI high"],
      cur.points.map((p) => [String(p.t), fmtPct(p.est), fmtPct(p.lo), fmtPct(p.hi)]));
  }
  onWidth(host, (w) => { W = Math.max(320, w); draw(); });
  table();
}
