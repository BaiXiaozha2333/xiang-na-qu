/* ---------- small math & format helpers ---------- */

export const R_EARTH = 6371008.8;

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;

export const norm360 = (a) => ((a % 360) + 360) % 360;

/** shortest signed angle from a to b, in (-180, 180] */
export function angleDiff(a, b) {
  const d = norm360(b - a);
  return d > 180 ? d - 360 : d;
}

export function lerpAngle(a, b, t) {
  return norm360(a + angleDiff(a, b) * t);
}

/** great-circle distance in meters */
export function haversine(lat1, lng1, lat2, lng2) {
  const p1 = rad(lat1), p2 = rad(lat2);
  const dp = p2 - p1;
  const dl = rad(lng2 - lng1);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** initial bearing from 1 -> 2, degrees clockwise from north */
export function bearingBetween(lat1, lng1, lat2, lng2) {
  const p1 = rad(lat1), p2 = rad(lat2);
  const dl = rad(lng2 - lng1);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return norm360(deg(Math.atan2(y, x)));
}

/** destination point given start, bearing and distance (meters) */
export function destinationPoint(lat, lng, brg, dist) {
  const d = dist / R_EARTH;
  const p1 = rad(lat), l1 = rad(lng), b = rad(brg);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(
    Math.sin(b) * Math.sin(d) * Math.cos(p1),
    Math.cos(d) - Math.sin(p1) * Math.sin(p2)
  );
  return { lat: deg(p2), lng: ((deg(l2) + 540) % 360) - 180 };
}

const THIN = "\u2009";
export function groupDigits(n) {
  const s = String(Math.max(0, Math.round(n)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
}
export const formatMeters = (m) => groupDigits(m);
export function formatMetersFull(m) {
  if (m >= 1000) {
    const km = m / 1000;
    return `${km.toFixed(km < 10 ? 2 : 1)} km`;
  }
  return `${Math.round(m)} m`;
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (x) => String(x).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

const COMPASS_16 = [
  "北", "北偏东", "东北", "东偏北",
  "东", "东偏南", "东南", "南偏东",
  "南", "南偏西", "西南", "西偏南",
  "西", "西偏北", "西北", "北偏西",
];
export function bearingLabel(brg) {
  const i = Math.round(norm360(brg) / 22.5) % 16;
  return COMPASS_16[i];
}
export function degLabel(brg) {
  return `${String(Math.round(norm360(brg)) % 360).padStart(3, "0")}°`;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const reducedMotion = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* noop */ }
}
