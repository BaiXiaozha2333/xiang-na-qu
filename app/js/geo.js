/* ---------- 位置引擎：真实定位 / 演示漫步 ---------- */

import { CONFIG } from "./config.js";
import { haversine, bearingBetween, destinationPoint } from "./util.js";

export class GeoError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

export class GeoEngine extends EventTarget {
  constructor() {
    super();
    this.mode = "gps";
    this.watchId = null;
    this.pollTimer = null;
    this.pollBusy = false;
    this.nativeHandler = null;
    this.nativeHandle = null;
    this.nativePending = false;
    this.demoTimer = null;
    this.demoPos = null;
    this.demoTarget = null;
    this.demoPaused = false;
    this.last = null;
  }

  static get supported() {
    if (typeof window !== "undefined" && window.Capacitor?.Plugins?.NativeGeo) return true;
    return typeof navigator !== "undefined" && "geolocation" in navigator;
  }

  get native() {
    return typeof window !== "undefined" ? (window.Capacitor?.Plugins?.NativeGeo || null) : null;
  }

  static get inToy() {
    return typeof window !== "undefined" && !!window.toy;
  }

  _pos(p, source) {
    return {
      lat: p.coords.latitude,
      lng: p.coords.longitude,
      accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : 0,
      ts: p.timestamp || Date.now(),
      source,
    };
  }

  _emit(pos) {
    this.last = pos;
    this.dispatchEvent(new CustomEvent("position", { detail: pos }));
  }

