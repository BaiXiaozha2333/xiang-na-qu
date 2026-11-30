/* ---------- 地名反查：高德（可选）→ Nominatim / BigDataCloud 竞速 → Photon ---------- */

import { CONFIG } from "./config.js";
import { wgs84ToGcj02 } from "./coord.js";

const CACHE_KEY = "xnq.geo.v3";
const TTL = 30 * 24 * 60 * 60 * 1000;

export function getAmapKey() {
  try {
    const saved = localStorage.getItem("xnq.amapKey");
    if (saved && saved.trim()) return saved.trim();
  } catch { /* noop */ }
  return (CONFIG.amapKey || "").trim();
}

function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch { return {}; }
}
function saveCache(map) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(map)); } catch { /* noop */ }
}
function keyOf(lat, lng) {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

export function describeCoords(lat, lng) {
  const ns = lat >= 0 ? "北纬" : "南纬";
  const ew = lng >= 0 ? "东经" : "西经";
  return `${ns} ${Math.abs(lat).toFixed(4)}° · ${ew} ${Math.abs(lng).toFixed(4)}°`;
}

function uniq(list) {
  const out = [];
  for (const item of list) {
    const v = (item || "").trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

async function fetchJSON(url, { signal, timeout = 6000 } = {}) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeout);
  const onAbort = () => ac.abort();
  if (signal) signal.addEventListener("abort", onAbort, { once: true });
  try {
    const res = await fetch(url, {
      signal: ac.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

/** 第一个返回非空地名的 provider 胜出 */

/* ---------- providers ---------- */

const OSM_KIND = {
  cafe: "咖啡馆", restaurant: "餐厅", fast_food: "快餐", bar: "酒吧", pub: "酒吧",
  bus_stop: "公交站", bus_station: "车站", subway_entrance: "地铁口", station: "车站",
  school: "学校", university: "学校", college: "学校", kindergarten: "幼儿园",
  hospital: "医院", clinic: "诊所", pharmacy: "药店", bank: "银行", atm: "ATM",
  supermarket: "超市", convenience: "便利店", marketplace: "市场", mall: "商场",
  hotel: "酒店", guest_house: "旅馆", hostel: "旅舍",
  park: "公园", garden: "花园", playground: "游乐场", library: "图书馆",
  museum: "博物馆", theatre: "剧场", cinema: "电影院", place_of_worship: "宗教场所",
  residential: "住宅区", apartments: "住宅", house: "建筑", building: "建筑",
  neighbourhood: "街区", quarter: "街区",
};

function osmKind(category, type) {
  if (type && OSM_KIND[type]) return OSM_KIND[type];
  if (category === "highway") return "道路";
  if (category === "building") return "建筑";
  if (category === "shop") return "商店";
  if (category === "amenity" || category === "tourism") return "场所";
  if (category === "place") return "地名";
  return "";
}

async function fromAmap(lat, lng, opts) {
  const key = getAmapKey();
  if (!key) return null;
  // 高德用 GCJ-02：先把 WGS-84 的 GPS 坐标转过去，否则会偏几百米
  const g = wgs84ToGcj02(lat, lng);
  const url = `https://restapi.amap.com/v3/geocode/regeo?key=${encodeURIComponent(key)}&location=${g.lng.toFixed(6)},${g.lat.toFixed(6)}&extensions=all&radius=300`;
  const j = await fetchJSON(url, { ...opts, timeout: 3500 });
  if (!j || j.status !== "1" || !j.regeocode) return null;
  const rc = j.regeocode;
  const ac = rc.addressComponent || {};
  const sn = Array.isArray(ac.streetNumber) ? ac.streetNumber[0] : ac.streetNumber;
  const street = (sn && sn.street) || "";
  const number = (sn && sn.number) || "";
  const city = typeof ac.city === "string" ? ac.city : "";

  const parts = uniq([ac.province, city, ac.district, ac.township, [street, number].filter(Boolean).join("")]);
  const area = parts.join(" · ") || rc.formatted_address || "";

  const pois = Array.isArray(rc.pois) ? rc.pois.filter((p) => p && p.name) : [];
  pois.sort((a, b) => Number(a.distance) - Number(b.distance));
  const poi = pois.length && Number(pois[0].distance) <= 45 ? pois[0] : null;

  const name = poi && poi.name ? poi.name : street || ac.township || "无名之地";
  const kind = poi && poi.type ? String(poi.type).split(";").pop() : street ? "道路" : ac.township ? "街道" : "";
  const distance = poi ? Math.round(Number(poi.distance)) : null;
  return { name, area, kind, distance, provider: "高德地图" };
}

async function fromNominatim(lat, lng, opts) {
  const url =
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}` +
    `&zoom=18&addressdetails=1&namedetails=1&accept-language=zh-CN,zh`;
  const j = await fetchJSON(url, { ...opts, timeout: 6000 });
  if (!j || j.error) return null;
  const a = j.address || {};
  const street = [a.road, a.house_number].filter(Boolean).join(" ");
  const name =
    j.name ||
    j.namedetails?.["name:zh"] ||
    a.road || a.pedestrian || a.cycleway || a.neighbourhood ||
    a.suburb || a.city_district || a.city || a.state || a.country || "";
  const area = uniq([street, a.neighbourhood, a.suburb, a.township, a.city_district, a.city, a.state])
    .filter((v) => v !== name)
    .join(" · ");
  const kind = osmKind(j.category, j.type);
  return name ? { name, area, kind, provider: "OpenStreetMap" } : null;
}

async function fromBigDataCloud(lat, lng, opts) {
  const url =
    `https://api.bigdatacloud.net/data/reverse-geocode-client` +
    `?latitude=${lat}&longitude=${lng}&localityLanguage=zh`;
  const j = await fetchJSON(url, { ...opts, timeout: 6000 });
  if (!j) return null;
  const name = j.locality || j.city || j.principalSubdivision || j.countryName || "";
  const area = uniq([j.principalSubdivision, j.city, j.locality])
    .filter((v) => v !== name)
    .join(" · ");
  return name ? { name, area, kind: "行政区", provider: "BigDataCloud" } : null;
}

async function fromPhoton(lat, lng, opts) {
  const url = `https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&limit=1`;
  const j = await fetchJSON(url, { ...opts, timeout: 4500 });
  const f = j?.features?.[0];
  if (!f) return null;
  const p = f.properties || {};
  const name = p.name || p.street || p.locality || p.district || p.city || p.state;
  const area = uniq([p.state, p.city, p.district, p.locality, p.street])
    .filter((v) => v !== name)
    .join(" · ");
  return name ? { name, area, kind: "", provider: "OpenStreetMap" } : null;
}

/**
 * 反查地名。永远不抛错：全部失败时返回 null。
 */
export async function reverseGeocode(lat, lng, { signal } = {}) {
  const key = keyOf(lat, lng);
  const cache = loadCache();
  const hit = cache[key];
  if (hit && Date.now() - hit.at < TTL && hit.data) return { ...hit.data, cached: true };

  const opts = { signal };
  let place = null;

  // 1) 如果配置了高德 Key，先给它一次机会（中文 POI 最准，且已做 GCJ-02 转换）
  if (getAmapKey()) {
    try { place = await fromAmap(lat, lng, opts); } catch { place = null; }
  }

  // 2) Nominatim 放在最前：OSM 里中文路名/门牌最细；失败再退到行政区和 Photon
  if (!place) {
    try { place = await fromNominatim(lat, lng, opts); } catch { place = null; }
  }
  if (!place) {
    try { place = await fromBigDataCloud(lat, lng, opts); } catch { place = null; }
  }
  if (!place) {
    try { place = await fromPhoton(lat, lng, opts); } catch { place = null; }
  }

  if (place && place.name) {
    const data = { ...place, coords: { lat, lng } };
    cache[key] = { at: Date.now(), data };
    saveCache(cache);
    return data;
  }
  return null;
}
