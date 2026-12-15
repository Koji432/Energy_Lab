// Draw in screen space so the current and fault location stay legible at any zoom.
export function createFlow(host, project) {
  const canvas = document.createElement("canvas");
  canvas.className = "trace";
  canvas.hidden = true;
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const ctx = canvas.getContext("2d");
  let paths = [],
    result = null,
    progress = 0,
    maxLength = 0,
    frame = 0,
    finished = false;
  function clear() {
    cancelAnimationFrame(frame);
    result = null;
    paths = [];
    canvas.hidden = true;
  }
  function draw() {
    if (!result) return;
    const width = host.clientWidth,
      height = host.clientHeight,
      ratio = Math.min(devicePixelRatio, 2);
    if (
      canvas.width !== Math.round(width * ratio) ||
      canvas.height !== Math.round(height * ratio)
    ) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = finished && !result.issue ? 0.52 : 1;
    for (const { points, lengths } of paths) {
      let distance = progress,
        head = project(points[0]),
        last = head;
      ctx.beginPath();
      ctx.moveTo(...head);
      for (let i = 1; i < points.length && distance > 0; i++) {
        const len = lengths[i];
        if (!len) continue;
        const fraction = Math.min(1, distance / len),
          a = points[i - 1],
          b = points[i];
        last = head;
        head = project([
          a[0] + (b[0] - a[0]) * fraction,
          a[1] + (b[1] - a[1]) * fraction,
        ]);
        ctx.lineTo(...head);
        distance -= len;
      }
      ctx.strokeStyle = "#103c78";
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.strokeStyle = "#54c5ff";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      if (!finished) {
        const angle = Math.atan2(head[1] - last[1], head[0] - last[0]);
        ctx.save();
        ctx.translate(...head);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(6.5, 0);
        ctx.lineTo(-4.5, -4.8);
        ctx.lineTo(-4.5, 4.8);
        ctx.closePath();
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = "#154f92";
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    if (finished && paths.length && (result.issue || result.on)) {
      const [x, y] = project(paths.at(-1).points.at(-1));
      const bad = !!result.issue;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, 2 * Math.PI);
      ctx.fillStyle = bad ? "#b92832" : "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = bad ? "white" : "#087838";
      ctx.beginPath();
      if (bad) {
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 4, y + 4);
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 4, y + 4);
      } else ctx.arc(x, y, 7.2, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }
  function start(next, done, instant = false) {
    clear();
    result = next;
    canvas.hidden = false;
    progress = 0;
    finished = false;
    maxLength = 0;
    paths = next.routes.map((points) => {
      const lengths = points.map(([x, y], i) =>
        i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0,
      );
      maxLength = Math.max(
        maxLength,
        lengths.reduce((a, b) => a + b, 0),
      );
      return { points, lengths };
    });
    const duration =
      instant || matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : Math.min(3200, maxLength * 17);
    const begin = performance.now();
    function tick(now) {
      const fraction = duration
        ? Math.min(1, Math.max(0, (now - begin) / duration))
        : 1;
      progress = fraction * maxLength + 0.00001;
      finished = fraction === 1;
      draw();
      if (finished) done();
      else frame = requestAnimationFrame(tick);
    }
    tick(begin);
  }
  return { start, draw, clear };
}
