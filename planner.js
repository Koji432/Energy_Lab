import { buildCircuit, sensors, names, ledLimit } from "./circuit.js";

const colors = {
  whiteLed: "#ffffff",
  led: "#f14242",
  yellowLed: "#ffd128",
  limeLed: "#83db2c",
};
const modes = {
  light: ["点灯する", "消灯する"],
  sound: ["音が鳴る", "音が止まる"],
  both: ["点灯して鳴る", "消灯して止まる"],
};

export function createPlanner(panel, icon, apply) {
  const byId = (id) => panel.querySelector("#" + id);
  const choices = (items, render) =>
    Object.entries(items)
      .map(
        ([id, item]) =>
          `<button data-value="${id}">${render(item, id)}</button>`,
      )
      .join("");
  panel.innerHTML = `
 <div class="plan-body">
 <div class="plan-title">センサ</div>
 <div class="plan-options" id="sensor-choices">${choices(sensors, ([name], id) => `<img alt="" draggable="false" src="./assets/${id}.png?v=9"/>${name}`)}</div>
 <div class="plan-title">負荷</div>
 <div class="load-line">
  <div class="plan-options" id="load-choices">${choices({ light: "光", sound: "音", both: "光と音" }, (name, id) => (id !== "sound" ? icon("bulb") : "") + (id !== "light" ? icon("music") : "") + name)}</div>
  <div id="quantity">
    <button id="fewer" aria-label="LEDを減らす">−</button>
    <output id="amount"></output>
    <button id="more" aria-label="LEDを増やす">＋</button>
  </div>
 </div>
 <div id="led-editor">
  <div id="leds" role="group" aria-label="LEDの位置。2つをタップ、またはスライドで入れ替え"></div>
  <div class="plan-options" id="color-choices">${choices(colors, (value, id) => `<span title="${names[id]}" style="--led:${value}"></span>`)}<span id="color-label"></span></div>
 </div>
 <div class="wire-header">
  <strong>制御</strong>
  <button id="unlink">${icon("undo")}線を消す</button>
  <strong>負荷の動作</strong>
 </div>
 <div id="wiring">
  <svg id="links" aria-hidden="true">
    <path id="connection" class="on-wire"/>
    <path class="hit-wire"/>
    <circle id="spark" r="3" visibility="hidden"><animateMotion dur="1.2s" repeatCount="indefinite"><mpath href="#connection"/></animateMotion></circle>
  </svg>
  ${["left", "right"].map((side) => [0, 1].map((row) => `<button class="terminal ${side}" data-side="${side}" data-row="${row}"><span></span><i></i></button>`).join("")).join("")}
 </div>
 </div>
 <div class="plan-foot">
  <div role="status" id="rule"></div>
  <button class="primary" id="apply-plan">My基板に反映 ${icon("arrow")}</button>
 </div>`;
  let sensor = "light",
    mode = "light",
    focus = 0,
    count = 1;
  // Keep the exact two endpoints the student chose, including OFF actions.
  let link = null,
    pending = null,
    drag = null;
  const ledColors = ["whiteLed"];
  const area = byId("wiring"),
    path = byId("connection"),
    ends = [...area.querySelectorAll(".terminal")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const limit = () => ledLimit(mode === "both");
  const amount = () => Math.min(count, limit());
  const selected = (group, value) => {
    for (const b of byId(group).querySelectorAll("button"))
      b.setAttribute("aria-pressed", b.dataset.value === value);
  };
  // Slot numbers stay fixed. Only the colors change hands.
  const list = byId("leds");
  let swapFrom = null,
    slide = null;
  function stopSlide() {
    if (!slide) return;
    slide.source.firstElementChild.style.removeProperty("transform");
    slide.source.classList.remove("moving");
    slide.target?.classList.remove("destination");
    slide = null;
  }
  function clearSwap() {
    stopSlide();
    swapFrom = null;
    list.classList.remove("swapping");
  }
  function exchange(from, to, dragged = false) {
    clearSwap();
    [ledColors[from], ledColors[to]] = [ledColors[to], ledColors[from]];
    focus = to;
    renderLEDs();
    if (motion.matches || from === to) return;
    const a = list.children[from],
      b = list.children[to];
    const dx = b.getBoundingClientRect().left - a.getBoundingClientRect().left;
    function fly(button, distance, height) {
      button.firstElementChild.animate(
        [
          { transform: `translateX(${distance}px)` },
          { transform: `translate(${distance / 2}px,${height}px) scale(1.2)` },
          { transform: "none" },
        ],
        { duration: 270, easing: "cubic-bezier(.2,.75,.35,1)" },
      );
    }
    fly(a, dx, 9);
    if (!dragged) fly(b, -dx, -9);
  }
  function tapLED(i) {
    if (swapFrom !== null) return exchange(swapFrom, i);
    focus = i;
    if (amount() > 1) {
      swapFrom = i;
      list.classList.add("swapping");
    }
    renderLEDs();
  }
  function slideLED(e) {
    if (slide?.id !== e.pointerId || amount() < 2) return;
    const dx = e.clientX - slide.x,
      dy = e.clientY - slide.y;
    if (!slide.moved && Math.hypot(dx, dy) < 6) return;
    slide.moved = true;
    const source = slide.source;
    source.classList.add("moving");
    const lift = e.pointerType === "touch" ? 32 : 21;
    source.firstElementChild.style.transform = `translate(${dx}px, ${dy - lift}px) scale(1.4)`;
    slide.target?.classList.remove("destination");
    slide.target = [...list.children].find((button) => {
      const r = button.getBoundingClientRect();
      return (
        e.clientX >= r.left - 4 &&
        e.clientX <= r.right + 4 &&
        e.clientY >= r.top - 12 &&
        e.clientY <= r.bottom + 12
      );
    });
    if (slide.target !== source) slide.target?.classList.add("destination");
  }
  list.onpointerdown = (e) => {
    const source = e.target.closest("button");
    if (!source || !e.isPrimary || e.button !== 0 || slide) return;
    source.firstElementChild
      .getAnimations()
      .forEach((animation) => animation.cancel());
    source.setPointerCapture(e.pointerId);
    slide = { source, id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  list.onpointermove = slideLED;
  list.onpointerup = (e) => {
    if (slide?.id !== e.pointerId) return;
    slideLED(e);
    const { source, moved, target } = slide;
    stopSlide();
    if (!moved) tapLED(+source.dataset.index);
    else if (target)
      exchange(+source.dataset.index, +target.dataset.index, true);
    else clearSwap();
  };
  list.onpointercancel = list.onlostpointercapture = (e) => {
    if (slide?.id === e.pointerId) clearSwap();
  };
  list.onclick = (e) => {
    const button = e.target.closest("button");
    if (button && e.detail === 0) tapLED(+button.dataset.index);
  };
  panel.addEventListener(
    "click",
    (e) => {
      if (!list.contains(e.target)) clearSwap();
    },
    true,
  );
  function renderLEDs() {
    const hidden = mode === "sound";
    byId("quantity").hidden = byId("led-editor").hidden = hidden;
    if (hidden) return;
    focus = Math.min(focus, amount() - 1);
    byId("amount").textContent = "LED " + amount() + " / " + limit();
    byId("fewer").disabled = amount() === 1;
    byId("more").disabled = amount() >= limit();
    selected("color-choices", ledColors[focus]);
    byId("color-label").textContent = names[ledColors[focus]];
    while (list.children.length > amount()) list.lastChild.remove();
    for (let i = 0; i < amount(); i++) {
      const b = list.children[i] || document.createElement("button");
      if (!b.parentNode) {
        b.innerHTML = "<i></i>" + (i + 1);
        b.dataset.index = i;
        b.title = "2つのLEDをタップ、またはスライドで入れ替え";
        list.append(b);
      }
      b.setAttribute(
        "aria-label",
        "LED " + (i + 1) + " " + names[ledColors[i]],
      );
      b.setAttribute("aria-pressed", i === focus);
      b.style.setProperty("--led", colors[ledColors[i]]);
    }
  }
  for (const change of [-1, 1]) {
    byId(change === 1 ? "more" : "fewer").onclick = () => {
      const n = amount() + change;
      if (n < 1 || n > limit()) return;
      if (change > 0) ledColors[n - 1] = ledColors[focus];
      count = n;
      focus = n - 1;
      render();
    };
  }
  function render() {
    selected("sensor-choices", sensor);
    selected("load-choices", mode);
    renderLEDs();
    for (const end of ends) {
      const row = Number(end.dataset.row);
      end.firstElementChild.textContent =
        end.dataset.side === "left"
          ? sensors[sensor][row + 1]
          : modes[mode][row];
      end.setAttribute("aria-pressed", pending === end);
      end.classList.toggle("connected", !!link?.includes(end));
      end.classList.toggle(
        "targetable",
        !!pending && pending.dataset.side !== end.dataset.side,
      );
    }
    byId("rule").textContent = pending
      ? "反対側の端子を選択"
      : link
        ? link[0].textContent + "と、" + link[1].textContent
        : "端子をドラッグ、または順にタップ";
    byId("apply-plan").disabled = !link || !!pending;
    byId("unlink").disabled = !link && !pending;
    draw();
  }
  function point(end) {
    const r = end.querySelector("i").getBoundingClientRect(),
      frame = area.getBoundingClientRect();
    return [
      r.x + r.width / 2 - frame.x - area.clientLeft,
      r.y + r.height / 2 - frame.y - area.clientTop,
    ];
  }
  function draw() {
    if (panel.hidden) return;
    const moving = drag?.moved;
    const complete = !!link && !moving;
    byId("spark").setAttribute(
      "visibility",
      complete && !motion.matches ? "visible" : "hidden",
    );

    const hit = byId("links").querySelector(".hit-wire");
    if (!complete) hit.removeAttribute("d");
    if (!link && !moving) {
      path.removeAttribute("d");
      return;
    }
    const [x, y] = point(moving ? drag.start : link[0]);
    const [u, v] = moving
      ? drag.target
        ? point(drag.target)
        : drag.xy
      : point(link[1]);
    const dx = (u - x) * 0.47;
    path.setAttribute(
      "d",
      `M${x} ${y} C${x + dx} ${y},${u - dx} ${v},${u} ${v}`,
    );
    if (complete) hit.setAttribute("d", path.getAttribute("d"));
  }
  function connect(a, b, tapped = false) {
    link = a.dataset.side === "left" ? [a, b] : [b, a];
    pending = null;
    render();
    if (!motion.matches) {
      if (tapped) {
        const distance = path.getTotalLength();
        const offset = a === link[0] ? distance : -distance;
        path.animate(
          [
            { strokeDasharray: String(distance), strokeDashoffset: offset },
            { strokeDasharray: String(distance), strokeDashoffset: 0 },
          ],
          { duration: 220, easing: "ease-out" },
        );
      }
      for (const end of link)
        end.animate([{ scale: 1 }, { scale: 1.045 }, { scale: 1 }], {
          duration: 300,
        });
    }
  }
  function unlink() {
    if (link && !motion.matches) {
      for (const end of link)
        end
          .querySelector("i")
          .animate([{ scale: 1.5 }, { scale: 1 }], { duration: 220 });
    }
    pending = null;
    link = null;
    render();
  }
  function tap(end) {
    if (pending && pending.dataset.side !== end.dataset.side)
      connect(pending, end, true);
    else if (!pending && link?.includes(end)) unlink();
    else {
      pending = pending === end ? null : end;
      render();
    }
  }
  byId("links").onclick = () => {
    if (link) unlink();
  };
  byId("unlink").onclick = unlink;
  function move(event) {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX,
      y = event.clientY;
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return;
    const bounds = area.getBoundingClientRect(),
      reach = Math.min(36, bounds.width * 0.065);
    drag.moved = true;
    drag.xy = [x - bounds.x - area.clientLeft, y - bounds.y - area.clientTop];
    drag.target = ends.find((other) => {
      if (other.dataset.side === drag.start.dataset.side) return false;
      const r = other.getBoundingClientRect();
      return (
        x >= r.left - reach &&
        x <= r.right + reach &&
        y >= r.top - 9 &&
        y <= r.bottom + 9
      );
    });
    for (const end of ends) end.classList.toggle("snap", end === drag.target);
    draw();
  }
  function cancelDrag() {
    drag = null;
    for (const end of ends) end.classList.remove("snap");
    draw();
  }
  for (const end of ends) {
    end.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || drag) return;
      end.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, start: end, x: e.clientX, y: e.clientY };
    };
    end.onpointermove = move;
    end.onpointerup = (e) => {
      if (drag?.id !== e.pointerId) return;
      move(e);
      const { moved, target } = drag;
      cancelDrag();
      if (!moved) tap(end);
      else if (target) connect(end, target);
    };
    end.onlostpointercapture = end.onpointercancel = () => {
      if (drag?.start === end) cancelDrag();
    };
    end.onclick = (e) => {
      if (e.detail === 0) tap(end);
    };
  }
  for (const group of ["sensor-choices", "load-choices", "color-choices"]) {
    for (const b of byId(group).querySelectorAll("button")) {
      const value = b.dataset.value;
      if (group === "color-choices") b.setAttribute("aria-label", names[value]);
      b.onclick = () => {
        if (group === "sensor-choices" && sensor !== value) {
          sensor = value;
          link = pending = null;
        }
        if (group === "load-choices") mode = value;
        if (group === "color-choices") ledColors[focus] = value;
        render();
      };
    }
  }
  byId("apply-plan").onclick = () => {
    if (!link || pending) return;
    const high = link[0].dataset.row !== link[1].dataset.row;
    apply(
      buildCircuit(
        sensor,
        high,
        mode === "sound" ? [] : ledColors.slice(0, amount()),
        mode !== "light",
      ),
    );
  };
  new ResizeObserver(draw).observe(area);
  render();
  return {
    cancel() {
      clearSwap();
      pending = null;
      cancelDrag();
      render();
    },
  };
}
