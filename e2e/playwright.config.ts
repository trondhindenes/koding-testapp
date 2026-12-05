import { defineConfig, devices } from "@playwright/test";

// Ports differ from the dev servers' (3000 and 5173), so e2e never reuses a dev server
// that points at a different Posts Folder.
const backendPort = Number(process.env.E2E_BACKEND_PORT ?? 3100);
const frontendPort = Number(process.env.E2E_FRONTEND_PORT ?? 4173);

// The same relative Posts Folder the README documents, resolved from the repo root, so a bug in
// how the backend resolves a relative POSTS_FOLDER fails e2e instead of only a person's terminal.
// The backend gets a copy, so saving Posts never touches the shared fixtures.
const postsFolder = "e2e/.posts-copy";

export default defineConfig({
  testDir: "./tests",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: "**/new-post.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Writes Posts into the folder, so it runs after the read-only specs, which count Posts.
      name: "writing",
      testMatch: "**/new-post.spec.ts",
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command:
        "rm -rf e2e/.posts-copy && cp -r e2e/fixtures/posts e2e/.posts-copy && npm run start -w @koding/backend",
      cwd: "..",
      url: `http://localhost:${backendPort}/api/posts`,
      env: { POSTS_FOLDER: postsFolder, PORT: String(backendPort) },
      reuseExistingServer: false,
    },
    {
      // Serves the built frontend; `npm run test:e2e` at the root builds it first.
      command: `npm run preview -w @koding/frontend -- --port ${frontendPort} --strictPort`,
      cwd: "..",
      url: `http://localhost:${frontendPort}`,
      env: { BACKEND_URL: `http://localhost:${backendPort}` },
      reuseExistingServer: false,
    },
  ],
});
