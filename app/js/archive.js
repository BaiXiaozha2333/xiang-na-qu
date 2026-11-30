/* ---------- 本地档案与设置 ---------- */

const NOTES_KEY = "xnq.notes.v1";
const SETTINGS_KEY = "xnq.settings.v1";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* noop */ }
}

export function loadNotes() {
  const list = read(NOTES_KEY, []);
  return Array.isArray(list) ? list : [];
}
export function saveNotes(list) {
  write(NOTES_KEY, Array.isArray(list) ? list.slice(0, 200) : []);
}
export function addNote(note) {
  const list = loadNotes();
  const idx = list.findIndex((n) => n.id === note.id);
  if (idx >= 0) list.splice(idx, 1);
  list.unshift(note);
  saveNotes(list);
  return list;
}
export function updateNote(id, patch) {
  const list = loadNotes();
  const item = list.find((n) => n.id === id);
  if (!item) return list;
  Object.assign(item, patch);
  saveNotes(list);
  return list;
}
export function clearNotes() {
  saveNotes([]);
}

export function loadSettings() {
  const s = read(SETTINGS_KEY, {});
  const ranges = [500, 1500, 5000, "free", "drift"];
  const range = ranges.includes(s.range) ? s.range : 500;
  const rawCustom = Number(s.customRange);
  const customRange = Number.isFinite(rawCustom)
    ? Math.min(20000, Math.max(100, Math.round(rawCustom)))
    : 2000;
  return {
    sound: s.sound !== false,
    haptic: s.haptic !== false,
    range,
    customRange,
  };
}
export function saveSettings(s) {
  write(SETTINGS_KEY, s);
}
