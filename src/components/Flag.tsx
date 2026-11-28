import { useState } from "preact/hooks";
import { flagUrl, regionCode, regionEmoji, regionName } from "../utils/geo";

export function Flag({ region, source }: { region?: string; source: "cdn" | "emoji" }) {
  const code = regionCode(region);
  const [broken, setBroken] = useState(false);
  if (!code) return null;
  const title = regionName(region);
  if (source === "cdn" && !broken && code !== "UN") {
    return <img class="flag" src={flagUrl(code)} alt={code} title={title} onError={() => setBroken(true)} />;
  }
  return (
    <span class="flag flag-emoji" title={title}>
      {regionEmoji(code)}
    </span>
  );
}
