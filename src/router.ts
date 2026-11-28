import { useCallback, useEffect, useState } from "preact/hooks";

/**
 * 详情页使用真实路径 /instance/<uuid>：Komari 对找不到的路径返回 index.html（SPA 回退），
 * 所以刷新和直接分享都可用。兼容旧的 #node=<uuid> 链接。
 */
const PREFIX = "/instance/";

function parse(): string | null {
  const p = location.pathname;
  const i = p.indexOf(PREFIX);
  if (i >= 0) {
    const id = decodeURIComponent(p.slice(i + PREFIX.length).replace(/\/+$/, ""));
    if (id) return id;
  }
  const legacy = new URLSearchParams(location.hash.slice(1)).get("node");
  return legacy || null;
}

function homePath(): string {
  const p = location.pathname;
  const i = p.indexOf(PREFIX);
  return i >= 0 ? p.slice(0, i + 1) : p;
}

// 从首页点开详情时为 true：关闭详情直接 history.back()，浏览器后退不会再弹回详情
let openedFromHome = false;

export function useRoute() {
  const [uuid, setUuid] = useState<string | null>(parse);

  useEffect(() => {
    // 旧链接 #node=xxx 转成新路径
    if (location.hash.includes("node=") && uuid) {
      history.replaceState(null, "", homePath().replace(/\/?$/, "/") + "instance/" + encodeURIComponent(uuid));
    }
    const onPop = () => {
      openedFromHome = false;
      setUuid(parse());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((id: string | null, replace = false) => {
    if (!id && openedFromHome) {
      openedFromHome = false;
      history.back();
      return;
    }
    if (id && !replace && !parse()) openedFromHome = true;
    const base = homePath().replace(/\/?$/, "/");
    const url = (id ? `${base}instance/${encodeURIComponent(id)}` : base) + location.search;
    if (url !== location.pathname + location.search) (replace ? history.replaceState : history.pushState).call(history, null, "", url);
    setUuid(id);
    if (!replace) window.scrollTo({ top: 0 });
  }, []);

  return { uuid, navigate };
}
