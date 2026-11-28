import type { LiveSnapshot, NodeInfo, PingSummary, ThemeSettings } from "../types";
import { expiryText, priceText, remainDays } from "../utils/billing";
import { bytes, fixed, pct, speed, uptimeDays } from "../utils/format";
import { trafficLimited, trafficUsed } from "../utils/traffic";
import { Flag } from "./Flag";
import { barTone } from "./NodeCard";

function Cell({ p, text }: { p: number; text: string }) {
  return (
    <div class="tcell-meter">
      <span>{text}</span>
      <div class={`bar thin ${barTone(p)}`}>
        <span style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

interface Props {
  nodes: NodeInfo[];
  live: LiveSnapshot;
  online: Set<string>;
  ping: Record<string, PingSummary>;
  settings: ThemeSettings;
  onOpen: (uuid: string) => void;
}

export function NodeTable({ nodes, live, online, ping, settings, onOpen }: Props) {
  return (
    <div class="panel table-wrap">
      <table class="ntable">
        <thead>
          <tr>
            <th>节点</th>
            <th>CPU</th>
            <th>内存</th>
            <th>硬盘</th>
            <th>流量</th>
            <th>网速 ↑ / ↓</th>
            {settings.show_ping && <th>延迟 / 丢包</th>}
            <th>在线</th>
            {settings.show_price && <th>价格 / 到期</th>}
          </tr>
        </thead>
        <tbody>
          {nodes.map((n) => {
            const s = live.data[n.uuid];
            const on = online.has(n.uuid);
            const memP = pct(s?.ram?.used, s?.ram?.total || n.mem_total);
            const diskP = pct(s?.disk?.used, s?.disk?.total || n.disk_total);
            const used = trafficUsed(n, s);
            const lim = trafficLimited(n);
            const pg = ping[n.uuid];
            const rd = remainDays(n);
            return (
              <tr key={n.uuid} class={`nb-row ${on ? "" : "is-offline"}`} data-uuid={n.uuid} data-status={on ? "online" : "offline"} data-group={n.group || ""} onClick={() => onOpen(n.uuid)}>
                <td>
                  <div class="tname">
                    <i class={`status ${on ? "on" : "off"}`} />
                    <Flag region={n.region} source={settings.flag_source} />
                    <span>{n.name}</span>
                  </div>
                </td>
                <td>
                  <Cell p={s?.cpu?.usage ?? 0} text={`${fixed(s?.cpu?.usage)}%`} />
                </td>
                <td>
                  <Cell p={memP} text={`${fixed(memP)}%`} />
                </td>
                <td>
                  <Cell p={diskP} text={`${fixed(diskP)}%`} />
                </td>
                <td>
                  {lim ? <Cell p={pct(used, n.traffic_limit)} text={`${bytes(used)} / ${bytes(n.traffic_limit)}`} /> : <span class="muted">{bytes(used)} / ∞</span>}
                </td>
                <td class="mono">
                  <span class="c-ok">{speed(s?.network?.up)}</span>
                  <br />
                  <span class="c-info">{speed(s?.network?.down)}</span>
                </td>
                {settings.show_ping && (
                  <td class="mono">
                    {pg?.latency != null ? `${Math.round(pg.latency)} ms` : "-"}
                    <br />
                    <span class={pg && pg.loss >= 5 ? "c-danger" : "muted"}>{pg?.bars.length ? `${pg.loss.toFixed(1)}%` : "-"}</span>
                  </td>
                )}
                <td>{on ? `${uptimeDays(s?.uptime)} 天` : <span class="c-danger">离线</span>}</td>
                {settings.show_price && (
                  <td>
                    {priceText(n) || <span class="muted">-</span>}
                    <br />
                    <span class={rd != null && rd <= 7 ? (rd < 0 ? "c-danger" : "c-warn") : "muted"}>{expiryText(n)}</span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
