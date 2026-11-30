/* ============================================================
   向哪去 · 同行房间（公共 MQTT 实时同步）
   ============================================================ */

import * as U from "./util.js";

const BROKER = "wss://broker.emqx.io:8084/mqtt";
const TOPIC_PREFIX = "xnq/v1/room/";
export const MAX_MEMBERS = 12;

const randId = () => Math.random().toString(36).slice(2, 10);
const cleanName = (v) => (String(v || "").trim().slice(0, 8) || "我");

export class Coop extends EventTarget {
  constructor() {
    super();
    this.active = false;
    this.role = null;
    this.code = null;
    this.topic = null;
    this.name = "";
    this.dest = null;
    this.range = null;
    this.members = new Map();
    this.selfId = randId();
    this.hostId = null;
    this.client = null;
    this.error = null;
    this.connected = false;
    this._metaResolve = null;
    this._metaTimer = null;
    this._heartbeat = null;
    this._cleanup = null;
    this._lastPosition = null;
    this._lastPublishAt = 0;
  }

  emit(type, detail = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  get isHost() { return this.role === "host"; }
  get memberCount() { return this.members.size; }
  get self() { return this.members.get(this.selfId) || null; }

  resetSession() {
    this.active = false;
    this.role = null;
    this.code = null;
    this.topic = null;
    this.name = "";
    this.dest = null;
    this.range = null;
    this.members = new Map();
    this.hostId = null;
    this.error = null;
    this.connected = false;
    this._lastPosition = null;
    this._lastPublishAt = 0;
    this.selfId = randId();
    clearInterval(this._heartbeat);
    this._heartbeat = null;
    clearInterval(this._cleanup);
    this._cleanup = null;
    if (this._metaTimer) {
      clearTimeout(this._metaTimer);
      this._metaTimer = null;
    }
    this._metaResolve = null;
  }

  connect() {
    if (this.client) {
      try { this.client.end(true); } catch { /* noop */ }
      this.client = null;
    }
    if (!window.mqtt || typeof window.mqtt.connect !== "function") {
      return Promise.reject(new Error("同步组件还没加载"));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const client = window.mqtt.connect(BROKER, {
        clientId: `xnq_${this.selfId}`,
        clean: true,
        keepalive: 30,
        connectTimeout: 8000,
        reconnectPeriod: 0,
      });
      this.client = client;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { client.end(true); } catch { /* noop */ }
        reject(new Error("连接不上同行服务器"));
      }, 10000);
      client.on("connect", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.connected = true;
        resolve();
      });
      client.on("error", (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err || new Error("连接失败"));
        }
      });
      client.on("close", () => {
        this.connected = false;
        if (this.active) this.emit("change");
      });
      client.on("message", (topic, payload) => this.onMessage(topic, payload));
    });
  }

  subscribe() {
    return new Promise((resolve, reject) => {
      if (!this.client) return reject(new Error("还没连接"));
      this.client.subscribe(this.topic, { qos: 0 }, (err) => (err ? reject(err) : resolve()));
    });
  }

  publish(payload, { retain = false } = {}) {
    return new Promise((resolve, reject) => {
      if (!this.client || !this.topic) return reject(new Error("还没连接"));
      this.client.publish(this.topic, JSON.stringify(payload), { qos: 0, retain }, (err) => (err ? reject(err) : resolve()));
    });
  }

  async host({ dest, range, name }) {
    this.resetSession();
    this.role = "host";
    this.name = cleanName(name);
    this.dest = { lat: Number(dest.lat), lng: Number(dest.lng) };
    this.range = range;
    this.code = String(Math.floor(100000 + Math.random() * 900000));
    this.topic = TOPIC_PREFIX + this.code;
    this.hostId = this.selfId;
    await this.connect();
    await this.subscribe();
    this.active = true;
    this.members.set(this.selfId, {
      id: this.selfId, name: this.name, role: "host",
      lat: null, lng: null, accuracy: null, ts: Date.now(),
    });
    await this.publish({
      t: "meta", code: this.code, hostId: this.selfId, name: this.name,
      dest: this.dest, range: this.range, max: MAX_MEMBERS, ts: Date.now(),
    }, { retain: true });
    this.publishSelf(true).catch(() => {});
    this.startTimers();
    this.emit("ready", { code: this.code, role: "host" });
    this.emit("change");
    return this.code;
  }

  async join({ code, name }) {
    this.resetSession();
    this.role = "guest";
    this.name = cleanName(name);
    this.code = String(code || "").replace(/\D/g, "").slice(0, 6);
    if (this.code.length !== 6) throw new Error("邀请码是 6 位数字");
    this.topic = TOPIC_PREFIX + this.code;
    await this.connect();
    const meta = await new Promise((resolve, reject) => {
      this._metaResolve = resolve;
      this._metaTimer = setTimeout(() => {
        this._metaResolve = null;
        reject(new Error("没找到这个房间，检查邀请码"));
      }, 8000);
      this.subscribe().then(() => {
        this.publish({ t: "hello", id: this.selfId, name: this.name, ts: Date.now() }).catch(() => {});
      }).catch(reject);
    });
    if (!meta || !meta.dest) throw new Error("房间信息不完整");
    this.dest = { lat: Number(meta.dest.lat), lng: Number(meta.dest.lng) };
    this.range = meta.range;
    this.hostId = meta.hostId || null;
    this.active = true;
    this.members.set(this.selfId, {
      id: this.selfId, name: this.name, role: "guest",
      lat: null, lng: null, accuracy: null, ts: Date.now(),
    });
    if (meta.hostId && meta.name) {
      this.addMember({ id: meta.hostId, name: meta.name, role: "host", ts: meta.ts || Date.now() });
    }
    this.startTimers();
    this.emit("ready", { code: this.code, role: "guest" });
    this.emit("change");
    return this.code;
  }

  onMessage(topic, payload) {
    if (topic !== this.topic) return;
    let msg;
    try { msg = JSON.parse(payload.toString()); } catch { return; }
    if (!msg || !msg.t) return;

    if (msg.t === "meta") {
      if (this.role === "guest" && !this.active) {
        if (this._metaResolve) {
          clearTimeout(this._metaTimer);
          const resolve = this._metaResolve;
          this._metaResolve = null;
          resolve(msg);
        }
      }
      if (this.role === "guest" && msg.hostId && this.active && !this.members.has(msg.hostId) && msg.name) {
        this.addMember({ id: msg.hostId, name: msg.name, role: "host", ts: msg.ts || Date.now() });
      }
      return;
    }

    if (msg.t === "full") {
      if (msg.to === this.selfId) {
        this.error = "房间满了，最多 12 人";
        this.emit("error", { message: this.error });
        this.emit("change");
      }
      return;
    }

    if (msg.id === this.selfId) return;

    if (msg.t === "hello") {
      if (this.role !== "host" || !this.active) return;
      if (!this.members.has(msg.id) && this.members.size >= MAX_MEMBERS) {
        this.publish({ t: "full", to: msg.id, ts: Date.now() }).catch(() => {});
        return;
      }
      this.addMember({ id: msg.id, name: msg.name, role: "guest", ts: msg.ts || Date.now() });
      this.publishSelf(true).catch(() => {});
      this.publish({
        t: "meta", code: this.code, hostId: this.hostId, name: this.name,
        dest: this.dest, range: this.range, max: MAX_MEMBERS, ts: Date.now(),
      }).catch(() => {});
      return;
    }

    if (msg.t === "pos") {
      this.addMember(msg);
      return;
    }

    if (msg.t === "bye") {
      this.members.delete(msg.id);
      this.emit("change");
    }
  }

  addMember(m) {
    if (!m || !m.id || m.id === this.selfId) return;
    const prev = this.members.get(m.id) || {};
    const next = {
      ...prev,
      id: m.id,
      name: cleanName(m.name || prev.name || "同行"),
      role: m.role || prev.role || (m.id === this.hostId ? "host" : "guest"),
      lat: m.lat !== null && m.lat !== undefined && Number.isFinite(Number(m.lat)) ? Number(m.lat) : prev.lat,
      lng: m.lng !== null && m.lng !== undefined && Number.isFinite(Number(m.lng)) ? Number(m.lng) : prev.lng,
      accuracy: Number.isFinite(Number(m.accuracy)) ? Number(m.accuracy) : prev.accuracy,
      ts: m.ts || prev.ts || Date.now(),
      self: false,
    };
    this.members.set(m.id, next);
    this.emit("change");
  }

  updateSelf(pos) {
    if (!this.active) return;
    const lat = Number(pos.lat);
    const lng = Number(pos.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    this._lastPosition = { lat, lng, accuracy: Number(pos.accuracy) || 0 };
    const prev = this.members.get(this.selfId) || {};
    this.members.set(this.selfId, {
      ...prev,
      id: this.selfId,
      name: this.name,
      role: this.role,
      lat,
      lng,
      accuracy: this._lastPosition.accuracy,
      ts: Date.now(),
      self: true,
    });
    this.publishSelf().catch(() => {});
    this.emit("change");
  }

  publishSelf(force = false) {
    if (!this.active || !this._lastPosition || !this.client) return Promise.resolve();
    const now = Date.now();
    if (!force && now - this._lastPublishAt < 1800) return Promise.resolve();
    this._lastPublishAt = now;
    return this.publish({
      t: "pos", id: this.selfId, name: this.name, role: this.role,
      lat: this._lastPosition.lat, lng: this._lastPosition.lng,
      accuracy: this._lastPosition.accuracy, ts: now,
    });
  }

  startTimers() {
    clearInterval(this._heartbeat);
    clearInterval(this._cleanup);
    this._heartbeat = setInterval(() => {
      if (!this.active) return;
      if (this.isHost) {
        this.publish({
          t: "meta", code: this.code, hostId: this.hostId, name: this.name,
          dest: this.dest, range: this.range, max: MAX_MEMBERS, ts: Date.now(),
        }, { retain: true }).catch(() => {});
      }
      this.publishSelf(true).catch(() => {});
    }, 4000);
    this._cleanup = setInterval(() => {
      if (!this.active) return;
      const cutoff = Date.now() - 35000;
      let changed = false;
      for (const [id, m] of this.members) {
        if (id !== this.selfId && m.ts && m.ts < cutoff) {
          this.members.delete(id);
          changed = true;
        }
      }
      if (changed) this.emit("change");
    }, 6000);
  }

  get ranking() {
    const self = this.members.get(this.selfId);
    const dest = this.dest;
    const list = [...this.members.values()].map((m) => {
      const hasPos = Number.isFinite(m.lat) && Number.isFinite(m.lng);
      const destDist = hasPos && dest ? U.haversine(m.lat, m.lng, dest.lat, dest.lng) : null;
      const destBearing = hasPos && dest ? U.bearingBetween(m.lat, m.lng, dest.lat, dest.lng) : null;
      const selfPos = self && Number.isFinite(self.lat) && Number.isFinite(self.lng);
      const toMe = hasPos && selfPos && m.id !== this.selfId ? U.haversine(m.lat, m.lng, self.lat, self.lng) : null;
      const toMeBearing = hasPos && selfPos && m.id !== this.selfId ? U.bearingBetween(m.lat, m.lng, self.lat, self.lng) : null;
      return { ...m, destDist, destBearing, toMe, toMeBearing, self: m.id === this.selfId };
    });
    return list.sort((a, b) => {
      if (a.destDist == null) return 1;
      if (b.destDist == null) return -1;
      return a.destDist - b.destDist;
    });
  }

  async leave(notify = true) {
    const wasActive = this.active;
    if (notify && wasActive && this.client && this.topic) {
      try { await this.publish({ t: "bye", id: this.selfId, ts: Date.now() }); } catch { /* noop */ }
      if (this.isHost) {
        try { this.client.publish(this.topic, "", { qos: 0, retain: true }); } catch { /* noop */ }
      }
    }
    try { this.client?.end(true); } catch { /* noop */ }
    this.resetSession();
    if (wasActive) this.emit("change");
  }
}
