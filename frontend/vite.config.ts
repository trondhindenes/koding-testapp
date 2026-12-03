/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Where `/api` is passed through to, in both `vite` (dev) and `vite preview` (e2e).
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:3000";
const proxy = { "/api": backendUrl };

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
