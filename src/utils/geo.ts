/**
 * Komari 的 region 字段通常是国旗 emoji（如 🇭🇰），也兼容直接填写两位代码（HK）。
 * 坐标取该国家/地区常见机房城市，用于在地图上落点。
 */
type Place = [lon: number, lat: number, name: string];

const PLACES: Record<string, Place> = {
  HK: [114.17, 22.32, "香港"],
  MO: [113.55, 22.2, "澳门"],
  TW: [121.56, 25.04, "台湾"],
  CN: [116.4, 39.9, "中国大陆"],
  JP: [139.69, 35.69, "日本"],
  KR: [126.98, 37.57, "韩国"],
  KP: [125.75, 39.03, "朝鲜"],
  MN: [106.92, 47.92, "蒙古"],
  SG: [103.82, 1.35, "新加坡"],
  MY: [101.69, 3.14, "马来西亚"],
  TH: [100.5, 13.75, "泰国"],
  VN: [106.63, 10.82, "越南"],
  PH: [120.98, 14.6, "菲律宾"],
  ID: [106.85, -6.21, "印度尼西亚"],
  KH: [104.92, 11.56, "柬埔寨"],
  LA: [102.63, 17.97, "老挝"],
  MM: [96.16, 16.87, "缅甸"],
  BN: [114.94, 4.94, "文莱"],
  IN: [72.88, 19.08, "印度"],
  PK: [67.0, 24.86, "巴基斯坦"],
  BD: [90.41, 23.81, "孟加拉国"],
  LK: [79.86, 6.93, "斯里兰卡"],
  NP: [85.32, 27.72, "尼泊尔"],
  KZ: [76.95, 43.24, "哈萨克斯坦"],
  UZ: [69.24, 41.3, "乌兹别克斯坦"],
  KG: [74.59, 42.87, "吉尔吉斯斯坦"],
  AE: [55.27, 25.2, "阿联酋"],
  SA: [46.68, 24.71, "沙特阿拉伯"],
  QA: [51.53, 25.29, "卡塔尔"],
  BH: [50.58, 26.23, "巴林"],
  KW: [47.98, 29.38, "科威特"],
  OM: [58.41, 23.59, "阿曼"],
  IL: [34.78, 32.09, "以色列"],
  JO: [35.93, 31.95, "约旦"],
  IR: [51.39, 35.69, "伊朗"],
  IQ: [44.37, 33.31, "伊拉克"],
  TR: [28.98, 41.01, "土耳其"],
  CY: [33.38, 35.17, "塞浦路斯"],
  GE: [44.79, 41.72, "格鲁吉亚"],
  AM: [44.51, 40.18, "亚美尼亚"],
  AZ: [49.87, 40.41, "阿塞拜疆"],
  RU: [37.62, 55.76, "俄罗斯"],
  UA: [30.52, 50.45, "乌克兰"],
  BY: [27.56, 53.9, "白俄罗斯"],
  MD: [28.86, 47.01, "摩尔多瓦"],
  GB: [-0.13, 51.51, "英国"],
  IE: [-6.26, 53.35, "爱尔兰"],
  FR: [2.35, 48.86, "法国"],
  DE: [8.68, 50.11, "德国"],
  NL: [4.9, 52.37, "荷兰"],
  BE: [4.35, 50.85, "比利时"],
  LU: [6.13, 49.61, "卢森堡"],
  CH: [8.54, 47.38, "瑞士"],
  AT: [16.37, 48.21, "奥地利"],
  IT: [9.19, 45.46, "意大利"],
  ES: [-3.7, 40.42, "西班牙"],
  PT: [-9.14, 38.72, "葡萄牙"],
  SE: [18.07, 59.33, "瑞典"],
  NO: [10.75, 59.91, "挪威"],
  FI: [24.94, 60.17, "芬兰"],
  DK: [12.57, 55.68, "丹麦"],
  IS: [-21.94, 64.15, "冰岛"],
  PL: [21.01, 52.23, "波兰"],
  CZ: [14.44, 50.08, "捷克"],
  SK: [17.11, 48.15, "斯洛伐克"],
  HU: [19.04, 47.5, "匈牙利"],
  RO: [26.1, 44.43, "罗马尼亚"],
  BG: [23.32, 42.7, "保加利亚"],
  GR: [23.73, 37.98, "希腊"],
  RS: [20.46, 44.79, "塞尔维亚"],
  HR: [15.98, 45.81, "克罗地亚"],
  SI: [14.51, 46.06, "斯洛文尼亚"],
  BA: [18.41, 43.86, "波黑"],
  AL: [19.82, 41.33, "阿尔巴尼亚"],
  MK: [21.43, 42.0, "北马其顿"],
  EE: [24.75, 59.44, "爱沙尼亚"],
  LV: [24.11, 56.95, "拉脱维亚"],
  LT: [25.28, 54.69, "立陶宛"],
  MT: [14.51, 35.9, "马耳他"],
  US: [-98.5, 39.5, "美国"],
  CA: [-79.38, 43.65, "加拿大"],
  MX: [-99.13, 19.43, "墨西哥"],
  BR: [-46.63, -23.55, "巴西"],
  AR: [-58.38, -34.6, "阿根廷"],
  CL: [-70.67, -33.45, "智利"],
  CO: [-74.07, 4.71, "哥伦比亚"],
  PE: [-77.04, -12.05, "秘鲁"],
  VE: [-66.9, 10.48, "委内瑞拉"],
  EC: [-78.47, -0.18, "厄瓜多尔"],
  UY: [-56.16, -34.9, "乌拉圭"],
  PA: [-79.52, 8.98, "巴拿马"],
  CR: [-84.09, 9.93, "哥斯达黎加"],
  ZA: [28.05, -26.2, "南非"],
  EG: [31.24, 30.04, "埃及"],
  NG: [3.38, 6.52, "尼日利亚"],
  KE: [36.82, -1.29, "肯尼亚"],
  MA: [-7.59, 33.57, "摩洛哥"],
  TN: [10.18, 36.81, "突尼斯"],
  DZ: [3.06, 36.75, "阿尔及利亚"],
  GH: [-0.19, 5.6, "加纳"],
  ET: [38.75, 9.03, "埃塞俄比亚"],
  TZ: [39.28, -6.79, "坦桑尼亚"],
  AU: [151.21, -33.87, "澳大利亚"],
  NZ: [174.76, -36.85, "新西兰"],
  FJ: [178.44, -18.14, "斐济"],
  UN: [0, 0, "未知"],
};

