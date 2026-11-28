const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/** 拆分数值与单位，用于大号数字 + 小号单位的排版 */
export function bytesParts(n: number | undefined | null, digits = 2): [string, string] {
  if (n == null || !isFinite(n) || n < 0) return ["0", "B"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  const d = i === 0 ? 0 : v >= 100 ? Math.min(digits, 1) : digits;
  return [v.toFixed(d), UNITS[i]];
}

export function bytes(n: number | undefined | null, digits = 2): string {
  const [v, u] = bytesParts(n, digits);
  return `${v} ${u}`;
}

export function speed(n: number | undefined | null): string {
  return `${bytes(n, 2)}/s`;
}

export function speedParts(n: number | undefined | null): [string, string] {
  const [v, u] = bytesParts(n, 2);
  return [v, `${u}/s`];
}

export function pct(used?: number, total?: number): number {
  if (!total || total <= 0 || used == null) return 0;
  return Math.max(0, Math.min(100, (used / total) * 100));
}

export function fixed(n: number | undefined | null, d = 1): string {
  if (n == null || !isFinite(n)) return "0";
  return n.toFixed(d);
}

export function uptimeDays(sec?: number): number {
  if (!sec || sec < 0) return 0;
  return Math.floor(sec / 86400);
}

export function uptimeText(sec?: number): string {
  if (!sec || sec < 0) return "-";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d} 天 ${h} 时`;
  if (h > 0) return `${h} 时 ${m} 分`;
  return `${m} 分`;
}

/** 根据占用率给出色阶：ok / warn / danger */
export function level(p: number): "ok" | "warn" | "danger" {
  if (p >= 90) return "danger";
  if (p >= 75) return "warn";
  return "ok";
}

export function timeAgo(iso?: string): string {
  if (!iso) return "-";
  const t = Date.parse(iso);
  if (!isFinite(t)) return "-";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return `${Math.floor(s)} 秒前`;
  if (s < 3600) return `${Math.floor(s / 60)} 分钟前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小时前`;
  return `${Math.floor(s / 86400)} 天前`;
}
