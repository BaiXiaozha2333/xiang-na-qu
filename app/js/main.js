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
import { Coop } from "./coop.js";

const $ = (sel) => document.querySelector(sel);
const coop = new Coop();
const STANDALONE_URL = "https://baixiaozha2333.github.io/xiang-na-qu/";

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
  rangeCustom: $("#rangeCustom"),
  rangeCustomInput: $("#rangeCustomInput"),
  legend: Array.from(document.querySelectorAll(".legend li")),
  btnStart: $("#btnStart"),
  statusHome: $("#statusHome"),

  tElapsed: $("#tElapsed"),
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
  btnOpenBrowser: $("#btnOpenBrowser"),
  btnCopyLink: $("#btnCopyLink"),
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
  btnAgain: $("#btnAgain"),
  btnCloseReveal: $("#btnCloseReveal"),
  btnRevealArchive: $("#btnRevealArchive"),
  btnRevealRecord: $("#btnRevealRecord"),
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
  paletteSwitch: $("#paletteSwitch"),

  howto: $("#howto"),
  btnCloseHowto: $("#btnCloseHowto"),
  btnHowtoStart: $("#btnHowtoStart"),

  record: $("#record"),
  recordPlace: $("#recordPlace"),
  recordPhotoPick: $("#btnRecordPhoto"),
  recordPhotoInput: $("#recordPhotoInput"),
  recordPreview: $("#recordPreview"),
  recordPreviewImg: $("#recordPreviewImg"),
  btnRecordRemove: $("#btnRecordRemove"),
  recordStory: $("#recordStory"),
  recordCount: $("#recordCount"),
  btnRecordSave: $("#btnRecordSave"),
  btnRecordSkip: $("#btnRecordSkip"),
  btnCloseRecord: $("#btnCloseRecord"),

  btnCoop: $("#btnCoop"),
  coopEntryText: $("#coopEntryText"),
  coop: $("#coop"),
  coopTitle: $("#coopTitle"),
  coopEyebrow: $("#coopEyebrow"),
  coopSetup: $("#coopSetup"),
  coopRoom: $("#coopRoom"),
  coopName: $("#coopName"),
  coopCodeInput: $("#coopCodeInput"),
  btnCoopHost: $("#btnCoopHost"),
  btnCoopJoin: $("#btnCoopJoin"),
  btnCloseCoop: $("#btnCloseCoop"),
  coopCode: $("#coopCode"),
  btnCoopCopy: $("#btnCoopCopy"),
  coopStatus: $("#coopStatus"),
  coopMembers: $("#coopMembers"),
  btnCoopLeave: $("#btnCoopLeave"),
  btnCoopChip: $("#btnCoopChip"),
  coopChipText: $("#coopChipText"),

  toast: $("#toast"),
};

const state = {
  act: "home",
  range: 500,
  customRange: 2000,
  mode: "gps",
  busy: false,
  forceDemo: false,
  mockGeo: false,
  coopRole: null,
  coopName: "",
  coopCode: null,
  coopDest: null,
  coopRange: null,
  origin: null,
  destination: null,
  startedAt: 0,
  lastPos: null,
  filteredPos: null,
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
let lastNavM = null;

/* ============================================================
   theme
   ============================================================ */

const THEME_KEY = "xnq.theme.v1";
const PALETTE_KEY = "xnq.palette.v1";
const PALETTES = ["salt", "sunset", "mint", "butter", "lilac"];
const PALETTE_META = {
  salt: ["#f5f7ff", "#0b1020"],
  sunset: ["#fff5f0", "#1b1114"],
  mint: ["#f2fbf8", "#071b19"],
  butter: ["#fffaf0", "#1a1508"],
  lilac: ["#f8f5ff", "#130f1f"],
};
const mqDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function currentPalette() {
  const p = document.documentElement.getAttribute("data-palette") || "salt";
  return PALETTES.includes(p) ? p : "salt";
}

function themeIsDark() {
  const t = document.documentElement.getAttribute("data-theme") || "auto";
  return t === "dark" || (t === "auto" && !!mqDark && mqDark.matches);
}

function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const pair = PALETTE_META[currentPalette()] || PALETTE_META.salt;
    meta.setAttribute("content", themeIsDark() ? pair[1] : pair[0]);
  }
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

function syncPaletteButtons() {
  if (!el.paletteSwitch) return;
  const p = currentPalette();
  el.paletteSwitch.querySelectorAll("button").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.palette === p));
  });
}

function applyPalette(p, { save = true } = {}) {
  if (!PALETTES.includes(p)) p = "salt";
  document.documentElement.setAttribute("data-palette", p);
  if (save) {
    try { localStorage.setItem(PALETTE_KEY, p); } catch { /* noop */ }
  }
  syncPaletteButtons();
  syncThemeColor();
}

