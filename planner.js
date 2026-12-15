import { banks, buildCircuit, sensors, names } from "./circuit.js";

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

export function createPlanner(dialog, icon, apply) {
  const byId = (id) => dialog.querySelector("#" + id);
  const choices = (items, render) =>
    Object.entries(items)
      .map(
        ([id, item]) =>
          `<button data-value="${id}">${render(item, id)}</button>`,
      )
      .join("");
  dialog.innerHTML = `
 <div class="dialog-head">
  <h2 id="plan-title">${icon("gear")}問題解決の設計</h2>
  <button id="dismiss" class="square" aria-label="閉じる">${icon("close")}</button>
 </div>
 <div class="plan-body">
 <div class="plan-title">センサ</div>
 <div class="plan-options" id="sensor-choices">${choices(sensors, ([name], id) => `<img alt="" draggable="false" src="./assets/${id}.png?v=7"/>${name}`)}</div>
 <div class="plan-title">負荷</div>
 <div class="load-line">
 <div class="plan-options" id="load-choices">${choices({ light: "光", sound: "音", both: "光と音" }, (name, id) => (id !== "sound" ? icon("bulb") : "") + (id !== "light" ? icon("music") : "") + name)}</div>
 <div class="plan-options" id="color-choices">${choices(colors, (value, id) => `<span title="${names[id]}" style="--led:${value}"></span>`)}<span id="color-label"></span></div>
 </div>
 <div class="wire-header">
  <strong>制御</strong>
  <button id="unlink">${icon("undo")}線を消す</button>
  <strong>負荷の動作</strong>
 </div>
 <div id="wiring">
 <svg id="links" aria-hidden="true"></svg>
 ${["left", "right"].map((side) => [0, 1].map((row) => `<button class="terminal ${side}" data-side="${side}" data-row="${row}"><span></span><i></i></button>`).join("")).join("")}
 </div>
 </div>
 <div class="plan-foot">
  <div role="status" id="rule"></div>
  <button class="primary" id="apply-plan">My基板に反映 ${icon("arrow")}</button>
 </div>`;
  let sensor, mode, color, high, bank, pending, drag;
  const area = byId("wiring"),
    svg = byId("links"),
    ends = [...area.querySelectorAll(".terminal")];
  const left = ends.slice(0, 2),
    right = ends.slice(2);
  const hasLight = () => mode !== "sound";
  const selected = (group, value) => {
    for (const button of byId(group).querySelectorAll("button"))
      button.setAttribute("aria-pressed", button.dataset.value === value);
  };
  function render() {
    selected("sensor-choices", sensor);
    selected("load-choices", mode);
    selected("color-choices", color);
    byId("color-choices").hidden = !hasLight();
    byId("color-label").textContent = names[color];
    for (let i = 0; i < 2; i++) {
      left[i].firstElementChild.textContent = sensors[sensor][i + 1];
      right[i].firstElementChild.textContent = modes[mode][i];
    }
    const connected = high !== null;
    const output =
      (hasLight() ? names[color] + "が点灯" : "") +
      (mode === "both" ? "・" : "") +
      (mode !== "light" ? "音が鳴る" : "");
    byId("rule").textContent = pending
      ? "反対側の端子を選択"
      : connected
        ? sensors[sensor][Number(high) + 1] + "と、" + output
        : "端子をドラッグ、または順にタップ";
    byId("apply-plan").disabled = !connected || !!pending;
    byId("unlink").disabled = !connected && !pending;
    for (const end of ends) {
      const on =
        end.dataset.side === "left"
          ? Number(end.dataset.row) === Number(high)
          : end === right[0];
      end.setAttribute("aria-pressed", pending === end);
      end.classList.toggle("connected", connected && on);
      end.classList.toggle(
        "targetable",
        !!pending && pending.dataset.side !== end.dataset.side,
      );
    }
    draw();
  }
  function point(element) {
    const r = element.querySelector("i").getBoundingClientRect(),
      frame = area.getBoundingClientRect();
    return [r.x + r.width / 2 - frame.x, r.y + r.height / 2 - frame.y];
  }
  function curve([x, y], [u, v]) {
    const dx = (u - x) * 0.47;
    return `M${x} ${y} C${x + dx} ${y},${u - dx} ${v},${u} ${v}`;
  }
  function draw() {
    if (!dialog.open) return;
    let lines = "";
    const path = (d, cls) => `<path class="${cls}" d="${d}"/>`;
    if (high !== null) {
      const on = curve(point(left[+high]), point(right[0]));
      const off = curve(point(left[+!high]), point(right[1]));
      lines =
        path(off, "return-wire") +
        path(on, "wire-edge") +
        path(on, "on-wire") +
        path(on, "pulse");
    } else {
      for (const end of ends) {
        const [x, y] = point(end);
        const len =
          Math.min(30, area.clientWidth * 0.043) *
          (end.dataset.side === "left" ? 1 : -1);
        lines += path(`M${x} ${y}h${len}`, "stub");
      }
    }
    if (drag?.moved) {
      const line = curve(
        point(drag.start),
        drag.target ? point(drag.target) : drag.xy,
      );
      lines += path(line, "wire-edge") + path(line, "on-wire");
    }
    svg.innerHTML = lines;
  }
  function connect(a, b) {
    // A single transistor drives both loads together. One link determines its inverse.
    const [condition, action] = a.dataset.side === "left" ? [a, b] : [b, a];
    high = condition.dataset.row !== action.dataset.row;
    pending = null;
    render();
  }
  function tap(end) {
    if (pending && pending.dataset.side !== end.dataset.side)
      connect(pending, end);
    else {
      pending = pending === end ? null : end;
      render();
    }
  }
  function move(event) {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX,
      y = event.clientY;
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 5) return;
    const bounds = area.getBoundingClientRect();
    const reach = Math.min(36, bounds.width * 0.065);
    drag.moved = true;
    drag.xy = [x - bounds.x, y - bounds.y];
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
        if (group === "sensor-choices") sensor = value;
        if (group === "load-choices") mode = value;
        if (group === "color-choices") color = value;
        render();
      };
    }
  }
  byId("unlink").onclick = () => {
    pending = null;
    high = null;
    render();
  };
  byId("dismiss").onclick = () => dialog.close();
  byId("apply-plan").onclick = () => {
    const board = buildCircuit(
      sensor,
      high,
      hasLight() ? color : null,
      mode !== "light",
      bank,
    );
    dialog.close();
    apply(board);
  };
  new ResizeObserver(draw).observe(area);
  dialog.onclose = cancelDrag;
  return {
    open(board) {
      const input = board.SENSOR2 || board.SENSOR1;
      sensor = input || "light";
      const led = Object.entries(board).find(([slot]) =>
        slot.startsWith("LED"),
      )?.[1];
      bank = banks.find((b) => board[b.ic]);
      mode = bank ? (led ? "both" : "sound") : "light";
      color = led || "whiteLed";
      high = input && (led || bank) ? !!board.SENSOR2 : null;
      pending = null;
      dialog.showModal();
      render();
    },
  };
}
