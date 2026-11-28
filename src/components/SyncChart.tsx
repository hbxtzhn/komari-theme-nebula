import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

export type Tone = "accent" | "ok" | "info" | "warn" | "danger" | "violet" | "teal" | "muted";

export interface Series {
  name: string;
  tone: Tone;
  values: Array<number | null>;
  area?: boolean;
  axis?: "r";
  fmt: (v: number) => string;
}

interface Props {
  title: string;
  times: number[];
  series: Series[];
  refs?: Array<{ v: number; label: string }>;
  mirror?: boolean;
  maxL?: number;
  bytes?: boolean;
  fmtL: (v: number) => string;
  fmtR?: (v: number) => string;
  loss?: boolean;
  height?: number;
  wide?: boolean;
  note?: string;
  /** 共享的悬停时间戳：所有图表对齐到同一时刻 */
  hoverT: number | null;
  onHover: (t: number | null) => void;
  tickFmt: (t: number) => string;
  children?: ComponentChildren;
}

function niceMax(v: number): number {
  if (!(v > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
}

/** 字节类数值按 1024 进制取整，刻度落在 1/2/5 GB 这类整数上 */
function niceBytes(v: number): number {
  if (!(v > 0)) return 1;
  let u = 1;
  while (v / u >= 1024) u *= 1024;
  return niceMax(v / u) * u;
}

function seriesMax(list: Array<Array<number | null>>): number {
  let m = 0;
  for (const arr of list) for (const v of arr) if (v != null && Math.abs(v) > m) m = Math.abs(v);
  return m;
}

function nearest(times: number[], t: number): number {
  let lo = 0;
  let hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] < t) lo = mid;
    else hi = mid;
  }
  return Math.abs(times[lo] - t) <= Math.abs(times[hi] - t) ? lo : hi;
}

