import type { PingRecord, PingSummary } from "../types";

/**
 * 把一段时间内的 ping 记录汇总成卡片需要的：最近延迟、平均、丢包率、分桶条。
 * Komari 中丢包记录的 value 为负数（-1）。
 */
export function summarizePing(records: PingRecord[], taskFilter: number[], buckets = 24): PingSummary {
  const list = (taskFilter.length ? records.filter((r) => taskFilter.includes(r.task_id)) : records)
    .map((r) => ({ t: Date.parse(r.time), v: r.value }))
    .filter((r) => isFinite(r.t))
    .sort((a, b) => a.t - b.t);

  if (!list.length) return { latency: null, avg: null, loss: 0, bars: [], updatedAt: Date.now() };

  let lost = 0;
  let sum = 0;
  let ok = 0;
  let latency: number | null = null;
  for (const r of list) {
    if (r.v < 0) lost++;
    else {
      sum += r.v;
      ok++;
      latency = r.v;
    }
  }

  const t0 = list[0].t;
  const t1 = list[list.length - 1].t;
  const span = Math.max(1, t1 - t0);
  const acc = Array.from({ length: buckets }, () => ({ sum: 0, n: 0, lost: 0 }));
  for (const r of list) {
    const i = Math.min(buckets - 1, Math.floor(((r.t - t0) / span) * buckets));
    if (r.v < 0) acc[i].lost++;
    else {
      acc[i].sum += r.v;
      acc[i].n++;
    }
  }
  const bars = acc.map((b) => ({ v: b.n ? b.sum / b.n : null, lost: b.lost > 0 }));

  return {
    latency,
    avg: ok ? sum / ok : null,
    loss: (lost / list.length) * 100,
    bars,
    updatedAt: Date.now(),
  };
}
