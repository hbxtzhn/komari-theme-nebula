# Nebula — Komari 主题

“石墨控制台”风格的 Komari 主题：深色为主的控制台界面、冰川蓝配色、全球节点地图、需要关注的节点一目了然。Preact + Vite，手写 CSS，打包后 JS 约 34 KB（gzip），Geist / Geist Mono 字体随主题打包（仅拉丁字母与数字）。

![preview](preview.png)

## 功能

**外观**

- 默认深色“冰川蓝”：冷调深蓝黑底、电光蓝强调色，状态灯带光晕；浅色模式是同一套色相的明亮版本
- 指标条每格一个色相（网速青、流量蓝、支出琥珀、内存紫、硬盘粉），分组标签按顺序带颜色点
- 数字、时间、代码统一用等宽字体；资源占用用 20 格 LED 刻度条

**首页**

- **地图 + 需要关注**：首屏左侧是全球节点地图，标记旁显示城市代码和延迟（如 `HKG 52ms`），左下角是在线数；右侧列出离线、快到期、用量或丢包超阈值的节点（同一节点的多条原因合并成一行），底部是全部节点的状态格；没有需要关注的节点时右侧面板自动隐藏、地图铺满，只在左上角显示“全部正常”（关掉地图时整块不显示）
- **地图细节**：点阵世界地图，视野自动裁到有节点的纬度带；挨得近的标记自动错开并用引线指回原位；节点周边陆地高亮；设置了置顶节点时从第一个置顶节点向其它地区画流动连线；点击标记按地区筛选
- **指标条**：实时网速（本次打开以来的走势）、累计流量（上传 / 下载占比）、月均支出（各节点占比）、内存、硬盘
- **节点卡片**：在线时长与账单、CPU / 内存 / 硬盘 / 流量四条 LED 刻度条（75% 起变黄、达到用量阈值变红）、实时网速、延迟走势线与丢包率、标签。置顶节点排最前并加星标，离线节点默认排最后
- 收藏筛选、分组 / 在线状态 / 需关注 / 关键词筛选（按 `/` 聚焦搜索）、卡片 / 列表视图

**节点详情**（`/instance/<uuid>`，也可设置为弹窗）

- 实时条：CPU、内存、硬盘、流量占用环 + 网速走势，随 WebSocket 推送刷新
- 规格与用量：处理器、系统、内存 / Swap / 硬盘 / 流量用量条、运行时间、连接与进程、地区、IP（仅登录后接口返回时显示）、公开备注
- 账单卡：价格、月均、本周期剩余、剩余价值；免费节点收起成一行
- 延迟概况与延迟统计表：按 Ping 任务给出当前、平均、最低、最高、抖动、丢包
- 历史图表：CPU 与负载、内存与 Swap、硬盘、网络（上下行镜像）、连接数、进程、延迟；有温度数据时多一张温度图。所有图表共用一条十字线。时间范围：实时 / 4 小时 / 1 天 / 7 天 / 自定义
- 收藏（保存在本机）、上一台 / 下一台（键盘 ← →，Esc 返回）

浅色 / 深色 / 跟随系统（与官方主题共用 `localStorage.appearance`），6 种主题色。

## 安装

1. `npm install && npm run package`
2. 在 Komari 后台 → 主题管理 上传 `release/komari-theme-nebula-<version>.zip`
3. 启用后在主题设置里调整选项

ZIP 结构：`komari-theme.json`、`dist/`、`preview.png`、`README.md`。

## 主题设置（后台托管配置）

