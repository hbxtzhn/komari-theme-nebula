/** /api/nodes 返回的节点静态信息（访客视角不含 IP 等字段） */
export interface NodeInfo {
  uuid: string;
  name: string;
  cpu_name?: string;
  virtualization?: string;
  arch?: string;
  cpu_cores?: number;
  os?: string;
  kernel_version?: string;
  gpu_name?: string;
  ipv4?: string;
  ipv6?: string;
  region?: string;
  public_remark?: string;
  mem_total?: number;
  swap_total?: number;
  disk_total?: number;
  weight?: number;
  price?: number;
  billing_cycle?: number;
  auto_renewal?: boolean;
  currency?: string;
  expired_at?: string | null;
  group?: string;
  tags?: string;
  hidden?: boolean;
  traffic_limit?: number;
  traffic_limit_type?: string;
}

/** /api/clients WebSocket 中单个节点的实时状态 */
export interface LiveStatus {
  cpu?: { usage?: number };
  ram?: { total?: number; used?: number };
  swap?: { total?: number; used?: number };
  load?: { load1?: number; load5?: number; load15?: number };
  disk?: { total?: number; used?: number };
  network?: { up?: number; down?: number; totalUp?: number; totalDown?: number };
  connections?: { tcp?: number; udp?: number };
  uptime?: number;
  process?: number;
  message?: string;
  updated_at?: string;
}

export interface LiveSnapshot {
  online: string[];
  data: Record<string, LiveStatus>;
}

export interface PingRecord {
  task_id: number;
  time: string;
  value: number;
  client?: string;
}

export interface PingTask {
  id: number;
  name: string;
  interval?: number;
  type?: string;
}

/** 卡片上使用的延迟摘要 */
export interface PingSummary {
  latency: number | null; // 最近一次有效延迟 ms
  avg: number | null;
  loss: number; // 0-100
  bars: Array<{ v: number | null; lost: boolean }>; // 时间分桶
  updatedAt: number;
}

/** 历史负载记录（官方 Record 结构，字段均可能缺失） */
export interface LoadRecord {
  time: string;
  cpu?: number;
  ram?: number;
  ram_total?: number;
  swap?: number;
  swap_total?: number;
  load?: number;
  temp?: number;
  disk?: number;
  disk_total?: number;
  net_in?: number;
  net_out?: number;
  net_total_up?: number;
  net_total_down?: number;
  process?: number;
  connections?: number;
  connections_udp?: number;
}

export interface PublicInfo {
  sitename?: string;
  description?: string;
  theme?: string;
  theme_settings?: Partial<ThemeSettings> | null;
  [k: string]: unknown;
}

export type DetailRange = "rt" | "h4" | "d1" | "d7" | "custom";

export interface ThemeSettings {
  accent: string;
  default_appearance: "system" | "light" | "dark";
  default_view: "grid" | "list";
  flag_source: "cdn" | "emoji";
  logo_url: string;
  show_overview: boolean;
  show_map: boolean;
  show_price: boolean;
  show_ping: boolean;
  pinned_nodes: string[];
  offline_last: boolean;
  alert_usage: number;
  alert_loss: number;
  alert_expire_days: number;
  detail_open: "page" | "modal";
  detail_range: Exclude<DetailRange, "custom">;
  detail_ping_tasks: number[];
  base_currency: string;
  exchange_rates: string;
  ping_tasks: number[];
  ping_hours: number;
  latency_warn: number;
  subtitle: string;
  footer_html: string;
}

export const DEFAULT_SETTINGS: ThemeSettings = {
  accent: "Glacier",
  default_appearance: "dark",
  default_view: "grid",
  flag_source: "cdn",
  logo_url: "",
  show_overview: true,
  show_map: true,
  show_price: true,
  show_ping: true,
  pinned_nodes: [],
  offline_last: true,
  alert_usage: 90,
  alert_loss: 5,
  alert_expire_days: 7,
  detail_open: "page",
  detail_range: "rt",
  detail_ping_tasks: [],
  base_currency: "CNY",
  exchange_rates:
    "USD=7.10,EUR=7.70,GBP=9.00,HKD=0.91,JPY=0.047,TWD=0.22,SGD=5.30,CAD=5.10,AUD=4.60,KRW=0.0051,RUB=0.08",
  ping_tasks: [],
  ping_hours: 1,
  latency_warn: 150,
  subtitle: "",
  footer_html: "",
};
