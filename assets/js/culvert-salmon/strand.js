// Figure 3: corrected sites by the worst barrier still downstream (tall segmented bar).
import { load, h, clear, tooltip, rel, tableView, fmtInt } from "./lib.js";

export default async function (fig) {
  const { stranding: st } = await load("results.json");
  const body = clear(fig.querySelector("[data-chart]"));
  const n = st.corrected_placed_with_habitat_upstream;
  const parts = [
    { name: "Fully open to the sea", share: st.path_fully_open, color: "var(--s1)", dark: false },
    { name: "Partial barrier downstream", share: st.path_partly_open, color: "var(--seq-250)", dark: true },
    { name: "Blocked downstream", share: st.path_blocked, color: "var(--neutral)", dark: true, extra: "on-neutral" },
  ];
  const legend = h("ul", { class: "legend" }, body);
  parts.forEach((p) => {
    const li = h("li", {}, legend);
    h("span", { class: "key-sq", style: `background:${p.color}` }, li);
    h("span", { text: p.name }, li);
  });
  const bar = h("div", { class: "seg-bar", role: "list", "aria-label": `${fmtInt(n)} corrected sites with salmon habitat upstream` }, body);
  const tip = tooltip(body);
  parts.forEach((p) => {
    const label = `${Math.round(p.share * 100)}%`;
    const seg = h("div", {
      class: [p.dark ? "dark-text" : "", p.extra || ""].join(" ").trim(),
      role: "listitem",
      tabindex: 0,
      style: `flex:${p.share} 1 0;background:${p.color}`,
      "aria-label": `${p.name}: ${label}, about ${fmtInt(p.share * n)} sites`,
      text: label,
    }, bar);
    const show = (x, y) => tip.show([{ strong: label }, { text: p.name, key: p.color, keyClass: "key-sq" }, { text: `about ${fmtInt(p.share * n)} of ${fmtInt(n)} sites`, muted: true }], x, y);
    seg.addEventListener("pointermove", (e) => show(...rel(e, body)));
    seg.addEventListener("pointerleave", () => tip.hide());
    seg.addEventListener("focus", () => show(seg.offsetLeft + seg.offsetWidth / 2, seg.offsetTop));
    seg.addEventListener("blur", () => tip.hide());
  });
  tableView(fig, "Corrected sites by downstream path", ["Path to the sea", "Share", "Sites (approx.)"],
    parts.map((p) => [p.name, `${(p.share * 100).toFixed(1)}%`, fmtInt(p.share * n)]));
}
