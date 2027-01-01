import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const packages = fileURLToPath(new URL("./packages", import.meta.url)).replaceAll("\\", "/");

export default defineConfig({
  resolve: {
    // Test against source, so tests never run on a stale build.
    alias: [{ find: /^@docweave\/(api|core|plugin|renderer)$/, replacement: `${packages}/$1/src/index.ts` }],
  },
  test: { include: ["packages/*/test/**/*.test.ts", "test/**/*.test.ts"] },
});
