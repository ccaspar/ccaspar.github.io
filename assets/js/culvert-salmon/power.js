// Figure: power against the true effect for each design, with the effect the habitat gains imply.
import { load, s, h, clear, linear, onWidth, tooltip, rel, tableView, MINUS } from "./lib.js";

const SERIES = [
  { key: "ddd_normal", spec: "ddd", label: "Triple difference (main)", color: "var(--s1)" },
  { key: "did_normal", spec: "did", label: "DiD: species × year", color: "var(--s2)" },
  { key: "region_normal", spec: "region", label: "DiD: + region × year", color: "var(--s3)" },
  { key: "ddd_placebo", spec: null, label: "Main, placebo-based", color: "var(--s1)", dash: "2 4" },
];
const pctLabel = (v) => (v === 0 ? "0%" : (v < 0 ? MINUS : "+") + Math.abs(Math.round(v)) + "%");

export default async function (fig) {
  const { power } = await load("results.json");
  const { effects, curves, designs } = power;
  const body = clear(fig.querySelector("[data-chart]"));

  const legend = h("ul", { class: "legend" }, body);
  SERIES.forEach((d) => {
    const li = h("li", {}, legend);
    const style = d.dash
      ? `background:repeating-linear-gradient(90deg, ${d.color} 0 3px, transparent 3px 6px)`
      : `background:${d.color}`;
    h("span", { class: "key-line", style }, li);
    h("span", { text: d.label }, li);
  });
  const liBand = h("li", {}, legend);
  h("span", { class: "key-band" }, liBand);
  h("span", { text: "Effect implied by habitat gains" }, liBand);

  const host = h("div", { style: "position:relative" }, body);
  const svg = s("svg", { role: "img" }, host);
  const tip = tooltip(host);
  let W = 640;
  const H = 320;
  const m = { l: 46, r: 14, t: 14, b: 40 };
  const xmax = effects[effects.length - 1];
  const imp = ["ddd", "did", "region"].map((k) => designs[k].implied_pct);
  const bandLo = Math.min(...imp);
  const bandHi = Math.max(...imp);
  const at = (key, e) => curves[key][Math.max(0, Math.min(effects.length - 1, Math.round(e)))];

  svg.setAttribute(
    "aria-label",
    `Power curves. At the effect the habitat gains imply (${pctLabel(designs.ddd.implied_pct)} for the main design), ` +
      `the main design detects it ${Math.round(100 * designs.ddd.power_at_implied)}% of the time.`
  );

  function draw() {
    clear(svg);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const x = linear([0, xmax], [m.l, W - m.r]);
    const y = linear([0, 1], [H - m.b, m.t]);
    const narrow = W < 520;

    s("rect", { class: "band", x: x(bandLo), y: m.t, width: x(bandHi) - x(bandLo), height: H - m.t - m.b }, svg);

    const grid = s("g", { class: "grid" }, svg);
    const ax = s("g", { class: "ax" }, svg);
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach((t) => {
      s("line", { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, grid);
      s("text", { x: m.l - 8, y: y(t) + 4, "text-anchor": "end", text: `${Math.round(t * 100)}%` }, ax);
    });
    const xt = narrow ? [0, 50, 100, 150] : [0, 25, 50, 75, 100, 125, 150];
    xt.filter((t) => t <= xmax).forEach((t) => s("text", { x: x(t), y: H - m.b + 18, "text-anchor": "middle", text: pctLabel(t) }, ax));
    s("text", { class: "ax-title", x: (m.l + W - m.r) / 2, y: H - 4, "text-anchor": "middle", text: narrow ? "True effect on spawners" : "True effect on spawners, one generation or more after treatment" }, svg);
    s("line", { class: "baseline", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }, svg);

    s("line", { class: "ref-line", x1: m.l, x2: W - m.r, y1: y(0.8), y2: y(0.8) }, svg);
    s("text", { class: "ref-label", x: m.l + 6, y: y(0.8) - 6, text: "80% power" }, svg);
    s("line", { class: "ref-line", x1: m.l, x2: W - m.r, y1: y(0.05), y2: y(0.05), "stroke-opacity": 0.6 }, svg);
    s("text", { class: "ref-label", x: W - m.r, y: y(0.05) - 6, "text-anchor": "end", text: "5% false-positive rate" }, svg);

    SERIES.forEach((d) => {
      const pts = effects.map((e, i) => `${i ? "L" : "M"}${x(e).toFixed(1)},${y(curves[d.key][i]).toFixed(1)}`).join("");
      s("path", { d: pts, fill: "none", stroke: d.color, "stroke-width": d.dash ? 2 : 2.5, "stroke-dasharray": d.dash || null, "stroke-linejoin": "round" }, svg);
    });

    // Power at each design's implied effect: hollow markers.
    SERIES.filter((d) => d.spec).forEach((d) => {
      const e = designs[d.spec].implied_pct;
      s("circle", { cx: x(e), cy: y(designs[d.spec].power_at_implied), r: 5, fill: "var(--chart-bg)", stroke: d.color, "stroke-width": 2.5 }, svg);
    });
    const dd = designs.ddd;
    if (!narrow) {
      s("text", { class: "annot-strong", x: x(bandHi) + 8, y: y(0.95), text: `At ${pctLabel(dd.implied_pct)}, the main design` }, svg);
      s("text", { class: "annot", x: x(bandHi) + 8, y: y(0.95) + 16, text: `detects it ${Math.round(100 * dd.power_at_implied)}% of the time` }, svg);
    }

    const cross = s("line", { x1: 0, x2: 0, y1: m.t, y2: H - m.b, stroke: "var(--axis)", "stroke-width": 1, visibility: "hidden" }, svg);
    const hit = s("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    hit.addEventListener("pointermove", (ev) => {
      const [px, py] = rel(ev, host);
      const k = W / host.clientWidth;
      const e = Math.max(0, Math.min(xmax, Math.round(x.invert(px * k))));
      cross.setAttribute("x1", x(e)); cross.setAttribute("x2", x(e)); cross.setAttribute("visibility", "visible");
      const rows = [{ strong: `True effect ${pctLabel(e)}` }];
      SERIES.forEach((d) => rows.push({ text: `${Math.round(100 * at(d.key, e))}%  ${d.label}`, key: d.color, keyClass: "key-line" }));
      tip.show(rows, px, py);
    });
    hit.addEventListener("pointerleave", () => { tip.hide(); cross.setAttribute("visibility", "hidden"); });
  }
  onWidth(host, (w) => { W = Math.max(320, w); draw(); });

  const rowsAt = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150].filter((e) => e <= xmax);
  tableView(
    fig,
    "Power by true effect and design",
    ["True effect", ...SERIES.map((d) => d.label)],
    rowsAt.map((e) => [pctLabel(e), ...SERIES.map((d) => `${Math.round(100 * at(d.key, e))}%`)])
  );
}
