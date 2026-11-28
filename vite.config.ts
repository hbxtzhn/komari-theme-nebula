import { defineConfig, loadEnv } from "vite";
import preact from "@preact/preset-vite";

// 开发：在 .env.development.local 中设置 VITE_API_TARGET=https://your-komari.example
// 未设置时使用内置演示数据。
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const target = env.VITE_API_TARGET;
  return {
    // 绝对路径：详情页使用 /instance/<uuid> 多级路由，相对路径会解析错
    base: "/",
    plugins: [preact()],
    build: {
      outDir: "dist",
      assetsDir: "assets",
      sourcemap: false,
      chunkSizeWarningLimit: 600,
    },
    server: target
      ? {
          proxy: {
            "/api": { target, changeOrigin: true, ws: true, secure: false },
          },
        }
      : undefined,
  };
});
