/* ============================================================
   向哪去 · 主控
   ============================================================ */

import { CONFIG } from "./config.js";
import { GeoEngine } from "./geo.js";
import { Compass } from "./compass.js";
import { Arrow } from "./arrow.js";
import { reverseGeocode, describeCoords, getAmapKey } from "./geocode.js";
import {
  loadNotes, addNote, updateNote, clearNotes,
  loadSettings, saveSettings,
} from "./archive.js";
import { Sound } from "./sound.js";
import { renderTraceInto } from "./trace.js";
import { renderCard, shareCard } from "./share.js";
import { amapMarkerUrl, amapStaticMapUrl } from "./coord.js";
import * as U from "./util.js";

const $ = (sel) => document.querySelector(sel);

const el = {
  body: document.body,
  chipGeo: $("#chipGeo"),
  chipGeoText: $("#chipGeoText"),
  btnArchive: $("#btnArchive"),
  btnMenu: $("#btnMenu"),
  brand: null,

  instLabel: $("#instLabel"),
  instBearing: $("#instBearing"),
  arrowSvg: $("#arrowSvg"),
  arrowwrap: $("#arrowwrap"),
  arrowProgress: $("#arrowProgress"),
  readout: $(".readout"),
  readoutLabel: $("#readoutLabel"),
  readoutNum: $("#readoutNum"),
  dirText: $("#dirText"),

  ranges: Array.from(document.querySelectorAll(".range")),
  rangeTable: $("#rangeTable"),
  legend: Array.from(document.querySelectorAll(".legend li")),
  btnStart: $("#btnStart"),
  statusHome: $("#statusHome"),

  tWalked: $("#tWalked"),
  tElapsed: $("#tElapsed"),
  tAccuracy: $("#tAccuracy"),
  compassHint: $("#compassHint"),
  btnQuit: $("#btnQuit"),
  btnDebugSkip: $("#btnDebugSkip"),
  navMode: $("#navMode"),
  navModeText: $("#navModeText"),
  navModeToggle: $("#navModeToggle"),
  navModeLabel: $("#navModeLabel"),
  navDistance: $("#navDistance"),
  bearingOut: $("#bearingOut"),

  locating: $("#locating"),
  locTitle: $("#locTitle"),
  locBig: $("#locBig"),
  locText: $("#locText"),
  locActions: $("#locActions"),
  permLine: $("#permLine"),
  btnRetry: $("#btnRetry"),
  btnDemo: $("#btnDemo"),
  btnCancelLocate: $("#btnCancelLocate"),

  reveal: $("#reveal"),
  revealName: $("#revealName"),
  revealAddr: $("#revealAddr"),
  revealMeta: $("#revealMeta"),
  revealKicker: $("#revealKicker"),
  revealFine: $("#revealFine"),
  sDist: $("#sDist"),
  sTime: $("#sTime"),
  sBearing: $("#sBearing"),
  sSteps: $("#sSteps"),
  btnAgain: $("#btnAgain"),
  btnCloseReveal: $("#btnCloseReveal"),
  btnRevealArchive: $("#btnRevealArchive"),
  confetti: $("#confetti"),
  revealTrace: $("#revealTrace"),
  traceSvg: $("#traceSvg"),
  revealMap: $("#revealMap"),
  revealMapBox: $("#revealMapBox"),
  revealMapImg: $("#revealMapImg"),
  btnShare: $("#btnShare"),

  archive: $("#archive"),
  notesList: $("#notesList"),
  notesEmpty: $("#notesEmpty"),
  archiveCount: $("#archiveCount"),
  btnCloseArchive: $("#btnCloseArchive"),
  btnClearArchive: $("#btnClearArchive"),

  settings: $("#settings"),
  btnCloseSettings: $("#btnCloseSettings"),
  swSound: $("#swSound"),
  swHaptic: $("#swHaptic"),
  swDebug: $("#swDebug"),
  rowCompass: $("#rowCompass"),
  rowEnv: $("#rowEnv"),
  btnCompass: $("#btnCompass"),
  btnHowto: $("#btnHowto"),
  amapKeyInput: $("#amapKeyInput"),
  btnSaveAmap: $("#btnSaveAmap"),
  rowInstall: $("#rowInstall"),
  btnInstall: $("#btnInstall"),
  themeSwitch: $("#themeSwitch"),

  howto: $("#howto"),
  btnCloseHowto: $("#btnCloseHowto"),
  btnHowtoStart: $("#btnHowtoStart"),

  toast: $("#toast"),
};

const state = {
  act: "home",
  range: 500,
  mode: "gps",
  busy: false,
  forceDemo: false,
  mockGeo: false,
  origin: null,
  destination: null,
  startedAt: 0,
  lastPos: null,
  filteredPos: null,
  fixes: [],
  walked: 0,
  smoothDist: null,
  dist: null,
  brg: null,
  accuracy: null,
  arrived: false,
  arriving: false,
  note: null,
  track: [],
  debugJump: false,
  lastTxt: "",
  layer: null,
};

const geo = new GeoEngine();
const compass = new Compass();
const sound = new Sound(true);
let settings = loadSettings();
let deferredPrompt = null;
let traceObserver = null;
let debugMode = false;

let dial = null;
let wakeLock = null;
let attempt = 0;
let elapsedTimer = 0;
let headingTimer = 0;
let arrivalHits = 0;
let arrivalTimer = 0;
let quitArmed = false;
let quitTimer = 0;
let clearArmed = false;
let clearTimer = 0;
let demoPaused = false;
let toastTimer = 0;

/* ============================================================
   theme
   ============================================================ */

const THEME_KEY = "xnq.theme.v1";
const mqDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function themeIsDark() {
  const t = document.documentElement.getAttribute("data-theme") || "auto";
  return t === "dark" || (t === "auto" && !!mqDark && mqDark.matches);
}

function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", themeIsDark() ? "#0b1020" : "#f5f7ff");
}

function syncThemeButtons() {
  if (!el.themeSwitch) return;
  const t = document.documentElement.getAttribute("data-theme") || "auto";
  el.themeSwitch.querySelectorAll("button").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.theme === t));
  });
}

function setTheme(t, { save = true } = {}) {
  if (t !== "light" && t !== "dark" && t !== "auto") t = "auto";
  document.documentElement.setAttribute("data-theme", t);
  if (save) {
    try { localStorage.setItem(THEME_KEY, t); } catch { /* noop */ }
  }
  syncThemeButtons();
  syncThemeColor();
}

