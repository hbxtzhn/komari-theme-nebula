import { useMemo } from "preact/hooks";
import type { LiveSnapshot, NodeInfo, ThemeSettings } from "../types";
import { codeSymbol, money, monthlyCost, parseRates, priceKind, remainValue } from "../utils/billing";
import { bytes, bytesParts, pct, speed, speedParts } from "../utils/format";
import { Icon } from "./Icon";

interface Props {
  nodes: NodeInfo[];
  live: LiveSnapshot;
  online: Set<string>;
  settings: ThemeSettings;
}

function Tile(props: { label: string; icon: string; tone?: string; children: any; sub?: any; meter?: number }) {
  return (
    <div class="tile">
      <div class="tile-head">
        <span class="tile-label">{props.label}</span>
        <span class={`tile-icon ${props.tone ?? ""}`}>
          <Icon name={props.icon} size={16} />
        </span>
      </div>
      <div class="tile-value">{props.children}</div>
      {props.meter != null && (
        <div class="tile-meter">
          <span style={{ width: `${props.meter}%` }} />
        </div>
      )}
      {props.sub && <div class="tile-sub">{props.sub}</div>}
    </div>
  );
}

export function Overview({ nodes, live, online, settings }: Props) {
  const s = useMemo(() => {
    const rates = parseRates(settings.exchange_rates);
    const base = settings.base_currency;
    let up = 0, down = 0, totalUp = 0, totalDown = 0, memUsed = 0, memTotal = 0, diskUsed = 0, diskTotal = 0, cpuSum = 0;
    let monthly = 0, remain = 0, billed = 0, onlineCount = 0;
    for (const n of nodes) {
      const st = live.data[n.uuid];
      const on = online.has(n.uuid);
      if (on) onlineCount++;
      if (st) {
        totalUp += st.network?.totalUp ?? 0;
        totalDown += st.network?.totalDown ?? 0;
      }
      if (on && st) {
        up += st.network?.up ?? 0;
        down += st.network?.down ?? 0;
        memUsed += st.ram?.used ?? 0;
        memTotal += st.ram?.total || n.mem_total || 0;
        diskUsed += st.disk?.used ?? 0;
        diskTotal += st.disk?.total || n.disk_total || 0;
        cpuSum += st.cpu?.usage ?? 0;
      }
      if (priceKind(n) === "paid") {
        billed++;
        monthly += monthlyCost(n, base, rates);
        remain += remainValue(n, base, rates);
      }
    }
    return {
      up, down, totalUp, totalDown, memUsed, memTotal, diskUsed, diskTotal,
      cpuAvg: onlineCount ? cpuSum / onlineCount : 0,
      monthly, remain, billed, onlineCount, sym: codeSymbol(base),
    };
  }, [nodes, live, online, settings.exchange_rates, settings.base_currency]);

  const offline = nodes.length - s.onlineCount;
  const [tv, tu] = bytesParts(s.totalUp + s.totalDown);
  const [sv, su] = speedParts(s.up + s.down);
  const [mv, mu] = bytesParts(s.memUsed);
  const [dv, du] = bytesParts(s.diskUsed);

  return (
    <div class="tiles">
      <Tile
        label="在线节点"
        icon="server"
        tone="t-ok"
        sub={offline > 0 ? <span class="c-danger">{offline} 台离线</span> : <span class="c-ok">全部在线</span>}
      >
        <b class={offline > 0 ? "" : "c-ok"}>{s.onlineCount}</b>
        <small>/ {nodes.length} 台</small>
      </Tile>

      {!settings.show_price && (
        <Tile label="CPU 平均" icon="cpu" tone="t-accent" meter={s.cpuAvg} sub={<>{s.onlineCount} 台在线节点平均</>}>
          <b>{s.cpuAvg.toFixed(1)}</b>
          <small>%</small>
        </Tile>
      )}

      {settings.show_price && (
        <Tile
          label="月均支出"
          icon="wallet"
          tone="t-accent"
          sub={
            <>
              剩余价值 {s.sym}
              {money(s.remain)} · {s.billed} 台计费
            </>
          }
        >
          <small class="pre">{s.sym}</small>
          <b>{money(s.monthly)}</b>
        </Tile>
      )}

      <Tile
        label="累计流量"
        icon="database"
        tone="t-info"
        sub={
          <span class="updown">
            <span class="c-ok">↑ {bytes(s.totalUp)}</span>
            <span class="c-info">↓ {bytes(s.totalDown)}</span>
          </span>
        }
      >
        <b>{tv}</b>
        <small>{tu}</small>
      </Tile>

      <Tile
        label="实时网速"
        icon="activity"
        tone="t-ok"
        sub={
          <span class="updown">
            <span class="c-ok">↑ {speed(s.up)}</span>
            <span class="c-info">↓ {speed(s.down)}</span>
          </span>
        }
      >
        <b>{sv}</b>
        <small>{su}</small>
      </Tile>

      <Tile label="内存占用" icon="memory" tone="t-violet" meter={pct(s.memUsed, s.memTotal)} sub={<>共 {bytes(s.memTotal)} · CPU 平均 {s.cpuAvg.toFixed(1)}%</>}>
        <b>{mv}</b>
        <small>{mu}</small>
        <em>{pct(s.memUsed, s.memTotal).toFixed(1)}%</em>
      </Tile>

      <Tile label="硬盘占用" icon="disk" tone="t-warn" meter={pct(s.diskUsed, s.diskTotal)} sub={<>共 {bytes(s.diskTotal)}</>}>
        <b>{dv}</b>
        <small>{du}</small>
        <em>{pct(s.diskUsed, s.diskTotal).toFixed(1)}%</em>
      </Tile>
    </div>
  );
}
