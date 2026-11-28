# Nebula — Komari 主题

精简节点卡片 + 全球节点地图 + 数据总览。Preact + Vite，手写 CSS，打包后 JS 约 24 KB（gzip）。

![preview](preview.png)

## 功能

- **数据总览**：在线节点、月均支出 / 剩余价值（多币种按汇率折算）、累计流量、实时网速、内存与硬盘占用
- **全球节点地图**：点阵世界地图，按 `region`（国旗 emoji 或两位代码）落点，同地多节点合并计数；绿/橙/红表示全在线/部分离线/离线；悬停看节点列表，点击按地区筛选。美国节点会按名称中的城市（洛杉矶、圣何塞、纽约…）细分位置
- **节点卡片**：CPU / 内存 / 硬盘 / 流量进度条，实时网速、累计流量、到期与价格，延迟与丢包条形图，标签；离线节点红框淡化，7 天内到期 / 已过期会提示
- **列表视图**、分组 / 在线状态 / 关键词筛选
- **节点详情**：规格信息 + CPU / 内存 / 网络 / 延迟曲线（1 / 6 / 24 小时），地址 `#node=<uuid>` 可直接分享
- 浅色 / 深色 / 跟随系统（与官方主题共用 `localStorage.appearance`），6 种主题色

## 安装

1. `npm install && npm run package`
2. 在 Komari 后台 → 主题管理 上传 `release/komari-theme-nebula-<version>.zip`
3. 启用后在主题设置里调整选项

ZIP 结构：`komari-theme.json`、`dist/`、`preview.png`。

## 主题设置（后台托管配置）

| 键 | 说明 |
|---|---|
| `accent` | 主题色 Blue / Teal / Violet / Emerald / Amber / Rose |
| `default_appearance` | 默认明暗模式；访客手动切换后以访客为准 |
| `default_view` | 默认卡片或列表 |
| `flag_source` | `cdn`（flagcdn.com 图片）或 `emoji`（Windows 上会显示为字母） |
| `show_overview` / `show_map` / `show_price` / `show_ping` | 各模块开关 |
| `base_currency` / `exchange_rates` | 汇总货币与汇率（`USD=7.1,EUR=7.7`，1 单位 = 多少 CNY） |
| `ping_tasks` / `ping_hours` / `latency_warn` | 卡片延迟使用的任务、统计时长、高延迟阈值 |
| `subtitle` / `footer_html` | 副标题、页脚附加内容 |

## 数据来源

| 用途 | 接口 |
|---|---|
| 站点信息与主题设置 | `GET /api/public` |
| 节点静态信息（每 60 秒刷新） | `GET /api/nodes` |
| 实时状态（每 2 秒发送 `get`，断线指数退避重连） | `WS /api/clients` |
| 卡片延迟（每 60 秒，并发 4） | `GET /api/records/ping?uuid=&hours=` |
| 详情曲线 | `GET /api/records/load?uuid=&load_type=all&hours=` |

计费约定：`price = -1` 视为免费，`0` 视为未设置；`billing_cycle` 为天数（30 月、90 季、365 年…）；`expired_at` 早于 2000 年或 50 年以后视为长期。

## 开发

```bash
npm run dev            # 无后端时自动使用内置演示数据
# 连接真实实例：在 .env.development.local 写入
# VITE_API_TARGET=https://your-komari.example
npm run gen:dots       # 重新生成地图点阵（src/map/landDots.ts）
```

任何构建产物加 `?mock` 也会使用演示数据，便于截图。