| 键 | 类型 | 说明 |
|---|---|---|
| `accent` | select | 主题色；默认 Glacier（冰川蓝，随明暗自动切换），也可选 Blue / Teal / Violet / Emerald / Amber / Rose |
| `default_appearance` | select | 默认明暗模式，默认深色；访客手动切换后以访客为准 |
| `default_view` | select | 首页默认卡片或列表 |
| `flag_source` | select | `cdn`（flagcdn.com 图片）或 `emoji`（Windows 上显示为字母） |
| `logo_url` | string | 自定义 Logo，留空显示站名首字母 |
| `show_overview` / `show_map` / `show_price` / `show_ping` | switch | 各模块开关（价格、延迟开关同时作用于详情页） |
| `pinned_nodes` | nodes | 置顶节点；第一个作为地图连线中心 |
| `offline_last` | switch | 离线节点排到最后 |
| `alert_usage` / `alert_loss` / `alert_expire_days` | number | “需要关注”的阈值：用量（默认 90%）、丢包（默认 5%）、提前几天提醒到期（默认 7） |
| `detail_open` | select | `page` 独立页面 / `modal` 弹窗 |
| `detail_range` | select | 详情默认时间范围 realtime / 4h / 1d / 7d |
| `detail_ping_tasks` | pingtasks | 详情页显示的 Ping 任务，留空显示全部 |
| `base_currency` / `exchange_rates` | select / string | 汇总货币与汇率（`USD=7.1,EUR=7.7`，1 单位 = 多少 CNY） |
| `ping_tasks` / `ping_hours` / `latency_warn` | pingtasks / number | 首页卡片延迟使用的任务、统计时长、高延迟阈值 |
| `subtitle` / `footer_html` | string / richtext | 副标题、页脚附加内容 |

## 扩展接口

不改主题包，在 Komari 后台「站点设置」的自定义头部 / 自定义 Body 里就能扩展。

**CSS 变量**：`--accent`、`--bg`、`--panel`、`--panel-2`、`--border`、`--text`、`--muted`、`--ok`、`--info`、`--warn`、`--danger`、`--violet`、`--teal`、`--radius`、`--radius-sm`。深色模式下根元素带 `data-theme="dark"`。

**区块选择器**：`[data-nebula="header|map|health|overview|toolbar|nodes|footer|detail|detail-live|detail-specs|detail-billing|detail-ping|detail-history"]`。

**节点卡片 / 列表行**：`.nb-card`、`.nb-row`，带 `data-uuid`、`data-status`（online / offline）、`data-group`；卡片另有 `data-region`（两位代码）。

```html
<style>
  :root { --accent: #0f9fb0; --radius: 10px; }
  [data-nebula="map"] { display: none; }
  .nb-card[data-group="实验"] { opacity: .8; }
</style>
```

**JS 事件**（`window` 上派发的 `CustomEvent`）：

| 事件 | detail |
|---|---|
| `nebula:ready` | `{ nodes, settings, version }`，首次拿到节点列表时触发一次 |
| `nebula:status` | `{ online: uuid[], offline: uuid[], data }`，每次实时推送（约 2 秒） |
| `nebula:node-open` / `nebula:node-close` | `{ uuid }`，打开 / 关闭节点详情 |

另有只读对象 `window.Nebula`：`{ version, nodes, settings, live }`。

```html
<script>
  addEventListener("nebula:status", (e) => {
    const off = e.detail.offline.length;
    document.title = off ? `⚠ ${off} 台离线` : "状态正常";
  });
</script>
```

## 数据来源

| 用途 | 接口 |
|---|---|
| 站点信息与主题设置 | `GET /api/public` |
| 节点静态信息（每 60 秒刷新） | `GET /api/nodes` |
| 实时状态（每 2 秒发送 `get`，断线指数退避重连） | `WS /api/clients` |
| 首页卡片延迟（每 60 秒，并发 4） | `GET /api/records/ping?uuid=&hours=` |
| 详情：实时曲线初始数据 | `GET /api/recent/:uuid` |
| 详情：4 小时 / 1 天 / 7 天 | `GET /api/records/load?uuid=&load_type=all&hours=`、`GET /api/records/ping` |
| 详情：自定义时间段 | `POST /api/rpc2` → `common:getRecords`（`type` load / ping，`start` / `end`） |

计费约定：`price = -1` 视为免费，`0` 视为未设置；`billing_cycle` 为天数（30 月、90 季、365 年…）；`expired_at` 早于 2000 年或 50 年以后视为长期。

详情页使用绝对路径 `/instance/<uuid>`，依赖 Komari 的 SPA 回退；构建产物的资源路径为 `/assets/...`，假定主题部署在站点根路径。

## 开发

```bash
npm run dev            # 无后端时自动使用内置演示数据
# 连接真实实例：在 .env.development.local 写入
# VITE_API_TARGET=https://your-komari.example
npm run gen:dots       # 重新生成地图点阵（src/map/landDots.ts）
npm run package        # 构建并打包 release/*.zip
```

任何构建产物加 `?mock` 也会使用演示数据，便于截图。