/** 美国面积大，优先按节点名中的城市细分落点 */
const US_CITIES: Array<[RegExp, number, number]> = [
  [/洛杉矶|los ?angeles|\bLAX?\b/i, -118.24, 34.05],
  [/圣何塞|san ?jose|\bSJC\b/i, -121.89, 37.34],
  [/硅谷|silicon|旧金山|san ?francisco|\bSFO\b/i, -122.42, 37.77],
  [/西雅图|seattle|\bSEA\b/i, -122.33, 47.61],
  [/波特兰|portland/i, -122.68, 45.52],
  [/凤凰城|phoenix/i, -112.07, 33.45],
  [/拉斯维加斯|las ?vegas/i, -115.14, 36.17],
  [/盐湖城|salt ?lake/i, -111.89, 40.76],
  [/丹佛|denver/i, -104.99, 39.74],
  [/达拉斯|dallas|\bDFW\b/i, -96.8, 32.78],
  [/休斯顿|houston/i, -95.37, 29.76],
  [/堪萨斯|kansas/i, -94.58, 39.1],
  [/芝加哥|chicago|\bORD\b/i, -87.63, 41.88],
  [/亚特兰大|atlanta/i, -84.39, 33.75],
  [/迈阿密|miami/i, -80.19, 25.76],
  [/阿什本|ashburn|弗吉尼亚|virginia|\bIAD\b/i, -77.49, 39.04],
  [/纽约|new ?york|\bNYC?\b|新泽西|new ?jersey/i, -74.0, 40.71],
  [/波士顿|boston/i, -71.06, 42.36],
  [/布法罗|buffalo/i, -78.88, 42.89],
];

const REGIONAL_A = 0x1f1e6;

