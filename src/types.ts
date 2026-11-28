/** /api/nodes 返回的节点静态信息（访客视角） */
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
  loss?: number;
  avg?: number;
  min?: number;
  max?: number;
  latest?: number;
}

/** 卡片上使用的延迟摘要 */
export interface PingSummary {
  latency: number | null; // 最近一次有效延迟 ms
  avg: number | null;
  loss: number; // 0-100
  bars: Array<{ v: number | null; lost: boolean }>; // 时间分桶
  updatedAt: number;
}

export interface LoadRecord {
  time: string;
  cpu?: number;
  ram?: number;
  ram_total?: number;
  disk?: number;
  disk_total?: number;
  net_in?: number;
  net_out?: number;
  load?: number;
  connections?: number;
  process?: number;
}

export interface PublicInfo {
  sitename?: string;
  description?: string;
  theme?: string;
  theme_settings?: Partial<ThemeSettings> | null;
  [k: string]: unknown;
}

export interface ThemeSettings {
  accent: string;
  default_appearance: "system" | "light" | "dark";
  default_view: "grid" | "list";
  flag_source: "cdn" | "emoji";
  show_overview: boolean;
  show_map: boolean;
  show_price: boolean;
  show_ping: boolean;
  base_currency: string;
  exchange_rates: string;
  ping_tasks: number[];
  ping_hours: number;
  latency_warn: number;
  subtitle: string;
  footer_html: string;
}

export const DEFAULT_SETTINGS: ThemeSettings = {
  accent: "Blue",
  default_appearance: "system",
  default_view: "grid",
  flag_source: "cdn",
  show_overview: true,
  show_map: true,
  show_price: true,
  show_ping: true,
  base_currency: "CNY",
  exchange_rates:
    "USD=7.10,EUR=7.70,GBP=9.00,HKD=0.91,JPY=0.047,TWD=0.22,SGD=5.30,CAD=5.10,AUD=4.60,KRW=0.0051,RUB=0.08",
  ping_tasks: [],
  ping_hours: 1,
  latency_warn: 150,
  subtitle: "",
  footer_html: "",
};
