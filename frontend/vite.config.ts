/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Where `/api` is passed through to, in both `vite` (dev) and `vite preview` (e2e).
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:3000";
const proxy = { "/api": backendUrl };

// Vite only answers requests for localhost unless told otherwise. A preview served on another
// hostname (such as a boat.dev preview URL) lists it here, comma-separated: ".on.boat.dev".
const allowedHosts = process.env.PREVIEW_ALLOWED_HOSTS?.split(",").filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy, ...(allowedHosts?.length ? { allowedHosts } : {}) },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
