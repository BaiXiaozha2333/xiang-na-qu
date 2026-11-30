/* ---------- 轨迹：把一段 GPS 点变成一张抽象路线图 ---------- */

const M_LAT = 110540;
const M_LNG = 111320;
const NS = "http://www.w3.org/2000/svg";

export function localXY(points) {
  if (!Array.isArray(points) || points.length < 2) return [];
  const [lat0, lng0] = points[0];
  const cos = Math.cos((lat0 * Math.PI) / 180) || 1;
  return points.map(([lat, lng]) => [(lng - lng0) * M_LNG * cos, (lat - lat0) * M_LAT]);
}

/**
 * 把轨迹等比缩放进 w×h 的盒子（北朝上），返回 SVG path 与坐标。
 */
export function fitTrace(points, w, h, pad = 12) {
  const xy = localXY(points);
  if (xy.length < 2) return null;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of xy) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const spanX = Math.max(maxX - minX, 0.5);
  const spanY = Math.max(maxY - minY, 0.5);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const usedW = spanX * scale;
  const usedH = spanY * scale;
  const ox = (w - usedW) / 2;
  const oy = (h - usedH) / 2;

  const pts = xy.map(([x, y]) => [
    ox + (x - minX) * scale,
    oy + (maxY - y) * scale,
  ]);

  const d = pts
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(" ");

  return {
    d,
    pts,
    start: pts[0],
    end: pts[pts.length - 1],
    scale,
    spanX,
    spanY,
  };
}

function node(name, attrs) {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}

/** 画进一个 <svg> 元素（尺寸按当前布局计算） */
export function renderTraceInto(svg, points, pad = 10) {
  if (!svg) return false;
  const w = Math.max(40, svg.clientWidth || 640);
  const h = Math.max(32, svg.clientHeight || 84);
  const u = Math.max(w, h);
  const rStart = Math.min(3.4, Math.max(1.4, u * 0.011));
  const rEnd = Math.min(4.6, Math.max(2, u * 0.015));
  const rHalo = Math.min(9, Math.max(4, u * 0.03));
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.replaceChildren();

  const fit = fitTrace(points, w, h, pad);
  if (!fit) return false;

  svg.appendChild(node("line", {
    x1: fit.start[0].toFixed(1), y1: fit.start[1].toFixed(1),
    x2: fit.end[0].toFixed(1), y2: fit.end[1].toFixed(1),
    class: "trace-direct",
  }));
  svg.appendChild(node("path", { d: fit.d, class: "trace-line" }));
  svg.appendChild(node("circle", {
    cx: fit.start[0].toFixed(1), cy: fit.start[1].toFixed(1), r: rStart, class: "trace-start",
  }));
  svg.appendChild(node("circle", {
    cx: fit.end[0].toFixed(1), cy: fit.end[1].toFixed(1), r: rHalo, class: "trace-halo",
  }));
  svg.appendChild(node("circle", {
    cx: fit.end[0].toFixed(1), cy: fit.end[1].toFixed(1), r: rEnd, class: "trace-end",
  }));
  return true;
}
