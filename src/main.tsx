import { render } from "preact";
import { App } from "./app";
import { httpSource, type DataSource } from "./api";
// 只打包拉丁字母与数字子集，中文用系统字体
import "@fontsource/geist/latin-400.css";
import "@fontsource/geist/latin-500.css";
import "@fontsource/geist/latin-600.css";
import "@fontsource/geist-mono/latin-400.css";
import "@fontsource/geist-mono/latin-500.css";
import "./styles.css";

async function pickSource(): Promise<DataSource> {
  // 开发模式且未配置后端代理时使用演示数据；URL 带 ?mock 也可强制演示
  const forceMock = new URLSearchParams(location.search).has("mock");
  if (forceMock || (import.meta.env.DEV && !import.meta.env.VITE_API_TARGET)) {
    const { mockSource } = await import("./mock");
    return mockSource;
  }
  return httpSource;
}

pickSource().then((src) => render(<App src={src} />, document.getElementById("app")!));
