import { useMemo, useRef, useState } from "preact/hooks";

export interface Series {
  label: string;
  tone: "accent" | "ok" | "info" | "warn" | "danger" | "violet";
  values: Array<number | null>;
}

interface Props {
  title: string;
  times: number[];
  series: Series[];
  format: (v: number) => string;
  max?: number;
  height?: number;
}

const VW = 600;

/** 轻量 SVG 折线图：自适应宽度，悬停显示数值 */
export function Chart({ title, times, series, format, max, height = 130 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState<number | null>(null);
  const n = times.length;

  const top = useMemo(() => {
    if (max != null) return max;
    let m = 0;
    for (const s of series) for (const v of s.values) if (v != null && v > m) m = v;
    return m > 0 ? m * 1.15 : 1;
  }, [series, max]);

  const paths = useMemo(
    () =>
      series.map((s) => {
        // 空桶直接跨过（采样间隔大于桶宽时很常见），保持曲线连续
        let line = "";
        let firstX = -1;
        let lastX = 0;
        s.values.forEach((v, i) => {
          if (v == null) return;
          const x = n > 1 ? (i / (n - 1)) * VW : VW / 2;
          const y = height - (Math.min(v, top) / top) * (height - 4) - 2;
          line += `${firstX < 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
          if (firstX < 0) firstX = x;
          lastX = x;
        });
        const area = series.length === 1 && line ? `${line}L${lastX.toFixed(1)} ${height}L${firstX.toFixed(1)} ${height}Z` : "";
        return { line, area, tone: s.tone };
      }),
    [series, top, n, height],
  );

  const onMove = (e: MouseEvent) => {
    const el = ref.current;
    if (!el || n < 2) return;
    const r = el.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
    setIdx(Math.max(0, Math.min(n - 1, i)));
  };

  const latest = (s: Series) => {
    for (let i = s.values.length - 1; i >= 0; i--) if (s.values[i] != null) return s.values[i]!;
    return null;
  };

  const shown = idx ?? n - 1;

  return (
    <div class="chart">
      <div class="chart-head">
        <span class="chart-title">{title}</span>
        <span class="chart-legend">
          {series.map((s) => {
            const v = idx != null ? s.values[shown] : latest(s);
            return (
              <span key={s.label} class={`lg t-${s.tone}`}>
                <i />
                {series.length > 1 && s.label} <b>{v != null ? format(v) : "-"}</b>
              </span>
            );
          })}
        </span>
      </div>
      <div class="chart-body" ref={ref} onMouseMove={onMove} onMouseLeave={() => setIdx(null)} style={{ height: `${height}px` }}>
        {n === 0 ? (
          <div class="chart-empty">暂无数据</div>
        ) : (
          <svg viewBox={`0 0 ${VW} ${height}`} preserveAspectRatio="none">
            <line class="grid" x1="0" x2={VW} y1={height / 2} y2={height / 2} />
            {paths.map((p, i) => (
              <g key={i} class={`t-${p.tone}`}>
                {p.area && <path class="area" d={p.area} />}
                <path class="line" d={p.line} />
              </g>
            ))}
          </svg>
        )}
        {idx != null && n > 1 && <div class="chart-cursor" style={{ left: `${(idx / (n - 1)) * 100}%` }} />}
        <span class="chart-max">{format(top)}</span>
      </div>
      <div class="chart-foot">
        <span>{n ? new Date(times[0]).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
        {idx != null && <span class="chart-at">{new Date(times[shown]).toLocaleString("zh-CN", { hour12: false })}</span>}
        <span>{n ? new Date(times[n - 1]).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
      </div>
    </div>
  );
}
