import { defineConfig } from "@playwright/test";
import config from "./playwright.wall.config.js";
export default defineConfig({ ...config, testMatch: "admin-controls.spec.js", outputDir: "test-results/admin-controls", fullyParallel: true, workers: 2, use: { ...config.use, reducedMotion: "reduce", screenshot: "only-on-failure" } });
