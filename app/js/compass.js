/* ---------- 罗盘：绝对朝向 / 手动校准 ---------- */

import { norm360, lerpAngle } from "./util.js";

export class Compass extends EventTarget {
  constructor() {
    super();
    this.heading = null;
    this.source = "none"; // 'absolute' | 'none'
    this.manual = 0;
    this._enabled = false;
    this._nativeHandler = null;
    this._nativeHandle = null;
    this._onOrient = this._onOrient.bind(this);
  }

  get native() {
    return typeof window !== "undefined" ? (window.Capacitor?.Plugins?.NativeCompass || null) : null;
  }

  get supported() {
    if (this.native) return true;
    return typeof window !== "undefined" && "DeviceOrientationEvent" in window;
  }

  get ready() {
    return this.source === "absolute" && this.heading !== null;
  }

  /** 必须在用户手势里调用（iOS 会弹权限） */
  async enable() {
    if (this._enabled) return this.ready;
    this._enabled = true;

    if (this.native) {
      this._nativeHandler = (e) => {
        const a = e.detail ? e.detail.azimuth : null;
        if (typeof a === "number" && Number.isFinite(a)) {
          this.heading = this.heading === null ? norm360(a) : lerpAngle(this.heading, norm360(a), 0.32);
          this._setSource("absolute");
        }
      };
      try {
        this._nativeHandle = await this.native.addListener("heading", this._nativeHandler);
        await this.native.start();
      } catch {
        this._enabled = false;
        this._setSource("none");
        return false;
      }
      await new Promise((resolve) => {
        const started = performance.now();
        const tick = () => {
          if (this.heading !== null) return resolve();
          if (performance.now() - started > 1800) return resolve();
          setTimeout(tick, 60);
        };
        tick();
      });
      if (this.heading === null) {
        this._enabled = false;
        this._setSource("none");
      }
      if (this.ready) return true;
      // 原生传感器没有给出读数时，继续尝试 WebView 的方向事件
    }

    if (!this.supported) {
      this._enabled = false;
      this._setSource("none");
      return false;
    }

    const DOE = window.DeviceOrientationEvent;
    if (typeof DOE.requestPermission === "function") {
      try {
        const res = await DOE.requestPermission();
        if (res !== "granted") {
          this._enabled = false;
          this._setSource("none");
          return false;
        }
      } catch {
        this._enabled = false;
        this._setSource("none");
        return false;
      }
    }

    window.addEventListener("deviceorientationabsolute", this._onOrient, true);
    window.addEventListener("deviceorientation", this._onOrient, true);

    // 等第一次读数（最多 2.6s）
    await new Promise((resolve) => {
      const started = performance.now();
      const tick = () => {
        if (this.heading !== null) return resolve();
        if (performance.now() - started > 2600) return resolve();
        setTimeout(tick, 100);
      };
      tick();
    });

    if (this.heading === null) {
      this._enabled = false;
      this._setSource("none");
    }
    return this.ready;
  }

  disable() {
    if (this._nativeHandle) {
      this._nativeHandle.remove();
      this._nativeHandle = null;
    }
    this._nativeHandler = null;
    if (this.native) this.native.stop().catch(() => {});
    window.removeEventListener("deviceorientationabsolute", this._onOrient, true);
    window.removeEventListener("deviceorientation", this._onOrient, true);
    this._enabled = false;
    this.heading = null;
    this._setSource("none");
  }

  setManual(deg) {
    this.manual = norm360(deg);
  }

  get effectiveHeading() {
    if (this.ready) return this.heading;
    return this.manual;
  }

  _setSource(src) {
    if (this.source === src) return;
    this.source = src;
    this.dispatchEvent(new CustomEvent("change", { detail: { source: src } }));
  }

  _onOrient(e) {
    let raw = null;
    let absolute = false;

    if (typeof e.webkitCompassHeading === "number" && !Number.isNaN(e.webkitCompassHeading)) {
      raw = e.webkitCompassHeading;
      absolute = true;
    } else if (e.alpha !== null && e.alpha !== undefined) {
      raw = 360 - e.alpha;
      absolute = e.absolute === true || e.type === "deviceorientationabsolute";
    }

    if (raw === null) return;

    if (absolute) {
      this.heading = this.heading === null ? norm360(raw) : lerpAngle(this.heading, norm360(raw), 0.32);
      this._setSource("absolute");
    } else if (this.source === "none") {
      // 只有相对朝向：不能当作真北，交给手动校准
      this._setSource("none");
    }
  }
}