/** 把 🇭🇰 / HK / hk 统一成大写两位代码 */
export function regionCode(region?: string): string {
  if (!region) return "";
  const s = region.trim();
  const cps = Array.from(s).map((c) => c.codePointAt(0) ?? 0);
  if (cps.length >= 2 && cps.every((c) => c >= REGIONAL_A && c <= REGIONAL_A + 25)) {
    return cps
      .slice(0, 2)
      .map((c) => String.fromCharCode(c - REGIONAL_A + 65))
      .join("");
  }
  if (/^[a-z]{2}$/i.test(s)) return s.toUpperCase();
  return "";
}

export function regionName(region?: string): string {
  const code = regionCode(region);
  return PLACES[code]?.[2] ?? (code || "未知");
}

export function regionEmoji(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️";
  return String.fromCodePoint(...Array.from(code).map((c) => REGIONAL_A + c.charCodeAt(0) - 65));
}

export function flagUrl(code: string): string {
  return `https://flagcdn.com/${code.toLowerCase()}.svg`;
}

/** 节点在地图上的经纬度；未知地区返回 null */
export function nodeLonLat(region: string | undefined, name: string): [number, number] | null {
  const code = regionCode(region);
  if (!code || code === "UN") return null;
  if (code === "US") {
    for (const [re, lon, lat] of US_CITIES) if (re.test(name)) return [lon, lat];
  }
  const p = PLACES[code];
  return p ? [p[0], p[1]] : null;
}

/** 地图标签用的三字城市代码：优先按节点名里的城市识别，否则按国家/地区 */
const CITY_CODES: Array<[RegExp, string]> = [
  [/洛杉矶|los ?angeles|\bLAX?\b/i, "LAX"],
  [/圣何塞|san ?jose|\bSJC\b/i, "SJC"],
  [/硅谷|silicon|旧金山|san ?francisco|\bSFO\b/i, "SFO"],
  [/西雅图|seattle|\bSEA\b/i, "SEA"],
  [/达拉斯|dallas|\bDFW\b/i, "DFW"],
  [/芝加哥|chicago|\bORD\b/i, "ORD"],
  [/纽约|new ?york|\bNYC?\b|新泽西|new ?jersey/i, "NYC"],
  [/阿什本|ashburn|弗吉尼亚|virginia|\bIAD\b/i, "IAD"],
  [/迈阿密|miami/i, "MIA"],
  [/大阪|osaka/i, "OSA"],
  [/东京|tokyo/i, "TYO"],
  [/首尔|seoul/i, "SEL"],
  [/春川|chuncheon/i, "CHC"],
  [/上海|shanghai/i, "SHA"],
  [/北京|beijing/i, "PEK"],
  [/广州|guangzhou/i, "CAN"],
  [/深圳|shenzhen/i, "SZX"],
  [/杭州|hangzhou/i, "HGH"],
  [/成都|chengdu/i, "CTU"],
  [/法兰克福|frankfurt/i, "FRA"],
  [/阿姆斯特丹|amsterdam/i, "AMS"],
  [/伦敦|london/i, "LON"],
  [/巴黎|paris/i, "PAR"],
  [/多伦多|toronto/i, "YYZ"],
  [/温哥华|vancouver/i, "YVR"],
  [/悉尼|sydney/i, "SYD"],
];

const COUNTRY_CODES: Record<string, string> = {
  HK: "HKG", MO: "MFM", TW: "TPE", CN: "CHN", JP: "TYO", KR: "SEL", SG: "SIN", MY: "KUL", TH: "BKK", VN: "SGN",
  PH: "MNL", ID: "JKT", IN: "BOM", AE: "DXB", TR: "IST", RU: "MOW", DE: "FRA", NL: "AMS", GB: "LON", FR: "PAR",
  CH: "ZRH", SE: "STO", FI: "HEL", PL: "WAW", IT: "MIL", ES: "MAD", US: "USA", CA: "YYZ", BR: "SAO", AU: "SYD",
  ZA: "JNB",
};

export function placeCode(region: string | undefined, name: string): string {
  for (const [re, code] of CITY_CODES) if (re.test(name)) return code;
  const c = regionCode(region);
  return COUNTRY_CODES[c] ?? (c || "—");
}