function initTheme() {
  let t = null;
  try { t = new URLSearchParams(location.search).get("theme"); } catch { /* noop */ }
  if (t !== "light" && t !== "dark" && t !== "auto") t = null;
  if (!t) {
    try { t = localStorage.getItem(THEME_KEY); } catch { /* noop */ }
  }
  if (t !== "light" && t !== "dark" && t !== "auto") {
    t = document.documentElement.getAttribute("data-theme") || "auto";
  }
  setTheme(t, { save: false });
  mqDark?.addEventListener?.("change", () => {
    if ((document.documentElement.getAttribute("data-theme") || "auto") === "auto") {
      syncThemeColor();
    }
  });
}

const MOCK_PLACE = {
  name: "吴兴路",
  area: "上海市 · 徐汇区 · 天平路街道",
  provider: "演示数据",
};

/* ============================================================
   boot
   ============================================================ */

function init() {
  dial = new Arrow(el.arrowSvg);
  sound.setEnabled(settings.sound);
  initTheme();
  if (CONFIG.ranges[settings.range]) selectRange(settings.range);

  bindUI();
  buildRays();
  detectEnv();
  syncCompassUI();
  updateArchiveBadge();
  syncSwitches();
  initDebugMode();
  watchGeoPermission();
  handleParams();
  maybeShowIntro();
  registerServiceWorker();

  if ("ResizeObserver" in window) {
    traceObserver = new ResizeObserver(() => {
      if (state.note && !el.revealTrace.hidden) {
        renderTraceInto(el.traceSvg, state.note.track || []);
      }
    });
    traceObserver.observe(el.traceSvg);
  }

  setTimeout(() => el.body.classList.remove("is-booting"), 60);

  headingTimer = setInterval(() => {
    if (state.act === "nav") dial.setHeading(compass.effectiveHeading);
  }, 120);
}

function bindUI() {
  el.ranges.forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = Number(btn.dataset.range);
      if (!CONFIG.ranges[r]) return;
      selectRange(r);
      sound.tick();
    });
  });

  if (el.brand) {
    el.brand.addEventListener("click", (ev) => {
      ev.preventDefault();
      if (state.act === "nav") {
        toast("正在路上。要放弃这一段，请点「结束」");
        return;
      }
      goHome();
      closeLayer(el.archive);
      closeLayer(el.settings);
    });
  }

  el.themeSwitch?.querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", () => {
      setTheme(b.dataset.theme);
      sound.tick();
    });
  });

  el.btnStart.addEventListener("click", () => begin());
  el.btnQuit.addEventListener("click", onQuitTap);
  el.btnCloseReveal?.addEventListener("click", () => { closeReveal(); goHome(); });

  el.btnAgain.addEventListener("click", () => {
    closeReveal();
    goHome();
    const demo = state.mode === "demo";
    setTimeout(() => begin({ demo }), 260);
  });
  el.btnRevealArchive.addEventListener("click", () => {
    closeReveal();
    goHome();
    openArchive();
  });

  el.btnArchive.addEventListener("click", openArchive);
  el.btnCloseArchive.addEventListener("click", () => closeLayer(el.archive));
  el.btnClearArchive.addEventListener("click", onClearTap);

  el.btnMenu.addEventListener("click", openSettings);
  el.btnCloseSettings.addEventListener("click", () => closeLayer(el.settings));
  el.swSound.addEventListener("click", () => {
    settings.sound = !settings.sound;
    saveSettings(settings);
    sound.setEnabled(settings.sound);
    syncSwitches();
    if (settings.sound) sound.tick();
  });
  el.swHaptic.addEventListener("click", () => {
    settings.haptic = !settings.haptic;
    saveSettings(settings);
    syncSwitches();
  });
  el.swDebug.addEventListener("click", toggleDebugMode);
  el.btnDebugSkip.addEventListener("click", debugArrive);
  el.btnCompass.addEventListener("click", onCompassCalibrate);
  el.btnHowto.addEventListener("click", () => {
    closeLayer(el.settings);
    openHowto({ first: false });
  });
  el.btnSaveAmap.addEventListener("click", () => {
    const v = el.amapKeyInput.value.trim();
    try {
      if (v) localStorage.setItem("xnq.amapKey", v);
      else localStorage.removeItem("xnq.amapKey");
    } catch { /* noop */ }
    try { localStorage.removeItem("xnq.geo.v1"); } catch { /* noop */ }
    detectEnv();
    toast(v ? "已启用高德地名与静态地图" : "已改回 OpenStreetMap");
  });
  el.btnInstall.addEventListener("click", onInstallClick);

  el.btnShare.addEventListener("click", onShare);
  el.btnCloseHowto.addEventListener("click", closeHowto);
  el.btnHowtoStart.addEventListener("click", onHowtoStart);

  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferredPrompt = ev;
    el.rowInstall.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    el.rowInstall.hidden = true;
    toast("已安装到桌面");
  });

  el.btnRetry.addEventListener("click", () => {
    hideLocating();
    state.forceDemo = false;
    begin();
  });
  el.btnDemo.addEventListener("click", () => {
    hideLocating();
    attempt++;
    state.busy = false;
    begin({ demo: true });
  });
  el.btnCancelLocate.addEventListener("click", () => {
    attempt++;
    state.busy = false;
    hideLocating();
    resetStartButton();
  });

  el.navMode.addEventListener("click", () => {
    demoPaused = !demoPaused;
    geo.setDemoPaused(demoPaused);
    el.navModeText.textContent = demoPaused ? "演示暂停 · 点一下继续" : "演示模式 · 自动前进";
    el.navModeToggle.textContent = demoPaused ? "继续" : "暂停";
  });

  compass.addEventListener("change", () => {
    syncCompassUI();
    updateChip();
  });

  geo.addEventListener("position", (ev) => onPosition(ev.detail));
  geo.addEventListener("fix", (ev) => {
    if (el.locating.hidden || !state.busy || !el.locActions.hidden) return;
    const a = ev.detail.accuracy;
    const label = a ? `±${Math.round(a)} m` : "未知";
    el.locText.textContent = !a || a <= 35
      ? `已定位 · 精度 ${label}。正在抽签…`
      : `已定位 · 精度 ${label}。\n正在等更准的信号（最多再等 4 秒）…`;
  });
  el.revealMapImg.addEventListener("error", () => {
    el.revealMapBox.hidden = true;
  });
  geo.addEventListener("error", () => {
    if (state.act === "nav" && state.mode === "gps") {
      el.compassHint.textContent = "定位信号中断，正在重试…";
    }
  });

  el.arrowwrap.addEventListener("pointerdown", onDialDown);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (state.layer === "howto") closeHowto();
    else if (state.layer === "settings") closeLayer(el.settings);
    else if (state.layer === "archive") closeLayer(el.archive);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.act === "nav" && !state.arrived) {
      requestWakeLock();
    }
  });

  // 从系统设置回到页面时，重新检查定位权限：一旦打开就自动重试
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible" || el.locating.hidden) return;
    const st = await geoPermissionState();
    updatePermLine(st);
    if (st === "granted" && !state.busy) {
      toast("定位权限已打开，正在重试…");
      begin();
    }
  });
}

