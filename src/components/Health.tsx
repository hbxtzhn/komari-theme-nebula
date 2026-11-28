import type { LiveSnapshot, NodeInfo, PingSummary, ThemeSettings } from "../types";
import { remainDays } from "../utils/billing";
import { pct } from "../utils/format";
import { placeCode } from "../utils/geo";
import { trafficLimited, trafficUsed } from "../utils/traffic";
import { Icon } from "./Icon";

export interface Attention {
  uuid: string;
  name: string;
  sev: "danger" | "warn";
  why: string;
}

/** 需要关注的节点：离线、到期、用量超阈值、丢包高。高延迟不算（跨洲节点天然偏高） */
export function attentionList(
  nodes: NodeInfo[],
  live: LiveSnapshot,
  online: Set<string>,
  ping: Record<string, PingSummary>,
  s: ThemeSettings,
): Attention[] {
  const out: Attention[] = [];
  for (const n of nodes) {
    const st = live.data[n.uuid];
    const on = online.has(n.uuid);
    const rd = s.show_price ? remainDays(n) : null;
    const add = (sev: Attention["sev"], why: string) => out.push({ uuid: n.uuid, name: n.name, sev, why });
    if (!on) add("danger", rd != null && rd < 0 ? `离线 · 已过期 ${-rd} 天` : "离线");
    else if (rd != null && rd < 0) add("danger", `已过期 ${-rd} 天`);
    if (rd != null && rd >= 0 && rd <= s.alert_expire_days) add("warn", rd === 0 ? "今天到期" : `${rd} 天后到期`);
    if (!on || !st) continue;
    if (trafficLimited(n)) {
      const p = pct(trafficUsed(n, st), n.traffic_limit);
      if (p >= s.alert_usage) add("warn", `流量已用 ${p.toFixed(0)}%`);
    }
    const mem = pct(st.ram?.used, st.ram?.total || n.mem_total);
    if (mem >= s.alert_usage) add("warn", `内存 ${mem.toFixed(0)}%`);
    const disk = pct(st.disk?.used, st.disk?.total || n.disk_total);
    if (disk >= s.alert_usage) add("warn", `硬盘 ${disk.toFixed(0)}%`);
    const pg = ping[n.uuid];
    if (pg && pg.bars.length && pg.loss >= s.alert_loss) add("warn", `丢包 ${pg.loss.toFixed(1)}%`);
  }
  // 同一节点的多条原因合并成一行，计数按节点算
  const merged = new Map<string, Attention>();
  for (const a of out) {
    const m = merged.get(a.uuid);
    if (!m) merged.set(a.uuid, { ...a });
    else {
      m.why = `${m.why} · ${a.why}`;
      if (a.sev === "danger") m.sev = "danger";
    }
  }
  return [...merged.values()].sort((a, b) => (a.sev === b.sev ? 0 : a.sev === "danger" ? -1 : 1));
}

interface Props {
  nodes: NodeInfo[];
  online: Set<string>;
  alerts: Attention[];
  max: number;
  showCount: boolean;
  onOpen: (uuid: string) => void;
  onShowAll: () => void;
}

export function HealthPanel({ nodes, online, alerts, max, showCount, onOpen, onShowAll }: Props) {
  const on = nodes.filter((n) => online.has(n.uuid)).length;
  const shown = alerts.slice(0, max);
  const sevOf = new Map<string, Attention["sev"]>();
  for (const a of alerts) if (!sevOf.has(a.uuid) || a.sev === "danger") sevOf.set(a.uuid, a.sev);

  return (
    <section class="hero-side" data-nebula="health">
      {showCount && (
        <div class="side-count">
          <span class="hero-num sm">
            {on}
            <span>/{nodes.length}</span>
          </span>
          <span class="hero-caption">ONLINE</span>
        </div>
      )}
      <div class="side-head">
        <h2>需要关注</h2>
        <span class={`side-num ${alerts.length ? "" : "is-zero"}`}>{String(alerts.length).padStart(2, "0")}</span>
      </div>
      {alerts.length === 0 ? (
        <div class="all-good">
          <Icon name="check" size={22} />
          <span>所有节点在线，没有快到期或超限的节点</span>
        </div>
      ) : (
        <div class="alerts">
          {shown.map((a, i) => (
            <button key={`${a.uuid}-${i}`} class={`alert sev-${a.sev}`} onClick={() => onOpen(a.uuid)}>
              <i class="led" />
              <span class="alert-text">
                <span class="nm">{a.name}</span>
                <span class="why">{a.why}</span>
              </span>
              <Icon name="right" size={14} class="chev" />
            </button>
          ))}
          {alerts.length > max && (
            <button class="alert-more" onClick={onShowAll}>
              还有 {alerts.length - max} 项，查看全部 →
            </button>
          )}
        </div>
      )}
      <div class="fleet" aria-label="各节点状态">
        {nodes.slice(0, 48).map((n) => {
          const sev = !online.has(n.uuid) ? "bad" : sevOf.get(n.uuid) ? "warn" : "ok";
          return (
            <button key={n.uuid} class={`fleet-tile ${sev}`} title={`${n.name} · ${sev === "bad" ? "离线" : sev === "warn" ? "需关注" : "正常"}`} onClick={() => onOpen(n.uuid)}>
              {placeCode(n.region, n.name)}
            </button>
          );
        })}
      </div>
    </section>
  );
}
