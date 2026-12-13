export const groups = ["電源", "負荷", "スイッチ", "基本"];
const ledSlots = ["LED1", "LED2", "LED3", "LED4", "LED5"];
export const parts = {
  holder: ["電池ホルダー", [0], ["E1"]],
  cell: ["ボタン電池", [0], ["CELL"]],
  fuse: ["リセッタブルヒューズ", [3], ["F1"]],
  slide: ["スライドスイッチ", [2], ["SW1"]],
  resistor: ["抵抗器", [2, 3], ["R1", "R2", "R3", "R4", "R5", "R6", "R7"]],
  led: ["赤色LED", [1], ledSlots],
  whiteLed: ["白色LED", [1], ledSlots],
  yellowLed: ["黄色LED", [1], ledSlots],
  limeLed: ["黄緑LED", [1], ledSlots],
  motor: ["振動モータ", [], ["M"]],
  music: ["オルゴールIC", [1], ["IC"]],
  piezo: ["圧電スピーカ", [1], ["SP"]],
  transistor: ["トランジスタ", [2], ["TR1"]],
  trimmer: ["半固定抵抗器", [2], ["VR1", "VR2"]],
  light: ["光センサ", [2], ["SENSOR1", "SENSOR2"]],
  reed: ["リードスイッチ", [2], ["SENSOR1", "SENSOR2"]],
  tilt: ["傾斜スイッチ", [2], ["SENSOR1", "SENSOR2"]],
  touch: ["タッチセンサ", [2], ["SENSOR1", "SENSOR2"]],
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
export const examples = [
  [
    "暗くなると点灯",
    {
      ...common,
      SENSOR1: "light",
      VR2: "trimmer",
      R3: "resistor",
      LED1: "led",
    },
  ],
  [
    "触れると点灯",
    {
      ...common,
      SENSOR2: "touch",
      VR1: "trimmer",
      R3: "resistor",
      LED1: "whiteLed",
    },
  ],
  [
    "明るくなると音が鳴る",
    { ...common, SENSOR2: "light", VR1: "trimmer", IC: "music", SP: "piezo" },
  ],
  [
    "磁石を近づけると振動が止まる",
    { ...common, SENSOR1: "reed", VR2: "trimmer", M: "motor" },
  ],
  ["空の基板", {}],
];
export function footprints(data) {
  const p = data.pins;
  return {
    ...p,
    CELL: p.E1,
    M: [p.R7[0], p.LED5[1]],
    IC: [p.R7[0], p.R7[1], p.LED5[1]],
    SP: [p.LED5[0], p.LED4[1]],
  };
}
const conflicts = {
  IC: ["R7", "LED5", "M"],
  M: ["IC", "R7", "LED5"],
  SP: ["LED4", "LED5"],
  R7: ["IC", "M"],
  LED5: ["IC", "SP", "M"],
  LED4: ["SP"],
};
export function available(board, type, ignore) {
  const draft = { ...board };
  delete draft[ignore];
  if (type === "cell" && !draft.E1) return [];
  const max = type === "resistor" ? 7 : parts[type][2] === ledSlots ? 5 : 1;
  if (Object.values(draft).filter((p) => p === type).length >= max) return [];
  return parts[type][2].filter(
    (slot) => !draft[slot] && !(conflicts[slot] || []).some((s) => draft[s]),
  );
}
export function removePart(board, slot) {
  const next = { ...board };
  delete next[slot];
  if (slot === "E1") delete next.CELL;
  return next;
}
// Qualitative switching model for the kit's two documented divider configurations.
export function evaluate(board, stimulus) {
  for (const [slot, type] of Object.entries(common)) {
    if (board[slot] !== type)
      return {
        issue:
          names[type] + "を配置（" + (slot === "CELL" ? "E1" : slot) + "）",
      };
  }
  const sensors = ["SENSOR1", "SENSOR2"].filter((s) => board[s]);
  if (sensors.length !== 1) return { issue: "センサを1個配置" };
  const upper = sensors[0] === "SENSOR2";
  if (!board[upper ? "VR1" : "VR2"] || board[upper ? "VR2" : "VR1"])
    return { issue: "半固定抵抗器を" + (upper ? "VR1" : "VR2") + "に配置" };
  const loads = [];
  for (let i = 1; i <= 5; i++) {
    if (board["LED" + i]) {
      if (!board["R" + (i + 2)])
        return { issue: "LED" + i + " の直列抵抗を配置" };
      loads.push("LED" + i);
    }
  }
  if (!!board.IC !== !!board.SP)
    return { issue: board.IC ? "圧電スピーカを配置" : "オルゴールICを配置" };
  if (board.IC) loads.push("SP");
  if (board.M) loads.push("M");
  if (!loads.length) return { issue: "負荷を配置" };
  return { loads, on: upper ? stimulus : !stimulus, sensor: board[sensors[0]] };
}
