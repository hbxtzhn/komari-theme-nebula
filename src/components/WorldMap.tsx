import { useMemo, useState } from "preact/hooks";
import { DOT_LAT_BOTTOM, DOT_LAT_TOP, DOT_ROWS, DOT_STEP } from "../map/landDots";
import type { LiveSnapshot, NodeInfo } from "../types";
import { nodeLonLat, regionCode, regionName } from "../utils/geo";

const W = 1000;
const H = Math.round((W * (DOT_LAT_TOP - DOT_LAT_BOTTOM)) / 360);

const px = (lon: number) => ((lon + 180) / 360) * W;
const py = (lat: number) => ((DOT_LAT_TOP - lat) / (DOT_LAT_TOP - DOT_LAT_BOTTOM)) * H;

/** 解码点阵（每行 RLE，0/1 交替），生成单一 path，渲染开销很小 */
const LAND_PATH = (() => {
  const cell = W / 360 * DOT_STEP;
  let d = "";
  DOT_ROWS.forEach((row, r) => {
    const y = (r + 0.5) * cell * (H / (DOT_ROWS.length * cell));
    let col = 0;
    let land = false;
    for (const part of row.split(".")) {
      const n = parseInt(part, 36);
      if (land) for (let i = 0; i < n; i++) d += `M${((col + i + 0.5) * cell).toFixed(1)} ${y.toFixed(1)}h0`;
      col += n;
      land = !land;
    }
  });
  return d;
})();

interface Spot {
  key: string;
  x: number;
  y: number;
  code: string;
  label: string;
  nodes: NodeInfo[];
  online: number;
}

interface Props {
  nodes: NodeInfo[];
  live: LiveSnapshot;
  online: Set<string>;
  region: string;
  onRegion: (code: string) => void;
}

export function WorldMap({ nodes, live, online, region, onRegion }: Props) {
  const [hover, setHover] = useState<string | null>(null);

  const spots = useMemo(() => {
    const map = new Map<string, Spot>();
    for (const n of nodes) {
      const ll = nodeLonLat(n.region, n.name);
      if (!ll) continue;
      const key = `${Math.round(ll[0] / 3)}:${Math.round(ll[1] / 3)}`;
      let s = map.get(key);
      if (!s) {
        const code = regionCode(n.region);
        s = { key, x: px(ll[0]), y: py(ll[1]), code, label: regionName(n.region), nodes: [], online: 0 };
        map.set(key, s);
      }
      s.nodes.push(n);
      if (online.has(n.uuid)) s.online++;
    }
    return [...map.values()];
  }, [nodes, online]);

  const regions = new Set(spots.map((s) => s.code)).size;
  const onlineTotal = nodes.filter((n) => online.has(n.uuid)).length;
  const hovered = spots.find((s) => s.key === hover);

  return (
    <section class="panel map-panel">
      <div class="map-head">
        <div>
          <h2>全球节点</h2>
          <p>
            {regions} 个地区 · {onlineTotal} / {nodes.length} 在线
          </p>
        </div>
        {region && (
          <button class="chip chip-active" onClick={() => onRegion("")}>
            {regionName(region)} ✕
          </button>
        )}
      </div>

      <div class="map-stage">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="全球节点分布">
          <path class="land" d={LAND_PATH} />
          {spots.map((s) => {
            const down = s.online < s.nodes.length;
            const allDown = s.online === 0;
            const dim = region && region !== s.code;
            return (
              <g
                key={s.key}
                class={`spot ${allDown ? "is-down" : down ? "is-partial" : ""} ${dim ? "is-dim" : ""}`}
                transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}
                onMouseEnter={() => setHover(s.key)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onRegion(region === s.code ? "" : s.code)}
              >
                {!allDown && <circle class="pulse" r="9" />}
                <circle class="halo" r="18" />
                <circle class="dot" r={s.nodes.length > 1 ? 10 : 7.5} />
                {s.nodes.length > 1 && (
                  <text class="count" dy="4">
                    {s.nodes.length}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hovered && (
          <div
            class={`map-tip ${hovered.x > W * 0.6 ? "left" : ""} ${hovered.y > H * 0.55 ? "up" : ""}`}
            style={{ left: `${(hovered.x / W) * 100}%`, top: `${(hovered.y / H) * 100}%` }}
          >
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
                  <i class={`status ${on ? "on" : "off"}`} />
                  <span class="name">{n.name}</span>
                  <span class="val">{on && cpu != null ? `${cpu.toFixed(0)}%` : on ? "" : "离线"}</span>
                </div>
              );
            })}
            {hovered.nodes.length > 8 && <div class="map-tip-more">还有 {hovered.nodes.length - 8} 台…</div>}
          </div>
        )}
      </div>

      <div class="map-foot">
        <span>
          <i class="status on" /> 在线
        </span>
        <span>
          <i class="status warn" /> 部分离线
        </span>
        <span>
          <i class="status off" /> 离线
        </span>
        <span class="hint">点击节点按地区筛选</span>
      </div>
    </section>
  );
}
