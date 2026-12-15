import { createWorksheet } from "./worksheet.js";
import { animateAssembly } from "./assembly.js";
import { createPlanner } from "./planner.js";
import { createView } from "./scene.js";
import {
  groups,
  parts,
  names,
  examples,
  available,
  removePart,
} from "./circuit.js";
import { createTester } from "./continuity.js";
const $ = (id) => document.getElementById(id);
const paths = {
  search: '<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  print: '<path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1"/>',
  pen: '<path d="m4 15 12-12 5 5-12 12-6 1zM14 5l5 5M4 15l5 5"/>',
  alert:
    '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.35" stroke-width="2.4"/>',
  spark:
    '<path d="M10 3c1.4 6 2.6 7.6 8 9-5.4 1.3-6.6 3-8 9-1.2-6-2.7-7.7-8-9 5.3-1.4 6.8-3 8-9ZM19 2v6m-3-3h6"/>',
  board: '<rect x="2" y="5" width="20" height="14" rx="1"/>',
  gear: '<path d="M10 2h4l.6 2.6 2 .9 2.4-1.3 2.8 2.8-1.3 2.4.9 2L24 12v3l-2.6.6-.9 2 1.3 2.4-2.8 2.8-2.4-1.3-2 .9L14 25h-4l-.6-2.6-2-.9L5 22.8 2.2 20l1.3-2.4-.9-2L0 15v-3l2.6-.6.9-2L2.2 7 5 4.2l2.4 1.3 2-.9Z" transform="translate(1 .1) scale(.9 .88)"/><circle cx="12" cy="12" r="3.6"/>',
  book: '<path d="M3 5c4-1 6 0 9 2 3-2 6-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2zM12 7v14"/>',
  circuit:
    '<path d="M3 8h7l4 8h7M3 16h5m8-8h5"/><circle cx="3" cy="8" r="1"/><circle cx="21" cy="16" r="1"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  parts:
    '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M8 9h8v6H8z"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="2"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  undo: '<path d="m9 4-6 6 6 5M4 10h10c7 0 8 9 2 10"/>',
  redo: '<path d="m15 4 6 6-6 5m5-5H10c-7 0-8 9-2 10"/>',
  fit: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  battery:
    '<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4M5 12h4m-2-2v4"/>',
  bulb: '<path d="M8 16c0-3-3-3-3-7a7 7 0 0 1 14 0c0 4-3 4-3 7zM9 19h6m-5 3h4"/>',
  switch:
    '<path d="m5 15 12-9"/><circle cx="4" cy="16" r="2"/><circle cx="20" cy="16" r="2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  music:
    '<path d="M9 17V6l11-3v11M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="15" rx="3" ry="2"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
};
const icon = (id) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[id] + "</svg>";
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
for (const [id, i] of [
  ["undo", "undo"],
  ["redo", "redo"],
  ["fit", "fit"],
  ["close", "close"],
])
  $(id).innerHTML = icon(i);
let doc = { name: "空の基板", board: {} },
  past = [],
  future = [],
  category = 0,
  placing = null,
  selected = null,
  source = null,
  sim = false,
  stimulus = true,
  view,
  testBoard,
  inspection = null,
  traced = false;
// Remove drafts written by the previous version on shared devices.
try {
  localStorage.removeItem("energy-lab.board.v1");
} catch {}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
function commit(next) {
  past.push(doc);
  if (past.length > 75) past.shift();
  future = [];
  doc = next;
  afterChange();
}
function afterChange() {
  clearSelection();
  sim = false;
  notice("");
  render();
}
function history(back) {
  const from = back ? past : future,
    to = back ? future : past;
  if (!from.length) return;
  to.push(doc);
  doc = from.pop();
  afterChange();
}
$("undo").onclick = () => history(true);
$("redo").onclick = () => history(false);
const btn = (text, fn) => {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  return b;
};
function notice(msg) {
  $("hint").textContent = msg;
  $("hint").hidden = !msg;
}
function clearSelection() {
  placing = null;
  selected = null;
  source = null;
  view?.markSlots([], place);
}
function changeView(name) {
  view.setView(name);
  viewButtons(name);
}
function viewButtons(name) {
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === name));
}
function select(slot) {
  sim = false;
  clearSelection();
  selected = slot;
  notice("");
  render();
}
function choose(type, from = null) {
  sim = false;
  clearSelection();
  notice("");
  const ids = available(doc.board, type, from);
  if (!ids.length) {
    const slots = Object.keys(doc.board).filter((k) => doc.board[k] === type);
    if (slots.length) {
      selected = slots[0];
      render();
      return;
    }
    notice(
      type === "cell"
        ? "先に電池ホルダーを配置"
        : "配置できる空き端子がありません",
    );
    render();
    return;
  }
  placing = type;
  source = from;
  changeView("表面");
  render();
}
function place(slot) {
  if (!placing || !available(doc.board, placing, source).includes(slot)) return;
  const board = { ...doc.board };
  if (source) delete board[source];
  board[slot] = placing;
  commit({ name: "My基板", board });
}
// Capture on a stable surface so the hand follows mouse, pen and touch even
// after leaving the palette or the canvas.
let gesture = null,
  suppressClick = false,
  scrollFrame = 0;
