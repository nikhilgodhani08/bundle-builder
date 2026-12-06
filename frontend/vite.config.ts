import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const shared = {
  host: "0.0.0.0",
  port: Number(process.env.PORT ?? "5173"),
  strictPort: true,
  proxy: {
    "/api": process.env.API_PROXY_TARGET ?? "http://localhost:3000",
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    ...shared,
    watch: { usePolling: process.env.WATCH_POLLING === "true" },
  },
  preview: shared,
});
