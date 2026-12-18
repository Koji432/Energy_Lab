export const groups = ["電源", "負荷", "スイッチ", "制御", "そのほか"];
const ledSlots = ["LED1", "LED2", "LED3", "LED4", "LED5"];
// Adjacent pairs of the four identical tracks on the right of the board.
export const banks = ["", "2", "3"].map((suffix, i) => ({
  ic: "IC" + suffix,
  jumper: "JP" + suffix,
  speaker: "SP" + suffix,
  col: i + 2,
}));
export const parts = {
  holder: ["電池ホルダー", [0], ["E1"]],
  cell: ["ボタン電池", [0], ["CELL"]],
  fuse: ["リセッタブルヒューズ", [4], ["F1"]],
  slide: ["スライドスイッチ", [2], ["SW1"]],
  resistor: ["抵抗器", [4], ["R1", "R2", "R3", "R4", "R5", "R6", "R7"]],
  led: ["赤色LED", [1], ledSlots],
  whiteLed: ["白色LED", [1], ledSlots],
  yellowLed: ["黄色LED", [1], ledSlots],
  limeLed: ["黄緑LED", [1], ledSlots],
  motor: ["振動モータ", [], ["M"]],
  music: ["オルゴールIC", [1], banks.map((b) => b.ic)],
  piezo: ["圧電スピーカ", [1], banks.map((b) => b.speaker)],
  transistor: ["トランジスタ", [3], ["TR1"]],
  trimmer: ["半固定抵抗器", [3], ["VR1", "VR2"]],
  light: ["光センサ", [3], ["SENSOR1", "SENSOR2"]],
  reed: ["リードスイッチ", [3], ["SENSOR1", "SENSOR2"]],
  lead: [
    "リード線",
    [4],
    [...banks.map((b) => b.jumper), "SENSOR1", "SENSOR2"],
  ],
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
export const sensors = {
  light: ["光センサ", "暗くなる", "明るくなる"],
  reed: ["磁気センサ", "磁石が離れる", "磁石が近づく"],
  tilt: ["傾きセンサ", "水平に戻る", "傾く"],
  lead: ["接触センサ", "リード線が離れる", "リード線が触れる"],
};
export const ledLimit = (music) => (music ? 3 : 5);
// The kit's tilt switch is closed when level and opens when tilted.
export function sensorConducts(sensor, stimulus) {
  return sensor === "tilt" ? !stimulus : stimulus;
}
export function activeStimulus(board) {
  const sensor = board.SENSOR2 || board.SENSOR1;
  return sensorConducts(sensor, true) === !!board.SENSOR2;
}
export function buildCircuit(sensor, high, leds, music, bank) {
  const colors = Array.isArray(leds) ? leds : leds ? [leds] : [];
  if (colors.length > ledLimit(music))
    throw new RangeError("LED capacity exceeded");
  // Each LED needs its own track and resistor. Reserve the next pair for audio.
  bank ??= banks[Math.max(0, colors.length - 1)];
  const upper = sensorConducts(sensor, high);
  const board = {
    ...common,
    [upper ? "SENSOR2" : "SENSOR1"]: sensor,
    [upper ? "VR1" : "VR2"]: "trimmer",
  };
  colors.forEach((color, i) => {
    board["R" + (i + 3)] = "resistor";
    board[ledSlots[i]] = color;
  });
  if (music)
    Object.assign(board, {
      [bank.ic]: "music",
      [bank.jumper]: "lead",
      [bank.speaker]: "piezo",
    });
  return board;
}
export const examples = [
  ["明るくなると点灯", buildCircuit("light", true, "led", false)],
  ["暗くなると点灯", buildCircuit("light", false, "led", false)],
  ["リード線に触れると点灯", buildCircuit("lead", true, "led", false)],
  ["傾けると点灯", buildCircuit("tilt", true, "led", false)],
  ["明るくなると音が鳴る", buildCircuit("light", true, null, true)],
  ["磁石を近づけると音が出る", buildCircuit("reed", true, null, true)],
  ["空の基板", {}],
];
// Pin order: supply, return, audio output.
export const pads = { M: ["R7:0", "LED5:1"] };
for (const { ic, jumper, speaker, col } of banks) {
  pads[ic] = [
    "R" + (col + 3) + ":0",
    "R" + (col + 2) + ":1",
    "R" + (col + 3) + ":1",
  ];
  pads[jumper] = ["LED" + col + ":0", "LED" + col + ":1"];
  pads[speaker] = ["LED" + (col + 1) + ":0", "LED" + (col + 1) + ":1"];
}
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
for (const { speaker, col } of banks) {
  if (col < 4) exclude(speaker, "LED" + (col + 2));
  // A speaker and a jumper cannot share a socket.
  for (const { jumper } of banks)
    if (pads[speaker][0] === pads[jumper][0]) exclude(speaker, jumper);
}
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
        (slot.startsWith("JP")
          ? banks.some((b) => draft[b.jumper])
          : draft.SENSOR1 === "lead" || draft.SENSOR2 === "lead")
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
