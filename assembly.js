import { buildCircuit, footprints } from "./circuit.js";
import { createTester } from "./continuity.js";

const lightColors = {
  led: "#ff5454",
  whiteLed: "#ffffff",
  yellowLed: "#ffda42",
  limeLed: "#a1ff47",
};

// This preview never writes to the student's board.
export function animateStartup(host, data) {
  const preview = buildCircuit(
    "light",
    true,
    ["whiteLed", "led", "yellowLed", "limeLed", "whiteLed"],
    false,
  );
  const { routes } = createTester(data.pins)(preview, true);
  return animateAssembly(host, data, preview, routes, "Now Loading");
}

// Project the selected board's real pad coordinates and the tester's closed paths.
export async function animateAssembly(
  host,
  data,
  board,
  routes,
  label = "設計作成中",
) {
  const slots = footprints(data);
  const dot = ([x, y], r) => `<circle cx="${x}" cy="${-y}" r="${r}"/>`;
  const traces = routes
    .map((route, i) => {
      const d = route.map(([x, y]) => x + "," + -y).join(" ");
      return `<polyline points="${d}" pathLength="100" style="--start:${i * 55}ms"/>`;
    })
    .join("");
  const devices = Object.entries(board)
    .map(([slot, type]) => {
      if (slot === "CELL") return "";
      const pins = slots[slot];
      const [x, y] = pins.reduce(
        ([a, b], [u, v]) => [a + u / pins.length, b - v / pins.length],
        [0, 0],
      );
      let symbol;
      if (lightColors[type])
        symbol = `<circle r="2.65"/><circle r="1.8" fill="${lightColors[type]}" stroke="none"/>`;
      else if (type === "lead")
        symbol = slot.startsWith("JP")
          ? '<path stroke="white" stroke-width="1" d="M0 -2.5v5"/>'
          : '<path stroke="white" stroke-width="1" d="M0 -5q0 4-4 4M0 5q0-4-4-4"/>';
      else if (type === "holder")
        symbol =
          '<circle r="11.3"/><circle r="9.6"/><path d="M-2 0h4M0 -2v4"/>';
      else if (type === "piezo")
        symbol = '<circle r="6.2"/><circle r="4.8"/><circle r="1"/>';
      else if (type === "trimmer")
        symbol =
          '<rect x="-3.2" y="-3.2" width="6.4" height="6.4" rx=".6"/><circle r="2"/><path d="M-1 1l2-2"/>';
      else if (type === "music" || type === "transistor")
        symbol = '<path d="M-2.6 1.4V0a2.6 2.6 0 0 1 5.2 0v1.4z"/>';
      else if (slot.startsWith("SENSOR"))
        symbol = '<circle r="2.6"/><path d="M-2 0h1l.6-1.5.8 3L1 0h1"/>';
      else {
        const horizontal = Math.abs(pins[0][0] - pins.at(-1)[0]) > 2;
        symbol = `<rect x="-1" y="-2.5" width="2" height="5" rx=".5" transform="rotate(${horizontal ? 90 : 0})"/>`;
      }
      return `<g transform="translate(${x} ${y})"><g class="device" style="--place:${Math.round(320 + (x + 48) * 12)}ms">${symbol}</g></g>`;
    })
    .join("");
  const art = host.querySelector(".assembly-art");
  art.innerHTML = `
 <svg viewBox="-55 -32 110 64" aria-hidden="true">
 <defs><pattern id="microgrid" width="3" height="3" patternUnits="userSpaceOnUse"><circle r=".13" cx="1" cy="1" fill="#459bea"/></pattern>
 <linearGradient id="panel-tint" x2="1" y2="1"><stop stop-color="#11498e"/><stop offset="1" stop-color="#081f4e"/></linearGradient></defs>
 <path class="brackets" d="M-53 -24v-5h5M48 -29h5v5M53 24v5h-5M-48 29h-5v-5"/>
 <rect x="-48.25" y="-25" width="96.5" height="50" rx="1" fill="url(#panel-tint)" stroke="#86d8ff"/>
 <rect x="-48.25" y="-25" width="96.5" height="50" fill="url(#microgrid)" stroke="none"/>
 <g stroke="#488acc" fill="#0c295a">${data.mounts.map((p) => dot(p, 1.45)).join("")}${Object.values(
   data.pins,
 )
   .flat()
   .map((p) => dot(p, 0.54))
   .join("")}</g>
 <g class="assembly-traces">${traces}</g>
 <g fill="#093677" stroke="#adf5ff">${devices}</g>
 <path class="beam" d="M-49 -27v54" />
 </svg>
 <strong>${label}</strong><div class="build-meter"></div>`;
  host.hidden = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  await new Promise((resolve) => setTimeout(resolve, reduced ? 300 : 2100));
}