/* ============================================================
   flow
   ============================================================ */

function resetStartButton() {
  el.btnStart.disabled = false;
  el.btnStart.querySelector(".btn__label").textContent = "抽一个地方";
}

async function begin(opts = {}) {
  if (state.busy) return;
  const my = ++attempt;
  state.busy = true;
  el.btnStart.disabled = true;
  el.btnStart.querySelector(".btn__label").textContent = "定位中…";
  showLocating();
  sound.start();

  // iOS 罗盘权限需要在用户手势里发起；不阻塞主流程
  const compassPromise = compass.enable().catch(() => false);

  const demo = opts.demo === true || state.forceDemo;
  let origin = null;

  if (demo) {
    state.mode = "demo";
    origin = { ...CONFIG.demoOrigin };
    await U.sleep(420);
    if (my !== attempt) return;
  } else {
    try {
      if (!window.isSecureContext) {
        throw Object.assign(new Error("insecure"), { code: "insecure" });
      }
      const pstate = await geoPermissionState();
      updatePermLine(pstate);
      if (pstate === "denied") {
        throw Object.assign(new Error("denied"), { code: "denied" });
      }
      origin = await geo.requestBest({ timeout: 15000, goodEnough: 35, extraWait: 4000 });
      if (my !== attempt) return;
      state.mode = "gps";
    } catch (err) {
      if (my !== attempt) return;
      state.busy = false;
      resetStartButton();
      showLocateError(err);
      return;
    }
  }

  state.origin = origin;
  state.destination = drawDestination(origin);
  hideLocating();
  startJourney();
  state.busy = false;
  resetStartButton();

  if (state.mode === "gps" && origin.accuracy > 80) {
    setTimeout(() => {
      toast(`起始精度 ±${Math.round(origin.accuracy)} m，方向可能偏；到开阔处或打开系统「精确位置」会更准`, 4200);
    }, 1200);
  }

  compassPromise.then((ok) => {
    if (ok) {
      syncCompassUI();
      updateChip();
    }
  });
}

async function geoPermissionState() {
  try {
    if (!navigator.permissions || !navigator.permissions.query) return "unsupported";
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status.state;
  } catch {
    return "unsupported";
  }
}

function updatePermLine(pstate, secure = window.isSecureContext) {
  const label = {
    granted: "已允许",
    prompt: "待询问",
    denied: "已拒绝",
    unsupported: "浏览器不提供状态",
  }[pstate] || "未知";
  if (!el.permLine) return;
  el.permLine.textContent = secure
    ? `定位权限：${label} · 安全连接`
    : `定位权限：${label} · 非 HTTPS`;
  el.permLine.classList.toggle("is-warn", !secure || pstate === "denied");
}

async function watchGeoPermission() {
  try {
    if (!navigator.permissions || !navigator.permissions.query) return;
    const status = await navigator.permissions.query({ name: "geolocation" });
    status.addEventListener("change", () => {
      updatePermLine(status.state);
      if (status.state === "granted" && !el.locating.hidden) {
        toast("定位权限已打开，正在重试…");
        begin();
      }
    });
  } catch { /* noop */ }
}

function drawDestination(origin) {
  const range = CONFIG.ranges[state.range] ? state.range : 500;
  const distance = range * (0.82 + Math.random() * 0.18);
  const bearing = Math.random() * 360;
  const p = U.destinationPoint(origin.lat, origin.lng, bearing, distance);
  return { lat: p.lat, lng: p.lng, bearing, range, distance };
}

function startJourney() {
  const dest = state.destination;
  state.act = "nav";
  el.body.dataset.act = "nav";
  state.startedAt = Date.now();
  state.walked = 0;
  state.lastPos = null;
  state.walkAnchor = state.origin
    ? { lat: state.origin.lat, lng: state.origin.lng, ts: Date.now() }
    : null;
  state.filteredPos = null;
  state.fixes = [];
  state.track = state.origin ? [[state.origin.lat, state.origin.lng]] : [];
  state.smoothDist = dest.distance;
  state.dist = dest.distance;
  state.brg = dest.bearing;
  state.accuracy = null;
  state.arrived = false;
  state.arriving = false;
  state.lastTxt = "";
  arrivalHits = 0;
  demoPaused = false;

  dial.arm();
  dial.reset();
  dial.setBearing(dest.bearing, { kick: true });
  dial.setHeading(compass.effectiveHeading);
  dial.setProgress(0);

  renderDistance(dest.distance, { force: true });
  setNavDistance(dest.distance);
  el.bearingOut.textContent = U.degLabel(dest.bearing);
  if (el.navModeLabel) el.navModeLabel.textContent = state.mode === "demo" ? "DEMO" : "GPS";
  if (el.readoutLabel) el.readoutLabel.textContent = "距离目的地还有";
  el.dirText.textContent = `${U.bearingLabel(dest.bearing)} · ${U.degLabel(dest.bearing)}`;
  el.instLabel.textContent = "LIVE / 实时";
  el.instBearing.textContent = U.degLabel(dest.bearing);
  el.readout.classList.remove("is-alert");

  resetTelemetry();
  el.navMode.hidden = state.mode !== "demo";

  if (state.mode === "demo") {
    el.navMode.hidden = false;
    el.navModeText.textContent = "演示模式 · 自动前进";
    el.navModeToggle.textContent = "暂停";
    geo.startDemo(state.origin, dest);
  } else {
    el.navMode.hidden = true;
    geo.watch();
    // 先把起点这一帧喂进去，界面立刻有精度读数
    onPosition({ ...state.origin, source: "gps" });
  }

  startElapsed();
  requestWakeLock();
  updateChip();
  syncCompassUI();
  sound.start();
}

function filteredFix(pos) {
  if (state.mode === "demo") return pos;
  const now = pos.ts || Date.now();
  const acc = pos.accuracy || 0;

  if (acc > 0 && acc <= 180) {
    state.fixes.push({ lat: pos.lat, lng: pos.lng, accuracy: acc, ts: now });
    state.fixes = state.fixes.filter((f) => now - f.ts < 3500).slice(-4);
  }
  if (!state.fixes.length) return pos;

  let sw = 0;
  let lat = 0;
  let lng = 0;
  for (const f of state.fixes) {
    const a = Math.max(8, f.accuracy || 30);
    const w = 1 / (a * a);
    sw += w;
    lat += f.lat * w;
    lng += f.lng * w;
  }
  return { lat: lat / sw, lng: lng / sw, accuracy: acc || pos.accuracy, ts: now, source: pos.source };
}

