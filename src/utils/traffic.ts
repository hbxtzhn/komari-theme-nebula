import type { LiveStatus, NodeInfo } from "../types";

/** 按 traffic_limit_type 计算已用流量（sum/max/min/up/down） */
export function trafficUsed(n: NodeInfo, s?: LiveStatus): number {
  const up = s?.network?.totalUp ?? 0;
  const down = s?.network?.totalDown ?? 0;
  switch ((n.traffic_limit_type || "sum").toLowerCase()) {
    case "max":
      return Math.max(up, down);
    case "min":
      return Math.min(up, down);
    case "up":
      return up;
    case "down":
      return down;
    default:
      return up + down;
  }
}

export function trafficLimited(n: NodeInfo): boolean {
  return (n.traffic_limit ?? 0) > 0;
}