window.addEventListener(
  "pointerdown",
  () => {
    if (!gesture) suppressClick = false;
  },
  true,
);
window.addEventListener(
  "click",
  (e) => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
      suppressClick = false;
    }
  },
  true,
);
function trackPart(e, type, slot, owner) {
  if (gesture || !e.isPrimary || e.button !== 0) return;
  owner.setPointerCapture(e.pointerId);
  gesture = {
    id: e.pointerId,
    owner,
    type,
    slot,
    start: e,
    last: e,
    hand: null,
    moved: false,
  };
}
function edgeScroll() {
  scrollFrame = 0;
  if (!gesture?.hand || gesture.last.pointerType !== "touch") return;
  const y = gesture.last.clientY;
  const step = y < 55 ? -12 : y > innerHeight - 55 ? 12 : 0;
  if (!step) return;
  const before = scrollY;
  window.scrollBy(0, step);
  if (scrollY !== before) {
    gesture.hand.move(gesture.last);
    scrollFrame = requestAnimationFrame(edgeScroll);
  }
}
window.addEventListener("pointermove", (e) => {
  const g = gesture;
  if (!g || e.pointerId !== g.id) return;
  if (!g.moved) {
    if (
      Math.hypot(e.clientX - g.start.clientX, e.clientY - g.start.clientY) < 5
    )
      return;
    g.moved = true;
    suppressClick = true;
    const ids = available(doc.board, g.type, g.slot);
    if (!ids.length) {
      notice(
        g.type === "cell" && !doc.board.E1
          ? "先に電池ホルダーを配置"
          : "配置できる空き端子がありません",
      );
      return;
    }
    sim = false;
    view.flow.clear();
    stopSound();
    clearSelection();
    notice("");
    $("placement").hidden = true;
    $("inspector").hidden = true;
    $("simulation").hidden = true;
    view.update(doc.board);
    g.hand = view.lift(g.type, g.slot, ids, g.start);
    document.body.classList.add("holding");
  }
  g.last = e;
  if (g.hand) {
    g.hand.move(e);
    if (!scrollFrame && e.pointerType === "touch")
      scrollFrame = requestAnimationFrame(edgeScroll);
  }
});
function finishDrag(e) {
  const g = gesture;
  if (!g) return;
  gesture = null;
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  if (g.owner.hasPointerCapture(g.id)) g.owner.releasePointerCapture(g.id);
  if (!g.hand) {
    if (e && !g.moved && g.slot) {
      if (sim && traced && inspection.sensor && g.slot.startsWith("SENSOR"))
        changeStimulus(!stimulus);
      else select(g.slot);
    }
    return;
  }
  const drop = e ? g.hand.move(e) : null;
  g.hand.end();
  document.body.classList.remove("holding");
  if (
    drop?.target &&
    drop.target !== g.slot &&
    available(doc.board, g.type, g.slot).includes(drop.target)
  ) {
    const board = { ...doc.board };
    if (g.slot) delete board[g.slot];
    board[drop.target] = g.type;
    commit({ name: "My基板", board });
  } else if (drop?.outside && g.slot) {
    commit({ name: "My基板", board: removePart(doc.board, g.slot) });
  } else render();
}
window.addEventListener("pointerup", (e) => {
  if (gesture?.id === e.pointerId) finishDrag(e);
});
for (const name of ["pointercancel", "lostpointercapture"]) {
  window.addEventListener(name, (e) => {
    if (gesture?.id === e.pointerId) finishDrag(null);
  });
}
window.addEventListener("blur", () => finishDrag(null));

