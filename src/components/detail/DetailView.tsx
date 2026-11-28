import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { DataSource } from "../../api";
import type { DetailRange, LiveStatus, NodeInfo, PingRecord, ThemeSettings } from "../../types";
import { codeSymbol, convert, currencyCode, cycleLabel, money, monthlyCost, parseRates, priceKind, priceText, remainDays, remainValue } from "../../utils/billing";
import { bytes, pct, speed, timeAgo, uptimeText } from "../../utils/format";
import { regionName } from "../../utils/geo";
import { trafficLimited, trafficUsed } from "../../utils/traffic";
import { Flag } from "../Flag";
import { Icon } from "../Icon";
import { barTone, tagList } from "../NodeCard";
import { SyncChart, type Tone } from "../SyncChart";
import { useHistory } from "./useHistory";

const RANGE_LABEL: Record<DetailRange, string> = { rt: "实时", h4: "4 小时", d1: "1 天", d7: "7 天", custom: "自定义" };
const TONES: Tone[] = ["accent", "teal", "violet", "warn", "info", "danger"];
const pad = (n: number) => String(n).padStart(2, "0");

function tickFormatter(range: DetailRange, span: number) {
  return (t: number) => {
    const d = new Date(t);
    if (range === "rt") return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    if (span > 2 * 86400_000) return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
}

function toLocalInput(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toneColor(p: number) {
  return p >= 90 ? "var(--danger)" : p >= 80 ? "var(--warn)" : "var(--h)";
}

function Ring({ label, value, sub, p, hue }: { label: string; value: string; sub: string; p: number; hue: string }) {
  const C = 2 * Math.PI * 24;
  return (
    <div class={`ring hue-${hue}`}>
      <svg viewBox="0 0 58 58" aria-hidden="true">
        <circle class="track" cx="29" cy="29" r="24" />
        <circle class="val" cx="29" cy="29" r="24" style={{ stroke: toneColor(p) }} stroke-dasharray={C.toFixed(1)} stroke-dashoffset={(C * (1 - p / 100)).toFixed(1)} />
      </svg>
      <div class="ring-txt">
        <span>{label}</span>
        <b>{value}</b>
        <small title={sub}>{sub}</small>
      </div>
    </div>
  );
}

function Spark({ up, down }: { up: number[]; down: number[] }) {
  const mx = Math.max(1, ...up, ...down);
  const path = (arr: number[]) =>
    arr.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, arr.length - 1)) * 300).toFixed(1)} ${(44 - (v / mx) * 40).toFixed(1)}`).join("");
  return (
    <svg viewBox="0 0 300 46" preserveAspectRatio="none" aria-label="最近网速走势">
      <path d={path(down)} class="spark-down" />
      <path d={path(up)} class="spark-up" />
    </svg>
  );
}

function MiniBar({ p }: { p: number }) {
  return (
    <div class={`bar ${barTone(p)}`}>
      <span style={{ width: `${p}%` }} />
    </div>
  );
}

interface PingStat {
  id: number;
  name: string;
  tone: Tone;
  cur: number | null;
  avg: number | null;
  min: number | null;
  max: number | null;
  jitter: number;
  loss: number;
}

function pingStats(raw: PingRecord[], id: number): Omit<PingStat, "id" | "name" | "tone"> {
  const list = raw.filter((r) => r.task_id === id).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const ok = list.filter((r) => r.value >= 0).map((r) => r.value);
  let jit = 0;
  for (let i = 1; i < ok.length; i++) jit += Math.abs(ok[i] - ok[i - 1]);
  return {
    cur: ok.length ? ok[ok.length - 1] : null,
    avg: ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null,
    min: ok.length ? Math.min(...ok) : null,
    max: ok.length ? Math.max(...ok) : null,
    jitter: ok.length > 1 ? jit / (ok.length - 1) : 0,
    loss: list.length ? ((list.length - ok.length) / list.length) * 100 : 0,
  };
}

interface Props {
  src: DataSource;
  nodes: NodeInfo[];
  node: NodeInfo;
  status?: LiveStatus;
  online: boolean;
  settings: ThemeSettings;
  isFav: boolean;
  onToggleFav: () => void;
  onNavigate: (uuid: string | null) => void;
  asModal?: boolean;
}

export function DetailView({ src, nodes, node: n, status: s, online, settings, isFav, onToggleFav, onNavigate, asModal }: Props) {
  const [range, setRange] = useState<DetailRange>(settings.detail_range);
  const [custom, setCustom] = useState<[Date, Date]>(() => [new Date(Date.now() - 86400_000), new Date()]);
  const [hoverT, setHoverT] = useState<number | null>(null);
  const h = useHistory(src, n.uuid, range, custom, s);

  // 实时网速走势（最近 40 笔推送）
  const spark = useRef<{ up: number[]; down: number[]; id: string }>({ up: [], down: [], id: n.uuid });
  if (spark.current.id !== n.uuid) spark.current = { up: [], down: [], id: n.uuid };
  const stamp = s?.updated_at;
  useMemo(() => {
    if (!s) return;
    const sp = spark.current;
    sp.up = [...sp.up, s.network?.up ?? 0].slice(-40);
    sp.down = [...sp.down, s.network?.down ?? 0].slice(-40);
  }, [stamp, n.uuid]);

  // 键盘 ← → 切换节点，Esc 返回
  const idx = nodes.findIndex((x) => x.uuid === n.uuid);
  const go = (d: number) => nodes.length && onNavigate(nodes[(idx + d + nodes.length) % nodes.length].uuid);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "Escape") onNavigate(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => setHoverT(null), [n.uuid, range]);

  const memTotal = s?.ram?.total || n.mem_total || 0;
  const diskTotal = s?.disk?.total || n.disk_total || 0;
  const swapTotal = s?.swap?.total || n.swap_total || 0;
  const memP = pct(s?.ram?.used, memTotal);
  const diskP = pct(s?.disk?.used, diskTotal);
  const used = trafficUsed(n, s);
  const limited = trafficLimited(n);
  const qP = limited ? pct(used, n.traffic_limit) : 0;
  const tags = tagList(n);

  // 账单
  const rates = parseRates(settings.exchange_rates);
  const base = settings.base_currency;
  const sym = codeSymbol(base);
  const kind = priceKind(n);
  const rd = remainDays(n);
  const cycle = n.billing_cycle ?? 0;

  // 延迟
  const taskFilter = settings.detail_ping_tasks;
  const pingIdx = h.pingTasks.map((t, i) => ({ t, i })).filter(({ t }) => !taskFilter.length || taskFilter.includes(t.id));
  const stats: PingStat[] = pingIdx.map(({ t }, k) => ({ id: t.id, name: t.name, tone: TONES[k % TONES.length], ...pingStats(h.pingRaw, t.id) }));

  const span = (h.times.at(-1) ?? 0) - (h.times[0] ?? 0);
  const tickFmt = tickFormatter(range, span);
  const pingTickFmt = tickFormatter(range === "rt" ? "h4" : range, (h.pingTimes.at(-1) ?? 0) - (h.pingTimes[0] ?? 0));
  const share = { hoverT, onHover: setHoverT };

  return (
    <div class={`detail ${asModal ? "is-modal" : ""}`} data-nebula="detail">
      <div class="d-head">
        <button class="icon-btn" onClick={() => onNavigate(null)} aria-label="返回首页" title="返回首页（Esc）">
          <Icon name={asModal ? "close" : "back"} size={18} />
        </button>
        <div class="d-name">
          <Flag region={n.region} source={settings.flag_source} />
          <h2 title={n.name}>{n.name}</h2>
          <span class={`pill ${online ? "on" : "off"}`}>
            <i />
            {online ? "在线" : "离线"}
          </span>
          {tags.map((t) => (
            <span class="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
        <button class={`icon-btn star ${isFav ? "is-on" : ""}`} onClick={onToggleFav} aria-pressed={isFav} aria-label="收藏" title="收藏（保存在本机）">
          <Icon name="star" size={17} />
        </button>
        <div class="switcher">
          <button class="icon-btn" onClick={() => go(-1)} aria-label="上一台" title="上一台（←）">
            <Icon name="left" size={17} />
          </button>
          <select value={n.uuid} onChange={(e) => onNavigate((e.target as HTMLSelectElement).value)} aria-label="切换节点">
            {nodes.map((x) => (
              <option key={x.uuid} value={x.uuid}>
                {x.name}
              </option>
            ))}
          </select>
          <button class="icon-btn" onClick={() => go(1)} aria-label="下一台" title="下一台（→）">
            <Icon name="right" size={17} />
          </button>
        </div>
      </div>

      {/* 实时条 */}
      <section class={`panel live ${online ? "" : "is-off"}`} data-nebula="detail-live">
        <Ring hue="cyan" label="CPU" value={`${(s?.cpu?.usage ?? 0).toFixed(1)}%`} p={s?.cpu?.usage ?? 0} sub={`负载 ${(s?.load?.load1 ?? 0).toFixed(2)} · ${n.cpu_cores ?? "-"} 核`} />
        <Ring hue="violet" label="内存" value={`${memP.toFixed(1)}%`} p={memP} sub={`${bytes(s?.ram?.used)} / ${bytes(memTotal)}`} />
        <Ring hue="pink" label="硬盘" value={`${diskP.toFixed(1)}%`} p={diskP} sub={`${bytes(s?.disk?.used)} / ${bytes(diskTotal)}`} />
        <Ring hue="blue" label="流量" value={limited ? `${qP.toFixed(1)}%` : "不限"} p={qP} sub={limited ? `${bytes(used)} / ${bytes(n.traffic_limit)}` : `${bytes(used)} 已用`} />
        <div class="netlive">
          <div class="netlive-top">
            <span>实时网速</span>
            <span>
              <b class="c-ok">↑ {speed(s?.network?.up)}</b>
              <b class="c-info">↓ {speed(s?.network?.down)}</b>
            </span>
          </div>
          <Spark up={spark.current.up} down={spark.current.down} />
          <div class="netlive-top">
            <span>最近 {spark.current.up.length * 2} 秒</span>
            <span>
              累计 ↑ {bytes(s?.network?.totalUp)} · ↓ {bytes(s?.network?.totalDown)}
            </span>
          </div>
        </div>
      </section>

      <div class="d-grid">
        <section class="panel" data-nebula="detail-specs">
          <div class="card-h">
            <h3>规格与用量</h3>
            <span>{online ? `${timeAgo(s?.updated_at)}更新` : "节点离线"}</span>
          </div>
          <div class="specs">
            <div class="spec">
              <span>处理器</span>
              <div>
                <b>{n.cpu_name || "-"}</b>
                <small>{[n.cpu_cores && `${n.cpu_cores} 核`, n.arch, n.virtualization].filter(Boolean).join(" · ")}</small>
              </div>
            </div>
            <div class="spec">
              <span>系统</span>
              <div>
                <b>{n.os || "-"}</b>
                {n.kernel_version && <small>内核 {n.kernel_version}</small>}
              </div>
            </div>
            <div class="spec">
              <span>内存</span>
              <div>
                <b>
                  {bytes(s?.ram?.used)} / {bytes(memTotal)}
                </b>
                <MiniBar p={memP} />
              </div>
            </div>
            <div class="spec">
              <span>Swap</span>
              <div>
                <b>{swapTotal ? `${bytes(s?.swap?.used)} / ${bytes(swapTotal)}` : "未启用"}</b>
                {swapTotal > 0 && <MiniBar p={pct(s?.swap?.used, swapTotal)} />}
              </div>
            </div>
            <div class="spec">
              <span>硬盘</span>
              <div>
                <b>
                  {bytes(s?.disk?.used)} / {bytes(diskTotal)}
                </b>
                <MiniBar p={diskP} />
              </div>
            </div>
            <div class="spec">
              <span>流量</span>
              <div>
                <b>{limited ? `${bytes(used)} / ${bytes(n.traffic_limit)}` : "不限流量"}</b>
                <small>
                  ↑ {bytes(s?.network?.totalUp)} · ↓ {bytes(s?.network?.totalDown)}
                </small>
                {limited && <MiniBar p={qP} />}
              </div>
            </div>
            <div class="spec">
              <span>运行时间</span>
              <div>
                <b>{online ? uptimeText(s?.uptime) : "离线"}</b>
              </div>
            </div>
            <div class="spec">
              <span>连接 / 进程</span>
              <div>
                <b>
                  TCP {s?.connections?.tcp ?? 0} · UDP {s?.connections?.udp ?? 0}
                </b>
                <small>进程 {s?.process ?? 0}</small>
              </div>
            </div>
            <div class="spec">
              <span>地区</span>
              <div>
                <b>{regionName(n.region)}</b>
                {n.group && <small>分组 {n.group}</small>}
              </div>
            </div>
            <div class="spec">
              <span>IP</span>
              <div>
                {n.ipv4 || n.ipv6 ? (
                  <>
                    <b>{n.ipv4 || n.ipv6}</b>
                    {n.ipv4 && n.ipv6 && <small>{n.ipv6}</small>}
                  </>
                ) : (
                  <>
                    <b class="muted">登录后可见</b>
                    <small>Komari 不向访客返回 IP</small>
                  </>
                )}
              </div>
            </div>
            {n.gpu_name && (
              <div class="spec">
                <span>GPU</span>
                <div>
                  <b>{n.gpu_name}</b>
                </div>
              </div>
            )}
            {n.public_remark && (
              <div class="spec">
                <span>公开备注</span>
                <div>
                  <b>{n.public_remark}</b>
                </div>
              </div>
            )}
          </div>
        </section>

        <div class="side">
          {settings.show_price && (
            <section class="panel" data-nebula="detail-billing">
              <div class="card-h">
                <h3>账单</h3>
                {rd != null && rd <= 7 ? (
                  <span class={`badge ${rd < 0 ? "b-danger" : "b-warn"}`}>{rd < 0 ? `已过期 ${-rd} 天` : `${rd} 天后到期`}</span>
                ) : (
                  <span>{n.auto_renewal ? "自动续费" : ""}</span>
                )}
              </div>
              {kind !== "paid" ? (
                <div class="bill-free">
                  <span class={`badge ${kind === "free" ? "b-accent" : ""}`}>{kind === "free" ? "免费 · 长期" : "未设置价格"}</span>
                  <span>{kind === "free" ? "这台节点不计费，账单信息已收起。" : "后台还没有填写这台节点的价格和到期时间。"}</span>
                </div>
              ) : (
                <div class="bill">
                  <div>
                    <div class="k">价格</div>
                    <div class="v">{priceText(n)}</div>
                  </div>
                  <div>
                    <div class="k">月均（{base}）</div>
                    <div class="v">
                      {sym}
                      {money(monthlyCost(n, base, rates))}
                    </div>
                  </div>
                  <div class="wide">
                    <div class="k split">
                      <span>
                        本周期剩余 <b class={rd != null && rd <= 7 ? "c-warn" : ""}>{rd == null ? "长期" : `${Math.max(0, rd)} 天`}</b>
                      </span>
                      <span>{n.expired_at && rd != null ? `${new Date(n.expired_at).toLocaleDateString("zh-CN")} 到期` : cycleLabel(cycle)}</span>
                    </div>
                    {rd != null && cycle > 0 && (
                      <div class={`bar ${rd <= 7 ? "warn" : "accent"}`} style={{ marginTop: "6px" }}>
                        <span style={{ width: `${Math.max(0, Math.min(100, (1 - Math.max(0, rd) / cycle) * 100))}%` }} />
                      </div>
                    )}
                  </div>
                  <div>
                    <div class="k">剩余价值</div>
                    <div class="v">
                      {sym}
                      {money(remainValue(n, base, rates))}
                    </div>
                  </div>
                  {currencyCode(n.currency) !== base ? (
                    <div>
                      <div class="k">原币种</div>
                      <div class="v sm">
                        {currencyCode(n.currency)} · ≈ {sym}
                        {money(convert(n.price ?? 0, currencyCode(n.currency), base, rates))}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div class="k">续费方式</div>
                      <div class="v sm">{n.auto_renewal ? "自动续费" : "手动续费"}</div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {settings.show_ping && (
            <section class="panel" data-nebula="detail-ping">
              <div class="card-h">
                <h3>延迟概况</h3>
                <span>{range === "rt" ? "最近 1 小时" : `最近 ${RANGE_LABEL[range]}`}</span>
              </div>
              <div class="pingov">
                {h.loading ? (
                  <div class="muted pad">加载中…</div>
                ) : stats.length === 0 ? (
                  <div class="muted pad">这台节点没有 Ping 任务数据</div>
                ) : (
                  stats.map((st) => (
                    <div class={`pingov-row t-${st.tone}`} key={st.id}>
                      <i />
                      <span>{st.name}</span>
                      <b class={st.cur != null && st.cur >= settings.latency_warn ? "c-warn" : ""}>{st.cur != null ? `${Math.round(st.cur)} ms` : "-"}</b>
                      <small class={st.loss >= 3 ? "c-danger" : ""}>丢包 {st.loss.toFixed(1)}%</small>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* 历史数据 */}
      <section class="history" data-nebula="detail-history">
        <div class="ch-head">
          <h3>历史数据</h3>
          <span class="at">{hoverT != null ? new Date(hoverT).toLocaleString("zh-CN", { hour12: false }) : ""}</span>
          <span class="grow" />
          <div class="seg" role="group" aria-label="时间范围">
            {(Object.keys(RANGE_LABEL) as DetailRange[]).map((r) => (
              <button key={r} class={range === r ? "active" : ""} aria-pressed={range === r} onClick={() => setRange(r)}>
                {RANGE_LABEL[r]}
              </button>
            ))}
          </div>
        </div>
        {range === "custom" && (
          <div class="custom-range">
            <label for="nb-start">从</label>
            <input
              id="nb-start"
              type="datetime-local"
              value={toLocalInput(custom[0])}
              onChange={(e) => {
                const d = new Date((e.target as HTMLInputElement).value);
                if (isFinite(d.getTime()) && d < custom[1]) setCustom([d, custom[1]]);
              }}
            />
            <label for="nb-end">到</label>
            <input
              id="nb-end"
              type="datetime-local"
              value={toLocalInput(custom[1])}
              onChange={(e) => {
                const d = new Date((e.target as HTMLInputElement).value);
                if (isFinite(d.getTime()) && d > custom[0]) setCustom([custom[0], d]);
              }}
            />
          </div>
        )}

        {h.loading ? (
          <div class="charts">
            {Array.from({ length: 6 }, (_, i) => (
              <div class="panel chart skeleton" key={i} style={{ height: "196px" }} />
            ))}
          </div>
        ) : (
          <div class="charts">
            <SyncChart
              title="CPU 与负载"
              times={h.times}
              tickFmt={tickFmt}
              {...share}
              maxL={Math.min(100, Math.max(10, niceCpu(h.cpu)))}
              fmtL={(v) => `${+v.toFixed(1)}%`}
              fmtR={(v) => `${+v.toFixed(2)}`}
              series={[
                { name: "CPU", tone: "accent", values: h.cpu, area: true, fmt: (v) => `${v.toFixed(1)}%` },
                { name: "负载", tone: "warn", values: h.load, axis: "r", fmt: (v) => v.toFixed(2) },
              ]}
            />
            <SyncChart
              title="内存与 Swap"
              times={h.times}
              tickFmt={tickFmt}
              {...share}
              bytes
              fmtL={(v) => bytes(v, 1)}
              refs={memTotal ? [{ v: memTotal, label: `总量 ${bytes(memTotal)}` }] : []}
              series={[
                { name: "内存", tone: "violet", values: h.ram, area: true, fmt: (v) => bytes(v) },
                { name: "Swap", tone: "warn", values: h.swap, fmt: (v) => bytes(v) },
              ]}
            />
            <SyncChart
              title="硬盘"
              times={h.times}
              tickFmt={tickFmt}
              {...share}
              bytes
              fmtL={(v) => bytes(v, 0)}
              refs={diskTotal ? [{ v: diskTotal, label: `总量 ${bytes(diskTotal)}` }] : []}
              series={[{ name: "已用", tone: "teal", values: h.disk, area: true, fmt: (v) => bytes(v) }]}
            />
            <SyncChart
              title="网络"
              times={h.times}
              tickFmt={tickFmt}
              {...share}
              bytes
              mirror
              fmtL={(v) => bytes(Math.abs(v), 0)}
              series={[
                { name: "↑ 上传", tone: "ok", values: h.up, area: true, fmt: (v) => speed(v) },
                { name: "↓ 下载", tone: "info", values: h.down.map((v) => (v == null ? null : -v)), area: true, fmt: (v) => speed(Math.abs(v)) },
              ]}
            />
            <SyncChart
              title="连接数"
              times={h.times}
              tickFmt={tickFmt}
              {...share}
              fmtL={(v) => `${Math.round(v)}`}
              series={[
                { name: "TCP", tone: "danger", values: h.tcp, fmt: (v) => `${Math.round(v)}` },
                { name: "UDP", tone: "teal", values: h.udp, fmt: (v) => `${Math.round(v)}` },
              ]}
            />
            <SyncChart
              title="进程"
              times={h.times}
              tickFmt={tickFmt}
              {...share}
              fmtL={(v) => `${Math.round(v)}`}
              series={[{ name: "进程", tone: "violet", values: h.proc, area: true, fmt: (v) => `${Math.round(v)}` }]}
            />
            {h.temp.some((v) => v != null && v > 0) && (
              <SyncChart
                title="温度"
                times={h.times}
                tickFmt={tickFmt}
                {...share}
                fmtL={(v) => `${Math.round(v)}℃`}
                series={[{ name: "温度", tone: "danger", values: h.temp, fmt: (v) => `${v.toFixed(1)}℃` }]}
              />
            )}
            {settings.show_ping && pingIdx.length > 0 && (
              <SyncChart
                title="延迟"
                note={range === "rt" ? "最近 1 小时" : undefined}
                wide
                loss
                height={200}
                times={h.pingTimes}
                tickFmt={pingTickFmt}
                {...share}
                fmtL={(v) => `${Math.round(v)} ms`}
                series={pingIdx.map(({ t, i }, k) => ({ name: t.name, tone: TONES[k % TONES.length], values: h.ping[i], fmt: (v) => `${Math.round(v)} ms` }))}
              >
                <div class="ptable-wrap">
                  <table class="ptable">
                    <thead>
                      <tr>
                        <th>Ping 任务</th>
                        <th>当前</th>
                        <th>平均</th>
                        <th>最低</th>
                        <th>最高</th>
                        <th>抖动</th>
                        <th>丢包</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.map((st) => {
                        const f = (v: number | null) => (v == null ? "-" : `${Math.round(v)} ms`);
                        return (
                          <tr key={st.id} class={`t-${st.tone}`}>
                            <td>
                              <span class="lgname">
                                <i />
                                {st.name}
                              </span>
                            </td>
                            <td>{f(st.cur)}</td>
                            <td>{f(st.avg)}</td>
                            <td>{f(st.min)}</td>
                            <td>{f(st.max)}</td>
                            <td>{st.jitter.toFixed(1)} ms</td>
                            <td class={st.loss >= 3 ? "c-danger" : ""}>{st.loss.toFixed(1)}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </SyncChart>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function niceCpu(arr: Array<number | null>): number {
  let m = 0;
  for (const v of arr) if (v != null && v > m) m = v;
  const t = m * 1.25;
  for (const step of [10, 20, 25, 50, 100]) if (t <= step) return step;
  return 100;
}
