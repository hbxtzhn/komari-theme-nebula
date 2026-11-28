/** 本地开发用演示数据（未配置 VITE_API_TARGET 时启用） */
import type { DataSource } from "./api";
import type { LiveStatus, LoadRecord, NodeInfo, PingRecord } from "./types";

const GB = 1024 ** 3;
const TB = 1024 ** 4;
const day = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

const NODES: NodeInfo[] = [
  { uuid: "hk-01", name: "香港 Edge 01", region: "🇭🇰", price: 128, billing_cycle: 30, currency: "¥", expired_at: day(46), group: "生产", tags: "主力;线路:BGP;用途:网站", mem_total: 8 * GB, disk_total: 160 * GB, traffic_limit: 2 * TB, traffic_limit_type: "sum", os: "Debian 12", cpu_name: "AMD EPYC 7763", cpu_cores: 4, virtualization: "kvm", arch: "x86_64" },
  { uuid: "tyo-core", name: "东京 Core", region: "🇯🇵", price: 9.9, billing_cycle: 30, currency: "$", expired_at: day(46), group: "生产", tags: "主力;线路:BGP", mem_total: 16 * GB, disk_total: 224 * GB, traffic_limit: 2 * TB, traffic_limit_type: "sum", os: "Ubuntu 24.04", cpu_name: "Intel Xeon Platinum 8358", cpu_cores: 8, virtualization: "kvm", arch: "x86_64" },
  { uuid: "sg-data", name: "新加坡 Data", region: "🇸🇬", price: 88, billing_cycle: 30, currency: "¥", expired_at: day(5), group: "生产", tags: "存储;用途:备份", mem_total: 24 * GB, disk_total: 288 * GB, traffic_limit: 2 * TB, traffic_limit_type: "max", os: "Debian 12", cpu_name: "AMD EPYC 9654", cpu_cores: 8, virtualization: "kvm", arch: "x86_64" },
  { uuid: "lax-west", name: "洛杉矶 West", region: "🇺🇸", price: 24, billing_cycle: 30, currency: "$", expired_at: day(46), group: "生产", tags: "线路:CN2 GIA;用途:代理", mem_total: 8 * GB, disk_total: 352 * GB, traffic_limit: 2 * TB, traffic_limit_type: "sum", os: "AlmaLinux 9", cpu_name: "AMD Ryzen 9 7950X", cpu_cores: 4, virtualization: "kvm", arch: "x86_64" },
  { uuid: "fra-lab", name: "法兰克福 Lab", region: "🇩🇪", price: -1, billing_cycle: 0, currency: "€", expired_at: null, group: "实验", tags: "实验", mem_total: 16 * GB, disk_total: 128 * GB, traffic_limit: 0, os: "Debian 12", cpu_name: "Ampere Altra", cpu_cores: 4, virtualization: "kvm", arch: "aarch64" },
  { uuid: "tpe-home", name: "台北 HomeLab", region: "🇹🇼", price: 0, group: "家宽", tags: "家宽;NAS", mem_total: 24 * GB, disk_total: 4 * TB, traffic_limit: 0, os: "Proxmox VE 8", cpu_name: "Intel N100", cpu_cores: 4, virtualization: "lxc", arch: "x86_64" },
  { uuid: "lon-archive", name: "伦敦 Archive", region: "🇬🇧", price: 18, billing_cycle: 365, currency: "€", expired_at: day(210), group: "实验", tags: "冷备份", mem_total: 8 * GB, disk_total: 1 * TB, traffic_limit: 1 * TB, traffic_limit_type: "sum", os: "Debian 11", cpu_name: "Intel Xeon E5-2680 v4", cpu_cores: 2, virtualization: "kvm", arch: "x86_64" },
  { uuid: "yyz-standby", name: "多伦多 Standby", region: "🇨🇦", price: 5, billing_cycle: 30, currency: "$", expired_at: day(-3), group: "实验", tags: "备用", mem_total: 4 * GB, disk_total: 80 * GB, traffic_limit: 1 * TB, traffic_limit_type: "sum", os: "Ubuntu 22.04", cpu_name: "Intel Xeon Gold 6148", cpu_cores: 2, virtualization: "kvm", arch: "x86_64" },
  { uuid: "ams-relay", name: "阿姆斯特丹 Relay", region: "🇳🇱", price: 36, billing_cycle: 90, currency: "€", expired_at: day(70), group: "生产", tags: "中转;线路:BGP", mem_total: 2 * GB, disk_total: 40 * GB, traffic_limit: 4 * TB, traffic_limit_type: "max", os: "Debian 12", cpu_name: "AMD EPYC 7B13", cpu_cores: 2, virtualization: "kvm", arch: "x86_64" },
];

