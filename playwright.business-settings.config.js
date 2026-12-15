import { defineConfig } from "@playwright/test";
import config from "./playwright.wall.config.js";
export default defineConfig({ ...config, testMatch: "business-settings.spec.js", workers: 2, outputDir: "test-results/business-settings" });
