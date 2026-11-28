import { useEffect, useRef, useState } from "preact/hooks";
import type { DataSource } from "../../api";
import type { DetailRange, LiveStatus, LoadRecord, PingRecord, PingTask } from "../../types";

export const RANGE_HOURS: Record<Exclude<DetailRange, "custom" | "rt">, number> = { h4: 4, d1: 24, d7: 168 };

type Arr = Array<number | null>;

export interface HistoryData {
  times: number[];
  cpu: Arr;
  load: Arr;
  ram: Arr;
  swap: Arr;
  disk: Arr;
  up: Arr;
  down: Arr;
  tcp: Arr;
  udp: Arr;
  proc: Arr;
  temp: Arr;
  ramTotal: number;
  swapTotal: number;
  diskTotal: number;
  pingTimes: number[];
  pingTasks: PingTask[];
  ping: Arr[];
  pingRaw: PingRecord[];
  loading: boolean;
}

const EMPTY: HistoryData = {
  times: [], cpu: [], load: [], ram: [], swap: [], disk: [], up: [], down: [], tcp: [], udp: [], proc: [], temp: [],
  ramTotal: 0, swapTotal: 0, diskTotal: 0, pingTimes: [], pingTasks: [], ping: [], pingRaw: [], loading: true,
};

const BUCKETS = 180;
const RT_MAX = 90; // 实时模式保留约 3 分钟（2 秒一笔）
const RT_PING_HOURS = 1;

/** 按固定桶数取均值，保证曲线点数可控、不同来源对齐到相同横轴 */
function bucketTimes(t0: number, t1: number, n: number): number[] {
  const step = (t1 - t0) / n;
  return Array.from({ length: n }, (_, i) => t0 + step * (i + 0.5));
}

function bucketize<T>(items: T[], getT: (x: T) => number, getV: (x: T) => number | null | undefined, t0: number, t1: number, n: number): Arr {
  const sum = new Array<number>(n).fill(0);
  const cnt = new Array<number>(n).fill(0);
  const span = Math.max(1, t1 - t0);
  for (const it of items) {
    const v = getV(it);
    if (v == null || !isFinite(v)) continue;
    const t = getT(it);
    if (t < t0 || t > t1) continue;
    const i = Math.min(n - 1, Math.floor(((t - t0) / span) * n));
    sum[i] += v;
    cnt[i]++;
  }
  return sum.map((s, i) => (cnt[i] ? s / cnt[i] : null));
}

function lastOf(rec: LoadRecord[], key: keyof LoadRecord): number {
  for (let i = rec.length - 1; i >= 0; i--) {
    const v = rec[i][key];
    if (typeof v === "number" && v > 0) return v;
  }
  return 0;
}

function fromRecords(load: LoadRecord[], ping: PingRecord[], tasks: PingTask[], t0: number, t1: number): HistoryData {
  const T = (r: { time: string }) => Date.parse(r.time);
  const nLoad = Math.max(2, Math.min(BUCKETS, load.length || BUCKETS));
  const times = load.length ? bucketTimes(t0, t1, nLoad) : [];
  const b = (k: keyof LoadRecord) => (load.length ? bucketize(load, T, (r) => r[k] as number | undefined, t0, t1, nLoad) : []);
  const taskIds = [...new Set(ping.map((r) => r.task_id))].sort((a, c) => a - c);
  const nPing = Math.max(2, Math.min(BUCKETS, Math.ceil(ping.length / Math.max(1, taskIds.length)) || BUCKETS));
  const pingTimes = ping.length ? bucketTimes(t0, t1, nPing) : [];
  const pingSeries = taskIds.map((id) =>
    bucketize(ping.filter((r) => r.task_id === id), T, (r) => (r.value >= 0 ? r.value : undefined), t0, t1, nPing),
  );
  // 丢包：某个桶里只有丢包记录时保持 null，曲线上标红
  return {
    times,
    cpu: b("cpu"),
    load: b("load"),
    ram: b("ram"),
    swap: b("swap"),
    disk: b("disk"),
    up: b("net_out"),
    down: b("net_in"),
    tcp: b("connections"),
    udp: b("connections_udp"),
    proc: b("process"),
    temp: b("temp"),
    ramTotal: lastOf(load, "ram_total"),
    swapTotal: lastOf(load, "swap_total"),
    diskTotal: lastOf(load, "disk_total"),
    pingTimes,
    pingTasks: taskIds.map((id) => tasks.find((t) => t.id === id) ?? { id, name: `任务 ${id}` }),
    ping: pingSeries,
    pingRaw: ping,
    loading: false,
  };
}

