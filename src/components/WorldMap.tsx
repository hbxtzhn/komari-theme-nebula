import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { DOT_LAT_BOTTOM, DOT_LAT_TOP, DOT_ROWS, DOT_STEP } from "../map/landDots";
import type { LiveSnapshot, NodeInfo, PingSummary } from "../types";
import { nodeLonLat, placeCode, regionCode, regionName } from "../utils/geo";

const W = 1000;
const H = Math.round((W * (DOT_LAT_TOP - DOT_LAT_BOTTOM)) / 360);

const px = (lon: number) => ((lon + 180) / 360) * W;
const py = (lat: number) => ((DOT_LAT_TOP - lat) / (DOT_LAT_TOP - DOT_LAT_BOTTOM)) * H;

/** 解码点阵（每行 RLE，0/1 交替） */
const LAND_DOTS: Array<[number, number]> = (() => {
  const cell = (W / 360) * DOT_STEP;
  const out: Array<[number, number]> = [];
  DOT_ROWS.forEach((row, r) => {
    const y = ((r + 0.5) * H) / DOT_ROWS.length;
    let col = 0;
    let land = false;
    for (const part of row.split(".")) {
      const n = parseInt(part, 36);
      if (land) for (let i = 0; i < n; i++) out.push([(col + i + 0.5) * cell, y]);
      col += n;
      land = !land;
    }
  });
  return out;
})();

const dotsPath = (dots: Array<[number, number]>) => dots.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join("");
const LAND_PATH = dotsPath(LAND_DOTS);

const MIN_GAP = 26;
const GLOW_R = 28;

interface Spot {
  key: string;
  ax: number;
  ay: number;
  x: number;
  y: number;
  code: string;
  label: string;
  city: string;
  nodes: NodeInfo[];
}

/** 斥力迭代：挨得太近的标记推开，原位置用引线连接 */
function relax(spots: Spot[]) {
  for (let it = 0; it < 60; it++) {
    let moved = false;
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i];
        const b = spots[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= MIN_GAP) continue;
        if (d < 0.01) {
          dx = Math.cos(j);
          dy = Math.sin(j);
          d = 1;
        }
        const push = (MIN_GAP - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    for (const s of spots) {
      s.x += (s.ax - s.x) * 0.04;
      s.y += (s.ay - s.y) * 0.04;
    }
    if (!moved) break;
  }
}

/** 标签放在离开原位置的方向上，靠右边缘的放左侧 */
function labelSide(s: Spot): "r" | "l" | "t" | "b" {
  const dx = s.x - s.ax;
  const dy = s.y - s.ay;
  if (Math.hypot(dx, dy) > 3) {
    if (Math.abs(dy) > Math.abs(dx) * 1.4) return dy < 0 ? "t" : "b";
    return dx < 0 ? "l" : "r";
  }
  return s.x > W * 0.82 ? "l" : "r";
}

interface Props {
  nodes: NodeInfo[];
  live: LiveSnapshot;
  online: Set<string>;
  ping: Record<string, PingSummary>;
  region: string;
  hubId?: string;
  /** 没有需要关注的节点时，在地图左上角显示一个“全部正常”标记 */
  allGood?: boolean;
  onRegion: (code: string) => void;
}