function updateWalk(fix, rawPos, now) {
  const demo = state.mode === "demo";
  const acc = demo ? 6 : (rawPos.accuracy || 0);

  // 精度太差时不累计；把锚点挪到当前点，等信号好了重新开始
  if (!demo && (!acc || acc > 45)) {
    state.walkAnchor = { lat: fix.lat, lng: fix.lng, ts: now };
    return;
  }
  if (!state.walkAnchor) {
    state.walkAnchor = { lat: fix.lat, lng: fix.lng, ts: now };
    return;
  }

  const d = U.haversine(state.walkAnchor.lat, state.walkAnchor.lng, fix.lat, fix.lng);
  const dt = Math.max(0, (now - state.walkAnchor.ts) / 1000);
  const speed = dt > 0 ? d / dt : Infinity;
  const reported = demo ? null : rawPos.speed;
  const moving = reported != null && Number.isFinite(reported) && reported >= 0.8;
  // 设备说“在走”时放低门槛；没有速度时保守，至少走出一整个精度圈才算
  const threshold = demo
    ? 6
    : moving
      ? Math.max(6, Math.min(12, acc * 0.4))
      : Math.max(10, Math.min(34, acc));

  // 站太久没有有效位移：把锚点放回当前点，避免把长时间漂移攒成一大步
  if (dt > 90 && d < 80) {
    state.walkAnchor = { lat: fix.lat, lng: fix.lng, ts: now };
    return;
  }

  // 在精度圈里的小抖动，不算
  if (d < threshold) return;

  // 明显跳点（精度差或速度不合理）：不记路程，只重置锚点
  if (!demo && (d > 180 || (dt > 0.8 && speed > 4.6 && d > 20))) {
    state.walkAnchor = { lat: fix.lat, lng: fix.lng, ts: now };
    return;
  }

  state.walked += d;
  state.walkAnchor = { lat: fix.lat, lng: fix.lng, ts: now };

  const last = state.track[state.track.length - 1];
  if (!last || U.haversine(last[0], last[1], fix.lat, fix.lng) >= 6) {
    state.track.push([fix.lat, fix.lng]);
    if (state.track.length > 600) {
      state.track = state.track.filter((_, i) => i % 2 === 0 || i === state.track.length - 1);
    }
  }
}

function onPosition(pos) {
  if (state.act !== "nav" || state.arrived || !state.destination) return;

  const dest = state.destination;
  const fix = filteredFix(pos);
  const rawDist = U.haversine(fix.lat, fix.lng, dest.lat, dest.lng);
  const brg = U.bearingBetween(fix.lat, fix.lng, dest.lat, dest.lng);
  const now = pos.ts || Date.now();

  updateWalk(fix, pos, now);

  state.lastPos = fix;
  state.filteredPos = fix;
  state.dist = rawDist;
  state.brg = brg;
  state.accuracy = pos.accuracy;

  const smooth = state.smoothDist == null
    ? rawDist
    : state.smoothDist + (rawDist - state.smoothDist) * 0.4;
  state.smoothDist = smooth;

  dial.setBearing(brg);
  dial.setHeading(compass.effectiveHeading);
  dial.setProgress(progressFor(smooth, dest.distance));

  renderDistance(smooth);
  setNavDistance(smooth);
  el.bearingOut.textContent = U.degLabel(brg);
  el.dirText.textContent = `${U.bearingLabel(brg)} · ${U.degLabel(brg)}`;
  el.instBearing.textContent = U.degLabel(brg);
  el.readout.classList.toggle("is-alert", smooth < CONFIG.nearRadius);

  updateTelemetry();

  const radius = Math.max(18, Math.min(60, (pos.accuracy || 10) * 1.2 + 10));
  if (rawDist <= radius) {
    arrivalHits += 1;
    const decisive = rawDist <= 16 && (pos.accuracy || 10) <= 40;
    if ((arrivalHits >= 2 || decisive) && !state.arriving) {
      state.arriving = true;
      arrivalTimer = setTimeout(arrive, 520);
    }
  } else {
    arrivalHits = 0;
  }
}

function progressFor(dist, startDist) {
  if (!startDist || startDist <= 0) return 0;
  const ratio = U.clamp(dist / startDist, 0, 1);
  return 1 - Math.pow(ratio, 0.7);
}

function arrive() {
  if (state.arrived || state.act !== "nav") return;
  state.arrived = true;
  state.arriving = false;
  clearTimeout(arrivalTimer);
  geo.stop();
  stopElapsed();
  releaseWakeLock();
  el.navMode.hidden = true;

  const dest = state.destination;
  const fix = state.filteredPos || state.lastPos || { lat: dest.lat, lng: dest.lng, accuracy: 0 };
  const note = {
    id: U.uid(),
    name: null,
    area: null,
    provider: null,
    lat: fix.lat,
    lng: fix.lng,
    accuracy: Math.round(fix.accuracy || state.accuracy || 0),
    destLat: dest.lat,
    destLng: dest.lng,
    at: new Date().toISOString(),
    distance: Math.round(dest.distance),
    walked: Math.round(state.walked),
    duration: Math.round(journeyDurationMs() / 1000),
    steps: Math.max(0, Math.round(state.walked / 0.72)),
    bearing: Math.round(dest.bearing),
    source: state.mode,
    debug: !!state.debugJump,
    track: state.track.slice(-400),
  };
  state.debugJump = false;
  state.note = note;

  showReveal(note);
  sound.arrive();
  if (settings.haptic) U.vibrate([40, 60, 140]);
  burstConfetti();

  resolvePlace(note);
}

async function resolvePlace(note) {
  let place = null;

  if (state.mockGeo) {
    await U.sleep(700);
    place = MOCK_PLACE;
  } else {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), CONFIG.geocodeTimeout);
    try {
      place = await reverseGeocode(note.lat, note.lng, { signal: ac.signal });
    } catch {
      place = null;
    } finally {
      clearTimeout(timer);
    }
  }

  finalizeReveal(note, place);
}

