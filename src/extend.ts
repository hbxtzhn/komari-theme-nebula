/**
 * 对外扩展接口：管理员可在 Komari 后台「自定义头部 / 自定义 Body」里监听这些事件，
 * 或读取 window.Nebula。详见 README「扩展接口」。
 */
import type { LiveSnapshot, NodeInfo, ThemeSettings } from "./types";

export const THEME_VERSION = "0.3.1";

interface NebulaApi {
  version: string;
  nodes: NodeInfo[];
  settings: ThemeSettings | null;
  live: LiveSnapshot;
}

declare global {
  interface Window {
    Nebula?: NebulaApi;
  }
}

const api: NebulaApi = { version: THEME_VERSION, nodes: [], settings: null, live: { online: [], data: {} } };
window.Nebula = api;

let readySent = false;

function emit(name: string, detail: unknown) {
  try {
    window.dispatchEvent(new CustomEvent(`nebula:${name}`, { detail }));
  } catch {
    /* 外部监听器报错不影响主题 */
  }
}

export function publishNodes(nodes: NodeInfo[], settings: ThemeSettings) {
  api.nodes = nodes;
  api.settings = settings;
  if (!readySent && nodes.length) {
    readySent = true;
    emit("ready", { nodes, settings, version: THEME_VERSION });
  }
}

export function publishLive(live: LiveSnapshot, nodes: NodeInfo[]) {
  api.live = live;
  if (!nodes.length) return;
  const on = new Set(live.online);
  emit("status", {
    online: nodes.filter((n) => on.has(n.uuid)).map((n) => n.uuid),
    offline: nodes.filter((n) => !on.has(n.uuid)).map((n) => n.uuid),
    data: live.data,
  });
}

export function publishNodeOpen(uuid: string | null) {
  emit(uuid ? "node-open" : "node-close", { uuid });
}
