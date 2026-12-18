// A wire joins physical pads on copper; a component must conduct before
// traversal can continue onto the next copper net.
import { parts, names, pads, banks, sensorConducts } from "./circuit.js";

export function createTester(pins) {
  const coordinates = new Map(),
    adjacent = new Map();
  for (const [slot, points] of Object.entries(pins))
    points.forEach((p, i) => coordinates.set(slot + ":" + i, p));
  const pad = (slot, i) => slot + ":" + i;
  function wire(...nodes) {
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1],
        b = nodes[i];
      if (!adjacent.has(a)) adjacent.set(a, []);
      if (!adjacent.has(b)) adjacent.set(b, []);
      adjacent.get(a).push(b);
      adjacent.get(b).push(a);
    }
  }
  function bend(x, y) {
    const key = x + "," + y;
    coordinates.set(key, [x, y]);
    return key;
  }
  function rail(nodes, y) {
    const elbows = nodes.map((key) => bend(coordinates.get(key)[0], y));
    wire(...elbows);
    nodes.forEach((key, i) => wire(key, elbows[i]));
  }
  wire("E1:0", "F1:1");
  wire("F1:0", "SW1:1");
  const branches = Array.from({ length: 5 }, (_, i) => i + 1);
  rail(
    [
      "SW1:2",
      "SENSOR2:0",
      "VR2:1",
      ...branches.map((i) => pad("R" + (i + 2), 0)),
    ],
    22.2,
  );
  wire("SENSOR2:1", bend(pins.VR2[2][0], pins.SENSOR2[1][1]), "VR2:2");
  wire(bend(pins.VR2[2][0], pins.SENSOR2[1][1]), "R2:0");
  const base = bend(pins.TR1[0][0], pins.R1[1][1]);
  wire("R2:1", base, "TR1:0");
  wire(base, "R1:1");
  const lower = bend(pins.VR1[1][0], pins.R1[0][1]);
  wire("R1:0", lower, bend(pins.SENSOR1[0][0], pins.R1[0][1]), "SENSOR1:0");
  wire(lower, "VR1:1");
  const vrReturn = bend(pins.SENSOR1[1][0], -21.1);
  wire("VR1:2", bend(pins.VR1[2][0], -21.1), vrReturn);
  wire("SENSOR1:1", vrReturn, bend(pins.SENSOR1[1][0], -22.5));
  rail(["E1:1", bend(pins.SENSOR1[1][0], -22.5), "TR1:2"], -22.5);
  for (const i of branches) wire(pad("R" + (i + 2), 1), pad("LED" + i, 0));
  rail(
    branches.map((i) => pad("LED" + i, 1)),
    -8.3,
  );
  wire(bend(pins.LED1[1][0], -8.3), "TR1:1");
  const term = (slot, i) => pads[slot]?.[i] ?? pad(slot, i);
  function copper(from, to) {
    const queue = [[from]],
      seen = new Set([from]);
    for (const path of queue) {
      const tail = path.at(-1);
      if (tail === to) return path.slice(1);
      for (const n of adjacent.get(tail) || []) {
        if (!seen.has(n)) {
          seen.add(n);
          queue.push([...path, n]);
        }
      }
    }
    throw Error("Unconnected board pads: " + from + " / " + to);
  }
  const supply = [
    ["F1", 1, 0],
    ["SW1", 1, 2],
  ];
  return function test(board, stimulus) {
    const upper = !!board.SENSOR2 || (!board.SENSOR1 && !!board.VR1);
    const sensorSlot = upper ? "SENSOR2" : "SENSOR1",
      sensor = board[sensorSlot];
    const conducting = sensorConducts(sensor, stimulus);
    const on = upper === conducting;
    const traces = [];
    function walk(steps, { stop, reason, keep = true } = {}) {
      let cursor = "E1:0";
      const route = [coordinates.get(cursor)];
      function go(to) {
        for (const key of copper(cursor, to)) route.push(coordinates.get(key));
        cursor = to;
      }
      const fail = (slot, message) => ({
        routes: [route],
        issue: slot + "　" + message,
        slot,
        on: false,
        loads: [],
      });
      if (board.E1 !== "holder") return fail("E1", "電池ホルダーを配置");
      if (board.CELL !== "cell") return fail("E1", "ボタン電池を配置");
      for (const [slot, a, b] of [...supply, ...steps]) {
        go(term(slot, a));
        if (stop === slot) return fail(slot, reason);
        if (!board[slot] || !parts[board[slot]]?.[2].includes(slot)) {
          const expected = slot.startsWith("LED")
            ? "LED"
            : slot.startsWith("SENSOR")
              ? "センサ"
              : names[
                  Object.keys(parts).find((t) => parts[t][2].includes(slot))
                ];
          return fail(
            slot,
            board[slot] ? "部品の種類を確認" : expected + "を配置",
          );
        }
        cursor = term(slot, b);
        route.push(coordinates.get(cursor));
      }
      go("E1:1");
      if (keep) traces.push(route);
    }
    const top = upper ? ["SENSOR2", 0, 1] : ["VR2", 1, 2];
    const bottom = upper ? ["VR1", 1, 2] : ["SENSOR1", 0, 1];
    const bias = [top, ["R2", 0, 1]],
      divider = [...bias, ["R1", 1, 0], bottom];
    // Either half may contain the sensor; the other half carries the trimmer.
    let fault;
    if (board.SENSOR1 && board.SENSOR2)
      fault = walk([...bias, ["R1", 1, 0], ["SENSOR1", 0, 1]], {
        stop: "SENSOR1",
        reason: "センサは1個にする",
      });
    const extra = upper ? "VR2" : "VR1";
    if (!fault && board[extra]) {
      const steps = upper
        ? [["VR2", 1, 2]]
        : [...bias, ["R1", 1, 0], ["VR1", 1, 2]];
      fault = walk(steps, {
        stop: extra,
        reason: "半固定抵抗器を" + (upper ? "VR1" : "VR2") + "に配置",
      });
    }
    if (fault) return fault;
    fault = walk(divider, { keep: false });
    if (fault) return fault;
    fault = walk([...bias, ["TR1", 0, 2]], { keep: on });
    if (fault) return fault;
    const loads = [];
    function loadBranch(slot, steps) {
      const issue = walk([...steps, ["TR1", 1, 2]], { keep: on });
      if (!issue) loads.push(slot);
      return issue;
    }
    for (const i of branches) {
      const led = "LED" + i,
        r = "R" + (i + 2);
      if (board[led] || board[r]) {
        fault = loadBranch(led, [
          [r, 0, 1],
          [led, 0, 1],
        ]);
        if (fault) return fault;
      }
    }
    // Follow the physical traces of the installed IC. Other banks are not wired across.
    const bank =
      banks.find((b) => board[b.ic]) ||
      banks.find((b) => board[b.jumper] || board[b.speaker]);
    if (bank) {
      const { ic, jumper, speaker } = bank;
      // Check the IC's supply/return and the separate pulsed speaker output.
      fault = walk(
        [
          [ic, 0, 1],
          [jumper, 0, 1],
          ["TR1", 1, 2],
        ],
        { keep: on },
      );
      if (fault) return fault;
      fault = loadBranch(speaker, [
        [ic, 0, 2],
        [speaker, 0, 1],
      ]);
      if (fault) return fault;
    }
    if (board.M) {
      fault = loadBranch("M", [["M", 0, 1]]);
      if (fault) return fault;
    }
    if (!loads.length)
      return walk([["R3", 0, 1]], { stop: "R3", reason: "負荷の枝を配置" });
    // In the sensor's OFF condition the transistor opens the load branch.
    // A resistance divider still conducts through CdS, or a closed contact.
    if (!on && (sensor === "light" || conducting)) walk(divider);
    return { routes: traces, loads, on, sensor };
  };
}
