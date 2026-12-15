export const groups = ["電源", "負荷", "スイッチ", "そのほか"];
const ledSlots = ["LED1", "LED2", "LED3", "LED4", "LED5"];
export const parts = {
  holder: ["電池ホルダー", [0], ["E1"]],
  cell: ["ボタン電池", [0], ["CELL"]],
  fuse: ["リセッタブルヒューズ", [3], ["F1"]],
  slide: ["スライドスイッチ", [2], ["SW1"]],
  resistor: ["抵抗器", [3], ["R1", "R2", "R3", "R4", "R5", "R6", "R7"]],
  led: ["赤色LED", [1], ledSlots],
  whiteLed: ["白色LED", [1], ledSlots],
  yellowLed: ["黄色LED", [1], ledSlots],
  limeLed: ["黄緑LED", [1], ledSlots],
  motor: ["振動モータ", [], ["M"]],
  music: ["オルゴールIC", [1], ["IC"]],
  piezo: ["圧電スピーカ", [1], ["SP"]],
  transistor: ["トランジスタ", [3], ["TR1"]],
  trimmer: ["半固定抵抗器", [3], ["VR1", "VR2"]],
  light: ["光センサ", [3], ["SENSOR1", "SENSOR2"]],
  reed: ["リードスイッチ", [3], ["SENSOR1", "SENSOR2"]],
  lead: ["リード線", [3], ["JP", "SENSOR1", "SENSOR2"]],
  tilt: ["傾斜スイッチ", [3], ["SENSOR1", "SENSOR2"]],
};
export const names = Object.fromEntries(
  Object.entries(parts).map(([key, [name]]) => [key, name]),
);
const common = {
  E1: "holder",
  CELL: "cell",
  F1: "fuse",
  SW1: "slide",
  TR1: "transistor",
  R1: "resistor",
  R2: "resistor",
};
const melody = { IC: "music", JP: "lead", SP: "piezo" };
const lamp = { R3: "resistor", LED1: "led" };
export const examples = [
  [
    "暗くなると点灯",
    {
      ...common,
      SENSOR1: "light",
      VR2: "trimmer",
      ...lamp,
    },
  ],
  [
    "明るくなると音が鳴る",
    { ...common, SENSOR2: "light", VR1: "trimmer", ...melody },
  ],
  [
    "磁石を近づけると音が出る",
    { ...common, SENSOR2: "reed", VR1: "trimmer", ...melody },
  ],
  [
    "リード線に触れると点灯",
    { ...common, SENSOR2: "lead", VR1: "trimmer", ...lamp },
  ],
  ["傾けると点灯", { ...common, SENSOR2: "tilt", VR1: "trimmer", ...lamp }],
  ["空の基板", {}],
];
// The melody IC straddles two tracks. Pin order: supply, return, output.
export const pads = {
  IC: ["R5:0", "R4:1", "R5:1"],
  JP: ["LED2:0", "LED2:1"],
  SP: ["LED3:0", "LED3:1"],
  M: ["R7:0", "LED5:1"],
};
export function footprints({ pins }) {
  const slots = { ...pins, CELL: pins.E1 };
  for (const [slot, ids] of Object.entries(pads)) {
    slots[slot] = ids.map((id) => {
      const [key, i] = id.split(":");
      return pins[key][i];
    });
  }
  return slots;
}
const conflicts = {};
function exclude(a, b) {
  (conflicts[a] ??= []).push(b);
  (conflicts[b] ??= []).push(a);
}
for (const [slot, ids] of Object.entries(pads))
  for (const key of new Set(ids.map((id) => id.split(":")[0])))
    exclude(slot, key);
exclude("SP", "LED4"); // speaker housing
export function available(board, type, ignore) {
  const draft = { ...board };
  delete draft[ignore];
  if (type === "cell" && !draft.E1) return [];
  const max =
    type === "lead"
      ? 2
      : type === "resistor"
        ? 7
        : parts[type][2] === ledSlots
          ? 5
          : 1;
  if (Object.values(draft).filter((p) => p === type).length >= max) return [];
  return parts[type][2].filter(
    (slot) =>
      !(
        type === "lead" &&
        slot !== "JP" &&
        (draft.SENSOR1 === "lead" || draft.SENSOR2 === "lead")
      ) &&
      !draft[slot] &&
      !(conflicts[slot] || []).some((s) => draft[s]),
  );
}
export function removePart(board, slot) {
  const next = { ...board };
  delete next[slot];
  if (slot === "E1") delete next.CELL;
  return next;
}
