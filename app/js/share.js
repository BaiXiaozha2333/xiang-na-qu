/* ---------- 抵达卡片：Canvas 生成、分享 / 下载 ---------- */

import { fitTrace } from "./trace.js";
import { formatMetersFull, formatDuration, degLabel } from "./util.js";

const W = 1080;
const H = 1350;
const PAPER = "#ffffff";
const INK = "#0a2fca";
const RED = "#0a2fca";
const GREY = "rgba(10,47,202,.5)";
const LINE = "rgba(10,47,202,.14)";
const CN = '"PingFang SC","HarmonyOS Sans SC","Source Han Sans SC","Microsoft YaHei",sans-serif';
const DISPLAY = 'Outfit, Archivo, "PingFang SC", sans-serif';
const UI = 'Outfit, "PingFang SC", "Microsoft YaHei", sans-serif';

function txt(ctx, str, x, y, o = {}) {
  const {
    size = 24, weight = 400, family = CN, color = INK,
    align = "left", spacing = 0,
  } = o;
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if (spacing && "letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function spacedWidth(ctx, str, size, weight, family, spacing) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

function fitName(ctx, name, maxWidth, maxSize = 88, minSize = 46) {
  let size = maxSize;
  while (size > minSize) {
    ctx.save();
    ctx.font = `900 ${size}px ${CN}`;
    const w = ctx.measureText(name).width;
    ctx.restore();
    if (w <= maxWidth) return size;
    size -= 4;
  }
  return minSize;
}

function drawMark(ctx, x, y, s) {
  const r = s * 0.28;
  ctx.fillStyle = INK;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, s, s, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + s, y, x + s, y + s, r);
    ctx.arcTo(x + s, y + s, x, y + s, r);
    ctx.arcTo(x, y + s, x, y, r);
    ctx.arcTo(x, y, x + s, y, r);
  }
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = Math.max(2, s * 0.08);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + s * 0.5, y + s * 0.76);
  ctx.lineTo(x + s * 0.5, y + s * 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + s * 0.3, y + s * 0.48);
  ctx.lineTo(x + s * 0.5, y + s * 0.26);
  ctx.lineTo(x + s * 0.7, y + s * 0.48);
  ctx.stroke();
}

