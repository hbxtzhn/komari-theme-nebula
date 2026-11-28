import type { LiveStatus, NodeInfo, PingSummary, ThemeSettings } from "../types";
import { cycleLabel, currencySymbol, priceKind, remainDays } from "../utils/billing";
import { bytes, pct, uptimeDays } from "../utils/format";
import { placeCode, regionCode } from "../utils/geo";
import { trafficLimited, trafficUsed } from "../utils/traffic";
import { Icon } from "./Icon";
import { Segments } from "./Overview";

/** 用量色阶：ok / warn / bad，阈值和“需关注”一致 */
export function levelOf(p: number, alertAt = 90): "ok" | "warn" | "bad" {
  if (p >= alertAt) return "bad";
  if (p >= 75) return "warn";
  return "ok";
}

/** 旧组件（列表视图、详情页）沿用的进度条色阶 */
export function barTone(p: number): string {
  if (p >= 90) return "danger";
  if (p >= 80) return "warn";
  if (p >= 60) return "info";
  return "ok";
}

export function tagList(n: NodeInfo): string[] {
  return (n.tags || "")
    .split(/[;；,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

const mbps = (v?: number) => ((v ?? 0) / 1024 / 1024).toFixed(2);

/** 卡片右上的账单短文本：¥128/月 · 46d */
function billShort(n: NodeInfo): { text: string; tone: "" | "warn" | "bad" } {
  const k = priceKind(n);
  const rd = remainDays(n);
  const price = k === "free" ? "免费" : k === "unset" ? "" : `${currencySymbol(n.currency)}${n.price}/${cycleLabel(n.billing_cycle)}`;
  if (rd != null && rd < 0) return { text: `${price ? price + " · " : ""}已过期 ${-rd}d`, tone: "bad" };
  const tail = rd == null ? (k === "free" ? "长期" : "") : `${rd}d`;
  return { text: [price, tail].filter(Boolean).join(" · ") || "未设置价格", tone: rd != null && rd <= 7 ? "warn" : "" };
}

function latencyPath(ping?: PingSummary): string {
  const vals = (ping?.bars ?? []).map((b) => b.v).filter((v): v is number => v != null);
  if (vals.length < 2) return "M0 16L100 16";
  const mx = Math.max(...vals);
  const mn = Math.min(...vals);
  return vals.map((v, i) => `${i ? "L" : "M"}${((i / (vals.length - 1)) * 100).toFixed(1)} ${(16 - ((v - mn) / Math.max(1, mx - mn)) * 14).toFixed(1)}`).join("");
}

interface Props {
  node: NodeInfo;
  status?: LiveStatus;
  online: boolean;
  ping?: PingSummary;
  settings: ThemeSettings;
  pinned: boolean;
  fav: boolean;
  onOpen: (uuid: string) => void;
}

export function NodeCard({ node: n, status: s, online, ping, settings, pinned, fav, onOpen }: Props) {
  const cpu = s?.cpu?.usage ?? 0;
  const memP = pct(s?.ram?.used, s?.ram?.total || n.mem_total);
  const diskP = pct(s?.disk?.used, s?.disk?.total || n.disk_total);
  const used = trafficUsed(n, s);
  const limited = trafficLimited(n);
  const trP = limited ? pct(used, n.traffic_limit) : 0;
  const bill = billShort(n);
  const tags = tagList(n);
  const lossHigh = ping != null && ping.bars.length > 0 && ping.loss >= settings.alert_loss;
  const latHigh = ping?.latency != null && ping.latency >= settings.latency_warn;
  const at = settings.alert_usage;

  const meters: Array<{ label: string; p: number; val: string; title: string }> = [
    { label: "CPU", p: cpu, val: `${cpu.toFixed(1)}%`, title: s?.load ? `负载 ${s.load.load1?.toFixed(2)} / ${s.load.load5?.toFixed(2)} / ${s.load.load15?.toFixed(2)}` : "" },
    { label: "内存", p: memP, val: `${memP.toFixed(1)}%`, title: `${bytes(s?.ram?.used)} / ${bytes(s?.ram?.total || n.mem_total)}` },
    { label: "硬盘", p: diskP, val: `${diskP.toFixed(1)}%`, title: `${bytes(s?.disk?.used)} / ${bytes(s?.disk?.total || n.disk_total)}` },
    { label: "流量", p: trP, val: limited ? `${trP.toFixed(1)}%` : "∞", title: limited ? `${bytes(used)} / ${bytes(n.traffic_limit)}` : `${bytes(used)} / 不限` },
  ];

  return (
    <article
      class={`ncard nb-card ${online ? "" : "is-offline"} ${pinned ? "is-pinned" : ""}`}
      data-uuid={n.uuid}
      data-status={online ? "online" : "offline"}
      data-group={n.group || ""}
      data-region={regionCode(n.region)}
      tabIndex={0}
      onClick={() => onOpen(n.uuid)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(n.uuid)}
    >
      <header class="ncard-head">
        <i class={`led ${online ? "ok" : "bad"}`} />
        <h3 title={n.name}>{n.name}</h3>
        {(pinned || fav) && (
          <span class={`star-mark ${pinned ? "pinned" : ""}`} title={pinned ? "置顶节点" : "已收藏"}>
            <Icon name="star" size={13} />
          </span>
        )}
        <span class="ncard-code">{placeCode(n.region, n.name)}</span>
      </header>

      <div class="ncard-meta mono">
        <span>{online ? `UP ${uptimeDays(s?.uptime)}d` : "DOWN"}</span>
        {settings.show_price && <span class={`tone-${bill.tone}`}>{bill.text}</span>}
      </div>

      <div class="ncard-body">
        <div class="meters">
          {meters.map((m) => (
            <div class="meter" key={m.label} title={m.title}>
              <span class="meter-k">{m.label}</span>
              <Segments p={m.p} tone={levelOf(m.p, at)} />
              <span class="meter-v mono">{m.val}</span>
            </div>
          ))}
        </div>

        <div class="ncard-foot">
          <div class="mono net">
            <span class="up">↑ {mbps(s?.network?.up)}</span>
            <span class="down">
              ↓ {mbps(s?.network?.down)} <em>MB/s</em>
            </span>
          </div>
          {settings.show_ping && (
            <div class="lat">
              <div class="mono lat-top">
                <span class={latHigh ? "tone-warn" : ""}>{ping?.latency != null ? `${Math.round(ping.latency)} ms` : "—"}</span>
                <span class={lossHigh ? "tone-bad" : "dim"}>{ping?.bars.length ? `loss ${ping.loss.toFixed(1)}%` : ""}</span>
              </div>
              <svg viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden="true">
                <path d={latencyPath(ping)} />
              </svg>
            </div>
          )}
        </div>

        {tags.length > 0 && (
          <div class="ncard-tags mono">
            {tags.slice(0, 4).map((t) => (
              <span key={t}>#{t}</span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
