import * as T from "three";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";
import { model, disposeGroup } from "./models.js";
import { sensorControls } from "./sensors.js";
import { createFlow } from "./flow.js";
import { liftPart } from "./hand.js";
import { footprints } from "./circuit.js";

function lighting(scene, renderer) {
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.04);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.72;
  room.dispose();
  pmrem.dispose();
  const sky = new T.HemisphereLight(0xfff9ed, 0xc2d3d1, 0.68);
  scene.add(sky);
  const light = new T.DirectionalLight(0xfff8e8, 1.4);
  light.position.set(-30, 55, 85);
  scene.add(light);
  return { lamp: light, sky };
}
function boardMesh(data, textures) {
  const shape = new T.Shape();
  shape.moveTo(-48.25, -25);
  shape.lineTo(48.25, -25);
  shape.lineTo(48.25, 25);
  shape.lineTo(-48.25, 25);
  shape.closePath();
  for (const [points, r] of [
    [data.mounts, 1.45],
    [data.boss, 0.59],
    [Object.values(data.pins).flat(), 0.36],
  ]) {
    for (const [x, y] of points) {
      const h = new T.Path();
      h.absarc(x, y, r, 0, 2 * Math.PI, true);
      shape.holes.push(h);
    }
  }
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 1.55,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.translate(0, 0, -1.55);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv,
    normal = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, pos.getX(i) / 96.5 + 0.5, pos.getY(i) / 50 + 0.5);
  for (const group of geo.groups.slice()) {
    if (group.materialIndex !== 0) continue;
    const first = group.start,
      count = group.count;
    let start = first,
      index = normal.getZ(first) > 0 ? 0 : 2;
    geo.groups.splice(geo.groups.indexOf(group), 1);
    for (let i = first + 3; i < first + count; i += 3) {
      const next = normal.getZ(i) > 0 ? 0 : 2;
      if (next !== index) {
        geo.addGroup(start, i - start, index);
        start = i;
        index = next;
      }
    }
    geo.addGroup(start, first + count - start, index);
  }
  const face = (tex) =>
    new T.MeshStandardMaterial({
      color: 0xc7c2b4,
      map: tex,
      roughness: 0.89,
      metalness: 0,
      envMapIntensity: 0.13,
    });
  const mesh = new T.Mesh(geo, [
    face(textures[0]),
    new T.MeshStandardMaterial({ color: 0x777453, roughness: 0.9 }),
    face(textures[1]),
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
export async function createView(host, data, onPointer) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0xffffff, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.prepend(renderer.domElement);
  const scene = new T.Scene(),
    root = new T.Group(),
    components = new T.Group();
  const pivot = new T.Group();
  scene.add(pivot);
  pivot.add(root);
  root.add(components);
  const { lamp, sky } = lighting(scene, renderer);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, {
    left: -66,
    right: 66,
    bottom: -66,
    top: 66,
    far: 200,
  });
  lamp.shadow.normalBias = 0.08;
  lamp.shadow.bias = -0.00018;
  const textures = await Promise.all(
    ["front", "back"].map((f) =>
      new T.TextureLoader().loadAsync("./assets/" + f + ".webp"),
    ),
  );
  textures.forEach((t) => {
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  });
  root.add(boardMesh(data, textures));
  const camera = new T.OrthographicCamera(-70, 70, 45, -45, 0.1, 500);
  camera.position.z = 160;
  const slots = footprints(data),
    ray = new T.Raycaster(),
    vec = new T.Vector2();
  let zoom = 1,
    view = "3D",
    requested = false,
    vibrating = null;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const project = ([x, y, z = 0.2]) => {
    const v = root.localToWorld(new T.Vector3(x, y, z)).project(camera);
    return [
      (v.x * 0.5 + 0.5) * host.clientWidth,
      (0.5 - v.y * 0.5) * host.clientHeight,
    ];
  };
  const flow = createFlow(host, project);
  const controls = sensorControls(host, renderer.domElement, project, (value) =>
    onPointer("stimulus", value),
  );
  let tiltTarget = 0,
    tiltStart = 0,
    tiltTime = 0;
  const draw = (now) => {
    requested = false;
    if (pivot.rotation.x !== tiltTarget) {
      const t = reduceMotion.matches
        ? 1
        : T.MathUtils.clamp((now - tiltTime) / 320, 0, 1);
      pivot.rotation.x =
        t === 1
          ? tiltTarget
          : T.MathUtils.lerp(tiltStart, tiltTarget, t * t * (3 - 2 * t));
      if (t < 1) invalidate();
    }
    if (vibrating && !reduceMotion.matches) {
      vibrating.rotation.z = 0.017 * Math.sin(now * 0.14);
      invalidate();
    }
    renderer.render(scene, camera);
    align();
    controls.align();
    flow.draw();
  };
  const invalidate = () => {
    if (!requested) {
      requested = true;
      requestAnimationFrame(draw);
    }
  };
  const resize = () => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const units = Math.max(119 / w, 75 / h) / zoom;
    camera.left = (-w * units) / 2;
    camera.right = -camera.left;
    camera.top = (h * units) / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    invalidate();
  };
  const markerLayer = document.createElement("div");
  markerLayer.className = "marker-layer";
  host.append(markerLayer);
  let markers = [];
  function align() {
    const occupied = [];
    for (const marker of markers) {
      const { el, point, line } = marker,
        v = root.localToWorld(point.clone()).project(camera);
      const x = (v.x * 0.5 + 0.5) * host.clientWidth,
        y = (-v.y * 0.5 + 0.5) * host.clientHeight;
      marker.x = x;
      marker.y = y;
      const width = el.offsetWidth,
        height = el.offsetHeight;
      const labelX = T.MathUtils.clamp(
        x,
        width / 2 + 3,
        host.clientWidth - width / 2 - 3,
      );
      const positions = [0, -1, 1, -2, 2, -3, 3].map((i) =>
        T.MathUtils.clamp(
          y + i * (height + 6),
          height / 2 + 3,
          host.clientHeight - height / 2 - 3,
        ),
      );
      const labelY =
        positions.find((c) =>
          occupied.every(
            (r) =>
              Math.abs(labelX - r.x) > (width + r.w) / 2 + 4 ||
              Math.abs(c - r.y) > (height + r.h) / 2 + 3,
          ),
        ) ?? y;
      occupied.push({ x: labelX, y: labelY, w: width, h: height });
      el.style.left = labelX + "px";
      el.style.top = labelY + "px";
      line.style.left = x + "px";
      line.style.top = y + "px";
      line.style.width = Math.hypot(labelX - x, labelY - y) + "px";
      line.style.transform =
        "rotate(" + Math.atan2(labelY - y, labelX - x) + "rad)";
    }
  }
  function markSlots(list, choose) {
    markers = [];
    markerLayer.replaceChildren();
    for (const id of list) {
      const pts = slots[id];
      const v = pts
        .reduce(
          (sum, [x, y]) => sum.add(new T.Vector3(x, y, 0)),
          new T.Vector3(),
        )
        .divideScalar(pts.length);
      v.z = 1.35;
      const el = document.createElement("button");
      el.className = "target";
      el.textContent = id === "CELL" ? "E1" : id;
      el.setAttribute("aria-label", el.textContent + " に配置");
      el.onclick = () => choose(id);
      const line = document.createElement("i");
      line.className = "target-line";
      markerLayer.prepend(line);
      markerLayer.append(el);
      markers.push({ el, point: v, line });
    }
    camera.updateMatrixWorld();
    align();
    invalidate();
  }
  function setView(next) {
    view = next;
    if (next === "3D") root.rotation.set(-0.48, -0.11, -0.075, "YXZ");
    else root.rotation.set(0, next === "裏面" ? Math.PI : 0, 0, "YXZ");
    invalidate();
  }
  let lastBoard, lastSignal;
  function update(
    board,
    active = [],
    power = false,
    sensor = null,
    pressed = false,
  ) {
    const signal = [power, sensor, pressed, ...active].join("|");
    if (board === lastBoard && signal === lastSignal) return;
    lastBoard = board;
    lastSignal = signal;
    const sensorSlot = board.SENSOR2 ? "SENSOR2" : "SENSOR1";
    controls.update(sensor, pressed, slots[sensorSlot]);
    if (!sensor) pivot.rotation.x = 0;
    const tilt = sensor === "tilt" && pressed ? -0.52 : 0;
    if (tilt !== tiltTarget) {
      tiltStart = pivot.rotation.x;
      tiltTime = performance.now();
      tiltTarget = tilt;
    }
    const dark = sensor === "light" && !pressed;
    lamp.intensity = dark ? 0.17 : 1.4;
    scene.environmentIntensity = dark ? 0.07 : 0.72;
    sky.intensity = dark ? 0.12 : 0.68;
    vibrating = null;
    components.children.slice().forEach((c) => {
      components.remove(c);
      disposeGroup(c);
    });
    for (const [slot, type] of Object.entries(board)) {
      const m = model(type, slots[slot], {
        active:
          active.includes(slot) ||
          (sensor === "lead" && slot === sensorSlot && pressed),
        sw: power,
      });
      m.userData.slot = slot;
      components.add(m);
      if (type === "motor" && active.includes(slot)) vibrating = m;
    }
    invalidate();
  }
  function hit(e) {
    const r = host.getBoundingClientRect();
    vec.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
    ray.setFromCamera(vec, camera);
    const hit = ray.intersectObjects(root.children, true)[0];
    let o = hit?.object;
    while (o && !o.userData.slot) o = o.parent;
    return o?.userData.slot;
  }
  const canvas = renderer.domElement;
  let drag = null;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const slot = hit(e);
    if (slot && !markers.length) {
      onPointer("partdown", { slot, event: e });
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      rx: root.rotation.x,
      ry: root.rotation.y,
      moved: false,
    };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved && !markers.length) {
      root.rotation.x = drag.rx + dy * 0.009;
      root.rotation.y = drag.ry + dx * 0.009;
      view = "3D";
      onPointer("view", view);
      invalidate();
    }
  };
  canvas.onpointerup = (e) => {
    if (drag && !drag.moved) onPointer("select", hit(e));
    drag = null;
  };
  canvas.onpointercancel = () => (drag = null);
  const setZoom = (n) => {
    zoom = Math.min(2.4, Math.max(0.6, Math.round(n * 100) / 100));
    onPointer("zoom", zoom);
    resize();
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    },
    { passive: false },
  );
  function lift(type, source, ids, start) {
    const normal = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    if (normal.z < 0.35) {
      setView("表面");
      onPointer("view", "表面");
    }
    return liftPart({
      root,
      camera,
      host,
      components,
      slots,
      type,
      source,
      ids,
      start,
      redraw: invalidate,
    });
  }
  new ResizeObserver(resize).observe(host);
  setView("3D");
  resize();
  return {
    update,
    setView,
    markSlots,
    lift,
    flow,
    zoomBy: (d) => setZoom(zoom + d),
    reset: () => {
      setZoom(1);
      setView("3D");
    },
  };
}
