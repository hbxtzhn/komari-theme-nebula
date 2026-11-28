import { useCallback, useState } from "preact/hooks";

const KEY = "nebula.fav";

function read(): string[] {
  try {
    return (localStorage.getItem(KEY) || "").split(",").filter(Boolean);
  } catch {
    return [];
  }
}

/** 访客自己的收藏，只保存在本机浏览器 */
export function useFavorites() {
  const [list, setList] = useState<string[]>(read);
  const toggle = useCallback((id: string) => {
    setList((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(KEY, next.join(","));
      } catch {
        /* 存储不可用时只在内存里生效 */
      }
      return next;
    });
  }, []);
  return { favorites: list, isFav: (id: string) => list.includes(id), toggleFav: toggle };
}
