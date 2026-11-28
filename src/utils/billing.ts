import type { NodeInfo } from "../types";

const SYMBOL_TO_CODE: Record<string, string> = {
  "$": "USD",
  "US$": "USD",
  "¥": "CNY",
  "￥": "CNY",
  RMB: "CNY",
  "元": "CNY",
  "€": "EUR",
  "£": "GBP",
  "HK$": "HKD",
  "NT$": "TWD",
  "S$": "SGD",
  "C$": "CAD",
  "A$": "AUD",
  "₩": "KRW",
  "₽": "RUB",
  "円": "JPY",
  "JP¥": "JPY",
};

const CODE_TO_SYMBOL: Record<string, string> = {
  CNY: "¥",
  USD: "$",
  EUR: "€",
  GBP: "£",
  HKD: "HK$",
  JPY: "JP¥",
  TWD: "NT$",
  SGD: "S$",
  CAD: "C$",
  AUD: "A$",
  KRW: "₩",
  RUB: "₽",
};

export function currencyCode(c?: string): string {
  const s = (c ?? "").trim();
  if (!s) return "CNY";
  if (SYMBOL_TO_CODE[s]) return SYMBOL_TO_CODE[s];
  const up = s.toUpperCase();
  if (/^[A-Z]{3}$/.test(up)) return up;
  return "CNY";
}

/** 节点自身价格展示时使用原始符号（管理员填的是什么就显示什么） */
export function currencySymbol(c?: string): string {
  const s = (c ?? "").trim();
  if (!s) return "¥";
  if (/^[A-Z]{3}$/i.test(s)) return CODE_TO_SYMBOL[s.toUpperCase()] ?? s.toUpperCase() + " ";
  return s;
}

export function codeSymbol(code: string): string {
  return CODE_TO_SYMBOL[code] ?? code + " ";
}

export function parseRates(text: string): Record<string, number> {
  const out: Record<string, number> = { CNY: 1 };
  for (const part of (text || "").split(/[,，;\s]+/)) {
    const m = part.match(/^([A-Za-z]{3})\s*[=:]\s*([\d.]+)$/);
    if (m) {
      const v = parseFloat(m[2]);
      if (v > 0) out[m[1].toUpperCase()] = v;
    }
  }
  return out;
}

export function convert(amount: number, from: string, to: string, rates: Record<string, number>): number {
  if (from === to) return amount;
  const f = rates[from];
  const t = rates[to];
  if (!f || !t) return amount; // 缺少汇率时按 1:1 计入
  return (amount * f) / t;
}

export function cycleLabel(days?: number): string {
  if (!days || days <= 0) return "一次性";
  if (days <= 31) return days >= 28 ? "月" : `${days}天`;
  if (days <= 93) return "季";
  if (days <= 186) return "半年";
  if (days <= 366) return "年";
  if (days <= 732) return "两年";
  if (days <= 1100) return "三年";
  if (days <= 1830) return "五年";
  return `${Math.round(days / 365)}年`;
}

export type PriceKind = "free" | "unset" | "paid";

export function priceKind(n: NodeInfo): PriceKind {
  const p = n.price ?? 0;
  if (p < 0) return "free";
  if (p === 0) return "unset";
  return "paid";
}

export function priceText(n: NodeInfo): string {
  const k = priceKind(n);
  if (k === "free") return "免费";
  if (k === "unset") return "";
  const p = n.price!;
  const v = p >= 100 ? p.toFixed(0) : p % 1 === 0 ? String(p) : p.toFixed(2);
  return `${currencySymbol(n.currency)}${v} / ${cycleLabel(n.billing_cycle)}`;
}

const DAY = 86400000;

/** 到期剩余天数；null 表示未设置或长期 */
export function remainDays(n: NodeInfo): number | null {
  if (!n.expired_at) return null;
  const t = Date.parse(n.expired_at);
  if (!isFinite(t)) return null;
  const y = new Date(t).getUTCFullYear();
  if (y < 2000) return null;
  const d = Math.ceil((t - Date.now()) / DAY);
  if (d > 365 * 50) return null; // 视为长期
  return d;
}

export function expiryText(n: NodeInfo): string {
  if (priceKind(n) === "free" && !n.expired_at) return "长期";
  const d = remainDays(n);
  if (d == null) return n.expired_at ? "长期" : "-";
  if (d < 0) return `已过期 ${-d} 天`;
  return `${d} 天`;
}

/** 折算为汇总货币的月均费用 */
export function monthlyCost(n: NodeInfo, base: string, rates: Record<string, number>): number {
  if (priceKind(n) !== "paid") return 0;
  const cycle = n.billing_cycle && n.billing_cycle > 0 ? n.billing_cycle : 0;
  if (!cycle) return 0;
  return convert((n.price! * 30) / cycle, currencyCode(n.currency), base, rates);
}

/** 当前周期剩余价值：价格 × 剩余天数 / 周期天数（不超过一个周期） */
export function remainValue(n: NodeInfo, base: string, rates: Record<string, number>): number {
  if (priceKind(n) !== "paid") return 0;
  const cycle = n.billing_cycle && n.billing_cycle > 0 ? n.billing_cycle : 0;
  const d = remainDays(n);
  if (!cycle || d == null || d <= 0) return 0;
  const ratio = Math.min(d, cycle) / cycle;
  return convert(n.price! * ratio, currencyCode(n.currency), base, rates);
}

export function money(n: number): string {
  return n.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