function categories() {
  const nav = $("categories");
  nav.replaceChildren();
  for (const [i, name] of groups.entries()) {
    const b = btn("", () => {
      category = i;
      clearSelection();
      notice("");
      render();
    });
    b.innerHTML =
      icon(["battery", "bulb", "switch", "circuit", "parts"][i]) + name;
    b.setAttribute("aria-pressed", i === category);
    nav.append(b);
  }
}
function catalog() {
  const panel = $("catalog");
  panel.replaceChildren();
  for (const [type, [name, cats]] of Object.entries(parts)) {
    if (!cats.includes(category)) continue;
    const b = btn("", () => choose(type));
    b.className = "part" + (placing === type ? " chosen" : "");
    b.onpointerdown = (e) => trackPart(e, type, null, b);
    b.setAttribute("aria-label", name + "を選択");
    b.innerHTML =
      '<img draggable="false" alt="" src="./assets/' +
      type +
      '.png?v=9"><span><strong>' +
      name +
      '</strong></span><i aria-hidden="true">' +
      (available(doc.board, type).length ? "＋" : "") +
      "</i>";
    panel.append(b);
  }
}
function updateSelection() {
  const inspector = $("inspector"),
    placement = $("placement");
  inspector.replaceChildren();
  placement.replaceChildren();
  inspector.hidden = !selected;
  placement.hidden = !placing;
  if (placing) {
    const ids = available(doc.board, placing, source);
    placement.append(document.createTextNode(names[placing] + "の配置先"));
    const list = document.createElement("div");
    ids.forEach((id) =>
      list.append(btn(id === "CELL" ? "E1" : id, () => place(id))),
    );
    list.append(btn("取消", () => select(null)));
    placement.append(list);
    view.markSlots(ids, place);
  }
  if (selected) {
    const type = doc.board[selected];
    const label = document.createElement("strong");
    label.textContent =
      names[type] + " · " + (selected === "CELL" ? "E1" : selected);
    inspector.append(label);
    if (available(doc.board, type, selected).some((s) => s !== selected))
      inspector.append(btn("移動", () => choose(type, selected)));
    inspector.append(
      btn("外す", () =>
        commit({ name: "My基板", board: removePart(doc.board, selected) }),
      ),
      btn("閉じる", () => select(null)),
    );
  }
}
function render() {
  $("project").textContent = doc.name;
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  categories();
  catalog();
  updateSelection();
  const result = sim ? inspection : null;
  const gestures = {
    tilt: "基板をドラッグして傾ける",
    lead: "リード線をタップして接触",
    reed: "磁石をドラッグして移動",
  };
  document.querySelector(".gesture").lastChild.textContent =
    (traced && gestures[result?.sensor]) || "背景をドラッグで回転";
  if (!sim) view.flow.clear();
  view.update(
    doc.board,
    traced && result?.on ? result.loads : [],
    sim,
    traced ? result?.sensor : null,
    sim && stimulus,
  );
  $("run").innerHTML =
    icon(sim ? "stop" : "play") +
    "<span>" +
    (sim ? "停止" : "動作確認") +
    "</span>";
  $("run").setAttribute("aria-pressed", sim);
  const bar = $("simulation");
  bar.replaceChildren();
  bar.hidden = !sim;
  if (sim) {
    const stimuli = {
      light: ["暗い", "明るい"],
      reed: ["磁石を離す", "磁石を近づける"],
      tilt: ["戻す", "傾ける"],
      lead: ["離す", "触れる"],
    };
    const states = [];
    if (result.loads.some((s) => s.startsWith("LED")))
      states.push(result.on ? "点灯" : "消灯");
    if (result.loads.some((slot) => slot.startsWith("SP")))
      states.push(result.on ? "発音中" : "消音");
    if (result.loads.includes("M"))
      states.push(result.on ? "振動中" : "停止中");
    const value = states.join("・");
    const status = !traced
      ? "経路を確認中…"
      : result.issue
        ? "❌ " + result.issue
        : result.on
          ? "回路が一周しました　" + value
          : value;
    bar.dataset.state = !traced
      ? "checking"
      : result.issue
        ? "fail"
        : result.on
          ? "pass"
          : "off";
    const label = document.createElement("span");
    if (traced && !result.issue && result.on) {
      const circle = document.createElement("span");
      circle.className = "verdict-ok";
      circle.textContent = "○";
      label.append(circle, "　");
    }
    label.append(status);
    bar.append(label);
    if (!traced || !result.sensor) return;
    const buttons = document.createElement("div");
    for (const val of [false, true]) {
      const b = btn(stimuli[result.sensor][Number(val)], () =>
        changeStimulus(val),
      );
      b.setAttribute("aria-pressed", val === stimulus);
      buttons.append(b);
    }
    bar.append(buttons);
  }
  if (!sim) stopSound();
}
let audio, tone, timer;
function stopSound() {
  clearInterval(timer);
  timer = null;
  if (tone) {
    try {
      tone.stop();
    } catch {}
    tone = null;
  }
}
function sound() {
  stopSound();
  const r = inspection;
  if (!sim || !r.on || !r.loads.some((slot) => slot.startsWith("SP"))) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    let step = 0;
    const notes = [
      659.25, 622.25, 659.25, 622.25, 659.25, 493.88, 587.33, 523.25, 440,
    ];
    const play = () => {
      const osc = audio.createOscillator(),
        level = audio.createGain(),
        t = audio.currentTime;
      osc.type = "triangle";
      osc.frequency.value = notes[step++ % notes.length];
      level.gain.setValueAtTime(0.035, t);
      level.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(level).connect(audio.destination);
      osc.start();
      osc.stop(t + 0.2);
      tone = osc;
    };
    play();
    timer = setInterval(play, 235);
  } catch {}
}
$("run").onclick = () => {
  clearSelection();
  notice("");
  if (sim) {
    sim = false;
    render();
    return;
  }
  // Begin with the sensor condition that enables the transistor so a sound
  // design can be traced all the way through its load when first tested.
  startTest(!!doc.board.SENSOR2);
};
function changeStimulus(value) {
  if (!sim || !traced || !inspection.sensor || stimulus === value) return;
  stimulus = value;
  inspection = testBoard(doc.board, value);
  view.flow.start(inspection, () => {}, true);
  render();
  sound();
}
function startTest(value) {
  stopSound();
  stimulus = value;
  sim = true;
  traced = false;
  const result = testBoard(doc.board, value);
  inspection = result;
  if (result.on && result.loads.some((slot) => slot.startsWith("SP"))) {
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    } catch {}
  }
  render();
  view.flow.start(result, () => {
    if (!sim || inspection !== result) return;
    traced = true;
    render();
    sound();
  });
}
document.querySelectorAll("[data-view]").forEach(
  (b) =>
    (b.onclick = () => {
      if (placing) select(null);
      changeView(b.dataset.view);
    }),
);
$("plus").onclick = () => view.zoomBy(0.15);
$("minus").onclick = () => view.zoomBy(-0.15);
$("fit").onclick = () => {
  if (placing) select(null);
  view.reset();
  viewButtons("3D");
};
const modal = $("modal");
let boardData;
function showPage(id) {
  if (gesture) finishDrag(null);
  if (id !== "editor") select(null);
  if (id !== "planner") planner.cancel();
  for (const button of document.querySelectorAll(".mode button")) {
    const page = $(button.getAttribute("aria-controls"));
    page.hidden = page.id !== id;
    button.setAttribute("aria-pressed", !page.hidden);
  }
  if (id === "planner") worksheet.showTask();
  window.scrollTo(0, 0);
}
function openBoard(name, board) {
  showPage("editor");
  commit({ name, board: { ...board } });
  view.reset();
  viewButtons("3D");
}
const planner = createPlanner($("planner"), icon, async (board) => {
  const main = document.querySelector("main");
  if (main.inert) return;
  main.inert = true;
  try {
    const result = testBoard(board, !!board.SENSOR2);
    await animateAssembly($("assembly"), boardData, board, result.routes);
    openBoard("My基板", board);
  } finally {
    $("assembly").hidden = true;
    $("assembly").firstElementChild.replaceChildren();
    main.inert = false;
  }
  $("run").focus({ preventScroll: true });
});
$("problems").onclick = () => modal.showModal();
$("close").onclick = () => modal.close();
const worksheet = createWorksheet($("worksheet"), $("planner"), icon, () =>
  showPage("planner"),
);
for (const button of document.querySelectorAll(".mode button"))
  button.onclick = () => showPage(button.getAttribute("aria-controls"));
