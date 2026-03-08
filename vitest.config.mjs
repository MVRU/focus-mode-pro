import { defineConfig } from "vitest/config";
import { resolve } from "path";

const root = resolve(".");

export default defineConfig({
  resolve: {
    alias: {
      obsidian: resolve("./tests/__mocks__/obsidian.ts"),
      "../main": resolve("./main.ts"),
      "../audio": resolve("./audio.ts"),
    },
    extensions: [".ts", ".mts", ".js", ".mjs", ".json"],
  },
  test: {
    environment: "jsdom",
    globals: false,
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/setup.ts"],
    pool: "vmForks",
    root,
  },
});