function finalizeReveal(note, place) {
  const name = (place && place.name) || "一处无名之地";
  const area = (place && place.area) || describeCoords(note.lat, note.lng);
  const provider = (place && place.provider) || "";
  const kind = (place && place.kind) || "";
  const poiDistance = place && Number.isFinite(place.distance) ? Math.round(place.distance) : null;

  note.name = name;
  note.area = area;
  note.provider = provider;
  note.kind = kind;

  el.revealName.textContent = name;
  el.revealName.classList.add("is-in");
  el.revealAddr.textContent = area;
  const meta = [kind, poiDistance !== null ? `距坐标 ${poiDistance} m` : ""].filter(Boolean).join(" · ");
  el.revealMeta.textContent = meta;
  el.revealMeta.hidden = !meta;
  el.revealFine.textContent = `坐标 ${note.lat.toFixed(5)}, ${note.lng.toFixed(5)} · ${
    place && place.name ? `地名来自 ${provider}` : "地名服务没有回应"
  }`;

  el.revealMap.hidden = false;
  el.revealMap.href = amapMarkerUrl(note.lat, note.lng, name);
  el.btnShare.disabled = false;

  if (getAmapKey()) {
    const src = amapStaticMapUrl(note.lat, note.lng, getAmapKey());
    if (src) {
      el.revealMapImg.src = src;
      el.revealMapBox.hidden = false;
    }
  }

  if (!place || !place.name) addNameForm(note);

  addNote(note);
  renderArchive();
  updateArchiveBadge();
}

function addNameForm(note) {
  const wrap = el.revealName.parentElement;
  if (wrap.querySelector(".name-form")) return;
  const form = document.createElement("form");
  form.className = "name-form";
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 24;
  input.placeholder = "你叫它什么？";
  input.setAttribute("aria-label", "为这个地方命名");
  input.autocomplete = "off";
  const btn = document.createElement("button");
  btn.type = "submit";
  btn.textContent = "命名";
  form.append(input, btn);
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const v = input.value.trim();
    if (!v) return;
    note.name = v;
    el.revealName.textContent = v;
    updateNote(note.id, { name: v });
    form.remove();
    toast("已记入档案");
  });
  wrap.appendChild(form);
}

/* ============================================================
   UI · home / nav
   ============================================================ */

function goHome() {
  state.act = "home";
  el.body.dataset.act = "home";
  state.origin = null;
  state.destination = null;
  state.lastPos = null;
  state.walkAnchor = null;
  state.walked = 0;
  state.dist = null;
  state.brg = null;
  state.arrived = false;
  state.arriving = false;
  state.note = null;
  state.smoothDist = null;
  state.track = [];
  arrivalHits = 0;
  clearTimeout(arrivalTimer);

  geo.stop();
  stopElapsed();
  releaseWakeLock();

  dial.disarm();
  dial.reset();
  dial.setProgress(0);

  el.instLabel.textContent = "SEALED / 未启封";
  el.instBearing.textContent = "—";
  setNavDistance(null);
  el.bearingOut.textContent = "000°";
  el.readout.classList.remove("is-alert");
  el.navMode.hidden = true;
  showHomeRange(state.range);
  resetTelemetry();
  updateChip();
  syncCompassUI();
}

function selectRange(r) {
  state.range = r;
  el.ranges.forEach((b) => b.setAttribute("aria-checked", String(Number(b.dataset.range) === r)));
  const idx = el.ranges.findIndex((b) => Number(b.dataset.range) === r);
  if (el.rangeTable && idx >= 0) el.rangeTable.style.setProperty("--i", String(idx));
  settings.range = r;
  saveSettings(settings);
  if (state.act === "home") showHomeRange(r);
}

function showHomeRange(r) {
  const def = CONFIG.ranges[r] || CONFIG.ranges[500];
  if (el.readoutLabel) el.readoutLabel.textContent = "所选路程";
  renderDistance(r, { force: true });
  if (el.dirText) el.dirText.textContent = def.desc;
  if (el.readout) el.readout.classList.remove("is-alert");
}

function updateTelemetry() {
  el.tWalked.textContent = U.formatMetersFull(state.walked).replace(/\s+/g, "");
  el.tAccuracy.textContent = state.accuracy ? `±${Math.round(state.accuracy)}m` : "—";
  el.tAccuracy.classList.toggle("is-warn", (state.accuracy || 0) > 80);
}

function resetTelemetry() {
  el.tWalked.textContent = "0m";
  el.tElapsed.textContent = "00:00";
  el.tAccuracy.textContent = "—";
}

function startElapsed() {
  stopElapsed();
  el.tElapsed.textContent = "00:00";
  elapsedTimer = setInterval(() => {
    el.tElapsed.textContent = U.formatDuration(journeyDurationMs());
  }, 1000);
}

function journeyDurationMs() {
  if (state.mode === "demo") return (state.walked / 1.25) * 1000;
  return Date.now() - state.startedAt;
}

function stopElapsed() {
  if (elapsedTimer) clearInterval(elapsedTimer);
  elapsedTimer = 0;
}

function ensureDigits() {
  if (!el.readoutNum.querySelector(".digits")) {
    el.readoutNum.innerHTML = '<span class="digits"></span><span class="unit">m</span>';
  }
  return el.readoutNum.querySelector(".digits");
}

function setNavDistance(m) {
  if (!el.navDistance) return;
  if (m == null || !Number.isFinite(m)) {
    el.navDistance.textContent = "—";
    return;
  }
  if (m >= 1000) {
    const km = m / 1000;
    const val = km < 10 ? km.toFixed(2) : km.toFixed(1);
    el.navDistance.innerHTML = `<span class="nav__value">${val}</span><span class="nav__unit">km</span>`;
  } else {
    el.navDistance.innerHTML = `<span class="nav__value">${Math.max(0, Math.round(m))}</span><span class="nav__unit">m</span>`;
  }
}

function renderDistance(m, { force = false } = {}) {
  const rounded = m >= 300 ? Math.round(m / 10) * 10 : Math.max(0, Math.round(m));
  const txt = U.groupDigits(rounded);
  if (!force && txt === state.lastTxt) return;

  const prev = state.lastTxt || "";
  const wrap = ensureDigits();
  const chars = [...txt];

  if (force || chars.length !== [...prev].length || wrap.children.length === 0) {
    wrap.textContent = "";
    for (const c of chars) {
      const node = document.createElement("i");
      if (c === "\u2009") {
        node.className = "sep";
      } else {
        node.className = "digit";
        node.textContent = c;
      }
      wrap.appendChild(node);
    }
  } else {
    chars.forEach((c, i) => {
      const node = wrap.children[i];
      if (!node) return;
      if (c === "\u2009") {
        if (node.className !== "sep") {
          node.className = "sep";
          node.textContent = "";
        }
        return;
      }
      if (node.textContent !== c) {
        node.textContent = c;
        node.classList.remove("swap");
        void node.offsetWidth;
        node.classList.add("swap");
      }
    });
  }

  state.lastTxt = txt;
}

function resetReadout() {
  state.lastTxt = "";
  el.readoutNum.innerHTML = '<span class="readout__ghost">— — —</span>';
}

/* ============================================================
   locating overlay
   ============================================================ */

