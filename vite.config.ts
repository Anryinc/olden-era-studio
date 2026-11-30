import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  appType: "spa",
  // Relative asset URLs so the production bundle loads inside the Tauri webview.
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src")
    }
  },
  server: {
    port: 5173,
    strictPort: true
  },
  test: {
    testTimeout: 15000,
    // Upstream community tests exercise the catalog UI, so keep it enabled under test.
    env: { VITE_ENABLE_COMMUNITY: "true" },
    setupFiles: ["./tests/setup-locale.ts"]
  }
});
