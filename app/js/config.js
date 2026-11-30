/* ---------- 向哪去 · 可调参数 ---------- */

export const CONFIG = {
  version: "0.9.11",

  /** 高德开放平台「Web 服务」Key。
   *  留空则只用 OpenStreetMap；也可以在应用「设置 → 高德 Key」里临时填。 */
  amapKey: "b8e56c74c46d77343e754289eba68b90",

  /** 三个路程档位（米） */
  ranges: {
    500: { label: "散步", desc: "一个街区之外" },
    1500: { label: "漫游", desc: "穿过几个路口" },
    5000: { label: "远行", desc: "需要一点交通工具" },
  },

  /** 判定「抵达」的半径（米） */
  arrivalRadius: 25,
  /** 距目标多少米内开始提示 */
  nearRadius: 120,
  /** 反查地名的总超时（毫秒） */
  geocodeTimeout: 15000,

  /** 演示模式（没有定位权限时）的起点：上海 · 徐汇 */
  demoOrigin: { lat: 31.2075, lng: 121.437 },

  demo: {
    speed: 12,        // 米 / 秒
    tickMs: 100,
    firstDelayMs: 900,
  },
};
