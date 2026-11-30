/* ---------- 坐标：WGS-84 → GCJ-02（仅用于国内地图链接） ---------- */

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;

function outOfChina(lat, lng) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transLng(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

export function wgs84ToGcj02(lat, lng) {
  if (outOfChina(lat, lng)) return { lat, lng };
  let dLat = transLat(lng - 105.0, lat - 35.0);
  let dLng = transLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return { lat: lat + dLat, lng: lng + dLng };
}

/** 高德「标记点」URI（输入 GCJ-02） */
export function amapMarkerUrl(lat, lng, name = "这里") {
  const g = wgs84ToGcj02(lat, lng);
  const pos = `${g.lng.toFixed(6)},${g.lat.toFixed(6)}`;
  return `https://uri.amap.com/marker?position=${pos}&name=${encodeURIComponent(name)}&coordinate=gaode&callnative=0&src=xiangnaqu`;
}

/** 高德静态地图（Web 服务 Key；输入 WGS-84，内部转 GCJ-02） */
export function amapStaticMapUrl(lat, lng, key, { zoom = 17, size = "750*300", scale = 2 } = {}) {
  if (!key) return "";
  const g = wgs84ToGcj02(lat, lng);
  const pos = `${g.lng.toFixed(6)},${g.lat.toFixed(6)}`;
  return `https://restapi.amap.com/v3/staticmap?location=${pos}&zoom=${zoom}&size=${size}&scale=${scale}` +
    `&markers=mid,,A:${pos}&key=${encodeURIComponent(key)}`;
}

/** 国际通用（WGS-84）的 OpenStreetMap 链接，作为备选 */
export function osmUrl(lat, lng) {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=18/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}
