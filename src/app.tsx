import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { DataSource } from "./api";
import { DetailView } from "./components/detail/DetailView";
import { Icon } from "./components/Icon";
import { NodeCard } from "./components/NodeCard";
import { NodeTable } from "./components/NodeTable";
import { attentionList, HealthPanel } from "./components/Health";
import { KpiStrip } from "./components/Overview";
import { WorldMap } from "./components/WorldMap";
import { publishLive, publishNodeOpen, publishNodes } from "./extend";
import { useFavorites } from "./favorites";
import { useRoute } from "./router";
import { useDashboard } from "./store";
import { regionCode } from "./utils/geo";

type Appearance = "system" | "light" | "dark";
type StatusFilter = "all" | "online" | "offline" | "attention";

/** 分组标签按顺序轮换色相，让筛选栏不再一片灰 */
const GROUP_HUES = ["cyan", "violet", "pink", "mint", "amber", "blue"];

// glacier（默认）不写内联变量，交给样式表按明暗切换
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
  const { info, settings, nodes: rawNodes, loaded, error, live, online, conn, ping } = useDashboard(src);
  const { favorites, isFav, toggleFav } = useFavorites();
  const { uuid: openId, navigate } = useRoute();

  // 明暗模式：访客选择 > 主题设置默认值（与官方主题共用 localStorage.appearance）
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
    const key = settings.accent.toLowerCase();
    const c = ACCENTS[key] ?? (/^#[0-9a-f]{3,8}$/i.test(settings.accent) ? settings.accent : null);
    if (c) document.documentElement.style.setProperty("--accent", c);
    else document.documentElement.style.removeProperty("--accent");
  }, [settings.accent]);

  const siteName = info.sitename || "Komari Monitor";
  const latinName = !/[　-鿿]/.test(siteName);

  // 顶栏时钟
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const tz = -now.getTimezoneOffset() / 60;
  const clock = `${now.toLocaleTimeString("zh-CN", { hour12: false })} UTC${tz >= 0 ? "+" : ""}${tz}`;

  // 按 / 聚焦搜索
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 排序：置顶节点在前，离线节点（可选）在后，其余保持后台权重顺序
  const pinned = settings.pinned_nodes;
  const nodes = useMemo(() => {
    const rank = (id: string) => {
      const p = pinned.indexOf(id);
      return p >= 0 ? p : pinned.length;
    };
    return rawNodes
      .map((n, i) => ({ n, i }))
      .sort((a, b) => {
        const r = rank(a.n.uuid) - rank(b.n.uuid);
        if (r) return r;
        if (settings.offline_last) {
          const o = Number(!online.has(a.n.uuid)) - Number(!online.has(b.n.uuid));
          if (o) return o;
        }
        return a.i - b.i;
      })
      .map((x) => x.n);
    // online 每 2 秒刷新，只在在线集合变化时重排
  }, [rawNodes, pinned.join(","), settings.offline_last, [...online].sort().join(",")]);

  // 扩展接口
  useEffect(() => publishNodes(nodes, settings), [nodes, settings]);
  useEffect(() => publishLive(live, rawNodes), [live]);
  useEffect(() => publishNodeOpen(openId), [openId]);

  const openNode = openId ? nodes.find((n) => n.uuid === openId) : undefined;
  useEffect(() => {
    document.title = openNode ? `${openNode.name} · ${siteName}` : siteName;
  }, [openNode?.name, siteName]);

  // 筛选
  const [view, setView] = useState<"grid" | "list" | null>(() => readLS("nebula.view") as "grid" | "list" | null);
  const curView = view ?? settings.default_view;
  const [group, setGroup] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [region, setRegion] = useState("");
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of nodes) if (n.group) m.set(n.group, (m.get(n.group) ?? 0) + 1);
    return [...m.entries()];
  }, [nodes]);
  const favCount = nodes.filter((n) => favorites.includes(n.uuid)).length;
  const alerts = useMemo(() => attentionList(nodes, live, online, ping, settings), [nodes, live, online, ping, settings]);
  const alertIds = useMemo(() => new Set(alerts.map((a) => a.uuid)), [alerts]);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return nodes.filter((n) => {
      if (favOnly && !favorites.includes(n.uuid)) return false;
      if (group && n.group !== group) return false;
      if (status === "online" && !online.has(n.uuid)) return false;
      if (status === "offline" && online.has(n.uuid)) return false;
      if (status === "attention" && !alertIds.has(n.uuid)) return false;
      if (region && regionCode(n.region) !== region) return false;
      if (kw && !`${n.name} ${n.tags ?? ""} ${n.group ?? ""} ${n.os ?? ""}`.toLowerCase().includes(kw)) return false;
      return true;
    });
  }, [nodes, group, favOnly, favorites, status, region, q, online, alertIds]);

  const onlineCount = nodes.filter((n) => online.has(n.uuid)).length;
  const asPage = !!openNode && settings.detail_open === "page";

  const detail = openNode && (
    <DetailView
      src={src}
      nodes={nodes}
      node={openNode}
      status={live.data[openNode.uuid]}
      online={online.has(openNode.uuid)}
      settings={settings}
      isFav={isFav(openNode.uuid)}
      onToggleFav={() => toggleFav(openNode.uuid)}
      onNavigate={(id) => navigate(id, !!id && !!openId)}
      asModal={!asPage}
    />
  );

  // 弹窗模式下锁定背景滚动
  useEffect(() => {
    if (!openNode || asPage) return;
    document.body.classList.add("no-scroll");
    return () => document.body.classList.remove("no-scroll");
  }, [!!openNode, asPage]);

  return (
    <div class="shell">
      <header class="topbar" data-nebula="header">
        <a
          class="brand"
          href="./"
          onClick={(e) => {
            e.preventDefault();
            navigate(null);
          }}
        >
          {settings.logo_url && <img class="logo-img" src={settings.logo_url} alt="" />}
          <span class={`brand-name ${latinName ? "is-latin" : ""}`}>{siteName}</span>
          {(settings.subtitle || info.description) && <span class="brand-sub">/ {settings.subtitle || (info.description as string)}</span>}
        </a>
        <div class="top-actions mono">
          <span class="clock">{clock}</span>
          <span class={`conn conn-${conn}`} title={conn === "live" ? "实时连接正常" : conn === "connecting" ? "连接中" : "连接断开，正在重试"}>
            <i class="led" />
            {conn === "live" ? "LIVE" : conn === "connecting" ? "CONNECTING" : "RETRYING"}
          </span>
          <button class="icon-btn" onClick={cycleAppearance} title={`外观：${mode === "system" ? "跟随系统" : mode === "light" ? "浅色" : "深色"}`} aria-label="切换外观">
            <Icon name={mode === "system" ? "monitor" : mode === "light" ? "sun" : "moon"} size={16} />
          </button>
          <a class="icon-btn" href="/admin" title="管理后台" aria-label="管理后台">
            <Icon name="settings" size={16} />
          </a>
        </div>
      </header>

      {error && !nodes.length && <div class="notice c-danger">无法获取节点数据：{error}</div>}

      {asPage ? (
        detail
      ) : (
        <>
          {/* 没有需要关注的节点：右侧面板隐藏、地图铺满；没开地图时整块不显示 */}
          {(settings.show_map || alerts.length > 0) && (
          <section class={`panel hero ${settings.show_map ? "" : "no-map"}`}>
            {settings.show_map && (
              <WorldMap nodes={nodes} live={live} online={online} ping={ping} region={region} hubId={pinned[0]} allGood={alerts.length === 0} onRegion={setRegion} />
            )}
            {alerts.length > 0 && (
            <HealthPanel
              nodes={nodes}
              online={online}
              alerts={alerts}
              max={settings.show_map ? 4 : 6}
              showCount={!settings.show_map}
              onOpen={(id) => navigate(id)}
              onShowAll={() => {
                setStatus("attention");
                document.querySelector('[data-nebula="toolbar"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
            )}
          </section>
          )}
          {settings.show_overview && <KpiStrip nodes={nodes} live={live} online={online} settings={settings} />}

          <nav class="toolbar" data-nebula="toolbar">
            <div class="tabs" role="group" aria-label="分组">
              <button class={group === "" && !favOnly ? "active" : ""} onClick={() => (setGroup(""), setFavOnly(false))}>
                全部 <span class="mono">{nodes.length}</span>
              </button>
              {favCount > 0 && (
                <button class={`hue-amber ${favOnly ? "active" : ""}`} onClick={() => setFavOnly(!favOnly)}>
                  <Icon name="star" size={12} /> 收藏 <span class="mono">{favCount}</span>
                </button>
              )}
              {groups.map(([g, c], i) => (
                <button key={g} class={`hue-${GROUP_HUES[i % GROUP_HUES.length]} ${group === g ? "active" : ""}`} onClick={() => setGroup(group === g ? "" : g)}>
                  <i class="dot" />
                  {g} <span class="mono">{c}</span>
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
                {alertIds.size > 0 && (
                  <button class={`${status === "attention" ? "active" : ""} seg-warn`} onClick={() => setStatus("attention")}>
                    需关注 {alertIds.size}
                  </button>
                )}
              </div>
              <label class="search">
                <Icon name="search" size={15} />
                <input ref={searchRef} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder="搜索节点 / 标签" aria-label="搜索节点" />
                <kbd class="mono">/</kbd>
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

          <div data-nebula="nodes">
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
                    pinned={pinned.includes(n.uuid)}
                    fav={isFav(n.uuid)}
                    onOpen={(id) => navigate(id)}
                  />
                ))}
              </div>
            ) : (
              <NodeTable nodes={filtered} live={live} online={online} ping={ping} settings={settings} onOpen={(id) => navigate(id)} />
            )}
          </div>
        </>
      )}

      <footer class="footer" data-nebula="footer">
        {settings.footer_html && <div class="footer-extra" dangerouslySetInnerHTML={{ __html: settings.footer_html }} />}
        <p>
          Powered by{" "}
          <a href="https://github.com/komari-monitor/komari" target="_blank" rel="noopener">
            Komari Monitor
          </a>
          . · Theme Nebula
        </p>
      </footer>

      {openNode && !asPage && (
        <div class="modal-mask" onClick={() => navigate(null)}>
          <div class="modal" role="dialog" aria-modal="true" aria-label={openNode.name} onClick={(e) => e.stopPropagation()}>
            {detail}
          </div>
        </div>
      )}
    </div>
  );
}
