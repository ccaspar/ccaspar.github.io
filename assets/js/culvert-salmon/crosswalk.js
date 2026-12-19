// Figure 5: how each stock was linked to watersheds from WDFW's written spawning description.
import { load, h, s, clear, tableView } from "./lib.js";

const KX = Math.cos((47.3 * Math.PI) / 180);
const METHOD = {
  single_name: "Linked from one named stream",
  multi_name: "Linked from several named streams",
  ambiguous: "Left out: the names point to more than one watershed",
  no_named_stream: "Left out: no mapped stream is named",
};

export default async function (fig) {
  const [stocks, geo] = await Promise.all([load("crosswalk.json"), load("geo.json")]);
  const body = clear(fig.querySelector("[data-chart]"));
  const controls = fig.querySelector("[data-controls]");
  const wriaName = Object.fromEntries(geo.wria.map((w) => [w.id, w.name]));
  stocks.sort((a, b) => a.species.localeCompare(b.species) || a.name.localeCompare(b.name));

  // quick picks: one of each kind, chosen by rule rather than by hand
  const pick = (f) => stocks.find(f);
  const picks = [
    ["Has an exclusion", pick((d) => d.wrias.length && d.text.some((t) => t[1] === "excl"))],
    ["Several watersheds", pick((d) => d.wrias.length > 1 && d.in_panel)],
    ["Left out: ambiguous", pick((d) => d.method === "ambiguous")],
    ["Left out: no stream named", pick((d) => d.method === "no_named_stream")],
  ].filter(([, d]) => d);

  const g = h("div", { class: "ctl-group" }, controls);
  h("label", { class: "ctl-label", for: "xw-select", text: "Stock" }, g);
  const sel = h("select", { id: "xw-select", class: "xw-select" }, g);
  const bySp = {};
  stocks.forEach((d) => (bySp[d.species] ||= []).push(d));
  Object.entries(bySp).forEach(([sp, list]) => {
    const og = h("optgroup", { label: sp }, sel);
    list.forEach((d) => h("option", { value: d.id, text: d.name }, og));
  });
  const g2 = h("div", { class: "ctl-group" }, controls);
  h("span", { class: "ctl-label", text: "Examples" }, g2);
  picks.forEach(([label, d]) => {
    const b = h("button", { class: "btn-sm", type: "button", text: label }, g2);
    b.addEventListener("click", () => { sel.value = d.id; show(d); });
  });

  const left = h("div", {}, body);
  const right = h("div", {}, body);
  const textEl = h("p", { class: "xw-text", tabindex: 0, "aria-label": "Spawning description" }, left);
  const result = h("p", { class: "xw-result" }, left);
  const meta = h("p", { class: "xw-meta" }, left);
  const legend = h("ul", { class: "legend xw-legend" }, left);
  [["key", "Stream name that pins down one watershed"], ["", "Other stream name found"], ["excl", "Excluded clause, ignored"]].forEach(([c, t]) => {
    const li = h("li", {}, legend);
    if (c === "excl") h("span", { class: "excl", text: "Abc" }, li);
    else h("mark", { class: c, text: "Abc" }, li);
    h("span", { text: t }, li);
  });

  // mini map of the 62 watersheds
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const polys = geo.wria.map((w) => {
    const rings = w.rings.map((enc) => {
      const pts = [];
      let x = 0, y = 0;
      for (let i = 0; i < enc.length; i += 2) {
        x += enc[i]; y += enc[i + 1];
        const px = (x / geo.q) * KX, py = y / geo.q;
        pts.push([px, py]);
        minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
      }
      return pts;
    });
    return { id: w.id, rings };
  });
  const VW = 400, sc = VW / (maxX - minX), VH = (maxY - minY) * sc;
  const svg = s("svg", { class: "xw-map", viewBox: `0 0 ${VW} ${VH.toFixed(0)}`, role: "img" }, right);
  const paths = {};
  polys.forEach((p) => {
    const d = p.rings.map((r) => "M" + r.map(([x, y]) => `${((x - minX) * sc).toFixed(1)},${((maxY - y) * sc).toFixed(1)}`).join("L") + "Z").join("");
    paths[p.id] = s("path", { class: "wria", d, "fill-rule": "evenodd" }, svg);
  });
  const mapNote = h("p", { class: "xw-meta" }, right);

  function show(d) {
    clear(textEl);
    for (const [t, k] of d.text) {
      if (k === "name" || k === "key") h("mark", { class: k === "key" ? "key" : "", text: t }, textEl);
      else if (k === "excl") h("span", { class: "excl", text: t }, textEl);
      else textEl.append(t);
    }
    const ids = new Map(d.wrias.map((w) => [w.id, w.w]));
    Object.entries(paths).forEach(([id, p]) => {
      const w = ids.get(Number(id));
      p.classList.toggle("hit", w != null);
      p.style.fillOpacity = w != null ? String(0.35 + 0.65 * w) : "";
    });
    if (d.wrias.length) {
      result.textContent = d.wrias
        .slice().sort((a, b) => b.w - a.w)
        .map((w) => `WRIA ${w.id} ${wriaName[w.id] || ""} (${Math.round(w.w * 100)}%)`).join(" · ");
      svg.setAttribute("aria-label", `Map: ${d.name} linked to ${d.wrias.length} watershed${d.wrias.length > 1 ? "s" : ""}.`);
      mapNote.textContent = "Shading: share of the matched streams' mapped length in each watershed.";
    } else {
      result.textContent = METHOD[d.method] || "Not linked";
      svg.setAttribute("aria-label", `Map: ${d.name} was not linked to a watershed.`);
      mapNote.textContent = d.candidates ? `Candidate watersheds: ${d.candidates}` : "";
    }
    meta.textContent = `${d.species} · ${METHOD[d.method] || d.method} · ${d.in_panel ? "In the analysis sample" : "Not in the analysis sample"}`;
  }
  sel.addEventListener("change", () => show(stocks.find((d) => d.id === sel.value)));
  const first = picks[0] ? picks[0][1] : stocks[0];
  sel.value = first.id;
  show(first);

  const counts = {};
  stocks.forEach((d) => (counts[d.method] = (counts[d.method] || 0) + 1));
  tableView(fig, "Stocks by linking outcome", ["Outcome", "Stocks shown here"],
    Object.entries(counts).map(([k, v]) => [METHOD[k] || k, String(v)]));
}