  /** 取一次当前位置（不要缓存，尽量要 GPS 级） */
  async request(timeout = 13000, maximumAge = 0) {
    if (!GeoEngine.supported) {
      throw new GeoError("unsupported", "这个环境没有定位能力");
    }
    if (this.native) {
      return this.requestNative(timeout);
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new GeoError("timeout", "定位超时"));
      }, timeout + 500);

      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(this._pos(p, "gps"));
        },
        (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          const code = err && err.code === 1 ? "denied" : err && err.code === 2 ? "unavailable" : "timeout";
          reject(new GeoError(code, err && err.message));
        },
        { enableHighAccuracy: true, maximumAge, timeout }
      );
    });
  }

  /**
   * 先拿一个点；如果精度不够，再多等一会儿挑更准的那个。
   * 通过 "fix" 事件把过程中的每一帧精度抛给界面。
   */
  requestNative(timeout = 13000) {
    return new Promise((resolve, reject) => {
      let done = false;
      let timer = null;
      let permTimer = null;
      const cleanup = () => this.removeEventListener("position", onPos);
      const clearTimers = () => {
        if (timer) clearTimeout(timer);
        if (permTimer) clearTimeout(permTimer);
      };
      const fail = (code, message) => {
        if (done) return;
        done = true;
        clearTimers();
        cleanup();
        reject(new GeoError(code, message));
      };
      const onPos = (e) => {
        if (done) return;
        done = true;
        clearTimers();
        cleanup();
        resolve(e.detail);
      };
      this.addEventListener("position", onPos);

      const begin = async () => {
        try {
          if (typeof this.native.requestPermissions === "function") {
            const result = await Promise.race([
              this.native.requestPermissions(),
              new Promise((_, rejectPerm) => {
                permTimer = setTimeout(() => rejectPerm(new Error("permission-timeout")), 8000);
              }),
            ]);
            if (permTimer) {
              clearTimeout(permTimer);
              permTimer = null;
            }
            if (done) return;
            const state = result && result.location;
            if (state === "denied") {
              fail("denied", "定位权限被拒绝");
              return;
            }
          }
        } catch (e) {
          if (permTimer) {
            clearTimeout(permTimer);
            permTimer = null;
          }
          if (done) return;
          if (e && e.message === "permission-timeout") {
            fail("denied", "权限请求没有响应，请到系统设置里允许定位后重试");
            return;
          }
          // 其他权限接口错误：继续尝试 once，让插件给出具体错误
        }
        if (done) return;
        // 权限弹窗结束后才开始定位计时
        timer = setTimeout(() => fail("timeout", "定位超时"), timeout + 800);
        this.native.once().then((data) => {
          if (done) return;
          if (data && Number.isFinite(data.lat) && Number.isFinite(data.lng)) {
            done = true;
            clearTimers();
            cleanup();
            resolve({
              lat: data.lat,
              lng: data.lng,
              accuracy: data.accuracy || 0,
              ts: data.ts || Date.now(),
              source: "gps",
            });
          }
        }).catch((err) => {
          const msg = err && err.message ? err.message : "定位失败";
          fail(msg.includes("权限") ? "denied" : "unavailable", msg);
        });
      };
      begin();
    });
  }

  async requestBest({ timeout = 15000, goodEnough = 35, extraWait = 4000 } = {}) {
    if (this.native) {
      const first = await this.request(timeout);
      this.dispatchEvent(new CustomEvent("fix", { detail: first }));
      return first;
    }
    const first = await this.request(timeout);
    this.dispatchEvent(new CustomEvent("fix", { detail: first }));
    if ((first.accuracy || 9999) <= goodEnough) return first;

    return new Promise((resolve) => {
      let best = first;
      let settled = false;
      let watchId = null;
      let timer = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        if (watchId !== null) {
          try { navigator.geolocation.clearWatch(watchId); } catch { /* noop */ }
        }
        resolve(best);
      };

      timer = setTimeout(finish, extraWait);
      try {
        watchId = navigator.geolocation.watchPosition(
          (p) => {
            const fix = this._pos(p, "gps");
            this.dispatchEvent(new CustomEvent("fix", { detail: fix }));
            if ((fix.accuracy || 9999) < (best.accuracy || 9999)) best = fix;
            if ((best.accuracy || 9999) <= goodEnough) finish();
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
        );
      } catch {
        finish();
      }
    });
  }

  /** 持续追踪真实位置 */
  watch() {
    if (!GeoEngine.supported) return;
    this.stop();
    this.mode = "gps";
    if (this.native) {
      this.nativePending = true;
      this.nativeHandler = (e) => this._emit(e.detail);
      try {
        const handlePromise = this.native.addListener("position", this.nativeHandler);
        if (handlePromise && typeof handlePromise.then === "function") {
          handlePromise.then((handle) => {
            if (!this.nativePending) {
              try {
                handle.remove();
              } catch {
                // noop
              }
              return;
            }
            this.nativeHandle = handle;
          }).catch(() => {});
        }
        const startPromise = this.native.start();
        if (startPromise && typeof startPromise.catch === "function") {
          startPromise.catch((err) => {
            this.dispatchEvent(new CustomEvent("error", {
              detail: new GeoError("unavailable", err && err.message ? err.message : "定位启动失败"),
            }));
          });
        }
      } catch (err) {
        this.dispatchEvent(new CustomEvent("error", {
          detail: new GeoError("unavailable", err && err.message ? err.message : "定位启动失败"),
        }));
      }
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (p) => this._emit(this._pos(p, "gps")),
      (err) => {
        const code = err && err.code === 1 ? "denied" : err && err.code === 2 ? "unavailable" : "timeout";
        this.dispatchEvent(new CustomEvent("error", { detail: new GeoError(code, err && err.message) }));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    // watchPosition 的频率由浏览器决定；加一个 1s 轮询，尽量贴近实时
    this.pollTimer = setInterval(() => {
      if (this.watchId === null || this.pollBusy) return;
      this.pollBusy = true;
      this.request(3000, 1000)
        .then((p) => {
          if (this.watchId !== null) this._emit(p);
        })
        .catch(() => {})
        .finally(() => {
          this.pollBusy = false;
        });
    }, 1000);
  }

  /** 演示漫步：从固定起点走向目标点 */
  startDemo(origin, target) {
    this.stop();
    this.mode = "demo";
    this.demoPos = { lat: origin.lat, lng: origin.lng };
    this.demoTarget = target ? { lat: target.lat, lng: target.lng } : null;
    this.demoPaused = false;
    this._emit({ ...this.demoPos, accuracy: 6, ts: Date.now(), source: "demo" });

    this.demoTimer = setInterval(() => {
      if (this.demoPaused || !this.demoTarget || !this.demoPos) return;
      const left = haversine(this.demoPos.lat, this.demoPos.lng, this.demoTarget.lat, this.demoTarget.lng);
      if (left < 3) return;
      const step = Math.min((CONFIG.demo.speed * CONFIG.demo.tickMs) / 1000, left);
      const brg = bearingBetween(this.demoPos.lat, this.demoPos.lng, this.demoTarget.lat, this.demoTarget.lng);
      const next = destinationPoint(this.demoPos.lat, this.demoPos.lng, brg, step);
      this.demoPos = next;
      this._emit({ ...next, accuracy: 6, ts: Date.now(), source: "demo" });
    }, CONFIG.demo.tickMs);
  }

  setDemoPaused(paused) {
    this.demoPaused = !!paused;
  }

  get demoTargetReached() {
    if (!this.demoPos || !this.demoTarget) return false;
    return haversine(this.demoPos.lat, this.demoPos.lng, this.demoTarget.lat, this.demoTarget.lng) < 5;
  }

  stop() {
    if (this.native) {
      this.nativePending = false;
      if (this.nativeHandle) {
        try {
          this.nativeHandle.remove();
        } catch {
          // noop
        }
        this.nativeHandle = null;
      }
      this.nativeHandler = null;
      try {
        const stopPromise = this.native.stop();
        if (stopPromise && typeof stopPromise.catch === "function") {
          stopPromise.catch(() => {});
        }
      } catch {
        // noop
      }
    }
    if (this.watchId !== null) {
      try { navigator.geolocation.clearWatch(this.watchId); } catch { /* noop */ }
      this.watchId = null;
    }
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.pollBusy = false;
    if (this.demoTimer !== null) {
      clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
  }
}