function showLocating() {
  el.locTitle.textContent = "正在定位";
  el.locBig.textContent = "先确定你在哪。";
  el.locText.textContent = "允许一次定位即可。整个过程只在本机进行，位置不会离开这台设备。";
  el.permLine.textContent = "定位权限：正在检查…";
  el.permLine.classList.remove("is-warn");
  el.locActions.hidden = true;
  el.locating.hidden = false;
  el.btnCancelLocate.hidden = false;
  geoPermissionState().then((st) => {
    if (state.busy && !el.locating.hidden && el.locActions.hidden) updatePermLine(st);
  });
}

function hideLocating() {
  el.locating.hidden = true;
}

async function showLocateError(err) {
  const secure = window.isSecureContext;
  const pstate = await geoPermissionState();
  let code = err && err.code ? err.code : "unavailable";
  if (!secure) code = "insecure";
  else if (pstate === "denied") code = "denied";

  const messages = {
    insecure: {
      title: "不是安全地址",
      big: "浏览器不会问权限。",
      text: "现在打开的是 http 地址。浏览器规定只有 https 或 localhost 才能定位，所以连权限窗都不会弹。\n把它放到 HTTPS 上再打开，或者在电脑本机用 localhost 访问。",
      primary: "再检查一次",
    },
    denied: {
      title: "权限被拒绝",
      big: "定位权限被关掉了。",
      text: "你之前拒绝过定位。浏览器不允许网页再次弹窗，需要你手动打开：\niPhone：Safari 地址栏「大小」→ 网站设置 → 位置 → 允许\nAndroid Chrome：地址栏左侧图标 → 权限 → 位置 → 允许\n打开后回到这里，我会自动重试。",
      primary: "我打开了，重试",
    },
    unavailable: {
      title: "没有信号",
      big: "信号不好。",
      text: "暂时收不到位置信号，可能在地下或室内。走到开阔一点的地方再试，或者先看一段演示。",
      primary: "重新定位",
    },
    timeout: {
      title: "定位超时",
      big: "等太久了。",
      text: "定位迟迟没有回应。可以重试，或者先试走一段演示。",
      primary: "重新定位",
    },
    unsupported: {
      title: "这里没有定位",
      big: "这里没有定位。",
      text: "当前环境没有开放定位能力。可以先试走一段演示，感受一下完整的流程。",
      primary: "重新定位",
    },
  };

  const m = messages[code] || messages.unavailable;
  el.locTitle.textContent = m.title;
  el.locBig.textContent = m.big;
  el.locText.textContent = m.text;
  el.btnRetry.querySelector(".btn__label").textContent = m.primary || "重新定位";
  updatePermLine(pstate, secure);
  el.locActions.hidden = false;
  el.locating.hidden = false;
  el.btnCancelLocate.hidden = false;

  if (GeoEngine.inToy) {
    el.locText.textContent += "\n检测到 Toy 容器：Toy 目前没有开放定位能力。";
  }
}

/* ============================================================
   reveal
   ============================================================ */

function showReveal(note) {
  const stale = el.revealName.parentElement.querySelector(".name-form");
  if (stale) stale.remove();
  const tag = note.debug ? "调试抵达" : state.mode === "demo" ? "演示抵达" : "";
  el.revealKicker.textContent = tag;
  el.revealKicker.hidden = !tag;
  el.revealName.innerHTML = '<span class="card__loading">正在确认地名<em>···</em></span>';
  el.revealAddr.textContent = "";
  el.revealMeta.textContent = "";
  el.revealMeta.hidden = true;
  el.revealFine.textContent = "";
  el.revealMap.hidden = true;
  el.revealMap.href = "#";
  el.revealMapBox.hidden = true;
  el.revealMapImg.removeAttribute("src");
  el.btnShare.disabled = true;
  el.sDist.textContent = U.formatMetersFull(note.distance);
  el.sTime.textContent = U.formatDuration(note.duration * 1000);
  el.sBearing.textContent = U.degLabel(note.bearing);
  el.sSteps.textContent = U.groupDigits(note.steps);

  const hasTrace = Array.isArray(note.track) && note.track.length >= 3;
  el.revealTrace.hidden = !hasTrace;
  el.reveal.hidden = false;
  state.layer = "reveal";

  if (hasTrace) {
    requestAnimationFrame(() => {
      renderTraceInto(el.traceSvg, note.track);
    });
  }
}

function closeReveal() {
  el.reveal.hidden = true;
  el.confetti.innerHTML = "";
  el.revealName.classList.remove("is-in");
  el.revealTrace.hidden = true;
  el.btnShare.disabled = false;
  const form = el.revealName.parentElement.querySelector(".name-form");
  if (form) form.remove();
  if (state.layer === "reveal") state.layer = null;
}

function burstConfetti() {
  const box = el.confetti;
  box.innerHTML = "";
  if (U.reducedMotion()) return;
  const colors = ["var(--accent)", "var(--warm)", "var(--soft)"];
  for (let i = 0; i < 28; i++) {
    const piece = document.createElement("i");
    const w = 4 + Math.random() * 16;
    const h = 8 + Math.random() * 44;
    piece.style.width = `${w}px`;
    piece.style.height = `${h}px`;
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.top = `${18 + Math.random() * 28}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.opacity = String(0.35 + Math.random() * 0.55);
    const dx = (Math.random() - 0.5) * 720;
    const dy = (Math.random() - 0.25) * 560;
    const rot = Math.random() * 720 - 360;
    piece.animate(
      [
        { transform: `translate(0,0) rotate(${rot * 0.15}deg)`, opacity: 0 },
        { transform: `translate(${dx * 0.3}px,${dy * 0.4}px) rotate(${rot * 0.5}deg)`, opacity: 1, offset: 0.22 },
        { transform: `translate(${dx}px,${dy}px) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 1300, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }
    );
    box.appendChild(piece);
  }
  setTimeout(() => { box.innerHTML = ""; }, 3400);
}

function buildRays() {
  const g = document.querySelector("#raysG");
  if (!g) return;
  const NS = "http://www.w3.org/2000/svg";
  for (let i = 0; i < 36; i++) {
    const a = (i * 10 * Math.PI) / 180;
    const long = i % 3 === 0;
    const r1 = long ? 120 : 220;
    const r2 = 1100;
    const line = document.createElementNS(NS, "line");
    line.setAttribute("x1", (500 + r1 * Math.sin(a)).toFixed(1));
    line.setAttribute("y1", (500 - r1 * Math.cos(a)).toFixed(1));
    line.setAttribute("x2", (500 + r2 * Math.sin(a)).toFixed(1));
    line.setAttribute("y2", (500 - r2 * Math.cos(a)).toFixed(1));
    line.setAttribute("stroke-width", long ? 3 : 1.2);
    g.appendChild(line);
  }
}

