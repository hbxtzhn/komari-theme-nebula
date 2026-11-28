import { useEffect, useMemo, useState } from "preact/hooks";
import type { DataSource } from "../api";
import type { LiveStatus, LoadRecord, NodeInfo, PingRecord, PingTask, ThemeSettings } from "../types";
import { expiryText, priceText } from "../utils/billing";
import { bytes, pct, speed, timeAgo, uptimeText } from "../utils/format";
import { regionName } from "../utils/geo";
import { trafficLimited, trafficUsed } from "../utils/traffic";
import { Chart, type Series } from "./Chart";
import { Flag } from "./Flag";
import { Icon } from "./Icon";
import { tagList } from "./NodeCard";

const RANGES = [1, 6, 24] as const;
const POINTS = 160;
const TONES: Series["tone"][] = ["accent", "ok", "warn", "violet", "info", "danger"];

/** 把时间序列按固定桶数对齐（取均值），便于多条曲线共用横轴 */
function bucketize<T>(items: T[], getT: (x: T) => number, getV: (x: T) => number | null, t0: number, t1: number) {
  const span = Math.max(1, t1 - t0);
  const sum = new Array(POINTS).fill(0);
  const cnt = new Array(POINTS).fill(0);
  for (const it of items) {
    const v = getV(it);
    if (v == null) continue;
    const i = Math.min(POINTS - 1, Math.max(0, Math.floor(((getT(it) - t0) / span) * POINTS)));
    sum[i] += v;
    cnt[i]++;
  }
  return sum.map((s, i) => (cnt[i] ? s / cnt[i] : null));
}

interface Props {
  src: DataSource;
  node: NodeInfo;
  status?: LiveStatus;
  online: boolean;
  settings: ThemeSettings;
  onClose: () => void;
}

