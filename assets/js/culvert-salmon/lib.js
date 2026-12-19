// Small shared helpers for the case-study charts. No dependencies.

const NS = "http://www.w3.org/2000/svg";
const DATA = new URL("../../data/culvert-salmon/", import.meta.url);
const cache = new Map();

export const MINUS = "\u2212";
export const dark = matchMedia("(prefers-color-scheme: dark)");

export function load(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(new URL(name, DATA)).then((r) => {
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
        return r.json();
      })
    );
  }
  return cache.get(name);
}

/** SVG element with attributes; text via the special key `text` (always textContent). */
export function s(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  if (parent) parent.appendChild(n);
  return n;
}

/** HTML element; same conventions as s(). */
export function h(tag, attrs = {}, parent) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "text") n.textContent = v;
    else if (k === "class") n.className = v;
    else n.setAttribute(k, v);
  }
  if (parent) parent.appendChild(n);
  return n;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function linear([d0, d1], [r0, r1]) {
  const f = (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  f.invert = (p) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
  f.domain = [d0, d1];
  return f;
}

export function niceTicks(min, max, count = 5) {
  const span = max - min;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => span / m <= count) || 10 * mag;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

// Effects are estimated in log points; readers see percent change.
export const pct = (lp) => 100 * (Math.exp(lp) - 1);
export const lpOf = (p) => Math.log(1 + p / 100);

export function fmtPct(lp, sign = true) {
  const v = Math.round(pct(lp));
  if (v < 0) return MINUS + Math.abs(v) + "%";
  return (sign && v > 0 ? "+" : "") + v + "%";
}

export function fmtTickPct(p) {
  if (p === 0) return "0%";
  return (p < 0 ? MINUS : "+") + Math.abs(p) + "%";
}

export const fmtInt = (n) => Math.round(n).toLocaleString("en-US");

/** Percent ticks that fall inside a log-point domain. */
export function pctTicks([lo, hi]) {
  const cands = [-90, -75, -50, -25, 0, 25, 50, 100, 200, 400, 900];
  const inside = cands.filter((p) => {
    const v = lpOf(p);
    return v >= lo - 1e-9 && v <= hi + 1e-9;
  });
  if (inside.length > 7) return inside.filter((p) => ![-25, 25].includes(p));
  return inside;
}

export function cssVar(node, name) {
  return getComputedStyle(node).getPropertyValue(name).trim();
}

/** Calls cb(width) now and whenever the element's width changes. */
export function onWidth(node, cb) {
  let last = 0;
  let raf = 0;
  const run = () => {
    const w = Math.round(node.clientWidth);
    if (w && w !== last) {
      last = w;
      cb(w);
    }
  };
  new ResizeObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(run);
  }).observe(node);
  run();
}

/** One tooltip per chart body. Content is built with textContent only. */
export function tooltip(host) {
  const tip = h("div", { class: "viz-tip", role: "presentation" }, host);
  return {
    el: tip,
    show(rows, x, y) {
      clear(tip);
      for (const r of rows) {
        if (r.strong) h("strong", { text: r.strong }, tip);
        else {
          const row = h("div", { class: "tip-row" }, tip);
          if (r.key) h("span", { class: r.keyClass || "key-dot", style: `background:${r.key}` }, row);
          h("span", { class: r.muted ? "tip-label" : "", text: r.text }, row);
        }
      }
      tip.classList.add("on");
      const hw = host.clientWidth;
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      let left = x + 14;
      if (left + tw > hw) left = Math.max(0, x - tw - 14);
      let top = y - th - 10;
      if (top < 0) top = y + 16;
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    },
    hide() {
      tip.classList.remove("on");
    },
  };
}

/** Pointer position relative to a host element. */
export function rel(ev, host) {
  const r = host.getBoundingClientRect();
  return [ev.clientX - r.left, ev.clientY - r.top];
}

/** A "Show data" disclosure with a plain table, appended after the chart body. */
export function tableView(fig, caption, headers, rows) {
  let d = fig.querySelector(".table-view");
  if (d) d.remove();
  d = h("details", { class: "table-view" });
  h("summary", { text: "Show the data as a table" }, d);
  const wrap = h("div", { class: "table-scroll" }, d);
  const t = h("table", {}, wrap);
  h("caption", { class: "visually-hidden", text: caption }, t);
  const tr = h("tr", {}, h("thead", {}, t));
  headers.forEach((x) => h("th", { scope: "col", text: x }, tr));
  const tb = h("tbody", {}, t);
  rows.forEach((r) => {
    const row = h("tr", {}, tb);
    r.forEach((c, i) => h(i === 0 ? "th" : "td", i === 0 ? { scope: "row", text: c } : { text: c }, row));
  });
  fig.querySelector("figcaption").before(d);
}

/** Segmented control. options: [{value, label}]. Returns {set(value)}. */
export function segmented(parent, label, options, value, onChange) {
  const g = h("div", { class: "ctl-group" }, parent);
  const id = "l" + Math.random().toString(36).slice(2, 8);
  if (label) h("span", { class: "ctl-label", id, text: label }, g);
  const seg = h("div", { class: "seg", role: "group", "aria-labelledby": label ? id : null }, g);
  const buttons = options.map((o) => {
    const b = h("button", { type: "button", text: o.label, "aria-pressed": String(o.value === value) }, seg);
    b.addEventListener("click", () => {
      set(o.value);
      onChange(o.value);
    });
    return [o.value, b];
  });
  function set(v) {
    buttons.forEach(([val, b]) => b.setAttribute("aria-pressed", String(val === v)));
  }
  return { set };
}

/** Horizontal axis of percent labels on a log-point scale. */
export function pctAxisX(g, x, y, ticks, height) {
  const grid = s("g", { class: "grid" }, g);
  const ax = s("g", { class: "ax" }, g);
  for (const p of ticks) {
    const xv = x(lpOf(p));
    s("line", { x1: xv, x2: xv, y1: 0, y2: height }, grid);
    s("text", { x: xv, y: y, "text-anchor": "middle", text: fmtTickPct(p) }, ax);
  }
}

/** Vertical axis of percent labels on a log-point scale. */
export function pctAxisY(g, y, ticks, x0, x1, labelX = x0 - 8) {
  const grid = s("g", { class: "grid" }, g);
  const ax = s("g", { class: "ax" }, g);
  for (const p of ticks) {
    const yv = y(lpOf(p));
    s("line", { x1: x0, x2: x1, y1: yv, y2: yv }, grid);
    s("text", { x: labelX, y: yv + 4, "text-anchor": "end", text: fmtTickPct(p) }, ax);
  }
}

export const icons = {
  pass: "M3 8.5l3.2 3.2L13 5",
  fail: "M4 4l8 8M12 4l-8 8",
};

export function badge(parent, ok, text) {
  const b = h("span", { class: "badge " + (ok ? "pass" : "fail") }, parent);
  const svg = s("svg", { class: "ic", viewBox: "0 0 16 16", "aria-hidden": "true" }, b);
  s("path", { d: ok ? icons.pass : icons.fail, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round" }, svg);
  h("span", { text }, b);
  return b;
}
