import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname), "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts") } },
  test: { environment: "node", fileParallelism: false, include: ["tests/**/*.test.ts"], env: { REQUIRE_LOGIN: "true" } },
});