/* ============================================================
   archive
   ============================================================ */

function openArchive() {
  renderArchive();
  updateArchiveBadge();
  el.archive.hidden = false;
  state.layer = "archive";
}

function updateArchiveBadge() {
  const n = loadNotes().length;
  el.btnArchive.dataset.count = n ? String(n) : "";
}

function renderArchive() {
  const notes = loadNotes();
  el.notesList.textContent = "";
  el.archiveCount.textContent = `${notes.length} 处`;
  el.notesEmpty.hidden = notes.length > 0;

  notes.forEach((n, i) => {
    const li = document.createElement("li");
    li.className = "note";
    li.style.animationDelay = `${Math.min(i * 0.04, 0.4)}s`;

    const no = document.createElement("span");
    no.className = "note__no";
    no.textContent = String(i + 1).padStart(2, "0");

    const body = document.createElement("div");
    body.className = "note__body";
    const name = document.createElement("b");
    name.textContent = n.name || "一处无名之地";
    const meta = document.createElement("span");
    meta.textContent = `${n.area || describeCoords(n.lat, n.lng)} · ${fmtDate(n.at)}`;
    body.append(name, meta);

    const trace = document.createElement("span");
    trace.className = "note__trace";
    if (Array.isArray(n.track) && n.track.length >= 3) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "note__trace-svg");
      trace.appendChild(svg);
      requestAnimationFrame(() => renderTraceInto(svg, n.track, 3));
    } else {
      trace.classList.add("is-empty");
    }

    const dist = document.createElement("span");
    dist.className = "note__dist";
    dist.textContent = U.formatMetersFull(n.distance || 0);

    const extra = document.createElement("em");
    extra.className = "note__meta";
    const tag = n.debug ? "调试" : n.source === "demo" ? "演示" : "";
    extra.textContent = `实际步行 ${U.formatMetersFull(n.walked || 0)} · 用时 ${U.formatDuration((n.duration || 0) * 1000)} · ${U.degLabel(n.bearing || 0)}${tag ? ` · ${tag}` : ""}`;

    li.append(no, body, trace, dist, extra);
    el.notesList.appendChild(li);
  });
}

function fmtDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function onClearTap() {
  if (!clearArmed) {
    clearArmed = true;
    el.btnClearArchive.textContent = "确认清空？";
    clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      clearArmed = false;
      el.btnClearArchive.textContent = "清空档案";
    }, 3000);
    return;
  }
  clearArmed = false;
  clearTimeout(clearTimer);
  el.btnClearArchive.textContent = "清空档案";
  clearNotes();
  renderArchive();
  updateArchiveBadge();
  toast("档案已清空");
}

/* ============================================================
   settings
   ============================================================ */

function openSettings() {
  syncSwitches();
  syncCompassUI();
  detectEnv();
  if (el.amapKeyInput) el.amapKeyInput.value = getAmapKey();
  el.settings.hidden = false;
  state.layer = "settings";
  el.btnMenu.setAttribute("aria-expanded", "true");
}

function syncSwitches() {
  el.swSound.setAttribute("aria-checked", String(settings.sound));
  el.swHaptic.setAttribute("aria-checked", String(settings.haptic));
  if (el.swDebug) el.swDebug.setAttribute("aria-checked", String(debugMode));
}

function closeLayer(layer) {
  layer.hidden = true;
  if (state.layer) state.layer = null;
  el.btnMenu.setAttribute("aria-expanded", "false");
}

function onCompassCalibrate() {
  if (compass.ready) {
    toast("罗盘正在工作，无需校准");
    return;
  }
  if (state.act === "nav") {
    toast("用手指左右拖动表盘，让「北」对准真实北方");
  } else {
    compass.setManual(0);
    toast("已重置校准。导航页可拖动表盘校准");
  }
}

/* ---------- debug ---------- */

function initDebugMode() {
  try {
    const p = new URLSearchParams(location.search);
    debugMode = localStorage.getItem("xnq.debug") === "1" || p.get("debug") === "1";
  } catch {
    debugMode = false;
  }
  applyDebugMode();
}

function applyDebugMode() {
  if (el.btnDebugSkip) el.btnDebugSkip.hidden = !debugMode;
  if (el.swDebug) el.swDebug.setAttribute("aria-checked", String(debugMode));
}

function toggleDebugMode() {
  debugMode = !debugMode;
  try {
    localStorage.setItem("xnq.debug", debugMode ? "1" : "0");
  } catch { /* noop */ }
  applyDebugMode();
  toast(debugMode ? "调试模式已开：导航页出现「跳到终点」" : "调试模式已关");
}

/** 一键完成当前行程：把位置挪到终点、补一条轨迹，然后走正常抵达流程 */
function debugArrive() {
  if (state.act !== "nav" || !state.destination || state.arrived) return;
  const dest = state.destination;

  state.walked = Math.max(state.walked, dest.distance * 1.02);
  state.startedAt = Date.now() - Math.round((state.walked / 1.25) * 1000);
  state.filteredPos = {
    lat: dest.lat, lng: dest.lng, accuracy: 6, ts: Date.now(), source: state.mode,
  };
  state.lastPos = state.filteredPos;

  if (!Array.isArray(state.track) || state.track.length < 8) {
    const o = state.origin || dest;
    const n = 48;
    state.track = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      state.track.push([
        o.lat + (dest.lat - o.lat) * t + Math.sin(t * Math.PI * 2.2) * 0.00028,
        o.lng + (dest.lng - o.lng) * t + Math.cos(t * Math.PI * 1.7) * 0.00028,
      ]);
    }
  }

  state.debugJump = true;
  toast("DEBUG · 直接抵达", 1400);
  arrive();
}

function syncCompassUI() {
  const ready = compass.ready;
  if (el.compassHint) {
    el.compassHint.textContent = ready
      ? "罗盘已启用 · 箭头指向真实方位"
      : "没有罗盘 · 左右拖箭头区域校准「北」";
    el.compassHint.classList.toggle("is-manual", !ready);
    el.compassHint.hidden = ready;
  }
  if (el.rowCompass) {
    el.rowCompass.textContent = ready
      ? "绝对朝向已就绪"
      : compass.supported
        ? "设备有方向传感器，但未授权或读数不稳定"
        : "这个设备没有方向传感器";
  }
  if (state.act === "nav") dial.setHeading(compass.effectiveHeading);
}

