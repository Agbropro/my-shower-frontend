/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { UserConfig } from "vite";

// Dev-only: forward /api/* to the my-shower backend so the GUI works
// without CORS. Production deploys set VITE_API_BASE explicitly.
const config: UserConfig = {
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: false,
      },
    },
  },
};

// Vitest config — typed via the reference above.
export default {
  ...config,
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/helpers/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
  },
};
