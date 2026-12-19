// Figure 9: randomization-inference distribution against the observed estimate.
import { load, s, h, clear, linear, niceTicks, onWidth, tooltip, rel, tableView, pctTicks, lpOf, fmtTickPct, fmtPct, fmtInt } from "./lib.js";

export default async function (fig) {
  const { ri } = await load("results.json");
  const body = clear(fig.querySelector("[data-chart]"));
  const obs = ri.observed;
  const draws = ri.draws;
  const W0 = 0.05;
  const lo = Math.floor(Math.min(...draws, obs) / W0) * W0 - W0;
  const hi = Math.ceil(Math.max(...draws, Math.abs(obs)) / W0) * W0 + W0;
  const bins = [];
  for (let a = lo; a < hi - 1e-9; a += W0) bins.push({ a, b: a + W0, n: 0 });
  draws.forEach((d) => {
    const i = Math.min(bins.length - 1, Math.floor((d - lo) / W0));
    bins[i].n++;
  });
  const p = ri.p; // from the analysis, computed on unrounded draws

  const legend = h("ul", { class: "legend" }, body);
  [["var(--s1)", "At least as far from zero as observed"], ["var(--mute-mark)", "Closer to zero"]].forEach(([c, t]) => {
    const li = h("li", {}, legend);
    h("span", { class: "key-sq", style: `background:${c}` }, li);
    h("span", { text: t }, li);
  });
  const host = h("div", { style: "position:relative" }, body);
  const svg = s("svg", { role: "img", "aria-label": `Histogram of ${draws.length} reshuffled estimates. ${Math.round(p * 100)}% are at least as far from zero as the observed ${fmtPct(obs)}.` }, host);
  const tip = tooltip(host);
  let W = 700;
  const H = 280;
  const m = { l: 40, r: 12, t: 44, b: 34 };

  function draw() {
    clear(svg);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const x = linear([lo, hi], [m.l, W - m.r]);
    const maxN = Math.max(...bins.map((b) => b.n));
    const y = linear([0, maxN * 1.1], [H - m.b, m.t]);
    const grid = s("g", { class: "grid" }, svg);
    const ax = s("g", { class: "ax" }, svg);
    niceTicks(0, maxN * 1.1, 4).forEach((t) => {
      s("line", { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, grid);
      s("text", { x: m.l - 6, y: y(t) + 4, "text-anchor": "end", text: fmtInt(t) }, ax);
    });
    pctTicks([lo, hi]).forEach((pt) => s("text", { x: x(lpOf(pt)), y: H - m.b + 18, "text-anchor": "middle", text: fmtTickPct(pt) }, ax));
    const bw = Math.max(1, x(lo + W0) - x(lo) - 2);
    bins.forEach((b) => {
      if (!b.n) return;
      const mid = (b.a + b.b) / 2;
      const ext = Math.abs(mid) >= Math.abs(obs);
      const top = y(b.n), x0 = x(b.a) + 1, r = Math.min(3, bw / 2, y(0) - top);
      const path = s("path", {
        d: `M${x0},${y(0)}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${y(0)}Z`,
        fill: ext ? "var(--s1)" : "var(--mute-mark)",
      }, svg);
      path.addEventListener("pointermove", (e) => tip.show([{ strong: `${b.n} reshuffles` }, { text: `${fmtPct(b.a)} to ${fmtPct(b.b)}`, muted: true }], ...rel(e, host)));
      path.addEventListener("pointerleave", () => tip.hide());
    });
    s("line", { class: "baseline", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }, svg);
    s("line", { x1: x(obs), x2: x(obs), y1: m.t - 6, y2: y(0), stroke: "var(--ink)", "stroke-width": 2 }, svg);
    s("text", { class: "annot-strong", x: x(obs) - 6, y: m.t - 12, "text-anchor": "end", text: `Observed ${fmtPct(obs)}` }, svg);
    s("line", { class: "ref-line", x1: x(-obs), x2: x(-obs), y1: m.t - 6, y2: y(0) }, svg);
    s("text", { class: "ref-label", x: x(-obs) + 6, y: m.t - 12, text: "Mirror image" }, svg);
    s("text", { class: "annot", x: m.l + 4, y: m.t + 4, text: `p = ${p.toFixed(2)}: ${Math.round(p * 100)}% of reshuffles are at least this far from zero` }, svg);
  }
  onWidth(host, (w) => { W = Math.max(320, w); draw(); });
  tableView(fig, "Reshuffled estimates by bin", ["Bin", "Reshuffles"], bins.filter((b) => b.n).map((b) => [`${fmtPct(b.a)} to ${fmtPct(b.b)}`, String(b.n)]));
}
