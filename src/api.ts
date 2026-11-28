import type { LiveSnapshot, LoadRecord, NodeInfo, PingRecord, PingTask, PublicInfo } from "./types";

export type ConnState = "connecting" | "live" | "offline";

export interface DataSource {
  getPublic(): Promise<PublicInfo>;
  getNodes(): Promise<NodeInfo[]>;
  /** 订阅实时数据，返回取消函数 */
  subscribeLive(onData: (s: LiveSnapshot) => void, onState: (s: ConnState) => void): () => void;
  getPing(uuid: string, hours: number): Promise<{ records: PingRecord[]; tasks: PingTask[] }>;
  getLoad(uuid: string, hours: number): Promise<LoadRecord[]>;
}

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  const body = await res.json();
  if (body && typeof body === "object" && "status" in body) {
    if (body.status !== "success") throw new Error(body.message || `${path} failed`);
    return body.data as T;
  }
  return body as T;
}

const LIVE_INTERVAL = 2000;

export const httpSource: DataSource = {
  getPublic: () => getJSON<PublicInfo>("/api/public"),
  getNodes: async () => {
    const d = await getJSON<NodeInfo[] | Record<string, NodeInfo>>("/api/nodes");
    return Array.isArray(d) ? d : Object.values(d ?? {});
  },

  subscribeLive(onData, onState) {
    let ws: WebSocket | null = null;
    let timer: number | undefined;
    let retry: number | undefined;
    let closed = false;
    let attempt = 0;

    const connect = () => {
      onState("connecting");
      const url = `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/clients`;
      try {
        ws = new WebSocket(url);
      } catch {
        schedule();
        return;
      }
      ws.onopen = () => {
        attempt = 0;
        onState("live");
        ws?.send("get");
        timer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) ws.send("get");
        }, LIVE_INTERVAL);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          const d = msg?.data ?? msg;
          if (d && typeof d === "object" && "data" in d) {
            onData({ online: Array.isArray(d.online) ? d.online : [], data: d.data ?? {} });
          }
        } catch {
          /* 忽略非 JSON 消息 */
        }
      };
      ws.onclose = () => {
        window.clearInterval(timer);
        if (!closed) schedule();
      };
      ws.onerror = () => ws?.close();
    };

    const schedule = () => {
      onState("offline");
      attempt++;
      retry = window.setTimeout(connect, Math.min(15000, 1000 * 2 ** Math.min(attempt, 4)));
    };

    connect();
    return () => {
      closed = true;
      window.clearInterval(timer);
      window.clearTimeout(retry);
      ws?.close();
    };
  },

  async getPing(uuid, hours) {
    const d = await getJSON<{ records?: PingRecord[]; tasks?: PingTask[] }>(
      `/api/records/ping?uuid=${encodeURIComponent(uuid)}&hours=${hours}`,
    );
    return { records: d?.records ?? [], tasks: d?.tasks ?? [] };
  },

  async getLoad(uuid, hours) {
    const d = await getJSON<{ records?: LoadRecord[] } | LoadRecord[]>(
      `/api/records/load?uuid=${encodeURIComponent(uuid)}&load_type=all&hours=${hours}`,
    );
    const rec = Array.isArray(d) ? d : d?.records ?? [];
    return rec;
  },
};
