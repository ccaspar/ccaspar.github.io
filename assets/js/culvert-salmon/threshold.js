// Figure 8: estimate and pre-trend test at each treatment threshold.
import { load, s, h, clear, linear, onWidth, tableView, segmented, pctTicks, pctAxisY, fmtPct, badge } from "./lib.js";

const SHORT = { "any exposure": "Any", "25th pct": "25th pct", median: "Median", "75th pct": "75th pct" };
const NAMES = { "any exposure": "Any reopened habitat", "25th pct": "25th percentile", median: "Median (main)", "75th pct": "75th percentile" };
const shareText = (d) => (d.share < 1e-6 ? "more than 0%" : `${(d.share * 100).toFixed(1)}%`);

export default async function (fig) {
  const { thresholds: rows } = await load("results.json");
  const body = clear(fig.querySelector("[data-chart]"));
  const controls = fig.querySelector("[data-controls]");
  let sel = rows.findIndex((r) => r.main);
  const seg = segmented(controls, "Threshold", rows.map((r, i) => ({ value: i, label: NAMES[r.label] || r.label })), sel, (v) => { sel = v; draw(); });

  const chart = h("div", {}, body);
  const readout = h("div", { class: "thr-readout", role: "status", "aria-live": "polite" }, body);
  const svg = s("svg", { role: "img", "aria-label": "Estimate and 95% interval at four treatment thresholds" }, chart);
  let W = 480;
  const H = 300;
  const m = { l: 74, r: 12, t: 16, b: 60 };
  const lo = Math.log(0.3);
  const hi = Math.log(5.5);
  const clamp = (v) => Math.max(lo, Math.min(hi, v));

  function draw() {
    clear(svg);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const step = (W - m.l - m.r) / rows.length;
    const x = (i) => m.l + step * (i + 0.5);
    const y = linear([lo, hi], [H - m.b, m.t]);
    pctAxisY(svg, y, pctTicks([lo, hi]), m.l, W - m.r);
    s("line", { class: "zero-line", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }, svg);
    s("text", { class: "annot", x: m.l - 8, y: H - m.b + 20, "text-anchor": "end", text: "Threshold" }, svg);
    s("text", { class: "annot", x: m.l - 8, y: H - m.b + 40, "text-anchor": "end", text: "Pre-trend" }, svg);
    rows.forEach((r, i) => {
      const on = i === sel;
      const col = on ? "var(--s1)" : "var(--mute-mark)";
      const g = s("g", { style: "cursor:pointer" }, svg);
      s("rect", { x: x(i) - step / 2, y: m.t, width: step, height: H - m.t - m.b + 50, fill: "transparent" }, g);
      s("line", { x1: x(i), x2: x(i), y1: y(clamp(r.lo)), y2: y(clamp(r.hi)), stroke: col, "stroke-width": on ? 2.5 : 2, "stroke-linecap": "round" }, g);
      if (r.hi > hi) s("path", { d: `M${x(i) - 5},${y(hi) + 6}L${x(i)},${y(hi)}L${x(i) + 5},${y(hi) + 6}`, fill: "none", stroke: col, "stroke-width": 1.5 }, g);
      s("circle", { cx: x(i), cy: y(clamp(r.est)), r: on ? 6 : 5, fill: col, stroke: "var(--chart-bg)", "stroke-width": 2 }, g);
      s("text", { class: on ? "annot-strong" : "annot", x: x(i) + 10, y: y(r.est) + 4, text: fmtPct(r.est) }, g);
      const ok = r.pretrend_p >= 0.05;
      s("text", { class: on ? "annot-strong" : "annot", x: x(i), y: H - m.b + 20, "text-anchor": "middle", text: SHORT[r.label] || r.label }, g);
      s("text", { x: x(i), y: H - m.b + 40, "text-anchor": "middle", "font-size": 12, fill: ok ? "var(--good-text)" : "var(--critical-text)", "font-weight": 600, text: ok ? "✓ passes" : "✕ fails" }, g);
      g.addEventListener("click", () => { sel = i; seg.set(i); draw(); });
    });
    const r = rows[sel];
    clear(readout);
    const dl = h("dl", {}, readout);
    const item = (t, v) => { const d = h("div", {}, dl); h("dt", { text: t }, d); return h("dd", { text: v }, d); };
    item("Treated once reopened habitat passes", shareText(r));
    item("Treated populations", String(r.n_treated));
    item("Estimate", fmtPct(r.est));
    item("95% interval", `${fmtPct(r.lo)} to ${fmtPct(r.hi)}`);
    const dd = item("Pre-trend test", "");
    badge(dd, r.pretrend_p >= 0.05, `${r.pretrend_p >= 0.05 ? "Passes" : "Fails"}, p = ${r.pretrend_p < 0.001 ? "<0.001" : r.pretrend_p.toFixed(2)}`);
  }
  onWidth(chart, (w) => { W = Math.max(300, w); draw(); });
  tableView(fig, "Estimates by threshold", ["Threshold", "Share of habitat", "Treated", "Estimate", "95% CI", "Pre-trend p"],
    rows.map((r) => [NAMES[r.label] || r.label, shareText(r), String(r.n_treated), fmtPct(r.est), `${fmtPct(r.lo)} to ${fmtPct(r.hi)}`, r.pretrend_p.toFixed(3)]));
}
