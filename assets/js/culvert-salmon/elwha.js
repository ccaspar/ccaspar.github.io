// Figure 4: accessible habitat in the Elwha watershed, 2010-2015, by species.
import { load, s, h, clear, linear, niceTicks, onWidth, tooltip, rel, tableView, segmented, fmtInt } from "./lib.js";

export default async function (fig) {
  const { elwha } = await load("results.json");
  const body = clear(fig.querySelector("[data-chart]"));
  const controls = fig.querySelector("[data-controls]");
  const species = Object.keys(elwha);
  const years = Object.keys(elwha[species[0]]).map(Number);
  let sel = "Chinook";
  segmented(controls, "Species", species.map((v) => ({ value: v, label: v })), sel, (v) => { sel = v; draw(); });

  const legend = h("ul", { class: "legend" }, body);
  const li1 = h("li", {}, legend);
  h("span", { class: "key-line", style: "background:var(--s1)" }, li1);
  const selName = h("span", {}, li1);
  const li2 = h("li", {}, legend);
  h("span", { class: "key-line", style: "background:var(--mute-mark)" }, li2);
  h("span", { text: "Other species" }, li2);

  const host = h("div", { style: "position:relative" }, body);
  const svg = s("svg", { role: "img" }, host);
  const tip = tooltip(host);
  let W = 600;
  const H = 300;
  const m = { l: 46, r: 92, t: 16, b: 30 };
  const maxV = Math.max(...species.flatMap((sp) => Object.values(elwha[sp])));
  let x, y;

  const stepPath = (sp) => {
    let d = "";
    years.forEach((yr, i) => {
      const v = elwha[sp][yr];
      if (i === 0) d += `M${x(yr)},${y(v)}`;
      else d += `H${x(yr)}V${y(v)}`;
    });
    return d + `H${x(years[years.length - 1] + 0.5)}`;
  };

  function draw() {
    clear(svg);
    selName.textContent = sel;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("aria-label", `Reachable ${sel} habitat in the Elwha watershed rose from ${Math.round(elwha[sel][years[0]])} km in ${years[0]} to ${Math.round(elwha[sel][years[years.length - 1]])} km in ${years[years.length - 1]}.`);
    x = linear([years[0] - 0.3, years[years.length - 1] + 0.5], [m.l, W - m.r]);
    y = linear([0, maxV * 1.08], [H - m.b, m.t]);
    s("rect", { class: "band", x: x(2011), y: m.t, width: x(2014) - x(2011), height: H - m.b - m.t }, svg);
    s("text", { class: "annot", x: (x(2011) + x(2014)) / 2, y: m.t + 14, "text-anchor": "middle", text: "Dams removed, 2011–2014" }, svg);
    const grid = s("g", { class: "grid" }, svg);
    const ax = s("g", { class: "ax" }, svg);
    niceTicks(0, maxV * 1.08, 4).forEach((t) => {
      s("line", { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, grid);
      s("text", { x: m.l - 8, y: y(t) + 4, "text-anchor": "end", text: fmtInt(t) }, ax);
    });
    s("text", { class: "ax-title", x: m.l - 8, y: m.t - 4, "text-anchor": "end", text: "km" }, svg);
    years.forEach((yr) => s("text", { x: x(yr), y: H - m.b + 18, "text-anchor": "middle", text: yr }, ax));
    s("line", { class: "baseline", x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }, svg);
    species.filter((sp) => sp !== sel).forEach((sp) => s("path", { d: stepPath(sp), fill: "none", stroke: "var(--mute-mark)", "stroke-width": 1.5 }, svg));
    s("path", { d: stepPath(sel), fill: "none", stroke: "var(--s1)", "stroke-width": 2.5, "stroke-linejoin": "round" }, svg);
    const last = years[years.length - 1];
    const v = elwha[sel][last];
    s("circle", { cx: x(last + 0.5), cy: y(v), r: 4, fill: "var(--s1)", stroke: "var(--chart-bg)", "stroke-width": 2 }, svg);
    s("text", { class: "annot-strong", x: x(last + 0.5) + 8, y: y(v) + 4, text: `${Math.round(v)} km` }, svg);
    s("text", { class: "annot", x: x(last + 0.5) + 8, y: y(v) + 19, text: sel }, svg);
    const cross = s("line", { x1: 0, x2: 0, y1: m.t, y2: H - m.b, stroke: "var(--axis)", "stroke-width": 1, visibility: "hidden" }, svg);
    const hit = s("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    hit.addEventListener("pointermove", (e) => {
      const [px, py] = rel(e, host);
      const k = W / host.clientWidth;
      const yr = Math.max(years[0], Math.min(last, Math.floor(x.invert(px * k) + 0.15)));
      cross.setAttribute("x1", x(yr)); cross.setAttribute("x2", x(yr)); cross.setAttribute("visibility", "visible");
      const rows = [{ strong: String(yr) }, { text: `${Math.round(elwha[sel][yr])} km  ${sel}`, key: "var(--s1)", keyClass: "key-line" }];
      species.filter((sp) => sp !== sel).forEach((sp) => rows.push({ text: `${Math.round(elwha[sp][yr])} km  ${sp}`, key: "var(--mute-mark)", keyClass: "key-line", muted: true }));
      tip.show(rows, px, py);
    });
    hit.addEventListener("pointerleave", () => { tip.hide(); cross.setAttribute("visibility", "hidden"); });
  }
  onWidth(host, (w) => { W = Math.max(320, w); draw(); });
  tableView(fig, "Reachable habitat in the Elwha watershed (km)", ["Species", ...years.map(String)],
    species.map((sp) => [sp, ...years.map((yr) => elwha[sp][yr].toFixed(1))]));
}