function drawGrid(ctx) {
  ctx.save();
  ctx.strokeStyle = "rgba(10,47,202,.05)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 90) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlobs(ctx) {
  const g1 = ctx.createRadialGradient(W * 0.92, 90, 0, W * 0.92, 90, 640);
  g1.addColorStop(0, "rgba(219,229,255,.95)");
  g1.addColorStop(1, "rgba(219,229,255,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.08, H - 80, 0, W * 0.08, H - 80, 620);
  g2.addColorStop(0, "rgba(232,237,255,.95)");
  g2.addColorStop(1, "rgba(232,237,255,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
}

function fmtDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function drawTrace(ctx, note) {
  const box = { x: 64, y: 742, w: 952, h: 330 };
  ctx.save();
  ctx.fillStyle = "rgba(244,246,255,.85)";
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

  // 内部网格
  ctx.strokeStyle = "rgba(10,47,202,.055)";
  ctx.lineWidth = 1;
  for (let x = box.x + 40; x < box.x + box.w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, box.y + 1);
    ctx.lineTo(x, box.y + box.h - 1);
    ctx.stroke();
  }
  for (let y = box.y + 40; y < box.y + box.h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(box.x + 1, y);
    ctx.lineTo(box.x + box.w - 1, y);
    ctx.stroke();
  }

  txt(ctx, "轨迹", box.x + 18, box.y - 20, {
    size: 13, weight: 400, family: UI, color: GREY, spacing: 3,
  });
  txt(ctx, "N ↑", box.x + box.w - 18, box.y - 20, {
    size: 13, family: UI, color: GREY, align: "right", spacing: 2,
  });

  const fit = fitTrace(note.track || [], box.w - 60, box.h - 60, 26);
  if (fit) {
    ctx.save();
    ctx.translate(box.x + 30, box.y + 30);

    // 直线（终点方向）作为对照
    ctx.save();
    ctx.setLineDash([7, 9]);
    ctx.strokeStyle = "rgba(10,47,202,.2)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fit.start[0], fit.start[1]);
    ctx.lineTo(fit.end[0], fit.end[1]);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    fit.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(fit.start[0], fit.start[1], 7, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(fit.end[0], fit.end[1], 16, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(10,47,202,.28)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(fit.end[0], fit.end[1], 8, 0, Math.PI * 2);
    ctx.fillStyle = RED;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = "rgba(10,47,202,.25)";
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(box.x + 80, box.y + box.h / 2);
    ctx.lineTo(box.x + box.w - 80, box.y + box.h / 2);
    ctx.stroke();
    txt(ctx, "没有记录到轨迹", box.x + box.w / 2, box.y + box.h / 2 - 18, {
      size: 16, family: UI, color: GREY, align: "center", spacing: 2,
    });
    ctx.restore();
  }
  ctx.restore();
}

export async function renderCard(note) {
  try { await document.fonts.ready; } catch { /* noop */ }
  try {
    await Promise.all([
      document.fonts.load('400 42px Outfit'),
      document.fonts.load('600 24px Outfit'),
    ]);
  } catch { /* noop */ }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  drawBlobs(ctx);
  drawGrid(ctx);
  ctx.fillStyle = RED;
  ctx.fillRect(0, 0, W, 10);

  // 品牌
  drawMark(ctx, 64, 72, 46);
  txt(ctx, "向哪去", 130, 112, { size: 34, weight: 900, spacing: 3 });
  txt(ctx, "WHERE TO?", 132, 138, { size: 10, family: UI, color: GREY, spacing: 5 });

  txt(ctx, "抵达记录", W - 64, 108, {
    size: 12, family: UI, color: GREY, align: "right", spacing: 3,
  });

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(64, 178.5);
  ctx.lineTo(W - 64, 178.5);
  ctx.stroke();

  // ARRIVED
  ctx.fillStyle = RED;
  ctx.fillRect(64, 226, 9, 9);
  txt(ctx, "ARRIVED / 抵达", 86, 237, { size: 13, family: UI, color: GREY, spacing: 3 });

  // 名称
  const name = note.name || "一处无名之地";
  const size = fitName(ctx, name, 940, 88, 48);
  txt(ctx, name, 64, 330, { size, weight: 900, spacing: -1 });
  txt(ctx, note.area || "", 64, 382, { size: 22, color: GREY, spacing: 0.5 });

  // 数据
  const statsY = 512;
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(64, statsY + 0.5);
  ctx.lineTo(W - 64, statsY + 0.5);
  ctx.stroke();
  const stats = [
    ["直线距离", formatMetersFull(note.distance || 0)],
    ["用时", formatDuration((note.duration || 0) * 1000)],
    ["方位", degLabel(note.bearing || 0)],
    ["步数约", String(note.steps || 0)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 64 + i * 238;
    txt(ctx, label, x, statsY + 34, { size: 12, family: UI, color: GREY, spacing: 2.5 });
    txt(ctx, value, x, statsY + 86, { size: 42, family: DISPLAY, color: INK, spacing: 0.5 });
    if (i > 0) {
      ctx.strokeStyle = "rgba(10,47,202,.1)";
      ctx.beginPath();
      ctx.moveTo(x - 22.5, statsY + 12);
      ctx.lineTo(x - 22.5, statsY + 108);
      ctx.stroke();
    }
  });
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(64, statsY + 118.5);
  ctx.lineTo(W - 64, statsY + 118.5);
  ctx.stroke();

  drawTrace(ctx, note);

  // 底部
  ctx.fillStyle = RED;
  ctx.fillRect(0, H - 10, W, 10);
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(64, 1216.5);
  ctx.lineTo(W - 64, 1216.5);
  ctx.stroke();

  ctx.fillStyle = RED;
  ctx.fillRect(64, 1242, 7, 7);
  txt(ctx, "向哪去 · XIANG NA QU", 82, 1252, {
    size: 12, family: UI, color: GREY, spacing: 3,
  });
  txt(ctx, fmtDate(note.at), W - 64, 1252, {
    size: 12, family: UI, color: GREY, align: "right", spacing: 2,
  });
  txt(ctx, `坐标 ${Number(note.lat).toFixed(5)}, ${Number(note.lng).toFixed(5)}`, W - 64, 1280, {
    size: 11, family: UI, color: "rgba(10,47,202,.32)", align: "right", spacing: 1,
  });

  return canvas;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * 生成并分享卡片。
 * @returns {Promise<'shared'|'downloaded'|'canceled'>}
 */
export async function shareCard(note) {
  const canvas = await renderCard(note);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("canvas export failed");

  const safe = String(note.name || "place").replace(/[\\/:*?"<>|\s]+/g, "-").slice(0, 24);
  const filename = `xiangnaqu-${safe}.png`;
  const file = new File([blob], filename, { type: "image/png" });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: "向哪去",
        text: `我走到了 ${note.name || "一处无名之地"}。${note.area || ""}`,
      });
      return "shared";
    } catch (err) {
      if (err && err.name === "AbortError") return "canceled";
    }
  }

  download(blob, filename);
  return "downloaded";
}