export function NodeDetail({ src, node: n, status: s, online, settings, onClose }: Props) {
  const [hours, setHours] = useState<number>(1);
  const [load, setLoad] = useState<LoadRecord[] | null>(null);
  const [ping, setPing] = useState<{ records: PingRecord[]; tasks: PingTask[] } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
    };
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    setLoad(null);
    setPing(null);
    src.getLoad(n.uuid, hours).then((r) => alive && setLoad(r)).catch(() => alive && setLoad([]));
    src.getPing(n.uuid, hours).then((r) => alive && setPing(r)).catch(() => alive && setPing({ records: [], tasks: [] }));
    return () => {
      alive = false;
    };
  }, [n.uuid, hours]);

  const now = Date.now();
  const t0 = now - hours * 3600_000;
  const times = useMemo(() => Array.from({ length: POINTS }, (_, i) => t0 + ((i + 0.5) / POINTS) * (now - t0)), [hours, load, ping]);

  const loadSeries = useMemo(() => {
    if (!load) return null;
    const T = (r: LoadRecord) => Date.parse(r.time);
    const memTotal = n.mem_total || 0;
    return {
      cpu: bucketize(load, T, (r) => r.cpu ?? null, t0, now),
      ram: bucketize(load, T, (r) => (r.ram != null ? pct(r.ram, r.ram_total || memTotal) : null), t0, now),
      up: bucketize(load, T, (r) => r.net_out ?? null, t0, now),
      down: bucketize(load, T, (r) => r.net_in ?? null, t0, now),
    };
  }, [load]);

  const pingSeries = useMemo<Series[] | null>(() => {
    if (!ping) return null;
    const ids = [...new Set(ping.records.map((r) => r.task_id))];
    const use = settings.ping_tasks.length ? ids.filter((i) => settings.ping_tasks.includes(i)) : ids;
    return use.slice(0, 6).map((id, k) => ({
      label: ping.tasks.find((t) => t.id === id)?.name ?? `#${id}`,
      tone: TONES[k % TONES.length],
      values: bucketize(
        ping.records.filter((r) => r.task_id === id),
        (r) => Date.parse(r.time),
        (r) => (r.value >= 0 ? r.value : null),
        t0,
        now,
      ),
    }));
  }, [ping, settings.ping_tasks]);

  const used = trafficUsed(n, s);
  const tags = tagList(n);
  const specs: Array<[string, string | undefined]> = [
    ["系统", n.os],
    ["CPU", n.cpu_name ? `${n.cpu_name}${n.cpu_cores ? ` · ${n.cpu_cores} 核` : ""}` : undefined],
    ["架构", [n.arch, n.virtualization].filter(Boolean).join(" · ") || undefined],
    ["内核", n.kernel_version],
    ["GPU", n.gpu_name || undefined],
    ["内存", bytes(s?.ram?.total || n.mem_total)],
    ["Swap", s?.swap?.total || n.swap_total ? `${bytes(s?.swap?.used)} / ${bytes(s?.swap?.total || n.swap_total)}` : undefined],
    ["硬盘", bytes(s?.disk?.total || n.disk_total)],
    ["流量", trafficLimited(n) ? `${bytes(used)} / ${bytes(n.traffic_limit)}` : `${bytes(used)} / ∞`],
    ["连接", s ? `TCP ${s.connections?.tcp ?? 0} · UDP ${s.connections?.udp ?? 0}` : undefined],
    ["进程", s?.process != null ? String(s.process) : undefined],
    ["运行", online ? uptimeText(s?.uptime) : "离线"],
    ["地区", regionName(n.region)],
    ["分组", n.group || undefined],
    ...(settings.show_price
      ? ([
          ["价格", priceText(n) || undefined],
          ["到期", expiryText(n)],
        ] as Array<[string, string]>)
      : []),
    ["更新", timeAgo(s?.updated_at)],
  ];

  return (
    <div class="modal-mask" onClick={onClose}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={n.name} onClick={(e) => e.stopPropagation()}>
        <header class="modal-head">
          <div class="modal-title">
            <i class={`status ${online ? "on" : "off"}`} />
            <h2>{n.name}</h2>
            <Flag region={n.region} source={settings.flag_source} />
          </div>
          <div class="seg">
            {RANGES.map((h) => (
              <button key={h} class={h === hours ? "active" : ""} onClick={() => setHours(h)}>
                {h} 小时
              </button>
            ))}
          </div>
          <button class="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="close" size={18} />
          </button>
        </header>

        <div class="modal-body">
          <aside class="specs">
            {specs
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div class="spec" key={k}>
                  <span>{k}</span>
                  <b title={v}>{v}</b>
                </div>
              ))}
            {n.public_remark && <p class="remark">{n.public_remark}</p>}
            {tags.length > 0 && (
              <div class="tags">
                {tags.map((t) => (
                  <span class="tag" key={t}>
                    {t}
                  </span>
                ))}
              </div>
            )}
          </aside>

          <div class="charts">
            {!loadSeries ? (
              <div class="chart-loading">加载中…</div>
            ) : (
              <>
                <Chart title="CPU" times={times} max={100} format={(v) => `${v.toFixed(1)}%`} series={[{ label: "CPU", tone: "accent", values: loadSeries.cpu }]} />
                <Chart title="内存" times={times} max={100} format={(v) => `${v.toFixed(1)}%`} series={[{ label: "内存", tone: "violet", values: loadSeries.ram }]} />
                <Chart
                  title="网络"
                  times={times}
                  format={speed}
                  series={[
                    { label: "↑", tone: "ok", values: loadSeries.up },
                    { label: "↓", tone: "info", values: loadSeries.down },
                  ]}
                />
              </>
            )}
            {settings.show_ping &&
              (!pingSeries ? null : pingSeries.length ? (
                <Chart title="延迟" times={times} format={(v) => `${v.toFixed(0)} ms`} series={pingSeries} />
              ) : (
                <div class="chart">
                  <div class="chart-head">
                    <span class="chart-title">延迟</span>
                  </div>
                  <div class="chart-empty">该节点没有 Ping 任务数据</div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