export function SyncChart(p: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(360);
  const H = p.height ?? 150;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(220, Math.round(el.clientWidth))));
    ro.observe(el);
    setW(Math.max(220, Math.round(el.clientWidth)));
    return () => ro.disconnect();
  }, []);

  const n = p.times.length;
  const hasR = p.series.some((s) => s.axis === "r");
  const padL = 52;
  const padR = hasR ? 40 : 10;
  const padT = 10;
  const padB = 22;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const t0 = p.times[0] ?? 0;
  const t1 = p.times[n - 1] ?? 1;
  const span = Math.max(1, t1 - t0);

  const geo = useMemo(() => {
    const left = p.series.filter((s) => s.axis !== "r");
    const right = p.series.filter((s) => s.axis === "r");
    const nice = p.bytes ? niceBytes : niceMax;
    const refTop = p.refs?.length ? Math.max(...p.refs.map((r) => r.v)) * 1.06 : 0;
    const maxL = p.maxL ?? nice(Math.max(seriesMax(left.map((s) => s.values)) * 1.15, refTop));
    const maxR = right.length ? niceMax(seriesMax(right.map((s) => s.values)) * 1.2) : 1;
    const X = (t: number) => padL + ((t - t0) / span) * iw;
    const YL = (v: number) => (p.mirror ? padT + ih / 2 - (v / maxL) * (ih / 2) : padT + ih - (Math.min(v, maxL) / maxL) * ih);
    const YR = (v: number) => padT + ih - (Math.min(v, maxR) / maxR) * ih;
    return { maxL, maxR, X, YL, YR };
  }, [p.series, p.refs, p.maxL, p.mirror, p.bytes, W, H, t0, span]);

  const paths = useMemo(
    () =>
      p.series.map((s) => {
        const Y = s.axis === "r" ? geo.YR : geo.YL;
        let line = "";
        let first = -1;
        let last = 0;
        s.values.forEach((v, i) => {
          if (v == null) return;
          const x = geo.X(p.times[i]);
          line += `${first < 0 ? "M" : "L"}${x.toFixed(1)} ${Y(v).toFixed(1)}`;
          if (first < 0) first = x;
          last = x;
        });
        const base = p.mirror ? geo.YL(0) : padT + ih;
        const area = s.area && line ? `${line}L${last.toFixed(1)} ${base.toFixed(1)}L${first.toFixed(1)} ${base.toFixed(1)}Z` : "";
        return { line, area, tone: s.tone };
      }),
    [geo, p.series, p.times],
  );

  const idx = p.hoverT != null && n && p.hoverT >= t0 - span * 0.02 && p.hoverT <= t1 + span * 0.02 ? nearest(p.times, p.hoverT) : null;
  const onMove = (e: PointerEvent) => {
    const svg = e.currentTarget as SVGSVGElement;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    if (!n) return;
    const t = t0 + Math.max(0, Math.min(1, (px - padL) / iw)) * span;
    p.onHover(p.times[nearest(p.times, t)]);
  };

  const ticks = p.mirror ? [geo.maxL, geo.maxL / 2, 0, -geo.maxL / 2, -geo.maxL] : [geo.maxL, geo.maxL / 2, 0];
  const nt = W < 420 ? 3 : 5;

  const latest = (s: Series) => {
    for (let i = s.values.length - 1; i >= 0; i--) if (s.values[i] != null) return s.values[i];
    return null;
  };

  return (
    <div class={`panel chart ${p.wide ? "wide" : ""}`}>
      <div class="chart-top">
        <h4>
          {p.title}
          {p.note && <small>{p.note}</small>}
        </h4>
        <div class="legend">
          {p.series.map((s) => {
            const v = idx != null ? s.values[idx] : latest(s);
            return (
              <span key={s.name} class={`lg t-${s.tone}`}>
                <i />
                {s.name} <b>{v == null ? (idx != null && p.loss ? "丢包" : "-") : s.fmt(v)}</b>
              </span>
            );
          })}
          {p.refs?.map((r) => (
            <span key={r.label} class="lg t-muted">
              <i class="dash" />
              {r.label}
            </span>
          ))}
        </div>
      </div>
      <div class="plot" ref={box}>
        {n === 0 ? (
          <div class="chart-empty" style={{ height: `${H}px` }}>
            暂无数据
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            height={H}
            role="img"
            aria-label={p.title}
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => p.onHover(null)}
          >
            {ticks.map((t) => {
              const y = geo.YL(t);
              return (
                <g key={t}>
                  <line class={t === 0 ? "axis0" : "grid"} x1={padL} x2={W - padR} y1={y} y2={y} />
                  <text x={padL - 6} y={y + 3.5} text-anchor="end">
                    {p.fmtL(t)}
                  </text>
                </g>
              );
            })}
            {hasR &&
              [geo.maxR, geo.maxR / 2, 0].map((t) => (
                <text key={`r${t}`} x={W - padR + 6} y={geo.YR(t) + 3.5}>
                  {(p.fmtR ?? String)(t)}
                </text>
              ))}
            {Array.from({ length: nt }, (_, k) => {
              const t = t0 + (k / (nt - 1)) * span;
              return (
                <text key={`x${k}`} x={geo.X(t)} y={H - 6} text-anchor={k === 0 ? "start" : k === nt - 1 ? "end" : "middle"}>
                  {p.tickFmt(t)}
                </text>
              );
            })}
            {p.refs?.map((r) => (
              <g key={r.label} class="t-muted">
                <line class="ln dash" x1={padL} x2={W - padR} y1={geo.YL(r.v)} y2={geo.YL(r.v)} />
                <text x={W - padR - 4} y={geo.YL(r.v) - 4} text-anchor="end">
                  {r.label}
                </text>
              </g>
            ))}
            {paths.map((pa, i) => (
              <g key={i} class={`t-${pa.tone}`}>
                {pa.area && <path class="ar" d={pa.area} />}
                <path class="ln" d={pa.line} />
              </g>
            ))}
            {p.loss &&
              p.series.map((s) =>
                s.values.map((v, i) =>
                  v == null ? <rect key={`${s.name}${i}`} class="loss" x={geo.X(p.times[i]) - 1.5} y={padT + ih - 6} width="3" height="6" rx="1" /> : null,
                ),
              )}
            {idx != null && (
              <g>
                <line class="cur" x1={geo.X(p.times[idx])} x2={geo.X(p.times[idx])} y1={padT} y2={padT + ih} />
                {p.series.map((s) => {
                  const v = s.values[idx];
                  if (v == null) return null;
                  return <circle key={s.name} class={`cdot t-${s.tone}`} r="3.5" cx={geo.X(p.times[idx])} cy={(s.axis === "r" ? geo.YR : geo.YL)(v)} />;
                })}
              </g>
            )}
            <rect class="hit" x={padL} y="0" width={iw} height={H} />
          </svg>
        )}
      </div>
      {p.children}
    </div>
  );
}
