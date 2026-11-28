import type { ComponentChildren } from "preact";
import { useMemo, useRef } from "preact/hooks";
import type { LiveSnapshot, NodeInfo, ThemeSettings } from "../types";
import { codeSymbol, money, monthlyCost, parseRates, priceKind, remainValue } from "../utils/billing";
import { bytes, bytesParts, pct, speedParts } from "../utils/format";
import { Icon } from "./Icon";

interface Props {
  nodes: NodeInfo[];
  live: LiveSnapshot;
  online: Set<string>;
  settings: ThemeSettings;
}

/** 20 格 LED 刻度 */
export function Segments({ p, tone, count = 20 }: { p: number; tone?: string; count?: number }) {
  const lit = Math.round((Math.max(0, Math.min(100, p)) / 100) * count);
  return (
    <div class={`segs ${tone ?? ""}`} style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} class={i < lit ? "on" : ""} />
      ))}
    </div>
  );
}

function Kpi(props: { hue: string; icon: string; label: string; side: ComponentChildren; children: ComponentChildren; viz: ComponentChildren }) {
  return (
    <div class={`kpi hue-${props.hue}`}>
      <div class="kpi-k">
        <span class="kpi-label">
          <span class="kpi-icon">
            <Icon name={props.icon} size={13} />
          </span>
          {props.label}
        </span>
        <span class="kpi-side">{props.side}</span>
      </div>
      <div class="kpi-v">{props.children}</div>
      <div class="kpi-viz">{props.viz}</div>
    </div>
  );
}

const HIST = 24;

/** 两个数共用一个单位，侧标更短：↑15.9 ↓62.4 MB/s */
function pair(a: number, b: number, suffix = ""): string {
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  let m = Math.max(a, b);
  while (m >= 1024 && i < units.length - 1) {
    m /= 1024;
    i++;
  }
  const f = (v: number) => (v / 1024 ** i).toFixed(i === 0 ? 0 : 1);
  return `↑${f(a)} ↓${f(b)} ${units[i]}${suffix}`;
}

/** 首页指标条：每格一个色相，走势取本次打开页面以来的实时推送 */
export function KpiStrip({ nodes, live, online, settings }: Props) {
  const s = useMemo(() => {
    const rates = parseRates(settings.exchange_rates);
    const base = settings.base_currency;
    let up = 0, down = 0, totalUp = 0, totalDown = 0, memUsed = 0, memTotal = 0, diskUsed = 0, diskTotal = 0, cpuSum = 0;
    let monthly = 0, remain = 0, billed = 0, onlineCount = 0;
    const costs: Array<{ uuid: string; name: string; v: number }> = [];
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
        const m = monthlyCost(n, base, rates);
        monthly += m;
        remain += remainValue(n, base, rates);
        if (m > 0) costs.push({ uuid: n.uuid, name: n.name, v: m });
      }
    }
    costs.sort((a, b) => b.v - a.v);
    return { up, down, totalUp, totalDown, memUsed, memTotal, diskUsed, diskTotal, cpuAvg: onlineCount ? cpuSum / onlineCount : 0, monthly, remain, billed, costs, sym: codeSymbol(base) };
  }, [nodes, live, online, settings.exchange_rates, settings.base_currency]);

  const hist = useRef<{ speed: number[]; last: unknown }>({ speed: [], last: null });
  if (hist.current.last !== live && nodes.length) {
    hist.current.last = live;
    hist.current.speed = [...hist.current.speed, s.up + s.down].slice(-HIST);
  }
  const sp = hist.current.speed;
  const spMax = Math.max(1, ...sp);
  const bars = Array.from({ length: HIST }, (_, i) => sp[i - (HIST - sp.length)] ?? null);

  const [sv, su] = speedParts(s.up + s.down);
  const [tv, tu] = bytesParts(s.totalUp + s.totalDown);
  const memP = pct(s.memUsed, s.memTotal);
  const diskP = pct(s.diskUsed, s.diskTotal);
  const upShare = pct(s.totalUp, s.totalUp + s.totalDown);

  return (
    <section class="panel kpis" data-nebula="overview">
      <Kpi
        hue="cyan"
        icon="activity"
        label="实时网速"
        side={pair(s.up, s.down, "/s")}
        viz={
          <div class="mini-bars">
            {bars.map((v, i) => (
              <i key={i} class={i === HIST - 1 ? "now" : ""} style={{ height: v == null ? "8%" : `${Math.max(8, (v / spMax) * 100)}%` }} />
            ))}
          </div>
        }
      >
        <b>{sv}</b>
        <small>{su}</small>
      </Kpi>

      <Kpi
        hue="blue"
        icon="database"
        label="累计流量"
        side={pair(s.totalUp, s.totalDown)}
        viz={
          <div class="split-bar" title={`上传 ${upShare.toFixed(1)}% · 下载 ${(100 - upShare).toFixed(1)}%`}>
            <span class="up" style={{ width: `${upShare}%` }} />
            <span class="down" />
          </div>
        }
      >
        <b>{tv}</b>
        <small>{tu}</small>
      </Kpi>

      {settings.show_price ? (
        <Kpi
          hue="amber"
          icon="wallet"
          label="月均支出"
          side={
            <>
              剩余 {s.sym}
              {money(s.remain)} · {s.billed} 台
            </>
          }
          viz={
            <div class="cost-stack" aria-label="各节点月均费用占比">
              {s.costs.map((c, i) => (
                <span key={c.uuid} style={{ flexGrow: c.v, opacity: Math.max(0.3, 1 - i * 0.14) }} title={`${c.name} · ${s.sym}${money(c.v)} / 月`} />
              ))}
            </div>
          }
        >
          <b>
            {s.sym}
            {money(s.monthly)}
          </b>
          <small>/ 月</small>
        </Kpi>
      ) : (
        <Kpi hue="amber" icon="cpu" label="CPU 平均" side={`${nodes.filter((n) => online.has(n.uuid)).length} 台在线`} viz={<Segments p={s.cpuAvg} />}>
          <b>{s.cpuAvg.toFixed(1)}</b>
          <small>%</small>
        </Kpi>
      )}

      <Kpi
        hue="violet"
        icon="memory"
        label="内存"
        side={
          <>
            {bytes(s.memUsed, 1)} / {bytes(s.memTotal, 0)}
          </>
        }
        viz={<Segments p={memP} />}
      >
        <b>{memP.toFixed(1)}</b>
        <small>%</small>
      </Kpi>

      <Kpi
        hue="pink"
        icon="disk"
        label="硬盘"
        side={
          <>
            {bytes(s.diskUsed, 1)} / {bytes(s.diskTotal, 1)}
          </>
        }
        viz={<Segments p={diskP} />}
      >
        <b>{diskP.toFixed(1)}</b>
        <small>%</small>
      </Kpi>
    </section>
  );
}