function detectEnv() {
  el.rowEnv.textContent = [
    GeoEngine.supported ? "定位 API 可用" : "没有定位 API",
    compass.supported ? "方向传感器可用" : "没有方向传感器",
    GeoEngine.inToy ? "Toy 容器" : "浏览器环境",
    getAmapKey() ? "地名：高德" : "地名：OpenStreetMap",
  ].join(" · ");
  el.statusHome.textContent = GeoEngine.supported
    ? "定位可用 · 出发时只请求一次"
    : "这个环境没有定位能力，可先试走演示";
  el.statusHome.classList.toggle("is-warn", !GeoEngine.supported);
}

function updateChip() {
  if (state.act === "nav" && state.mode === "demo") {
    el.chipGeo.dataset.state = "warn";
    el.chipGeoText.textContent = "演示模式";
    return;
  }
  if (state.act === "nav") {
    el.chipGeo.dataset.state = "live";
    el.chipGeoText.textContent = "定位中";
    return;
  }
  el.chipGeo.dataset.state = compass.ready ? "live" : "idle";
  el.chipGeoText.textContent = compass.ready ? "罗盘就绪" : "定位待命";
}

/* ============================================================
   how to / install / share / pwa
   ============================================================ */

function openHowto({ first = false } = {}) {
  el.howto.dataset.first = first ? "1" : "0";
  el.btnHowtoStart.querySelector(".btn__label").textContent = first ? "开始第一程" : "知道了";
  el.howto.hidden = false;
  state.layer = "howto";
}

function closeHowto() {
  el.howto.hidden = true;
  if (state.layer === "howto") state.layer = null;
  try { localStorage.setItem("xnq.seen.v1", "1"); } catch { /* noop */ }
}

function onHowtoStart() {
  const first = el.howto.dataset.first === "1";
  closeHowto();
  if (first) begin();
}

function maybeShowIntro() {
  const p = new URLSearchParams(location.search);
  if (p.has("nointro") || p.has("debug") || p.has("act") || p.has("demo")) return;
  let seen = false;
  try { seen = !!localStorage.getItem("xnq.seen.v1"); } catch { /* noop */ }
  if (seen) return;
  setTimeout(() => {
    if (state.act !== "home" || state.busy || !el.locating.hidden || !el.reveal.hidden) return;
    openHowto({ first: true });
  }, 900);
}

async function onInstallClick() {
  if (!deferredPrompt) {
    toast("在浏览器菜单里选「添加到主屏幕 / 安装应用」");
    return;
  }
  deferredPrompt.prompt();
  try {
    const choice = await deferredPrompt.userChoice;
    if (choice && choice.outcome === "accepted") el.rowInstall.hidden = true;
  } catch { /* noop */ }
  deferredPrompt = null;
}

async function onShare() {
  if (!state.note || el.btnShare.disabled) return;
  const old = el.btnShare.textContent;
  el.btnShare.disabled = true;
  el.btnShare.textContent = "正在生成…";
  try {
    const result = await shareCard(state.note);
    if (result === "downloaded") toast("卡片已保存到下载");
    else if (result === "shared") toast("已打开分享");
  } catch {
    toast("卡片生成失败，稍后再试");
  } finally {
    el.btnShare.textContent = old;
    el.btnShare.disabled = false;
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const secure = location.protocol === "https:"
    || location.hostname === "localhost"
    || location.hostname === "127.0.0.1";
  if (!secure) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

/* ============================================================
   quit / wake lock / dial drag
   ============================================================ */

function onQuitTap() {
  if (!quitArmed) {
    quitArmed = true;
    el.btnQuit.textContent = "再点一次";
    el.btnQuit.classList.add("is-armed");
    clearTimeout(quitTimer);
    quitTimer = setTimeout(() => {
      quitArmed = false;
      el.btnQuit.textContent = "结束";
      el.btnQuit.classList.remove("is-armed");
    }, 2800);
    return;
  }
  quitJourney();
}

function quitJourney() {
  quitArmed = false;
  clearTimeout(quitTimer);
  el.btnQuit.textContent = "结束";
  el.btnQuit.classList.remove("is-armed");
  goHome();
  toast("已结束。这一程没有留下记录。");
}

async function requestWakeLock() {
  try {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    if (wakeLock) return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch {
    wakeLock = null;
  }
}

function releaseWakeLock() {
  try {
    if (wakeLock) wakeLock.release();
  } catch { /* noop */ }
  wakeLock = null;
}

function onDialDown(ev) {
  if (state.act !== "nav" || compass.ready) return;
  ev.preventDefault();
  const startX = ev.clientX;
  const startH = compass.manual;
  const move = (e) => {
    const dx = e.clientX - startX;
    compass.setManual(startH + dx * 0.55);
    dial.setHeading(compass.effectiveHeading);
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    el.arrowwrap.classList.remove("is-dragging");
  };
  el.arrowwrap.classList.add("is-dragging");
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}

/* ============================================================
   toast / params
   ============================================================ */

function toast(text, ms = 2600) {
  el.toast.textContent = text;
  el.toast.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove("is-on"), ms);
}

function handleParams() {
  const p = new URLSearchParams(location.search);
  if (p.get("demo") === "1") state.forceDemo = true;
  if (p.get("mockgeo") === "1") state.mockGeo = true;

  const r = Number(p.get("range"));
  if (CONFIG.ranges[r]) selectRange(r);

  const act = p.get("act");
  if (act === "archive") {
    setTimeout(openArchive, 200);
    return;
  }
  if (act === "nav" || act === "reveal") {
    setTimeout(async () => {
      await begin({ demo: true });
      if (act === "reveal") {
        setTimeout(() => {
          if (state.act === "nav") {
            state.startedAt = Date.now() - 372000;
            state.walked = state.destination.distance * 1.04;
            state.dist = 0;
            state.arrived = false;
            // 调试用：伪造一条带弯的轨迹，方便看 WALK TRACE 与分享卡
            const o = state.origin;
            const d = state.destination;
            state.filteredPos = { lat: d.lat, lng: d.lng, accuracy: 6, ts: Date.now(), source: "demo" };
            state.lastPos = state.filteredPos;
            const n = 56;
            state.track = [];
            for (let i = 0; i <= n; i++) {
              const t = i / n;
              state.track.push([
                o.lat + (d.lat - o.lat) * t + Math.sin(t * Math.PI * 2.1) * 0.00032,
                o.lng + (d.lng - o.lng) * t + Math.cos(t * Math.PI * 1.6) * 0.00032,
              ]);
            }
            arrive();
          }
        }, 500);
      }
    }, 260);
  }
}

init();

if (new URLSearchParams(location.search).get("debug") === "1") {
  window.__xnq = {
    state, geo, compass, begin, arrive, goHome,
    renderShare: (note) => renderCard(note),
    get dial() { return dial; },
  };
}
