import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ConnState, DataSource } from "./api";
import { DEFAULT_SETTINGS, type LiveSnapshot, type NodeInfo, type PingSummary, type PublicInfo, type ThemeSettings } from "./types";
import { summarizePing } from "./utils/ping";

function toBool(v: unknown, d: boolean): boolean {
  if (typeof v === "boolean") return v;
  if (v === "true" || v === 1 || v === "1") return true;
  if (v === "false" || v === 0 || v === "0") return false;
  return d;
}

function toNum(v: unknown, d: number): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return isFinite(n) && n > 0 ? n : d;
}

function toIds(v: unknown): number[] {
  let arr: unknown = v;
  if (typeof v === "string") {
    try {
      arr = JSON.parse(v);
    } catch {
      arr = [];
    }
  }
  return Array.isArray(arr) ? arr.map(Number).filter((x) => isFinite(x)) : [];
}

function toStrIds(v: unknown): string[] {
  let arr: unknown = v;
  if (typeof v === "string") {
    try {
      arr = JSON.parse(v);
    } catch {
      arr = [];
    }
  }
  return Array.isArray(arr) ? arr.map(String).filter(Boolean) : [];
}

const RANGE_ALIAS: Record<string, ThemeSettings["detail_range"]> = {
  realtime: "rt",
  rt: "rt",
  "4h": "h4",
  h4: "h4",
  "1d": "d1",
  d1: "d1",
  "7d": "d7",
  d7: "d7",
};

function pick<T extends string>(v: unknown, allowed: readonly T[], d: T): T {
  return allowed.includes(v as T) ? (v as T) : d;
}

export function normalizeSettings(raw: Partial<ThemeSettings> | null | undefined): ThemeSettings {
  const r = (raw ?? {}) as Record<string, unknown>;
  const D = DEFAULT_SETTINGS;
  return {
    accent: typeof r.accent === "string" && r.accent ? r.accent : D.accent,
    default_appearance: pick(r.default_appearance, ["system", "light", "dark"] as const, D.default_appearance),
    default_view: pick(r.default_view, ["grid", "list"] as const, D.default_view),
    flag_source: pick(r.flag_source, ["cdn", "emoji"] as const, D.flag_source),
    logo_url: typeof r.logo_url === "string" ? r.logo_url.trim() : "",
    pinned_nodes: toStrIds(r.pinned_nodes),
    offline_last: toBool(r.offline_last, D.offline_last),
    alert_usage: Math.min(100, toNum(r.alert_usage, D.alert_usage)),
    alert_loss: Math.min(100, toNum(r.alert_loss, D.alert_loss)),
    alert_expire_days: toNum(r.alert_expire_days, D.alert_expire_days),
    detail_open: pick(r.detail_open, ["page", "modal"] as const, D.detail_open),
    detail_range: RANGE_ALIAS[String(r.detail_range ?? "")] ?? D.detail_range,
    detail_ping_tasks: toIds(r.detail_ping_tasks),
    show_overview: toBool(r.show_overview, D.show_overview),
    show_map: toBool(r.show_map, D.show_map),
    show_price: toBool(r.show_price, D.show_price),
    show_ping: toBool(r.show_ping, D.show_ping),
    base_currency: typeof r.base_currency === "string" && r.base_currency ? r.base_currency.toUpperCase() : D.base_currency,
    exchange_rates: typeof r.exchange_rates === "string" && r.exchange_rates ? r.exchange_rates : D.exchange_rates,
    ping_tasks: toIds(r.ping_tasks),
    ping_hours: Math.min(24, toNum(r.ping_hours, D.ping_hours)),
    latency_warn: toNum(r.latency_warn, D.latency_warn),
    subtitle: typeof r.subtitle === "string" ? r.subtitle : "",
    footer_html: typeof r.footer_html === "string" ? r.footer_html : "",
  };
}

function sortNodes(list: NodeInfo[]): NodeInfo[] {
  return list
    .filter((n) => !n.hidden)
    .sort((a, b) => (a.weight ?? 0) - (b.weight ?? 0) || a.name.localeCompare(b.name, "zh-CN"));
}

const NODES_REFRESH = 60_000;
const PING_REFRESH = 60_000;
const PING_CONCURRENCY = 4;

export function useDashboard(src: DataSource) {
  const [info, setInfo] = useState<PublicInfo>({});
  const [nodes, setNodes] = useState<NodeInfo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveSnapshot>({ online: [], data: {} });
  const [conn, setConn] = useState<ConnState>("connecting");
  const [ping, setPing] = useState<Record<string, PingSummary>>({});

  const settings = useMemo(() => normalizeSettings(info.theme_settings), [info]);

  useEffect(() => {
    src.getPublic().then(setInfo).catch(() => {});
    let alive = true;
    const load = () =>
      src
        .getNodes()
        .then((n) => {
          if (!alive) return;
          setNodes(sortNodes(n));
          setError(null);
        })
        .catch((e) => alive && setError(String(e?.message ?? e)))
        .finally(() => alive && setLoaded(true));
    load();
    const t = window.setInterval(load, NODES_REFRESH);
    const stop = src.subscribeLive(setLive, setConn);
    return () => {
      alive = false;
      window.clearInterval(t);
      stop();
    };
  }, [src]);

  // 延迟数据：按节点逐个拉取，限制并发
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  useEffect(() => {
    if (!settings.show_ping || !nodes.length) return;
    let alive = true;
    const run = async () => {
      const queue = nodesRef.current.map((n) => n.uuid);
      const worker = async () => {
        while (alive && queue.length) {
          const uuid = queue.shift()!;
          try {
            const { records } = await src.getPing(uuid, settings.ping_hours);
            if (!alive) return;
            const sum = summarizePing(records, settings.ping_tasks);
            setPing((p) => ({ ...p, [uuid]: sum }));
          } catch {
            /* 单个节点失败不影响其他节点 */
          }
        }
      };
      await Promise.all(Array.from({ length: PING_CONCURRENCY }, worker));
    };
    run();
    const t = window.setInterval(run, PING_REFRESH);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
    // 节点数量变化时重新拉取
  }, [src, nodes.length, settings.show_ping, settings.ping_hours, settings.ping_tasks.join(",")]);

  const online = useMemo(() => new Set(live.online), [live]);

  return { info, settings, nodes, loaded, error, live, online, conn, ping };
}
