// All positions are in board coordinates. The pin spacing and orientation of
// the part in the hand come from the actual footprint it is being offered to.
import * as T from "three";
import { model, disposeGroup } from "./models.js";

export function liftPart({
  root,
  camera,
  host,
  components,
  slots,
  type,
  source,
  ids,
  start,
  redraw,
}) {
  const group = new T.Group();
  root.add(group);
  const guides = new T.Group();
  group.add(guides);
  const ring = new T.RingGeometry(0.58, 0.92, 24);
  const base = new T.MeshBasicMaterial({ color: 0x3e9af2, side: T.DoubleSide }),
    ready = new T.MeshBasicMaterial({ color: 0xd8f3ff, side: T.DoubleSide });
  const centers = new Map();
  for (const id of ids) {
    const pins = slots[id],
      center = new T.Vector2();
    for (const [x, y] of pins) {
      center.add(new T.Vector2(x, y));
      const guide = new T.Mesh(ring, base);
      guide.position.set(x, y, 0.12);
      guide.userData.slot = id;
      guides.add(guide);
    }
    centers.set(id, center.divideScalar(pins.length));
  }
  const hidden = components.children.filter(
    (c) =>
      source &&
      (c.userData.slot === source ||
        (source === "E1" && c.userData.slot === "CELL")),
  );
  hidden.forEach((c) => (c.visible = false));
  const image = document.createElement("img");
  image.src = "./assets/" + type + ".png?v=9";
  image.alt = "";
  image.className = "held-image";
  document.body.append(image);
  const ray = new T.Raycaster(),
    inverse = new T.Matrix4(),
    plane = new T.Plane(new T.Vector3(0, 0, 1), 0);
  function point(e) {
    const r = host.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      camera,
    );
    root.updateWorldMatrix(true, false);
    ray.ray.applyMatrix4(inverse.copy(root.matrixWorld).invert());
    return ray.ray.intersectPlane(plane, new T.Vector3());
  }
  const offset = new T.Vector2();
  if (source) {
    const p = point(start);
    if (p) offset.set(p.x, p.y).sub(centers.get(source));
  }
  let mesh = null,
    shape = null;
  function move(e) {
    const r = host.getBoundingClientRect(),
      inside =
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom;
    const p = point(e);
    image.hidden = inside && !!p;
    image.style.left = e.clientX + "px";
    image.style.top = e.clientY + "px";
    const outside =
      !inside || !p || Math.abs(p.x) > 48.25 || Math.abs(p.y) > 25;
    let target = null,
      best = Infinity;
    if (p) {
      const anchor = new T.Vector2(p.x, p.y).sub(offset);
      for (const id of ids) {
        const center = centers.get(id);
        let distance = anchor.distanceTo(center);
        if (!source && type !== "cell")
          for (const [x, y] of slots[id])
            distance = Math.min(distance, Math.hypot(x - p.x, y - p.y));
        if (distance < best) {
          best = distance;
          target = id;
        }
      }
      const shapeId = target;
      // At the edge of a socket the legs lift clear of the board.
      if (outside || best > 2) target = null;
      if (shapeId !== shape) {
        if (mesh) {
          group.remove(mesh);
          disposeGroup(mesh);
        }
        shape = shapeId;
        mesh = model(type, slots[shape]);
        group.add(mesh);
        if (source === "E1" && hidden.some((c) => c.userData.slot === "CELL")) {
          const cell = model("cell", slots.E1);
          cell.position.set(0, 0, 0);
          mesh.add(cell);
        }
      }
      const pos = target ? centers.get(target) : anchor;
      mesh.position.set(pos.x, pos.y, target ? 2.3 : 4.6);
      mesh.visible = inside;
    }
    for (const guide of guides.children)
      guide.material = guide.userData.slot === target ? ready : base;
    host.dataset.hold =
      source && outside ? "remove" : target ? "aligned" : "moving";
    redraw();
    return { target, outside };
  }
  function end() {
    image.remove();
    delete host.dataset.hold;
    root.remove(group);
    if (mesh) disposeGroup(mesh);
    ring.dispose();
    base.dispose();
    ready.dispose();
    hidden.forEach((c) => (c.visible = true));
    redraw();
  }
  return { move, end };
}