export function WorldMap({ nodes, live, online, ping, region, hubId, allGood, onRegion }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(0.4);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => el.clientWidth > 0 && el.clientHeight > 0 && setRatio(el.clientHeight / el.clientWidth);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => {
    const map = new Map<string, Spot>();
    for (const n of nodes) {
      const ll = nodeLonLat(n.region, n.name);
      if (!ll) continue;
      const key = `${Math.round(ll[0] / 2.5)}:${Math.round(ll[1] / 2.5)}`;
      let s = map.get(key);
      if (!s) {
        const x = px(ll[0]);
        const y = py(ll[1]);
        s = { key, ax: x, ay: y, x, y, code: regionCode(n.region), label: regionName(n.region), city: placeCode(n.region, n.name), nodes: [] };
        map.set(key, s);
      }
      s.nodes.push(n);
    }
    const spots = [...map.values()];
    relax(spots);
    const glow = LAND_DOTS.filter(([x, y]) => spots.some((s) => Math.hypot(s.ax - x, s.ay - y) < GLOW_R));
    return { spots, glowPath: dotsPath(glow) };
  }, [nodes]);

  const spots = layout.spots.map((s) => {
    const on = s.nodes.filter((n) => online.has(n.uuid));
    const lat = on.map((n) => ping[n.uuid]?.latency).filter((v): v is number => v != null);
    return { ...s, online: on.length, latency: lat.length ? Math.min(...lat) : null };
  });
  const hub = hubId ? spots.find((s) => s.nodes.some((n) => n.uuid === hubId)) : undefined;
  const regions = new Set(spots.map((s) => s.code)).size;
  const onlineTotal = nodes.filter((n) => online.has(n.uuid)).length;
  const hovered = spots.find((s) => s.key === hover);

  const vh = Math.min(H, W * ratio);
  const ys = layout.spots.map((s) => s.y);
  const mid = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 + 12 : H / 2;
  const vy = Math.max(0, Math.min(H - vh, mid - vh / 2));
  const pct = (s: { x: number; y: number }) => ({ left: `${(s.x / W) * 100}%`, top: `${((s.y - vy) / vh) * 100}%` });

  return (
    <div class={`hero-map ${allGood ? "is-wide" : ""}`} data-nebula="map">
      {allGood && (
        <div class="map-ok mono" role="status">
          <i class="led ok" />
          ALL CLEAR · 全部正常
        </div>
      )}
      {region && (
        <button class="map-filter" onClick={() => onRegion("")}>
          {regionName(region)} ✕
        </button>
      )}
      <div class="map-stage" ref={stageRef}>
        <svg viewBox={`0 ${vy.toFixed(1)} ${W} ${vh.toFixed(1)}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="全球节点分布">
          <path class="land" d={LAND_PATH} />
          <path class="land-glow" d={layout.glowPath} />
          {hub &&
            spots
              .filter((s) => s !== hub)
              .map((s) => {
                const mx = (hub.x + s.x) / 2;
                const my = (hub.y + s.y) / 2 - Math.hypot(s.x - hub.x, s.y - hub.y) * 0.24;
                const d = `M${hub.x} ${hub.y}Q${mx} ${my} ${s.x} ${s.y}`;
                return s.online === 0 ? (
                  <path key={`arc-${s.key}`} class="arc is-down" d={d} />
                ) : (
                  <g key={`arc-${s.key}`}>
                    <path class="arc-halo" d={d} />
                    <path class="arc" d={d} />
                  </g>
                );
              })}
          {spots.map((s) =>
            Math.hypot(s.x - s.ax, s.y - s.ay) > 3 ? <line key={`lead-${s.key}`} class="leader" x1={s.ax} y1={s.ay} x2={s.x} y2={s.y} /> : null,
          )}
        </svg>

        {spots.map((s) => {
          const allDown = s.online === 0;
          const partial = !allDown && s.online < s.nodes.length;
          const dim = region && region !== s.code;
          const tone = allDown ? "bad" : partial ? "warn" : "ok";
          return (
            <button
              key={s.key}
              class={`spot spot-${tone} ${dim ? "is-dim" : ""} ${s === hub ? "is-hub" : ""}`}
              style={pct(s)}
              aria-label={`${s.label}：${s.online}/${s.nodes.length} 在线`}
              onMouseEnter={() => setHover(s.key)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(s.key)}
              onBlur={() => setHover(null)}
              onClick={() => onRegion(region === s.code ? "" : s.code)}
            >
              <i />
              <span class={`spot-label side-${labelSide(s)}`}>
                {s.city}
                {s.nodes.length > 1 && <em>×{s.nodes.length}</em>} {allDown ? "DOWN" : s.latency != null ? `${Math.round(s.latency)}ms` : ""}
              </span>
            </button>
          );
        })}

        {hovered && (
          <div class={`map-tip ${hovered.x > W * 0.6 ? "left" : ""}`} style={pct(hovered)}>
            <div class="map-tip-title">
              {hovered.label}
              <span>
                {hovered.online}/{hovered.nodes.length} 在线
              </span>
            </div>
            {hovered.nodes.slice(0, 8).map((n) => {
              const on = online.has(n.uuid);
              const cpu = live.data[n.uuid]?.cpu?.usage;
              return (
                <div class="map-tip-row" key={n.uuid}>
                  <i class={`led ${on ? "ok" : "bad"}`} />
                  <span class="name">{n.name}</span>
                  <span class="val">{on && cpu != null ? `CPU ${cpu.toFixed(0)}%` : on ? "" : "离线"}</span>
                </div>
              );
            })}
            {hovered.nodes.length > 8 && <div class="map-tip-more">还有 {hovered.nodes.length - 8} 台…</div>}
          </div>
        )}
      </div>

      <div class="hero-count">
        <div class="hero-num">
          {onlineTotal}
          <span>/{nodes.length}</span>
        </div>
        <div class="hero-caption">
          ONLINE · {regions} REGIONS{hub ? ` · HUB ${hub.city}` : ""}
        </div>
      </div>
    </div>
  );
}
