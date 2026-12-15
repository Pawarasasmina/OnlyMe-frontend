import { defineConfig } from "@playwright/test";
import config from "./playwright.wall.config.js";
export default defineConfig({ ...config, testMatch: "admin-review.spec.js", outputDir: "test-results/admin-review", fullyParallel: true, workers: 2, timeout: 45000, use: { ...config.use, reducedMotion: "reduce", screenshot: "only-on-failure" } });
