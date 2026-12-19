// Figure 1: statewide map of corrected barriers over time, with a timeline of corrections per year.
import { load, h, s, clear, linear, niceTicks, cssVar, onWidth, tooltip, rel, tableView, segmented, fmtInt, dark } from "./lib.js";

const KX = Math.cos((47.3 * Math.PI) / 180); // equirectangular at Washington's latitude
const OWNERS = ["State", "County", "City", "Private", "Other"];

function decode(enc, q) {
  const out = new Float64Array(enc.length);
  let x = 0;
  let y = 0;
  for (let i = 0; i < enc.length; i += 2) {
    x += enc[i];
    y += enc[i + 1];
    out[i] = (x / q) * KX;
    out[i + 1] = y / q;
  }
  return out;
}

export default async function (fig) {
  const [geo, bars] = await Promise.all([load("geo.json"), load("barriers.json")]);
  const body = clear(fig.querySelector("[data-chart]"));
  const controls = fig.querySelector("[data-controls]");
  const q = geo.q;

  const rings = geo.wria.map((w) => w.rings.map((r) => decode(r, q)));
  const streams = geo.streams.map((e) => decode(e, q));
  const fx = bars.fixed.x.map((v) => (v / q) * KX);
  const fy = bars.fixed.y.map((v) => v / q);
  const fyear = bars.fixed.year;
  const fowner = bars.fixed.owner;
  const ox = bars.open.x.map((v) => (v / q) * KX);
  const oy = bars.open.y.map((v) => v / q);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const w of rings) for (const r of w) for (let i = 0; i < r.length; i += 2) {
    minX = Math.min(minX, r[i]); maxX = Math.max(maxX, r[i]);
    minY = Math.min(minY, r[i + 1]); maxY = Math.max(maxY, r[i + 1]);
  }
  const aspect = (maxY - minY) / (maxX - minX);
  const Y0 = 1955;
  const Y1 = Math.max(...fyear);
  let year = Y1;
  let owner = "All";
  let showOpen = true;
  let playing = 0;

  // ---- controls
  const play = h("button", { class: "btn-sm", type: "button", text: "▶ Play" }, h("div", { class: "ctl-group" }, controls));
  segmented(controls, "Owner", ["All", ...OWNERS].map((o) => ({ value: o, label: o })), owner, (v) => {
    owner = v;
    drawPoints();
    drawTimeline();
  });
  segmented(controls, "Remaining barriers", [{ value: true, label: "Show" }, { value: false, label: "Hide" }], true, (v) => {
    showOpen = v;
    renderStatic();
    drawPoints();
  });

  const readout = h("div", { class: "map-readout" }, body);
  const yearEl = h("span", { class: "map-year", "aria-hidden": "true" }, readout);
  const countEl = h("span", { class: "map-count", role: "status", "aria-live": "polite" }, readout);
  const legend = h("ul", { class: "legend" }, body);
  [["key-dot", "--s2", "Corrected barrier"], ["key-dot", "--mute-mark", "Barrier today"], ["key-line", "--s1", "Salmon or steelhead habitat"]].forEach(([k, v, t]) => {
    const li = h("li", {}, legend);
    h("span", { class: k, style: `background:var(${v})` }, li);
    h("span", { text: t }, li);
  });

  const wrap = h("div", { class: "map-wrap" }, body);
  const canvas = h("canvas", { role: "img", "aria-label": "Map of Washington showing corrected fish-passage barriers by year, on streams with salmon habitat." }, wrap);
  const tip = tooltip(wrap);
  const tl = s("svg", { class: "timeline", role: "slider", tabindex: 0, "aria-label": "Year", "aria-valuemin": Y0, "aria-valuemax": Y1 }, body);

  const base = document.createElement("canvas");
  let W = 0, H = 0, TW = 0, dpr = 1, sx, sy, scale;

  function project() {
    const pad = 4;
    scale = (W - pad * 2) / (maxX - minX);
    sx = (x) => pad + (x - minX) * scale;
    sy = (y) => pad + (maxY - y) * scale;
  }

  function renderStatic() {
    base.width = canvas.width;
    base.height = canvas.height;
    const c = base.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = cssVar(fig, "--chart-bg");
    c.fillRect(0, 0, W, H);
    c.lineJoin = "round";
    c.fillStyle = cssVar(fig, "--surface-2");
    c.strokeStyle = cssVar(fig, "--axis");
    c.lineWidth = 0.6;
    for (const w of rings) {
      c.beginPath();
      for (const r of w) {
        c.moveTo(sx(r[0]), sy(r[1]));
        for (let i = 2; i < r.length; i += 2) c.lineTo(sx(r[i]), sy(r[i + 1]));
        c.closePath();
      }
      c.fill("evenodd");
      c.stroke();
    }
    c.strokeStyle = cssVar(fig, "--s1");
    c.globalAlpha = 0.6;
    c.lineWidth = W > 700 ? 0.8 : 0.6;
    c.beginPath();
    for (const r of streams) {
      c.moveTo(sx(r[0]), sy(r[1]));
      for (let i = 2; i < r.length; i += 2) c.lineTo(sx(r[i]), sy(r[i + 1]));
    }
    c.stroke();
    c.globalAlpha = 1;
    if (showOpen) {
      c.fillStyle = cssVar(fig, "--ink-3");
      c.globalAlpha = 0.5;
      const r = W > 700 ? 1.6 : 1.2;
      for (let i = 0; i < ox.length; i++) c.fillRect(sx(ox[i]) - r / 2, sy(oy[i]) - r / 2, r, r);
      c.globalAlpha = 1;
    }
  }

  const visible = (i) => fyear[i] <= year && (owner === "All" || fowner[i] === owner);

  function drawPoints() {
    const c = canvas.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(base, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const orange = cssVar(fig, "--s2");
    const ring = cssVar(fig, "--chart-bg");
    const r = W > 700 ? 1.7 : 1.3;
    c.fillStyle = orange;
    let n = 0;
    for (let i = 0; i < fx.length; i++) {
      if (!visible(i) || fyear[i] === year) continue;
      c.beginPath();
      c.arc(sx(fx[i]), sy(fy[i]), r, 0, 6.2832);
      c.fill();
      n++;
    }
    // this year's corrections: larger, with a surface ring
    c.lineWidth = 2;
    c.strokeStyle = ring;
    for (let i = 0; i < fx.length; i++) {
      if (!visible(i) || fyear[i] !== year) continue;
      c.beginPath();
      c.arc(sx(fx[i]), sy(fy[i]), r + 1.6, 0, 6.2832);
      c.stroke();
      c.fill();
      n++;
    }
    yearEl.textContent = String(year);
    const who = owner === "All" ? "" : ` ${owner.toLowerCase()}-owned`;
    countEl.textContent = `${fmtInt(n)}${who} barriers corrected from ${Y0} through ${year}`;
    tl.setAttribute("aria-valuenow", year);
    tl.setAttribute("aria-valuetext", `${year}: ${fmtInt(n)} corrected`);
  }

  // ---- timeline: corrections per year, doubles as the year slider
  let tx, tH = 64;
  function counts() {
    const c = new Map();
    for (let i = 0; i < fyear.length; i++) {
      if (owner !== "All" && fowner[i] !== owner) continue;
      c.set(fyear[i], (c.get(fyear[i]) || 0) + 1);
    }
    return c;
  }
  function drawTimeline() {
    clear(tl);
    const W = TW;
    const m = { l: 34, r: 8, t: 24, b: 20 };
    tl.setAttribute("viewBox", `0 0 ${W} ${tH + m.t + m.b}`);
    const c = counts();
    const maxC = Math.max(1, ...c.values());
    tx = linear([Y0 - 0.5, Y1 + 0.5], [m.l, W - m.r]);
    const ty = linear([0, maxC], [m.t + tH, m.t]);
    const bw = Math.max(1, Math.min(10, (W - m.l - m.r) / (Y1 - Y0 + 1) - 2));
    const g = s("g", {}, tl);
    const ticks = niceTicks(0, maxC, 2);
    const grid = s("g", { class: "grid" }, g);
    const ax = s("g", { class: "ax" }, g);
    ticks.forEach((t) => {
      s("line", { x1: m.l, x2: W - m.r, y1: ty(t), y2: ty(t) }, grid);
      s("text", { x: m.l - 6, y: ty(t) + 4, "text-anchor": "end", text: fmtInt(t) }, ax);
    });
    for (let y = Y0; y <= Y1; y++) {
      const v = c.get(y) || 0;
      if (!v) continue;
      const top = ty(v);
      const x = tx(y) - bw / 2;
      const hgt = ty(0) - top;
      const rr = Math.min(2, bw / 2, hgt);
      s("path", { class: "bar" + (y <= year ? " on" : ""), d: `M${x},${ty(0)}V${top + rr}Q${x},${top} ${x + rr},${top}H${x + bw - rr}Q${x + bw},${top} ${x + bw},${top + rr}V${ty(0)}Z` }, g);
    }
    s("line", { class: "baseline", x1: m.l, x2: W - m.r, y1: ty(0), y2: ty(0) }, g);
    const step = W < 520 ? 20 : 10;
    for (let y = Math.ceil(Y0 / step) * step; y <= Y1; y += step) s("text", { x: tx(y), y: m.t + tH + 15, "text-anchor": "middle", text: y }, ax);
    if (Y1 % step > 4) s("text", { x: tx(Y1), y: m.t + tH + 15, "text-anchor": "middle", text: Y1 }, ax);
    s("line", { x1: tx(year), x2: tx(year), y1: m.t - 4, y2: ty(0), stroke: "currentColor", "stroke-width": 1.5, style: "color:var(--ink)" }, g);
    s("circle", { class: "handle", cx: tx(year), cy: m.t - 4, r: 5 }, g);
    s("text", { class: "ax-title", x: m.l, y: 11, text: "Corrections per year" }, g);
  }

  function setYear(y) {
    y = Math.max(Y0, Math.min(Y1, Math.round(y)));
    if (y === year) return;
    year = y;
    drawPoints();
    drawTimeline();
  }

  function pointerYear(ev) {
    const [px] = rel(ev, tl);
    const scaleK = TW / tl.getBoundingClientRect().width;
    setYear(tx.invert(px * scaleK));
  }
  tl.addEventListener("pointerdown", (ev) => {
    stop();
    tl.setPointerCapture(ev.pointerId);
    pointerYear(ev);
    const move = (e) => pointerYear(e);
    const up = () => {
      tl.removeEventListener("pointermove", move);
      tl.removeEventListener("pointerup", up);
    };
    tl.addEventListener("pointermove", move);
    tl.addEventListener("pointerup", up);
  });
  tl.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (k) { stop(); setYear(year + k); e.preventDefault(); }
    if (e.key === "Home") { stop(); setYear(Y0); e.preventDefault(); }
    if (e.key === "End") { stop(); setYear(Y1); e.preventDefault(); }
  });

  function stop() {
    clearInterval(playing);
    playing = 0;
    play.textContent = "▶ Play";
  }
  play.addEventListener("click", () => {
    if (playing) return stop();
    if (year >= Y1) setYear(1980);
    play.textContent = "❚❚ Pause";
    playing = setInterval(() => {
      if (year >= Y1) return stop();
      setYear(year + 1);
    }, 260);
  });

  // ---- hover: nearest visible correction
  canvas.addEventListener("pointermove", (ev) => {
    const [px, py] = rel(ev, canvas);
    let best = -1, bd = 100;
    for (let i = 0; i < fx.length; i++) {
      if (!visible(i)) continue;
      const d = (sx(fx[i]) - px) ** 2 + (sy(fy[i]) - py) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return tip.hide();
    tip.show([{ strong: `Corrected ${fyear[best]}` }, { text: `${fowner[best]} owner`, muted: true }], px, py);
  });
  canvas.addEventListener("pointerleave", () => tip.hide());

  onWidth(body, (w) => {
    W = Math.min(w, Math.round(Math.min(600, window.innerHeight * 0.72) / aspect));
    H = Math.round(W * aspect) + 8;
    canvas.style.width = W + "px";
    canvas.style.margin = "0 auto";
    TW = w;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.height = H + "px";
    project();
    renderStatic();
    drawPoints();
    drawTimeline();
  });
  dark.addEventListener("change", () => { renderStatic(); drawPoints(); });

  // ---- table view: corrections per year by owner
  const byYear = new Map();
  fyear.forEach((y, i) => {
    if (!byYear.has(y)) byYear.set(y, Object.fromEntries(OWNERS.map((o) => [o, 0])));
    byYear.get(y)[fowner[i]]++;
  });
  const rows = [...byYear.keys()].sort().map((y) => {
    const r = byYear.get(y);
    const tot = OWNERS.reduce((a, o) => a + r[o], 0);
    return [String(y), ...OWNERS.map((o) => fmtInt(r[o])), fmtInt(tot)];
  });
  tableView(fig, "Corrected barriers per year by owner", ["Year", ...OWNERS, "Total"], rows);
}