function initPalette() {
  let p = null;
  try { p = new URLSearchParams(location.search).get("palette"); } catch { /* noop */ }
  if (!PALETTES.includes(p)) p = null;
  if (!p) {
    try { p = localStorage.getItem(PALETTE_KEY); } catch { /* noop */ }
  }
  if (!PALETTES.includes(p)) p = document.documentElement.getAttribute("data-palette");
  if (!PALETTES.includes(p)) p = "salt";
  applyPalette(p, { save: false });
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
  initPalette();
  state.customRange = settings.customRange || 2000;
  if (settings.range === "free" || settings.range === "drift" || CONFIG.ranges[settings.range]) selectRange(settings.range);

  bindUI();
  buildRays();
  detectEnv();
  syncCompassUI();
  if (!compass.ready) {
    compass.enable().then((ok) => {
      if (ok) {
        syncCompassUI();
        updateChip();
      }
    }).catch(() => {});
  }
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

function hapticTap() {
  if (!settings.haptic) return;
  U.vibrate(10);
}

function hapticHot() {
  if (!settings.haptic) return;
  U.vibrate(4);
}

const TAP_SELECTOR = "button, a[href], input, select, textarea, label, [role='button'], [role='radio'], [role='switch'], .brand, .arrow-card, .segmented";
let lastClickFeedbackAt = 0;
let recordNote = null;
let recordMode = "arrival";
let recordPhoto = null;

function clickFeedback() {
  const now = performance.now();
  if (now - lastClickFeedbackAt < 45) return;
  lastClickFeedbackAt = now;
  if (settings.sound) sound.tick();
  hapticTap();
}

/* ============================================================
   行程记录
   ============================================================ */

function openRecord(note, { mode = "arrival" } = {}) {
  if (!note || !el.record) return;
  recordNote = note;
  recordMode = mode;
  recordPhoto = note.photo || null;
  if (el.recordPlace) {
    el.recordPlace.textContent = `${note.name || "这一程"}${note.area ? ` · ${note.area}` : ""}`;
  }
  if (el.recordStory) el.recordStory.value = note.story || "";
  if (el.recordCount) el.recordCount.textContent = `${el.recordStory?.value.length || 0} / 280`;
  if (el.recordPhotoInput) el.recordPhotoInput.value = "";
  updateRecordPhotoUI();
  el.record.hidden = false;
  state.layer = "record";
}

function closeRecord() {
  if (!el.record) return;
  el.record.hidden = true;
  if (state.layer === "record") state.layer = null;
  recordNote = null;
  recordMode = "arrival";
  recordPhoto = null;
  if (el.recordPhotoInput) el.recordPhotoInput.value = "";
  if (el.recordStory) el.recordStory.value = "";
  if (el.recordPreviewImg) el.recordPreviewImg.removeAttribute("src");
  updateRecordPhotoUI();
}

function updateRecordPhotoUI() {
  const hasPhoto = !!recordPhoto;
  const story = (el.recordStory?.value || "").trim();
  if (el.recordPreview) el.recordPreview.hidden = !hasPhoto;
  if (el.recordPhotoPick) el.recordPhotoPick.hidden = hasPhoto;
  if (el.recordPreviewImg && hasPhoto) el.recordPreviewImg.src = recordPhoto;
  if (el.btnRecordSave) el.btnRecordSave.disabled = !hasPhoto && !story;
  if (el.recordCount) el.recordCount.textContent = `${el.recordStory?.value.length || 0} / 280`;
}

async function onRecordPhoto(file) {
  if (!file) return;
  try {
    recordPhoto = await compressPhoto(file);
    updateRecordPhotoUI();
  } catch {
    toast("这张照片没读出来，换一张试试");
  }
}

function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const max = 900;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      try {
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}

function saveRecord() {
  if (!recordNote) return;
  const noteId = recordNote.id;
  const story = (el.recordStory?.value || "").trim();
  const hasPhoto = !!recordPhoto;
  if (!story && !recordPhoto) {
    closeRecord();
    return;
  }
  const updated = {
    ...recordNote,
    photo: recordPhoto || null,
    story,
    recordedAt: new Date().toISOString(),
  };
  if (recordMode === "arrival") updateNote(noteId, updated);
  else addNote(updated);

  const stored = loadNotes().find((n) => n.id === noteId);
  const photoLost = hasPhoto && !!stored && !stored.photo;
  const storyLost = !!story && !!stored && stored.story !== story;
  renderArchive();
  updateArchiveBadge();
  closeRecord();
  if (!stored) toast("记录没能写进本机档案，可能是存储空间满了");
  else if (photoLost) toast("照片太大，没能写进本机档案");
  else if (storyLost) toast("记录没能写进本机档案，可能是存储空间满了");
  else toast(hasPhoto ? "照片和记录已收进档案" : "记录已收进档案");
}

function buildQuitNote() {
  const dest = state.destination;
  const fix = state.filteredPos || state.lastPos || state.origin;
  if (!dest || !fix) return null;
  return {
    id: U.uid(),
    name: "未抵达",
    area: "这一程停在半路",
    provider: "",
    lat: fix.lat,
    lng: fix.lng,
    accuracy: Math.round(fix.accuracy || 0),
    destLat: dest.lat,
    destLng: dest.lng,
    at: new Date().toISOString(),
    distance: Math.round(dest.distance),
    duration: Math.round(journeyDurationMs() / 1000),
    source: state.mode,
    debug: false,
    track: Array.isArray(state.track) ? state.track.slice(-400) : [],
  };
}

/* ============================================================
   同行
   ============================================================ */

const COOP_NAME_KEY = "xnq.coopName.v1";

function loadCoopName() {
  try { return localStorage.getItem(COOP_NAME_KEY) || ""; } catch { return ""; }
}
function saveCoopName(name) {
  try { localStorage.setItem(COOP_NAME_KEY, name); } catch { /* noop */ }
}

function renderCoop() {
  if (!el.coop) return;
  const active = coop.active;
  const pending = !!state.coopRole && !active;
  if (el.coopSetup) el.coopSetup.hidden = active;
  if (el.coopRoom) el.coopRoom.hidden = !active;
  if (el.coopTitle) el.coopTitle.textContent = active ? "同行中" : "同行";
  if (el.coopEyebrow) el.coopEyebrow.textContent = active ? `${coop.memberCount} / 12 人` : "和朋友一起";
  if (el.coopName && document.activeElement !== el.coopName) {
    el.coopName.value = state.coopName || loadCoopName() || "";
  }
  if (el.coopCode) el.coopCode.textContent = active ? coop.code : "------";
  if (el.coopStatus) {
    if (active) {
      const role = coop.isHost ? "你是房主" : "你是同行者";
      el.coopStatus.textContent = `${role} · ${coop.connected ? "已连接" : "连接中"} · ${coop.memberCount} / 12`;
    } else if (pending) {
      el.coopStatus.textContent = "已开启，启程后生成邀请码";
    } else {
      el.coopStatus.textContent = "";
    }
  }
  if (el.coopMembers) {
    el.coopMembers.textContent = "";
    if (active) {
      coop.ranking.forEach((m, i) => {
        const li = document.createElement("li");
        li.className = "coop-member" + (m.self ? " is-self" : "");
        const rank = document.createElement("span");
        rank.className = "coop-member__rank";
        rank.textContent = String(i + 1);
        const main = document.createElement("div");
        main.className = "coop-member__main";
        const name = document.createElement("b");
        name.textContent = `${m.name || "同行"}${m.self ? " · 我" : ""}${m.role === "host" ? " · 房主" : ""}`;
        const toDest = document.createElement("span");
        toDest.textContent = m.destDist != null
          ? `距终点 ${U.formatMetersFull(m.destDist)} · ${U.bearingLabel(m.destBearing)}`
          : "等位置…";
        const toMe = document.createElement("span");
        toMe.textContent = m.self
          ? "你在这里"
          : m.toMe != null
            ? `对你 ${U.formatMetersFull(m.toMe)} · ${U.bearingLabel(m.toMeBearing)}`
            : "在等位置";
        main.append(name, toDest, toMe);
        const dist = document.createElement("span");
        dist.className = "coop-member__dist";
        dist.textContent = m.destDist != null ? U.formatMetersFull(m.destDist) : "—";
        li.append(rank, main, dist);
        el.coopMembers.appendChild(li);
      });
    }
  }
  if (el.btnCoopChip) {
    const show = active && (state.act === "nav" || !el.coop.hidden);
    el.btnCoopChip.hidden = !show;
    if (el.coopChipText) el.coopChipText.textContent = `${coop.memberCount}/12`;
  }
  if (el.btnCoop) {
    const text = el.coopEntryText || el.btnCoop;
    if (active) text.textContent = `同行 · ${coop.memberCount}`;
    else if (pending) text.textContent = "同行 · 待启程";
    else text.textContent = "同行";
    el.btnCoop.classList.toggle("is-on", active || pending);
  }
}

function openCoop() {
  if (!el.coop) return;
  if (el.coopName && !el.coopName.value) {
    el.coopName.value = state.coopName || loadCoopName() || "";
  }
  renderCoop();
  el.coop.hidden = false;
  state.layer = "coop";
}

function closeCoop() {
  if (!el.coop) return;
  el.coop.hidden = true;
  if (state.layer === "coop") state.layer = null;
}

function setCoopHost() {
  const name = (el.coopName?.value || "").trim().slice(0, 8) || "我";
  state.coopRole = "host";
  state.coopName = name;
  state.coopCode = null;
  state.coopDest = null;
  state.coopRange = null;
  saveCoopName(name);
  closeCoop();
  renderCoop();
  toast("已开启同行，启程后生成邀请码");
}

async function joinCoopAsGuest() {
  const code = (el.coopCodeInput?.value || "").replace(/\D/g, "").slice(0, 6);
  const name = (el.coopName?.value || "").trim().slice(0, 8) || "我";
  if (code.length !== 6) {
    toast("邀请码是 6 位数字");
    return;
  }
  if (state.busy || state.act === "nav") return;
  if (el.btnCoopJoin) el.btnCoopJoin.disabled = true;
  try {
    toast("正在加入同行…");
    await coop.join({ code, name });
    state.coopRole = "guest";
    state.coopName = name;
    state.coopCode = code;
    state.coopDest = coop.dest;
    state.coopRange = coop.range;
    saveCoopName(name);
    closeCoop();
    renderCoop();
    await begin({ coopGuest: true });
  } catch (err) {
    await coop.leave(false);
    state.coopRole = null;
    state.coopCode = null;
    state.coopDest = null;
    renderCoop();
    toast(err?.message || "加入失败，检查邀请码和网络");
  } finally {
    if (el.btnCoopJoin) el.btnCoopJoin.disabled = false;
  }
}

async function leaveCoop(silent = false) {
  await coop.leave();
  state.coopRole = null;
  state.coopCode = null;
  state.coopDest = null;
  state.coopRange = null;
  closeCoop();
  renderCoop();
  if (!silent) toast("已结束同行");
}

async function copyCoopCode() {
  if (!coop.code) return;
  try {
    await navigator.clipboard.writeText(coop.code);
    toast("邀请码已复制");
  } catch {
    toast(`邀请码：${coop.code}`);
  }
}

coop.addEventListener("change", renderCoop);
coop.addEventListener("error", (e) => {
  toast(e.detail?.message || "同行出错了");
  if (coop.role === "guest") setTimeout(() => leaveCoop(true), 900);
});

function bindUI() {
  let lastRangeDrag = 0;

  function chooseRange(btn) {
    if (!btn) return;
    const raw = btn.dataset.range;
    const r = raw === "free" || raw === "drift" ? raw : Number(raw);
    if (r !== "free" && r !== "drift" && !CONFIG.ranges[r]) return;
    selectRange(r, { focus: r === "free" });
  }

  el.ranges.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (performance.now() - lastRangeDrag < 320) return;
      chooseRange(btn);
    });
  });

  const seg = el.rangeTable;
  if (seg && el.ranges.length) {
    const count = el.ranges.length;
    let drag = null;
    let hot = -1;
    const clearHot = () => {
      if (hot < 0) return;
      el.ranges.forEach((b) => b.classList.remove("is-hot"));
      hot = -1;
    };
    const setHot = (i) => {
      if (i === hot) return;
      hot = i;
      if (i < 0) return;
      const btn = el.ranges[i];
      if (!btn) return;
      const raw = btn.dataset.range;
      const r = raw === "free" || raw === "drift" ? raw : Number(raw);
      if (r !== "free" && r !== "drift" && !CONFIG.ranges[r]) return;
      selectRange(r, { preview: true });
      hapticHot();
    };
    const indexAt = (ev, rect) => {
      const pad = 4;
      const cell = (rect.width - pad * 2) / count;
      const x = ev.clientX - rect.left - pad;
      return Math.min(count - 1, Math.max(0, (x - cell / 2) / cell));
    };
    seg.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      drag = { id: ev.pointerId, rect: seg.getBoundingClientRect(), moved: false, startX: ev.clientX, startY: ev.clientY };
      clearHot();
      const capture = ev.target instanceof Element ? ev.target : seg;
      try { capture.setPointerCapture(ev.pointerId); } catch { /* noop */ }
    });
    seg.addEventListener("pointermove", (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
        drag.moved = true;
        seg.classList.add("is-dragging");
      }
      ev.preventDefault();
      const f = indexAt(ev, drag.rect);
      seg.style.setProperty("--i", f.toFixed(3));
      setHot(Math.round(f));
    });
    const endDrag = (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const moved = drag.moved;
      const target = hot;
      drag = null;
      seg.classList.remove("is-dragging");
      clearHot();
      if (!moved) return;
      lastRangeDrag = performance.now();
      chooseRange(el.ranges[Math.max(0, Math.min(count - 1, target))]);
      clickFeedback();
    };
    seg.addEventListener("pointerup", endDrag);
    seg.addEventListener("pointercancel", endDrag);
  }

  el.rangeCustomInput?.addEventListener("input", () => {
    if (state.range !== "free") return;
    const n = Number(el.rangeCustomInput.value);
    if (!Number.isFinite(n) || n <= 0) return;
    state.customRange = clampCustom(n);
    if (state.act === "home") showHomeRange("free");
  });
  el.rangeCustomInput?.addEventListener("change", () => {
    if (state.range !== "free") return;
    const v = clampCustom(el.rangeCustomInput.value, { round: true });
    state.customRange = v;
    el.rangeCustomInput.value = String(v);
    settings.customRange = v;
    settings.range = "free";
    saveSettings(settings);
    if (state.act === "home") showHomeRange("free");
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
    });
  });

  el.paletteSwitch?.querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", () => {
      applyPalette(b.dataset.palette);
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
  el.btnRevealRecord?.addEventListener("click", () => openRecord(state.note, { mode: "arrival" }));
  el.recordPhotoPick?.addEventListener("click", () => el.recordPhotoInput?.click());
  el.recordPhotoInput?.addEventListener("change", () => {
    const f = el.recordPhotoInput.files?.[0];
    el.recordPhotoInput.value = "";
    if (f) onRecordPhoto(f);
  });
  el.btnRecordRemove?.addEventListener("click", () => {
    recordPhoto = null;
    updateRecordPhotoUI();
  });
  el.recordStory?.addEventListener("input", updateRecordPhotoUI);
  el.btnRecordSave?.addEventListener("click", saveRecord);
  el.btnRecordSkip?.addEventListener("click", closeRecord);
  el.btnCloseRecord?.addEventListener("click", closeRecord);

  el.btnCoop?.addEventListener("click", openCoop);
  el.btnCloseCoop?.addEventListener("click", closeCoop);
  el.btnCoopHost?.addEventListener("click", setCoopHost);
  el.btnCoopJoin?.addEventListener("click", joinCoopAsGuest);
  el.btnCoopLeave?.addEventListener("click", () => leaveCoop());
  el.btnCoopCopy?.addEventListener("click", copyCoopCode);
  el.btnCoopChip?.addEventListener("click", openCoop);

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

  document.addEventListener("click", (ev) => {
    const target = ev.target instanceof Element ? ev.target.closest(TAP_SELECTOR) : null;
    if (!target || target.disabled) return;
    clickFeedback();
  });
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
  el.btnOpenBrowser?.addEventListener("click", openInBrowser);
  el.btnCopyLink?.addEventListener("click", copyCurrentLink);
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
    else if (state.layer === "record") closeRecord();
    else if (state.layer === "coop") closeCoop();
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
  el.btnStart.querySelector(".btn__label").textContent = "启程";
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
  const coopDest = opts.destination || (state.coopRole === "guest" ? state.coopDest : null);
  if (coopDest && Number.isFinite(Number(coopDest.lat)) && Number.isFinite(Number(coopDest.lng))) {
    const cLat = Number(coopDest.lat);
    const cLng = Number(coopDest.lng);
    state.destination = {
      lat: cLat,
      lng: cLng,
      bearing: U.bearingBetween(origin.lat, origin.lng, cLat, cLng),
      distance: U.haversine(origin.lat, origin.lng, cLat, cLng),
      range: state.coopRange ?? null,
      coop: true,
    };
  } else {
    state.destination = drawDestination(origin);
  }
  hideLocating();
  state.busy = false;
  resetStartButton();
  startJourney();

  if (state.coopRole === "host" && !coop.active) {
    try {
      await coop.host({ dest: state.destination, range: state.range, name: state.coopName });
      state.coopCode = coop.code;
      renderCoop();
      openCoop();
      toast(`同行已开启，邀请码 ${coop.code}`);
    } catch {
      state.coopRole = null;
      renderCoop();
      toast("同行没连上，先自己走这一程");
    }
  } else if (coop.active) {
    state.coopCode = coop.code;
    renderCoop();
    openCoop();
  }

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
  const native = window.Capacitor?.Plugins?.NativeGeo;
  if (native && typeof native.checkPermissions === "function") {
    try {
      const p = await native.checkPermissions();
      return (p && p.location) || "prompt";
    } catch {
      return "unsupported";
    }
  }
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
  if (window.Capacitor?.Plugins?.NativeGeo) return;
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

