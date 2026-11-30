/* ---------- 大箭头：朝向 + 到达方向 + 进度环 ---------- */

import { norm360, angleDiff } from "./util.js";

const CX = 120;
const CY = 120;

export class Arrow {
  constructor(svg) {
    this.svg = svg;
    this.wrap = svg ? svg.closest(".arrowwrap") : null;
    this.rotor = svg ? svg.querySelector("#arrowRotor") : null;
    this.head = svg ? svg.querySelector("#arrowHead") : null;
    this.ring = svg ? svg.querySelector("#arrowRing") : null;
    this.bar = document.querySelector("#arrowProgress");

    this.heading = 0;
    this.headingTarget = 0;
    this.hVel = 0;
    this.bearing = 0;
    this.bearingTarget = 0;
    this.bVel = 0;
    this.progress = 0;
    this.progressTarget = 0;
    this._last = 0;
    this._loop = this._loop.bind(this);
    this._apply();
    if (svg) requestAnimationFrame(this._loop);
  }

  setHeading(deg) {
    this.headingTarget = norm360(Number.isFinite(deg) ? deg : 0);
  }

  setBearing(deg, { kick = false } = {}) {
    this.bearingTarget = norm360(deg);
    if (kick) this.bearing = norm360(this.bearingTarget - 300);
  }

  setProgress(p) {
    this.progressTarget = Math.max(0, Math.min(1, p));
  }

  arm() {
    this.wrap?.classList.add("is-armed");
  }

  disarm() {
    this.wrap?.classList.remove("is-armed");
  }

  reset() {
    this.heading = this.headingTarget;
    this.bearing = this.bearingTarget;
    this.hVel = 0;
    this.bVel = 0;
    this.progress = 0;
    this._apply();
  }

  _loop(now) {
    const dt = this._last ? Math.min(0.05, (now - this._last) / 1000) : 0.016;
    this._last = now;

    const dh = angleDiff(this.heading, this.headingTarget);
    this.hVel += (dh * 110 - this.hVel * 19) * dt;
    this.heading = norm360(this.heading + this.hVel * dt);

    const db = angleDiff(this.bearing, this.bearingTarget);
    this.bVel += (db * 160 - this.bVel * 21) * dt;
    this.bearing = norm360(this.bearing + this.bVel * dt);

    this.progress += (this.progressTarget - this.progress) * Math.min(1, dt * 6);

    this._apply();
    requestAnimationFrame(this._loop);
  }

  _apply() {
    this.rotor?.setAttribute("transform", `rotate(${(-this.heading).toFixed(2)} ${CX} ${CY})`);
    this.head?.setAttribute("transform", `rotate(${this.bearing.toFixed(2)} ${CX} ${CY})`);
    if (this.ring) this.ring.style.strokeDashoffset = String(1000 * (1 - this.progress));
    if (this.bar) this.bar.style.transform = `scaleX(${this.progress.toFixed(3)})`;
  }
}
