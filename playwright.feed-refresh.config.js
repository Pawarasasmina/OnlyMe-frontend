import { defineConfig } from "@playwright/test";
import config from "./playwright.wall.config.js";
export default defineConfig({ ...config, testMatch: "feed-refresh.spec.js", use: { ...config.use, baseURL: "http://localhost:5194" }, webServer: { command: "node node_modules/vite/bin/vite.js --port 5194", url: "http://localhost:5194", reuseExistingServer: true } });