function driftDistance() {
  const MIN = 1000;
  const MAX = 200000;
  return MIN * Math.pow(MAX / MIN, Math.random());
}

function drawDestination(origin) {
  let cap = null;
  let distance;
  if (state.range === "drift") {
    distance = driftDistance();
  } else {
    cap = state.range === "free"
      ? clampCustom(state.customRange)
      : (CONFIG.ranges[state.range] ? state.range : 500);
    distance = cap * (0.82 + Math.random() * 0.18);
  }
  const bearing = Math.random() * 360;
  const p = U.destinationPoint(origin.lat, origin.lng, bearing, distance);
  return { lat: p.lat, lng: p.lng, bearing, range: cap, distance };
}

function startJourney() {
  const dest = state.destination;
  state.act = "nav";
  el.body.dataset.act = "nav";
  state.startedAt = Date.now();
  state.lastPos = null;
  state.filteredPos = null;
  state.track = state.origin ? [[state.origin.lat, state.origin.lng]] : [];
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
  if (state.mode !== "demo" && !compass.ready) {
    compass.enable().then((ok) => {
      if (ok) {
        syncCompassUI();
        if (state.act === "nav") dial.setHeading(compass.effectiveHeading);
      }
    }).catch(() => {});
  }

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
  startElapsed();

  if (state.mode === "demo") {
    el.navMode.hidden = false;
    el.navModeText.textContent = "演示模式 · 自动前进";
    el.navModeToggle.textContent = "暂停";
    geo.startDemo(state.origin, dest);
  } else {
    el.navMode.hidden = true;
    try {
      geo.watch();
      // 先把起点这一帧喂进去，界面立刻有精度读数
      onPosition({ ...state.origin, source: "gps" });
    } catch (err) {
      console.error("geo watch failed", err);
    }
  }

  requestWakeLock();
  updateChip();
  syncCompassUI();
  sound.start();
  if (coop.active) renderCoop();
}

