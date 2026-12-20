// Builds each figure when it first comes near the viewport.
const figures = {
  "fig-map": () => import("./map.js"),
  "fig-toy": () => import("./toy.js"),
  "fig-strand": () => import("./strand.js"),
  "fig-elwha": () => import("./elwha.js"),
  "fig-crosswalk": () => import("./crosswalk.js"),
  "fig-event": () => import("./event.js"),
  "fig-ri": () => import("./ri.js"),
  "fig-power": () => import("./power.js"),
  "fig-robust": () => import("./robust.js"),
  "fig-threshold": () => import("./threshold.js"),
};

async function build(fig) {
  const body = fig.querySelector("[data-chart]");
  try {
    const mod = await figures[fig.id]();
    await mod.default(fig);
  } catch (err) {
    console.error(fig.id, err);
    body.textContent = "This figure couldn't load. The data behind it is in the GitHub repository.";
  }
}

const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      build(e.target);
    }
  },
  { rootMargin: "400px 0px" }
);

for (const id of Object.keys(figures)) {
  const fig = document.getElementById(id);
  if (fig) io.observe(fig);
}
