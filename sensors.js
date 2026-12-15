// The controls share the board's projection, including zoom and camera changes.
export function sensorControls(host, canvas, project, setStimulus) {
  const magnet = document.createElement("button");
  magnet.id = "magnet";
  magnet.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true">
  <path d="M13 52V26a17 17 0 0 1 34 0v26" stroke="#fff" stroke-width="18"/>
  <path d="M13 51V26a17 17 0 0 1 17-17" stroke="#e34052"/>
  <path d="M30 9a17 17 0 0 1 17 17v25" stroke="#1767da"/>
  <path d="M13 45v7m34-7v7" stroke="#bccde1"/>
  <path d="M10 38V26a20 20 0 0 1 40 0v12" stroke="#ffffff55" stroke-width="2"/>
 </svg>`;
  const contact = document.createElement("button");
  contact.id = "contact";
  contact.setAttribute("aria-label", "リード線の接触を切り替え");
  magnet.hidden = contact.hidden = true;
  host.append(magnet, contact);
  let sensor, active, anchor, drag, tilt;
  const position = (el, x, y) => {
    el.style.left = x + "px";
    el.style.top = y + "px";
  };
  function align() {
    if (!anchor) return;
    const [x, y] = project(anchor);
    if (sensor === "lead") position(contact, x, y);
    if (sensor === "reed" && !drag) {
      const dx = x > host.clientWidth / 2 ? -1 : 1;
      position(
        magnet,
        active ? x : x + dx * Math.min(140, host.clientWidth * 0.32),
        Math.max(32, y - (active ? 32 : 74)),
      );
    }
  }
  function update(type, pressed, pins) {
    sensor = type;
    active = pressed;
    magnet.hidden = type !== "reed";
    contact.hidden = type !== "lead";
    if (magnet.hidden) drag = null;
    if (type !== "tilt") tilt = null;
    host.classList.toggle("dark", type === "light" && !active);
    host.classList.toggle("tilting", type === "tilt");
    magnet.setAttribute(
      "aria-label",
      active ? "磁石を遠ざける" : "磁石を近くに移動",
    );
    magnet.setAttribute("aria-pressed", active);
    contact.setAttribute("aria-pressed", active);
    anchor = null;
    if (type === "lead" || type === "reed") {
      const [[x, y], [u, v]] = pins;
      anchor = [
        (x + u) / 2 - (type === "lead" ? 5.5 : 0),
        (y + v) / 2,
        type === "lead" ? 6 : 5.4,
      ];
      align();
    }
  }
  contact.onclick = () => setStimulus(!active);
  magnet.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    magnet.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: magnet.offsetLeft,
      top: magnet.offsetTop,
      moved: false,
    };
  };
  magnet.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    magnet.classList.add("moving");
    const x = Math.max(23, Math.min(host.clientWidth - 23, drag.left + dx));
    const y = Math.max(23, Math.min(host.clientHeight - 23, drag.top + dy));
    position(magnet, x, y);
    const [tx, ty] = project(anchor);
    const near = Math.hypot(x - tx, y + 14 - ty) < (active ? 64 : 50);
    if (near !== active) setStimulus(near);
  };
  magnet.onlostpointercapture = () => {
    const tap = drag && !drag.moved;
    magnet.classList.remove("moving");
    drag = null;
    if (tap) setStimulus(!active);
    align();
  };
  magnet.onpointercancel = () => {
    drag = null;
    align();
  };
  magnet.onclick = (e) => {
    if (!e.detail) setStimulus(!active);
  };
  // While testing a tilt switch the board itself acts as the handle.
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (sensor !== "tilt" || !e.isPrimary || e.button !== 0) return;
      e.stopImmediatePropagation();
      canvas.setPointerCapture(e.pointerId);
      tilt = { id: e.pointerId, x: e.clientX, y: e.clientY, start: active };
    },
    true,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== tilt?.id) return;
      const moved = Math.hypot(e.clientX - tilt.x, e.clientY - tilt.y) > 32;
      if (active !== (moved !== tilt.start)) setStimulus(!active);
    },
    true,
  );
  canvas.addEventListener("lostpointercapture", () => {
    tilt = null;
  });
  return { align, update };
}