for (const [name, board] of examples) {
  const b = btn("", () => {
    modal.close();
    openBoard(name, board);
  });
  if (board.E1) {
    const boundary = name.lastIndexOf("と") + 1;
    b.innerHTML =
      "<span>" +
      name.slice(0, boundary) +
      "</span><strong>" +
      icon(board.IC ? "music" : "bulb") +
      name.slice(boundary) +
      "</strong>";
    b.setAttribute("aria-label", name);
  } else {
    b.className = "blank-board";
    b.innerHTML = icon("board") + name;
  }
  $("examples").append(b);
}
document.addEventListener("keydown", (e) => {
  if (!view || modal.open || !$("assembly").hidden) return;
  if (!$("worksheet").hidden) return;
  if (!$("planner").hidden) {
    if (e.key === "Escape") planner.cancel();
    return;
  }
  if (gesture) {
    if (e.key === "Escape") {
      finishDrag(null);
      e.preventDefault();
    }
    return;
  }
  if (e.key === "Escape") select(null);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    history(!e.shiftKey);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSound();
});
export async function initialize(data) {
  boardData = data;
  testBoard = createTester(data.pins);
  view = await createView($("stage"), data, (event, value) => {
    if (event === "stimulus") changeStimulus(value);
    if (event === "view") viewButtons(value);
    if (event === "zoom") $("zoom").textContent = Math.round(value * 100) + "%";
    if (event === "partdown")
      trackPart(
        value.event,
        doc.board[value.slot],
        value.slot,
        value.event.currentTarget,
      );
    if (event === "select" && !placing && !sim) select(value);
  });
  render();
}