const OFFLINE = new Set(["yyz-standby"]);

type Sim = { cpu: number; ram: number; disk: number; up: number; down: number; totalUp: number; totalDown: number; uptime: number; base: number };
const sims: Record<string, Sim> = {};
NODES.forEach((n, i) => {
  sims[n.uuid] = {
    cpu: 15 + ((i * 17) % 50),
    ram: 0.3 + ((i * 7) % 5) / 10,
    disk: 0.2 + ((i * 3) % 6) / 10,
    up: 1e6 + i * 3e5,
    down: 5e6 + i * 8e5,
    totalUp: (180 + i * 40) * GB,
    totalDown: (600 + i * 120) * GB,
    uptime: (110 + ((i * 13) % 80)) * 86400,
    base: [38, 52, 46, 160, 210, 22, 230, 190, 220][i] ?? 80,
  };
});

const jitter = (v: number, amt: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v + (Math.random() - 0.5) * amt));

function tick(): Record<string, LiveStatus> {
  const out: Record<string, LiveStatus> = {};
  for (const n of NODES) {
    if (OFFLINE.has(n.uuid)) continue;
    const s = sims[n.uuid];
    s.cpu = jitter(s.cpu, 8, 1, 99);
    s.ram = jitter(s.ram, 0.02, 0.05, 0.97);
    s.up = jitter(s.up, 6e5, 2e4, 2e7);
    s.down = jitter(s.down, 2e6, 5e4, 6e7);
    s.totalUp += s.up * 2;
    s.totalDown += s.down * 2;
    s.uptime += 2;
    out[n.uuid] = {
      cpu: { usage: s.cpu },
      ram: { total: n.mem_total, used: n.mem_total! * s.ram },
      swap: { total: 2 * GB, used: 0.1 * GB },
      load: { load1: s.cpu / 50, load5: s.cpu / 60, load15: s.cpu / 70 },
      disk: { total: n.disk_total, used: n.disk_total! * s.disk },
      network: { up: s.up, down: s.down, totalUp: s.totalUp, totalDown: s.totalDown },
      connections: { tcp: 120 + Math.round(Math.random() * 40), udp: 12 },
      uptime: s.uptime,
      process: 140 + Math.round(Math.random() * 10),
      updated_at: new Date().toISOString(),
    };
  }
  return out;
}

const TASKS = [
  { id: 1, name: "上海电信", interval: 60 },
  { id: 2, name: "广州联通", interval: 60 },
  { id: 3, name: "北京移动", interval: 60 },
];

function mockPing(uuid: string, t0: number, t1: number) {
  const s = sims[uuid];
  const records: PingRecord[] = [];
  if (OFFLINE.has(uuid) || !s) return { records, tasks: [] as typeof TASKS };
  const n = Math.min(360, Math.max(30, Math.round((t1 - t0) / 60000)));
  TASKS.forEach((task, k) => {
    const base = s.base * (1 + k * 0.18);
    let v = base;
    for (let i = 0; i <= n; i++) {
      v = Math.max(base * 0.8, v + (base - v) * 0.2 + (Math.random() - 0.5) * base * 0.1);
      const spike = Math.random() < 0.03 ? base * (0.5 + Math.random()) : 0;
      const lost = Math.random() < 0.02;
      records.push({ task_id: task.id, time: new Date(t0 + ((t1 - t0) * i) / n).toISOString(), value: lost ? -1 : Math.round(v + spike) });
    }
  });
  return { records, tasks: TASKS };
}

