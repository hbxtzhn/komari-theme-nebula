import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import type { DataSource } from "./api";
import { Icon } from "./components/Icon";
import { NodeCard } from "./components/NodeCard";
import { NodeDetail } from "./components/NodeDetail";
import { NodeTable } from "./components/NodeTable";
import { Overview } from "./components/Overview";
import { WorldMap } from "./components/WorldMap";
import { useDashboard } from "./store";
import { regionCode } from "./utils/geo";

type Appearance = "system" | "light" | "dark";
type StatusFilter = "all" | "online" | "offline";

const ACCENTS: Record<string, string> = {
  blue: "#3b6cf6",
  teal: "#0f9fb0",
  violet: "#7c5cf0",
  emerald: "#14a06f",
  amber: "#d98a0b",
  rose: "#e5487a",
};

function readLS(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeLS(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* 隐私模式等情况下忽略 */
  }
}

export function App({ src }: { src: DataSource }) {
  const { info, settings, nodes, loaded, error, live, online, conn, ping } = useDashboard(src);

  // 明暗模式：访客选择 > 主题设置默认值
  const [appearance, setAppearance] = useState<Appearance | null>(() => readLS("appearance") as Appearance | null);
  const mode = appearance ?? settings.default_appearance;
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = mode === "dark" || (mode === "system" && mq.matches);
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [mode]);
  const cycleAppearance = () => {
    const next: Appearance = mode === "system" ? "light" : mode === "light" ? "dark" : "system";
    setAppearance(next);
    writeLS("appearance", next);
  };

  useEffect(() => {
    const c = ACCENTS[settings.accent.toLowerCase()] ?? (/^#[0-9a-f]{3,8}$/i.test(settings.accent) ? settings.accent : ACCENTS.blue);
    document.documentElement.style.setProperty("--accent", c);
  }, [settings.accent]);

  const siteName = info.sitename || "Komari Monitor";
  useEffect(() => {
    if (info.sitename) document.title = info.sitename;
  }, [info.sitename]);

  // 筛选
  const [view, setView] = useState<"grid" | "list" | null>(() => readLS("nebula.view") as "grid" | "list" | null);
  const curView = view ?? settings.default_view;
  const [group, setGroup] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [region, setRegion] = useState("");
  const [q, setQ] = useState("");
  // 详情弹窗与地址栏 #node=<uuid> 同步，便于分享
  const readHash = () => new URLSearchParams(location.hash.slice(1)).get("node");
  const [openId, setOpenIdRaw] = useState<string | null>(readHash);
  const setOpenId = useCallback((id: string | null) => {
    setOpenIdRaw(id);
    const url = id ? `#node=${encodeURIComponent(id)}` : location.pathname + location.search;
    history.replaceState(null, "", url);
  }, []);
  useEffect(() => {
    const onHash = () => setOpenIdRaw(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of nodes) if (n.group) m.set(n.group, (m.get(n.group) ?? 0) + 1);
    return [...m.entries()];
  }, [nodes]);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return nodes.filter((n) => {
      if (group && n.group !== group) return false;
      if (status === "online" && !online.has(n.uuid)) return false;
      if (status === "offline" && online.has(n.uuid)) return false;
      if (region && regionCode(n.region) !== region) return false;
      if (kw && !`${n.name} ${n.tags ?? ""} ${n.group ?? ""} ${n.os ?? ""}`.toLowerCase().includes(kw)) return false;
      return true;
    });
  }, [nodes, group, status, region, q, online]);

  const onlineCount = nodes.filter((n) => online.has(n.uuid)).length;
  const openNode = openId ? nodes.find((n) => n.uuid === openId) : undefined;
  const close = useCallback(() => setOpenId(null), [setOpenId]);

  const showTop = settings.show_overview || settings.show_map;

  return (
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          <span class="logo" aria-hidden="true">
            {siteName.trim().charAt(0).toUpperCase()}
          </span>
          <div>
            <h1>{siteName}</h1>
            {(settings.subtitle || info.description) && <p>{settings.subtitle || (info.description as string)}</p>}
          </div>
        </div>
        <div class="top-actions">
          <span class={`conn conn-${conn}`} title={conn === "live" ? "实时连接正常" : conn === "connecting" ? "连接中" : "连接断开，正在重试"}>
            <i />
            {conn === "live" ? "实时" : conn === "connecting" ? "连接中" : "重连中"}
          </span>
          <button class="icon-btn" onClick={cycleAppearance} title={`外观：${mode === "system" ? "跟随系统" : mode === "light" ? "浅色" : "深色"}`}>
            <Icon name={mode === "system" ? "monitor" : mode === "light" ? "sun" : "moon"} size={18} />
          </button>
          <a class="icon-btn" href="/admin" title="管理后台">
            <Icon name="settings" size={18} />
          </a>
        </div>
      </header>

      {error && !nodes.length && <div class="notice c-danger">无法获取节点数据：{error}</div>}

      {showTop && (
        <section class={`top ${settings.show_overview && settings.show_map ? "" : "single"}`}>
          {settings.show_overview && <Overview nodes={nodes} live={live} online={online} settings={settings} />}
          {settings.show_map && <WorldMap nodes={nodes} live={live} online={online} region={region} onRegion={setRegion} />}
        </section>
      )}

      <nav class="toolbar">
        <div class="filters">
          <button class={`chip ${group === "" ? "chip-active" : ""}`} onClick={() => setGroup("")}>
            全部 <span>{nodes.length}</span>
          </button>
          {groups.map(([g, c]) => (
            <button key={g} class={`chip ${group === g ? "chip-active" : ""}`} onClick={() => setGroup(group === g ? "" : g)}>
              {g} <span>{c}</span>
            </button>
          ))}
        </div>
        <div class="tools">
          <div class="seg">
            <button class={status === "all" ? "active" : ""} onClick={() => setStatus("all")}>
              全部
            </button>
            <button class={status === "online" ? "active" : ""} onClick={() => setStatus("online")}>
              在线 {onlineCount}
            </button>
            <button class={status === "offline" ? "active" : ""} onClick={() => setStatus("offline")}>
              离线 {nodes.length - onlineCount}
            </button>
          </div>
          <label class="search">
            <Icon name="search" size={15} />
            <input value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder="搜索节点 / 标签" />
          </label>
          <div class="seg">
            <button
              class={curView === "grid" ? "active" : ""}
              title="卡片"
              onClick={() => {
                setView("grid");
                writeLS("nebula.view", "grid");
              }}
            >
              <Icon name="grid" size={15} />
            </button>
            <button
              class={curView === "list" ? "active" : ""}
              title="列表"
              onClick={() => {
                setView("list");
                writeLS("nebula.view", "list");
              }}
            >
              <Icon name="list" size={15} />
            </button>
          </div>
        </div>
      </nav>

      {!loaded ? (
        <div class="grid">
          {Array.from({ length: 4 }, (_, i) => (
            <div class="card skeleton" key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div class="empty">没有匹配的节点</div>
      ) : curView === "grid" ? (
        <div class="grid">
          {filtered.map((n) => (
            <NodeCard
              key={n.uuid}
              node={n}
              status={live.data[n.uuid]}
              online={online.has(n.uuid)}
              ping={ping[n.uuid]}
              settings={settings}
              onOpen={setOpenId}
            />
          ))}
        </div>
      ) : (
        <NodeTable nodes={filtered} live={live} online={online} ping={ping} settings={settings} onOpen={setOpenId} />
      )}

      <footer class="footer">
        {settings.footer_html && <div class="footer-extra" dangerouslySetInnerHTML={{ __html: settings.footer_html }} />}
        <p>
          Powered by{" "}
          <a href="https://github.com/komari-monitor/komari" target="_blank" rel="noopener">
            Komari Monitor
          </a>
          . · Theme Nebula
        </p>
      </footer>

      {openNode && (
        <NodeDetail src={src} node={openNode} status={live.data[openNode.uuid]} online={online.has(openNode.uuid)} settings={settings} onClose={close} />
      )}
    </div>
  );
}
