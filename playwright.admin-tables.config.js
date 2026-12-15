import { defineConfig } from "@playwright/test";
import config from "./playwright.wall.config.js";
export default defineConfig({ ...config, testMatch: "admin-tables.spec.js", outputDir: "test-results/admin-tables", fullyParallel: true, workers: 2, timeout: 45000, use: { ...config.use, reducedMotion: "reduce", screenshot: "only-on-failure" } });
