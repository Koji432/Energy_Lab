import * as T from "three";
const V = (x, y, z) => new T.Vector3(x, y, z);
const material = (color, metalness = 0, roughness = 0.48) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const black = material(0x202329),
  graphite = material(0x101318),
  steel = material(0xcdd1cf, 0.88, 0.23),
  gold = material(0xb38d47, 0.68),
  insulation = material(0xffffff),
  blue = material(0x2053a5),
  white = material(0xe9ebdd),
  red = material(0x981d1a);
const labels = new Map();
function ink(text, color, w, h) {
  const key = [text, color, w, h].join("/");
  if (!labels.has(key)) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = Math.ceil((512 * h) / w);
    const ctx = c.getContext("2d");
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font =
      "bold " +
      Math.min(c.height * 0.91, (512 / text.length) * 1.65) +
      "px Arial";
    ctx.fillText(text, 256, c.height / 2, 500);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    labels.set(
      key,
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
  }
  return new T.Mesh(new T.PlaneGeometry(w, h), labels.get(key));
}
const coinFace = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(20, 50, 492, 400);
  for (const [k, c] of [
    [0, "#a6a9a1"],
    [0.32, "#e0e1d9"],
    [0.5, "#c5c8bd"],
    [0.76, "#f1f1e7"],
    [1, "#b7bbb4"],
  ])
    gradient.addColorStop(k, c);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 510; i += 2) {
    ctx.strokeStyle = i % 3 ? "#ffffff16" : "#51585112";
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i + 38);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#666c64";
  ctx.font = "bold 32px Arial";
  ctx.fillText("CR2032", 256, 398);
  ctx.font = "24px Arial";
  ctx.fillText("LITHIUM", 256, 124);
  ctx.fillText("3V", 370, 275);
  ctx.font = "36px Arial";
  ctx.fillText("+", 137, 273);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    color: 0xc6c8c4,
    metalness: 0.82,
    roughness: 0.46,
    envMapIntensity: 0.35,
  });
})();
export const sharedMaterials = new Set([
  black,
  graphite,
  steel,
  gold,
  blue,
  insulation,
  white,
  red,
]);
export function disposeGroup(g) {
  g.traverse((o) => {
    o.geometry?.dispose();
    if (o.material && !sharedMaterials.has(o.material) && !o.material.map)
      o.material.dispose();
  });
}
const ledColors = {
  led: [0xc32718, 0xff4831, 0xff2611],
  whiteLed: [0xdce9e7, 0xf2fafc, 0xe5f5ff],
  yellowLed: [0xeab70b, 0xffdf3a, 0xffc919],
  limeLed: [0x95c522, 0xc1ef39, 0xacff1a],
};
export function model(type, absolutePins, { active = false, sw = false } = {}) {
  const g = new T.Group(),
    center = absolutePins.reduce(
      (a, p) => [
        a[0] + p[0] / absolutePins.length,
        a[1] + p[1] / absolutePins.length,
      ],
      [0, 0],
    );
  const pins = absolutePins.map(([x, y]) => [x - center[0], y - center[1]]);
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const obj = new T.Mesh(geo, m);
    obj.position.set(x, y, z);
    obj.castShadow = true;
    obj.receiveShadow = true;
    g.add(obj);
    return obj;
  };
  const box = (w, d, h, m, x, y, z) =>
    add(new T.BoxGeometry(w, d, h), m, x, y, z);
  const cyl = (r, h, m, x = 0, y = 0, z = h / 2, rb = r) => {
    const a = add(new T.CylinderGeometry(r, rb, h, 64), m, x, y, z);
    a.rotation.x = Math.PI / 2;
    return a;
  };
  const ring = (r, t, m, x, y, z) =>
    add(new T.TorusGeometry(r, t, 10, 80), m, x, y, z);
  const wire = (points, r = 0.22, m = steel) => {
    const path = new T.CurvePath();
    for (let i = 1; i < points.length; i++)
      path.add(new T.LineCurve3(V(...points[i - 1]), V(...points[i])));
    return add(
      new T.TubeGeometry(path, Math.max(16, points.length * 6), r, 8, false),
      m,
    );
  };
  const mark = (s, x, y, z, w, h, color = "#282b2a") => {
    const a = ink(s, color, w, h);
    a.position.set(x, y, z);
    g.add(a);
    return a;
  };
  const leg = (p, z) =>
    wire([
      [...p, -2.1],
      [...p, z],
    ]);

  if (type === "holder" || type === "cell") {
    const y = -4;
    if (type === "holder") {
      pins.forEach((p) => leg(p, 1.2));
      cyl(11.35, 1.35, black, 0, y, 0.75);
      const wall = new T.Shape();
      wall.absarc(0, 0, 11.35, 0, Math.PI * 2);
      const hole = new T.Path();
      hole.absarc(0, 0, 10.25, 0, Math.PI * 2, true);
      wall.holes.push(hole);
      add(
        new T.ExtrudeGeometry(wall, {
          depth: 2.5,
          bevelEnabled: false,
          curveSegments: 48,
        }),
        black,
        0,
        y,
        1.25,
      );
      box(7, 5.8, 3.7, black, 0, y + 10.3, 1.95);
      for (const x of [-5, 5])
        for (const j of [-5, 5]) cyl(1.6, 0.35, graphite, x, y + j, 1.55);
      box(2.9, 18, 0.42, steel, 0, y + 4.4, 4.9);
      box(2.9, 0.5, 3.4, steel, 0, y + 13.35, 3.35);
      box(3.4, 3.6, 0.4, steel, 0, y - 2.2, 4.63);
      mark("+", 0, y + 5, 5.14, 1.9, 1.9);
    } else {
      cyl(9.95, 2.85, steel, 0, y, 2.95);
      ring(9.35, 0.12, steel, 0, y, 4.39);
      add(new T.CircleGeometry(9.28, 80), coinFace, 0, y, 4.39);
    }
  } else if (type === "resistor") {
    const angle = Math.atan2(pins[1][1] - pins[0][1], pins[1][0] - pins[0][0]),
      span = Math.hypot(...pins[0]) * 2;
    const axial = new T.Group();
    g.add(axial);
    axial.rotation.z = angle;
    const profile = [
      [-3.15, 0.65],
      [-2.93, 1.04],
      [-2.55, 1.13],
      [-1.85, 1.05],
      [-1.55, 0.93],
      [1.55, 0.93],
      [1.85, 1.05],
      [2.55, 1.13],
      [2.93, 1.04],
      [3.15, 0.65],
    ];
    const body = add(
      new T.LatheGeometry(
        profile.map(([y, r]) => new T.Vector2(r, y)),
        40,
      ),
      material(0xc99462),
      0,
      0,
      1.6,
    );
    body.rotation.z = -Math.PI / 2;
    axial.add(body);
    for (const [x, r, c] of [
      [-2.05, 1.095, 0x593123],
      [-0.84, 0.95, 0x1d1514],
      [0.42, 0.95, 0x663621],
      [2.12, 1.11, 0xb19a54],
    ]) {
      const band = add(
        new T.CylinderGeometry(r, r, 0.4, 48),
        material(c, 0.17),
        x,
        0,
        1.6,
      );
      band.rotation.z = Math.PI / 2;
      axial.add(band);
    }
    for (const s of [-1, 1])
      axial.add(
        wire([
          [(s * span) / 2, 0, -2.1],
          [(s * span) / 2, 0, 0.95],
          [s * (span / 2 - 0.45), 0, 1.6],
          [s * 3, 0, 1.6],
        ]),
      );
  } else if (type === "slide") {
    pins.forEach((p) => leg(p, 1));
    box(8.5, 3.5, 0.75, black, 0, 0, 0.5);
    box(8.8, 3.7, 2.85, steel, 0, 0, 2.17);
    box(5.8, 1.8, 0.14, graphite, 0, 0, 3.64);
    box(1.8, 1.55, 2.5, black, sw ? 1.7 : -1.7, 0, 4.92);
    for (const x of [-3.4, 3.4])
      for (const y of [-1.88, 1.88]) box(0.85, 0.16, 1.15, steel, x, y, 1.1);
  } else if (type === "fuse") {
    pins.forEach((p) => leg(p, 3.8));
    const wafer = add(
      new T.SphereGeometry(1, 40, 28),
      material(0xc68723),
      0,
      0,
      5.65,
    );
    wafer.scale.set(0.85, 3.35, 3.65);
    const text = mark("R050", 0.83, 0, 5.8, 3.4, 1.25, "#704622");
    text.rotation.set(Math.PI / 2, Math.PI / 2, 0, "ZXY");
  } else if (type === "trimmer") {
    pins.forEach((p) => leg(p, 1.5));
    box(6.8, 6.8, 4.4, blue, 0, 0.35, 2.6);
    cyl(1.9, 0.16, graphite, 0, 0.35, 4.88);
    cyl(1.57, 0.2, steel, 0, 0.35, 5);
    box(0.48, 2.8, 0.12, black, 0, 0.35, 5.13);
    box(2.8, 0.48, 0.12, black, 0, 0.35, 5.14);
    for (let i = 0; i < 10; i++) {
      const a = i * 0.49 + 0.48;
      const tick = box(
        0.16,
        0.56,
        0.06,
        graphite,
        2.32 * Math.cos(a),
        0.35 + 2.32 * Math.sin(a),
        4.85,
      );
      tick.rotation.z = a - Math.PI / 2;
    }
    mark("3362", 0, 2.91, 4.85, 2.9, 0.66, "#163261");
  } else if (type === "light") {
    pins.forEach((p) =>
      wire([
        [...p, -2.1],
        [...p, 1.7],
        [p[0], p[1] * 0.31, 3.8],
      ]),
    );
    cyl(2.55, 1.1, material(0xb16c46), 0, 0, 4.2);
    cyl(2.45, 0.15, material(0xe5cc9d), 0, 0, 4.83);
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const x = -1.45 + i * 0.72;
      let yy = Math.sqrt(3.1 - x * x);
      pts.push([x, i % 2 ? yy : -yy, 4.94], [x, i % 2 ? -yy : yy, 4.94]);
    }
    wire(pts, 0.145, material(0x843322));
  } else if (type === "transistor" || type === "music") {
    const body = new T.Shape();
    body.moveTo(-2.38, -0.95);
    body.lineTo(2.38, -0.95);
    body.bezierCurveTo(3, 2.8, -3, 2.8, -2.38, -0.95);
    const pkg = add(
      new T.ExtrudeGeometry(body, {
        depth: 4.3,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.12,
        bevelThickness: 0.12,
      }),
      black,
      0,
      0,
      3.1,
    );
    const angle = type === "transistor" ? (3 * Math.PI) / 4 : 0;
    pkg.rotation.z = angle;
    // Flat face towards the TR1 silkscreen diagonal. E-C-B pin order (front view).
    const order = type === "transistor" ? [2, 1, 0] : [1, 0, 2];
    order.forEach((n, i) => {
      const a = (i - 1) * 1.24;
      wire([
        [...pins[n], -2.1],
        [...pins[n], 0.8],
        [a * Math.cos(angle), a * Math.sin(angle), 2.7],
        [a * Math.cos(angle), a * Math.sin(angle), 3.4],
      ]);
    });
    const tag = mark(
      type === "transistor" ? "C1815" : "MELODY",
      0,
      0,
      0,
      3.5,
      0.85,
      "#b1b4ad",
    );
    tag.rotation.set(Math.PI / 2, 0, angle, "ZXY");
    tag.position.set(Math.sin(angle) * 0.98, -Math.cos(angle) * 0.98, 5.7);
  } else if (type === "lead") {
    if (Math.abs(pins[0][1] - pins[1][1]) < 7) {
      // Short insulated jumper on the return track, beside the speaker.
      pins.forEach((p) => leg(p, 1.2));
      wire(
        [
          [...pins[0], 1.2],
          [-0.4, 2, 1.6],
          [-0.4, -2, 1.6],
          [...pins[1], 1.2],
        ],
        0.54,
        insulation,
      );
    } else {
      // Two exposed contacts. The ends meet only while the sensor is closed.
      pins.forEach((p, i) => {
        const side = i === 0 ? 1 : -1;
        const gap = active ? 0.23 : 1.85;
        leg(p, 1.5);
        const end = [-4, side * gap, 6];
        const curve = new T.CatmullRomCurve3(
          [
            [...p, 1.2],
            [p[0] - 0.65, p[1], 4],
            [-2.6, side * (gap + 0.65), 5.7],
            end,
          ].map((q) => V(...q)),
        );
        add(new T.TubeGeometry(curve, 24, 0.55, 12, false), insulation);
        wire([end, [-7, side * gap, 6]], 0.24, gold);
      });
    }
  } else if (type === "reed" || type === "tilt") {
    const tilt = type === "tilt";
    const z = tilt ? 3.6 : 5.4;
    pins.forEach((p) => {
      wire([
        [...p, -2.1],
        [...p, z],
      ]);
      if (!tilt)
        wire(
          [
            [...p, 0.45],
            [...p, z - 0.5],
          ],
          0.44,
          white,
        );
    });
    add(
      new T.CylinderGeometry(
        tilt ? 1.72 : 1.02,
        tilt ? 1.72 : 1.02,
        tilt ? 7.8 : 8.3,
        32,
      ),
      tilt ? gold : graphite,
      0,
      0,
      z,
    );
    for (const sign of [-1, 1])
      wire([
        [0, sign * (tilt ? 3.9 : 4.15), z],
        [...pins[sign > 0 ? 0 : 1], z],
      ]);
  } else if (type === "motor") {
    const x = -2,
      y = 1;
    for (const [i, p] of pins.entries()) {
      wire(
        [
          [...p, -2.1],
          [...p, 0.7],
          [p[0] + 0.8, p[1] * 0.78, 1.2],
          [x + 4, y + i, 1.6],
        ],
        0.32,
        i ? black : red,
      );
    }
    cyl(5.2, 2.9, steel, x, y, 1.9);
    cyl(4.95, 0.21, graphite, x, y, 3.44);
    ring(4.97, 0.12, steel, x, y, 3.42);
  } else if (Object.hasOwn(ledColors, type)) {
    pins.forEach((p, i) =>
      wire([
        [...p, -2.1],
        [...p, 0.7],
        [0, i ? -0.65 : 0.65, 2.4],
      ]),
    );
    const clear = type === "whiteLed";
    const [tint, lit, emission] = ledColors[type];
    if (active) {
      const glow = new T.PointLight(emission, 55, 14);
      glow.position.z = 4.8;
      g.add(glow);
    }
    const lens = material(active ? lit : tint, 0.08, 0.16);
    lens.transparent = true;
    lens.opacity = clear ? (active ? 0.9 : 0.35) : 0.86;
    lens.emissive.set(active ? emission : 0x000000);
    lens.emissiveIntensity = active ? 2 : 0.18;
    cyl(2.83, 0.7, lens, 0, 0, 1.95);
    cyl(2.5, 3.05, lens, 0, 0, 3.8);
    add(
      new T.SphereGeometry(2.5, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      lens,
      0,
      0,
      5.32,
    ).rotation.x = Math.PI / 2;
    box(0.45, 1.2, 1.8, steel, 0, 0.53, 3.2);
  } else if (type === "piezo") {
    pins.forEach((p) =>
      wire([
        [...p, -2.1],
        [...p, 0.5],
        [p[0] * 0.6, p[1] * 0.55, 1.3],
      ]),
    );
    cyl(6.25, 4.8, black, 0, 0, 3.65);
    ring(5.9, 0.14, graphite, 0, 0, 6.06);
    cyl(1.1, 0.07, graphite, 0, 0, 6.08);
  }
  g.position.set(...center, 0);
  return g;
}
