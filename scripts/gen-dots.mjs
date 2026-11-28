// 由 world-atlas 陆地轮廓生成点阵地图数据 -> src/map/landDots.ts
// 用法：node scripts/gen-dots.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/land-110m.json"), "utf8"));
const land = feature(topo, topo.objects.land);

// 与运行时投影保持一致（src/map/projection.ts）
const LAT_TOP = 78;
const LAT_BOTTOM = -56;
const STEP = 2; // 度

const rows = [];
let count = 0;
for (let lat = LAT_TOP - STEP / 2; lat > LAT_BOTTOM; lat -= STEP) {
  let row = "";
  for (let lon = -180 + STEP / 2; lon < 180; lon += STEP) {
    const hit = geoContains(land, [lon, lat]);
    row += hit ? "1" : "0";
    if (hit) count++;
  }
  rows.push(row);
}

// 每行用 run-length 压缩：交替的 0/1 段长度，以 0 段开始
const encoded = rows.map((r) => {
  const runs = [];
  let cur = "0";
  let n = 0;
  for (const ch of r) {
    if (ch === cur) n++;
    else {
      runs.push(n);
      cur = ch;
      n = 1;
    }
  }
  runs.push(n);
  return runs.map((x) => x.toString(36)).join(".");
});

mkdirSync(new URL("../src/map/", import.meta.url), { recursive: true });
const out = `// 自动生成：node scripts/gen-dots.mjs —— 请勿手改
export const DOT_STEP = ${STEP};
export const DOT_LAT_TOP = ${LAT_TOP};
export const DOT_LAT_BOTTOM = ${LAT_BOTTOM};
export const DOT_ROWS: string[] = ${JSON.stringify(encoded)};
`;
writeFileSync(new URL("../src/map/landDots.ts", import.meta.url), out);
console.log(`rows=${rows.length} cols=${rows[0].length} land dots=${count}`);