function onPosition(pos) {
  if (state.act !== "nav" || state.arrived || !state.destination) return;

  const dest = state.destination;
  const lat = Number(pos.lat);
  const lng = Number(pos.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

  // 唯一的一条：当前位置 -> 目标位置，直线距离
  const dist = U.haversine(lat, lng, dest.lat, dest.lng);
  const brg = U.bearingBetween(lat, lng, dest.lat, dest.lng);
  const fix = {
    lat,
    lng,
    accuracy: pos.accuracy || 0,
    ts: pos.ts || Date.now(),
    source: pos.source,
  };

  state.lastPos = fix;
  state.filteredPos = fix;
  state.dist = dist;
  state.brg = brg;
  state.accuracy = fix.accuracy;

  if (coop.active) coop.updateSelf({ lat, lng, accuracy: fix.accuracy });

  dial.setBearing(brg);
  dial.setHeading(compass.effectiveHeading);

  renderDistance(dist);
  setNavDistance(dist);
  el.bearingOut.textContent = U.degLabel(brg);
  el.dirText.textContent = `${U.bearingLabel(brg)} · ${U.degLabel(brg)}`;
  el.instBearing.textContent = U.degLabel(brg);
  el.readout.classList.toggle("is-alert", dist < CONFIG.nearRadius);

  const last = state.track[state.track.length - 1];
  if (!last || U.haversine(last[0], last[1], lat, lng) >= 6) {
    state.track.push([lat, lng]);
    if (state.track.length > 600) {
      state.track = state.track.filter((_, i) => i % 2 === 0 || i === state.track.length - 1);
    }
  }

  const radius = Math.max(18, Math.min(60, (fix.accuracy || 10) * 1.2 + 10));
  if (dist <= radius) {
    arrivalHits += 1;
    const decisive = dist <= 16 && (fix.accuracy || 10) <= 40;
    if ((arrivalHits >= 2 || decisive) && !state.arriving) {
      state.arriving = true;
      arrivalTimer = setTimeout(arrive, 520);
    }
  } else {
    arrivalHits = 0;
  }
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
    duration: Math.round(journeyDurationMs() / 1000),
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
  if (coop.active || state.coopRole) {
    coop.leave().catch(() => {});
    state.coopRole = null;
    state.coopCode = null;
    state.coopDest = null;
    state.coopRange = null;
    renderCoop();
  }
  state.origin = null;
  state.destination = null;
  state.lastPos = null;
  state.filteredPos = null;
  state.dist = null;
  state.brg = null;
  state.arrived = false;
  state.arriving = false;
  state.note = null;
  state.track = [];
  arrivalHits = 0;
  clearTimeout(arrivalTimer);

  state.busy = false;
  attempt++;
  hideLocating();
  resetStartButton();

  geo.stop();
  stopElapsed();
  releaseWakeLock();

  dial.disarm();
  dial.reset();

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

function clampCustom(v, { round = false } = {}) {
  let n = Number(v);
  if (!Number.isFinite(n)) n = 2000;
  n = Math.min(20000, Math.max(100, n));
  if (round) n = Math.round(n / 100) * 100;
  return n;
}

function selectRange(r, { value, focus = false, preview = false } = {}) {
  if (r !== "free" && r !== "drift" && !CONFIG.ranges[r]) r = 500;
  if (r === "free") {
    state.range = "free";
    if (value != null) state.customRange = clampCustom(value);
  } else {
    state.range = r;
  }
  el.ranges.forEach((b) => b.setAttribute("aria-checked", String(String(b.dataset.range) === String(state.range))));
  const idx = el.ranges.findIndex((b) => String(b.dataset.range) === String(state.range));
  if (!preview && el.rangeTable && idx >= 0) el.rangeTable.style.setProperty("--i", String(idx));
  if (el.rangeCustom) el.rangeCustom.classList.toggle("is-open", state.range === "free");
  if (el.rangeCustomInput) el.rangeCustomInput.value = String(state.customRange);
  settings.range = state.range;
  settings.customRange = state.customRange;
  if (!preview) saveSettings(settings);
  if (state.act === "home") showHomeRange(state.range);
  if (!preview && focus && state.range === "free") {
    requestAnimationFrame(() => el.rangeCustomInput?.focus());
  }
}

function showHomeRange(r) {
  if (r === "drift") {
    if (el.readoutLabel) el.readoutLabel.textContent = "距离上限";
    state.lastTxt = "";
    if (el.readoutNum) el.readoutNum.innerHTML = '<span class="readout__drift">无上限</span>';
    if (el.dirText) el.dirText.textContent = "不设上限，跟着箭头走";
    if (el.readout) el.readout.classList.remove("is-alert");
    return;
  }
  if (r === "free") {
    const cap = clampCustom(state.customRange);
    if (el.readoutLabel) el.readoutLabel.textContent = "距离上限";
    renderDistance(cap, { force: true });
    if (el.dirText) el.dirText.textContent = "自己定一个上限";
    if (el.readout) el.readout.classList.remove("is-alert");
    return;
  }
  const def = CONFIG.ranges[r] || CONFIG.ranges[500];
  if (el.readoutLabel) el.readoutLabel.textContent = "所选路程";
  renderDistance(r, { force: true });
  if (el.dirText) el.dirText.textContent = def.desc;
  if (el.readout) el.readout.classList.remove("is-alert");
}

function resetTelemetry() {
  if (el.tElapsed) el.tElapsed.textContent = "00:00";
}

function startElapsed() {
  stopElapsed();
  el.tElapsed.textContent = "00:00";
  elapsedTimer = setInterval(() => {
    el.tElapsed.textContent = U.formatDuration(journeyDurationMs());
  }, 1000);
}

function journeyDurationMs() {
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
    lastNavM = null;
    return;
  }
  const changed = lastNavM === null || Math.abs(lastNavM - m) >= 10;
  if (m >= 1000) {
    const km = m / 1000;
    const val = km < 10 ? km.toFixed(2) : km.toFixed(1);
    el.navDistance.innerHTML = `<span class="nav__value">${val}</span><span class="nav__unit">km</span>`;
  } else {
    el.navDistance.innerHTML = `<span class="nav__value">${Math.max(0, Math.round(m))}</span><span class="nav__unit">m</span>`;
  }
  lastNavM = m;
  if (changed && state.act === "nav") bumpNumber(el.navDistance);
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
  if (prev && txt !== prev && state.act === "home") bumpNumber(el.readoutNum);
}

function bumpNumber(node) {
  if (!node || U.reducedMotion()) return;
  node.classList.remove("is-pop");
  void node.offsetWidth;
  node.classList.add("is-pop");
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
  el.btnRetry.hidden = false;
  if (el.btnOpenBrowser) el.btnOpenBrowser.hidden = true;
  if (el.btnCopyLink) el.btnCopyLink.hidden = true;
  el.btnDemo.hidden = false;
  el.locating.hidden = false;
  el.btnCancelLocate.hidden = false;
  geoPermissionState().then((st) => {
    if (state.busy && !el.locating.hidden && el.locActions.hidden) updatePermLine(st);
  });
}

function hideLocating() {
  el.locating.hidden = true;
}

function isToyPage() {
  return location.pathname.startsWith("/toy/");
}

function isBiliToyApp() {
  if (!isToyPage()) return false;
  if (typeof window.toy !== "undefined") return true;
  const ua = navigator.userAgent || "";
  return /biliapp|bilibili/i.test(ua);
}

function showToyLocateBlocked() {
  const inBiliApp = isBiliToyApp();
  el.locTitle.textContent = inBiliApp ? "B站 内无法定位" : "Toy 容器内无法定位";
  el.locBig.textContent = inBiliApp ? "去浏览器里走这一程。" : "打开独立网页版。";
  el.locText.textContent = inBiliApp
    ? "B站 App 的 Toy 页面不开放网页定位，Toy 目前也没有开放位置 API。\n请点右上角「…」→ 在浏览器打开；或者复制链接，粘贴到浏览器里打开。\n在浏览器里允许定位后，从浏览器开始走这一程。"
    : "Toy 页面运行在 B站 的 iframe 里。浏览器即使给了站点定位权限，父页面没有给这个 iframe 放行 geolocation，网页仍然拿不到位置。\n这是 B站 容器侧的限制，Toy 页面本身改不了。\n打开独立网页版就能正常定位；也可以先试走一段演示。";
  el.permLine.textContent = inBiliApp ? "定位权限：B站 App 内不可用" : "定位权限：iframe 未放行 geolocation";
  el.permLine.classList.add("is-warn");
  el.btnRetry.hidden = true;
  if (el.btnOpenBrowser) {
    el.btnOpenBrowser.hidden = false;
    const label = el.btnOpenBrowser.querySelector(".btn__label");
    if (label) label.textContent = inBiliApp ? "在浏览器打开" : "打开独立网页版";
  }
  if (el.btnCopyLink) {
    el.btnCopyLink.hidden = false;
    const label = el.btnCopyLink.querySelector(".btn__label");
    if (label) label.textContent = inBiliApp ? "复制链接" : "复制独立版链接";
  }
  el.btnDemo.hidden = false;
  el.locActions.hidden = false;
  el.locating.hidden = false;
  el.btnCancelLocate.hidden = false;
}

async function openInBrowser() {
  const url = isBiliToyApp() ? location.href : STANDALONE_URL;
  try {
    const win = window.open(url, "_blank", "noopener");
    if (!win) throw new Error("blocked");
  } catch {
    await copyCurrentLink();
  }
}

async function copyCurrentLink() {
  const url = isBiliToyApp() ? location.href : STANDALONE_URL;
  const message = isBiliToyApp()
    ? "链接已复制，粘贴到浏览器打开"
    : "独立网页版链接已复制，粘贴到浏览器打开";
  try {
    await navigator.clipboard.writeText(url);
    toast(message);
    return;
  } catch { /* noop */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    toast(message);
  } catch {
    toast("复制失败，请长按页面地址复制");
  }
}

async function showLocateError(err) {
  if (isToyPage()) {
    showToyLocateBlocked();
    return;
  }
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
  el.btnRetry.hidden = false;
  if (el.btnOpenBrowser) el.btnOpenBrowser.hidden = true;
  if (el.btnCopyLink) el.btnCopyLink.hidden = true;
  el.btnDemo.hidden = false;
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
  el.revealName.innerHTML = '<span class="reveal-card__loading">正在确认地名<em>···</em></span>';
  el.revealAddr.textContent = "";
  el.revealMeta.textContent = "";
  el.revealMeta.hidden = true;
  el.revealFine.textContent = "";
  el.revealMap.hidden = true;
  el.revealMap.href = "#";
  el.revealMapBox.hidden = true;
  el.revealMapImg.removeAttribute("src");
  el.btnShare.disabled = true;
  if (el.sDist) el.sDist.textContent = U.formatMetersFull(note.distance);
  if (el.sTime) el.sTime.textContent = U.formatDuration(note.duration * 1000);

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
    extra.textContent = `用时 ${U.formatDuration((n.duration || 0) * 1000)}${tag ? ` · ${tag}` : ""}`;

    li.append(no, body, trace, dist, extra);

    if (n.photo || n.story) {
      const rec = document.createElement("div");
      rec.className = "note__record";
      if (n.photo) {
        const img = document.createElement("img");
        img.src = n.photo;
        img.alt = "这一程的照片";
        img.loading = "lazy";
        rec.appendChild(img);
      }
      if (n.story) {
        const p = document.createElement("p");
        p.textContent = n.story;
        rec.appendChild(p);
      }
      li.appendChild(rec);
    }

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
  syncPaletteButtons();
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

  state.startedAt = Date.now() - 6 * 60 * 1000;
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
  if (location.pathname.startsWith("/toy/")) return;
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
  const note = buildQuitNote();
  goHome();
  toast("已结束。可以随手记下这一程。");
  if (note) openRecord(note, { mode: "quit" });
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

  const rangeParam = p.get("range");
  if (rangeParam === "free") {
    const cap = Number(p.get("cap"));
    selectRange("free", { value: Number.isFinite(cap) ? cap : undefined });
  } else if (rangeParam === "drift") {
    selectRange("drift");
  } else {
    const r = Number(rangeParam);
    if (CONFIG.ranges[r]) selectRange(r);
  }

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