interface Sample {
  t: number;
  s: LiveStatus;
}

function fromSamples(samples: Sample[], base: HistoryData): HistoryData {
  const g = <T,>(f: (s: LiveStatus) => T | undefined) => samples.map((x) => (f(x.s) as unknown as number) ?? null);
  return {
    ...base,
    times: samples.map((x) => x.t),
    cpu: g((s) => s.cpu?.usage),
    load: g((s) => s.load?.load1),
    ram: g((s) => s.ram?.used),
    swap: g((s) => s.swap?.used),
    disk: g((s) => s.disk?.used),
    up: g((s) => s.network?.up),
    down: g((s) => s.network?.down),
    tcp: g((s) => s.connections?.tcp),
    udp: g((s) => s.connections?.udp),
    proc: g((s) => s.process),
    temp: [],
    ramTotal: samples.at(-1)?.s.ram?.total ?? base.ramTotal,
    swapTotal: samples.at(-1)?.s.swap?.total ?? base.swapTotal,
    diskTotal: samples.at(-1)?.s.disk?.total ?? base.diskTotal,
    loading: false,
  };
}

export function useHistory(src: DataSource, uuid: string, range: DetailRange, custom: [Date, Date], live?: LiveStatus) {
  const [data, setData] = useState<HistoryData>(EMPTY);
  const samples = useRef<Sample[]>([]);
  const pingBase = useRef<HistoryData>(EMPTY);

  // 历史范围：一次性拉取
  useEffect(() => {
    let alive = true;
    setData({ ...EMPTY });
    samples.current = [];
    if (range === "rt") {
      const now = Date.now();
      Promise.all([
        src.getRecent(uuid).catch(() => []),
        src.getPing(uuid, RT_PING_HOURS).catch(() => ({ records: [], tasks: [] })),
      ]).then(([recent, ping]) => {
        if (!alive) return;
        pingBase.current = fromRecords([], ping.records, ping.tasks, now - RT_PING_HOURS * 3600_000, now);
        const seeded = recent
          .map((s) => ({ t: Date.parse(s.time ?? s.updated_at ?? ""), s }))
          .filter((x) => isFinite(x.t))
          .sort((a, b) => a.t - b.t)
          .slice(-RT_MAX);
        samples.current = [...seeded, ...samples.current].slice(-RT_MAX);
        setData(fromSamples(samples.current, pingBase.current));
      });
    } else {
      const [t0, t1] = range === "custom" ? [custom[0].getTime(), custom[1].getTime()] : [Date.now() - RANGE_HOURS[range] * 3600_000, Date.now()];
      const req =
        range === "custom"
          ? src.getRange(uuid, custom[0], custom[1])
          : Promise.all([
              src.getLoad(uuid, RANGE_HOURS[range]).catch(() => []),
              src.getPing(uuid, RANGE_HOURS[range]).catch(() => ({ records: [], tasks: [] })),
            ]).then(([load, p]) => ({ load, ping: p.records, tasks: p.tasks }));
      req
        .then((r) => alive && setData(fromRecords(r.load, r.ping, r.tasks, t0, t1)))
        .catch(() => alive && setData({ ...EMPTY, loading: false }));
    }
    return () => {
      alive = false;
    };
  }, [src, uuid, range, custom[0].getTime(), custom[1].getTime()]);

  // 实时范围：跟随 WebSocket 推送追加样本
  const stamp = live?.updated_at;
  useEffect(() => {
    if (range !== "rt" || !live) return;
    const t = Date.parse(stamp ?? "") || Date.now();
    const last = samples.current.at(-1);
    if (last && t <= last.t) return;
    samples.current = [...samples.current, { t, s: live }].slice(-RT_MAX);
    setData(fromSamples(samples.current, pingBase.current));
  }, [range, stamp, live]);

  return data;
}
