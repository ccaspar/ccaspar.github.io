// Figure 7: robustness forest plot. HTML grid for wrapping labels, one SVG strip per row.
import { load, s, h, clear, linear, onWidth, tooltip, rel, tableView, lpOf, fmtTickPct, fmtPct } from "./lib.js";

export default async function (fig) {
  const { robustness: raw, power } = await load("results.json");
  const implied = lpOf(power.designs.ddd.implied_pct);
  const RENAME = { "v2 summed WDFW gain (imputed)": "Summed WDFW site gains (first version, imputed)", ">= 5 untreated years per stock": "At least 5 untreated years per stock" };
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const order = [...new Set(raw.map((r) => r.group))];
  const rows = raw.map((r) => ({ ...r, label: cap(RENAME[r.label] || r.label) }))
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group)); // stable: keeps order within a group
  const body = clear(fig.querySelector("[data-chart]"));
  const lo = Math.log(0.15);
  const hi = Math.log(5.5);
  const clamp = (v) => Math.max(lo, Math.min(hi, v));

  const legend = h("ul", { class: "legend" }, body);
  [["key-dot", "var(--s1)", "Main specification"], ["key-dot", "var(--ink-3)", "Robustness check"], ["key-line", "var(--ref)", `Implied by habitat gains, ${fmtPct(implied)}`]].forEach(([k, c, t]) => {
    const li = h("li", {}, legend);
    h("span", { class: k, style: `background:${c}` }, li);
    h("span", { text: t }, li);
  });
  const host = h("div", { class: "forest", style: "position:relative" }, body);
  const tip = tooltip(host);

  function draw(w) {
    clear(host).appendChild(tip.el);
    const narrow = w < 620;
    const labelW = narrow ? 0 : Math.round(w * 0.42);
    const sw = w - labelW;
    const x = linear([lo, hi], [10, sw - 10]);
    const ticks = [-75, -50, 0, 100, 200, 400];
    let group = null;
    const grid = h("div", { style: `display:grid;grid-template-columns:${narrow ? "1fr" : `${labelW}px ${sw}px`};align-items:center` }, host);
    rows.forEach((r) => {
      if (r.group !== group) {
        group = r.group;
        h("div", { text: group, style: `grid-column:1/-1;font-size:12px;font-weight:650;color:var(--ink-3);text-transform:uppercase;letter-spacing:.06em;padding:${group === "Main" ? 0 : 10}px 0 2px` }, grid);
      }
      h("div", { text: r.label, style: `font-size:14px;line-height:1.3;padding:${narrow ? "4px 0 0" : "4px 12px 4px 0"};${r.main ? "font-weight:650" : "color:var(--ink-2)"}` }, grid);
      const svg = s("svg", { viewBox: `0 0 ${sw} 26`, height: 26, role: "img", tabindex: 0, "aria-label": `${r.label}: ${fmtPct(r.est)}${r.lo != null ? `, 95% CI ${fmtPct(r.lo)} to ${fmtPct(r.hi)}` : ", no interval"}` }, grid);
      ticks.forEach((t) => s("line", { x1: x(lpOf(t)), x2: x(lpOf(t)), y1: 0, y2: 26, stroke: t === 0 ? "var(--axis)" : "var(--hairline)", "stroke-width": t === 0 ? 1.5 : 1 }, svg));
      s("line", { class: "ref-line", x1: x(implied), x2: x(implied), y1: 0, y2: 26 }, svg);
      const col = r.main ? "var(--s1)" : "var(--ink-3)";
      if (r.lo != null) {
        s("line", { x1: x(clamp(r.lo)), x2: x(clamp(r.hi)), y1: 13, y2: 13, stroke: col, "stroke-width": 2, "stroke-linecap": "round" }, svg);
        if (r.hi > hi) s("path", { d: `M${x(hi) - 5},9L${x(hi)},13L${x(hi) - 5},17`, fill: "none", stroke: col, "stroke-width": 1.5 }, svg);
        if (r.lo < lo) s("path", { d: `M${x(lo) + 5},9L${x(lo)},13L${x(lo) + 5},17`, fill: "none", stroke: col, "stroke-width": 1.5 }, svg);
      }
      s("circle", { cx: x(clamp(r.est)), cy: 13, r: r.main ? 5.5 : 4.5, fill: r.lo != null ? col : "var(--chart-bg)", stroke: r.lo != null ? "var(--chart-bg)" : col, "stroke-width": 2 }, svg);
      const show = (px, py) => {
        const lines = [{ strong: fmtPct(r.est) }, { text: r.label }];
        lines.push({ text: r.lo != null ? `95% CI ${fmtPct(r.lo)} to ${fmtPct(r.hi)}` : "No bootstrap interval", muted: true });
        lines.push({ text: `${r.n_treated} treated populations`, muted: true });
        if (r.note) lines.push({ text: r.note, muted: true });
        tip.show(lines, px, py);
      };
      svg.addEventListener("pointermove", (e) => show(...rel(e, host)));
      svg.addEventListener("pointerleave", () => tip.hide());
      svg.addEventListener("focus", () => show(svg.getBoundingClientRect().left - host.getBoundingClientRect().left + x(r.est), svg.offsetTop));
      svg.addEventListener("blur", () => tip.hide());
    });
    if (!narrow) h("div", {}, grid);
    const axis = s("svg", { viewBox: `0 0 ${sw} 22`, height: 22 }, grid);
    const ax = s("g", { class: "ax" }, axis);
    ticks.forEach((t) => s("text", { x: x(lpOf(t)), y: 15, "text-anchor": "middle", text: fmtTickPct(t) }, ax));
  }
  onWidth(host, draw);
  tableView(fig, "Robustness checks", ["Check", "Estimate", "95% CI low", "95% CI high", "Treated populations"],
    rows.map((r) => [`${r.group === "Main" ? "" : r.group + ": "}${r.label}`, fmtPct(r.est), r.lo != null ? fmtPct(r.lo) : "–", r.hi != null ? fmtPct(r.hi) : "–", String(r.n_treated)]));
}