function mockLoad(uuid: string, t0: number, t1: number, points = 0): LoadRecord[] {
  const n = NODES.find((x) => x.uuid === uuid);
  const s = sims[uuid];
  if (!n || !s || OFFLINE.has(uuid)) return [];
  const pts = points || Math.min(360, Math.max(60, Math.round((t1 - t0) / 60000)));
  const out: LoadRecord[] = [];
  let cpu = s.cpu;
  let ram = s.ram;
  let up = s.up;
  let down = s.down;
  let tcp = 130;
  let proc = 145;
  for (let i = 0; i <= pts; i++) {
    cpu = jitter(cpu + (s.cpu - cpu) * 0.1, 10, 1, 99);
    ram = jitter(ram + (s.ram - ram) * 0.1, 0.02, 0.05, 0.97);
    up = jitter(up, 8e5, 1e4, 2e7);
    down = jitter(down, 3e6, 1e4, 6e7);
    tcp = Math.max(10, Math.round(jitter(tcp + (130 - tcp) * 0.1, 12, 10, 500)));
    proc = Math.max(50, Math.round(jitter(proc + (145 - proc) * 0.2, 4, 50, 400)));
    out.push({
      time: new Date(t0 + ((t1 - t0) * i) / pts).toISOString(),
      cpu,
      load: (cpu / 100) * (n.cpu_cores ?? 2) * 0.85,
      ram: n.mem_total! * ram,
      ram_total: n.mem_total,
      swap: 0.1 * GB + Math.random() * 0.02 * GB,
      swap_total: 2 * GB,
      disk: n.disk_total! * s.disk * (0.995 + (0.005 * i) / pts),
      disk_total: n.disk_total,
      net_in: down,
      net_out: up,
      connections: tcp,
      connections_udp: 12 + Math.round(Math.random() * 4),
      process: proc,
    });
  }
  return out;
}

export const mockSource: DataSource = {
  getPublic: async () => ({
    sitename: "Nebula Infrastructure",
    description: "演示数据",
    theme: "nebula",
    theme_settings: { pinned_nodes: ["hk-01"] },
  }),
  getNodes: async () => NODES,
  subscribeLive(onData, onState) {
    onState("live");
    const emit = () => onData({ online: NODES.filter((n) => !OFFLINE.has(n.uuid)).map((n) => n.uuid), data: tick() });
    emit();
    const t = window.setInterval(emit, 2000);
    return () => window.clearInterval(t);
  },
  async getPing(uuid, hours) {
    return mockPing(uuid, Date.now() - hours * 3600000, Date.now());
  },
  async getLoad(uuid, hours) {
    return mockLoad(uuid, Date.now() - hours * 3600000, Date.now());
  },
  async getRecent(uuid) {
    if (OFFLINE.has(uuid)) return [];
    const now = Date.now();
    return mockLoad(uuid, now - 60000, now, 30).map((r) => ({
      time: r.time,
      updated_at: r.time,
      cpu: { usage: r.cpu },
      ram: { used: r.ram, total: r.ram_total },
      swap: { used: r.swap, total: r.swap_total },
      load: { load1: r.load },
      disk: { used: r.disk, total: r.disk_total },
      network: { up: r.net_out, down: r.net_in },
      connections: { tcp: r.connections, udp: r.connections_udp },
      process: r.process,
    }));
  },
  async getRange(uuid, start, end) {
    const p = mockPing(uuid, start.getTime(), end.getTime());
    return { load: mockLoad(uuid, start.getTime(), end.getTime()), ping: p.records, tasks: p.tasks };
  },
};
