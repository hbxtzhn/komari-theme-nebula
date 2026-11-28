import type { LiveStatus, NodeInfo, PingSummary, ThemeSettings } from "../types";
import { expiryText, priceKind, priceText, remainDays } from "../utils/billing";
import { bytes, fixed, pct, speed, uptimeDays } from "../utils/format";
import { trafficLimited, trafficUsed } from "../utils/traffic";
import { Flag } from "./Flag";
import { Icon } from "./Icon";

export function barTone(p: number): string {
  if (p >= 90) return "danger";
  if (p >= 80) return "warn";
  if (p >= 60) return "info";
  return "ok";
}

function Metric({ label, value, sub, percent }: { label: string; value: string; sub: string; percent: number }) {
  return (
    <div class="metric">
      <div class="metric-top">
        <span>{label}</span>
        <b>{value}</b>
      </div>
      <div class={`bar ${barTone(percent)}`}>
        <span style={{ width: `${Math.max(percent, percent > 0 ? 2 : 0)}%` }} />
      </div>
      <div class="metric-sub" title={sub}>
        {sub}
      </div>
    </div>
  );
}

export function PingBars({ ping, mode, warn }: { ping?: PingSummary; mode: "latency" | "loss"; warn: number }) {
  const bars = ping?.bars.length ? ping.bars : Array.from({ length: 24 }, () => ({ v: null, lost: false }));
  return (
    <div class="pbars">
      {bars.map((b, i) => {
        let cls = "none";
        if (mode === "loss") cls = b.lost ? "danger" : b.v != null ? "ok" : "none";
        else if (b.v != null) cls = b.v >= warn * 2 ? "danger" : b.v >= warn ? "warn" : "ok";
        else if (b.lost) cls = "danger";
        return <i key={i} class={cls} />;
      })}
    </div>
  );
}

export function tagList(n: NodeInfo): string[] {
  return (n.tags || "")
    .split(/[;；,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

interface Props {
  node: NodeInfo;
  status?: LiveStatus;
  online: boolean;
  ping?: PingSummary;
  settings: ThemeSettings;
  onOpen: (uuid: string) => void;
}

export function NodeCard({ node: n, status: s, online, ping, settings, onOpen }: Props) {
  const cpu = s?.cpu?.usage ?? 0;
  const memUsed = s?.ram?.used ?? 0;
  const memTotal = s?.ram?.total || n.mem_total || 0;
  const diskUsed = s?.disk?.used ?? 0;
  const diskTotal = s?.disk?.total || n.disk_total || 0;
  const used = trafficUsed(n, s);
  const limited = trafficLimited(n);
  const trafficPct = limited ? pct(used, n.traffic_limit) : 0;
  const load = s?.load;
  const price = priceText(n);
  const remain = remainDays(n);
  const expiring = remain != null && remain <= 7;
  const tags = tagList(n);

  return (
    <article
      class={`card node ${online ? "" : "is-offline"}`}
      tabIndex={0}
      onClick={() => onOpen(n.uuid)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(n.uuid)}
    >
      <header class="node-head">
        <i class={`status ${online ? "on" : "off"}`} />
        <h3 title={n.name}>{n.name}</h3>
        {expiring && (
          <span class={`expire-flag ${remain! < 0 ? "c-danger" : "c-warn"}`} title={remain! < 0 ? "已过期" : "即将到期"}>
            <Icon name="alert" size={15} />
          </span>
        )}
        <Flag region={n.region} source={settings.flag_source} />
      </header>

      <div class="badges">
        {online ? <span class="badge b-ok">在线 {uptimeDays(s?.uptime)} 天</span> : <span class="badge b-danger">离线</span>}
        {settings.show_price && price && <span class={`badge ${priceKind(n) === "free" ? "b-accent" : ""}`}>{price}</span>}
        {settings.show_price && expiring && (
          <span class={`badge ${remain! < 0 ? "b-danger" : "b-warn"}`}>{remain! < 0 ? `过期 ${-remain!} 天` : `${remain} 天后到期`}</span>
        )}
      </div>

      <div class="node-body">
        <div class="metrics">
          <Metric
            label="CPU"
            value={`${fixed(cpu)}%`}
            percent={cpu}
            sub={load ? `${fixed(load.load1, 2)}, ${fixed(load.load5, 2)}, ${fixed(load.load15, 2)}` : `${n.cpu_cores ?? "-"} 核`}
          />
          <Metric label="内存" value={`${fixed(pct(memUsed, memTotal))}%`} percent={pct(memUsed, memTotal)} sub={`${bytes(memUsed)} / ${bytes(memTotal)}`} />
          <Metric label="硬盘" value={`${fixed(pct(diskUsed, diskTotal))}%`} percent={pct(diskUsed, diskTotal)} sub={`${bytes(diskUsed)} / ${bytes(diskTotal)}`} />
          <Metric
            label="流量"
            value={limited ? `${fixed(trafficPct)}%` : "∞"}
            percent={trafficPct}
            sub={limited ? `${bytes(used)} / ${bytes(n.traffic_limit)}` : `${bytes(used)} / ∞`}
          />
        </div>

        <div class="facts">
          <div class="fact">
            <span class="c-ok">
              <Icon name="up" size={12} /> {speed(s?.network?.up)}
            </span>
            <span class="c-info">
              <Icon name="down" size={12} /> {speed(s?.network?.down)}
            </span>
          </div>
          <div class="fact">
            <span>
              <Icon name="up" size={12} /> {bytes(s?.network?.totalUp)}
            </span>
            <span>
              <Icon name="down" size={12} /> {bytes(s?.network?.totalDown)}
            </span>
          </div>
          {settings.show_price ? (
            <div class="fact">
              <span title="到期">
                <Icon name="clock" size={12} /> {expiryText(n)}
              </span>
              <span title="价格">
                <Icon name="tag" size={12} /> {price || "未设置"}
              </span>
            </div>
          ) : (
            <div class="fact">
              <span title="TCP / UDP 连接">
                <Icon name="arrows" size={12} /> {s?.connections?.tcp ?? 0} / {s?.connections?.udp ?? 0}
              </span>
              <span title="进程数">
                <Icon name="cpu" size={12} /> {s?.process ?? 0}
              </span>
            </div>
          )}
        </div>

        {settings.show_ping && (
          <div class="pings">
            <div class="ping">
              <div class="ping-top">
                <span>延迟</span>
                <b>{ping?.latency != null ? `${Math.round(ping.latency)} ms` : "-"}</b>
              </div>
              <PingBars ping={ping} mode="latency" warn={settings.latency_warn} />
            </div>
            <div class="ping">
              <div class="ping-top">
                <span>丢包</span>
                <b class={ping && ping.loss >= 5 ? "c-danger" : ""}>{ping?.bars.length ? `${ping.loss.toFixed(1)}%` : "-"}</b>
              </div>
              <PingBars ping={ping} mode="loss" warn={settings.latency_warn} />
            </div>
          </div>
        )}

        {tags.length > 0 && (
          <div class="tags">
            {tags.slice(0, 5).map((t) => (
              <span class="tag" key={t}>
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
